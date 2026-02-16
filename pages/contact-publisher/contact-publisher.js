// 联系发布者页面
const app = getApp();
const profileOptions = require('../../config/profile-options.js');

Page({
  data: {
    publisher: {
      nickname: '沁园春',
      avatarUrl: 'https://i.imgur.com/example.jpg',
      likeCount: 0
    },
    profile: {
      age: 31,
      height: 175,
      education: '本科',
      maritalStatus: '未婚',
      description: '独生子，滨江某上市公司软件工程师。为人正派，事业心强。性格温和阳光...',
      relation: 1, // 父亲
      relationText: '父亲'
    },
    // 发布者的所有公开档案
    publisherProfiles: [],
    // 选项映射 - 从配置文件导入
    educationOptions: profileOptions.educationOptions,
    heightOptions: profileOptions.heightOptions,
    maritalStatusOptions: profileOptions.maritalStatusOptions,
    relationOptions: profileOptions.relationOptions
  },

  onLoad(options) {
    console.log('联系页面加载参数:', options);
    
    // 从聊天页面跳转过来，使用传递的联系信息
    if (options.contactId && options.contactName) {
      console.log('从聊天页面跳转，使用传递的联系信息');
      const publisher = {
        nickname: decodeURIComponent(options.contactName || '未知用户'),
        avatarUrl: decodeURIComponent(options.contactAvatar || 'https://img.icons8.com/color/100/000000/user.png'),
        likeCount: 0,
        openId: options.contactId
      };
      
      this.setData({ publisher });
      
      // 加载发布者的所有公开档案
      this.loadPublisherProfiles(publisher.openId);
    } 
    // 从档案详情页面跳转过来，加载完整信息
    else if (options.profileId) {
      this.loadProfileAndPublisherInfo(options.profileId);
    }
  },

  // 加载档案和发布者信息
  loadProfileAndPublisherInfo(profileId) {
    wx.showLoading({ title: '加载中...' });

    wx.cloud.callFunction({
      name: 'getProfileDetail',
      data: {
        profileId: profileId
      }
    }).then(res => {
      if (res.result && res.result.success) {
        const profile = res.result.profile;
        const publisher = res.result.publisher || {};
        const publisherOpenId = profile._openid;

        // 计算年龄
        const computedAge = this.calculateAge(profile.birthday);

        this.setData({
          profile: {
            age: computedAge,
            height: profile.height,
            education: profile.education,
            maritalStatus: profile.maritalStatus,
            description: profile.introduction || '',
            relation: profile.relation,
            relationText: this.getRelationText(profile.relation),
            isVip: profile.isVip,
            isRealName: profile.isRealName,
            gender: profile.gender
          },
          publisher: {
            nickname: publisher.nickName || '未知',
            avatarUrl: profile.coverImage || 'https://img.icons8.com/color/100/000000/user.png',
            likeCount: 0,
            openId: publisherOpenId
          }
        });

        // 加载发布者的所有公开档案
        this.loadPublisherProfiles(publisherOpenId);
      } else {
        wx.hideLoading();
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载信息失败:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    });
  },

  // 加载发布者的所有公开档案
  loadPublisherProfiles(publisherOpenId) {
    wx.cloud.callFunction({
      name: 'getProfileList',
      data: {
        page: 1,
        pageSize: 100, // 一次性获取较多档案，确保能获取到发布者的所有档案
        publisherOpenId: publisherOpenId // 传入发布者OpenId，在后端过滤
      }
    }).then(res => {
      wx.hideLoading();

      if (res.result && res.result.success) {
        const profiles = res.result.list || [];

        // 处理数据，计算年龄等
        const processedProfiles = profiles.map(item => {
          // 计算年龄
          let computedAge = '--';
          if (item.birthday) {
            const birthYear = parseInt(item.birthday.split('-')[0]);
            if (!isNaN(birthYear)) {
              const currentYear = new Date().getFullYear();
              computedAge = currentYear - birthYear;
            }
          }

          return {
            ...item,
            computedAge
          };
        });

        this.setData({
          publisherProfiles: processedProfiles
        });
      } else {
        wx.showToast({
          title: res.result.message || '加载发布者档案失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载发布者档案失败:', err);
      wx.showToast({
        title: '加载发布者档案失败',
        icon: 'none'
      });
    });
  },

  // 进入档案详情
  goProfileDetail(e) {
    const profileId = e.currentTarget.dataset.id;
    if (!profileId) return;

    wx.navigateTo({
      url: `/pages/profile-detail/profile-detail?id=${profileId}`
    });
  },

  // 计算年龄
  calculateAge(birthday) {
    if (!birthday) return null;
    const birthDate = new Date(birthday);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  },

  // 获取关系文本
  getRelationText(relation) {
    const relationOptions = {
      0: '本人',
      1: '父母',
      2: '亲属',
      3: '朋友'
    };
    return relationOptions[relation] || '本人';
  },

  // 打招呼
  sayHello() {
    // 跳转到聊天页面，并发送打招呼消息
    wx.navigateTo({
      url: `/pages/chat-room/chat-room?contactId=${this.data.publisher.openId}&contactName=${this.data.publisher.nickname}&contactAvatar=${encodeURIComponent(this.data.publisher.avatarUrl || 'https://img.icons8.com/color/100/000000/user.png')}&sendGreeting=true`
    });
  },

  // 微信联系
  wechatContact() {
    wx.showToast({
      title: '微信联系功能开发中',
      icon: 'none'
    });
  },

  // 联系电话
  phoneContact() {
    wx.showToast({
      title: '联系电话功能开发中',
      icon: 'none'
    });
  },

  // 发私信
  sendMessage() {
    wx.showToast({
      title: '私信功能开发中',
      icon: 'none'
    });
  },

  // 举报/投诉
  reportPublisher() {
    wx.showModal({
      title: '举报/投诉',
      content: '请选择举报原因',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '举报已提交',
            icon: 'success'
          });
        }
      }
    });
  },

  // 加入黑名单
  addToBlacklist() {
    wx.showModal({
      title: '加入黑名单',
      content: '确定要将该发布者加入黑名单吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '已加入黑名单',
            icon: 'success'
          });
        }
      }
    });
  },

  // 点赞
  likePublisher() {
    this.setData({
      'publisher.likeCount': this.data.publisher.likeCount + 1
    });
  }
});