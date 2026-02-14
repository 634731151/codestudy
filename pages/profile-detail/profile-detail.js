// pages/profile-detail/profile-detail.js
const app = getApp();
const profileOptions = require('../../config/profile-options.js');

Page({
  data: {
    profileId: null,
    profile: {},
    publisher: {},
    computedAge: null,
    // 选项映射 - 从配置文件导入
    ...profileOptions
  },

  onLoad(options) {
    console.log('详情页加载参数:', options);
    if (options.id) {
      this.setData({
        profileId: options.id
      });
      this.loadProfileDetail();
    } else {
      wx.showToast({
        title: '档案ID无效',
        icon: 'none'
      });
    }
  },

  // 加载档案详情
  loadProfileDetail() {
    wx.showLoading({ title: '加载中...' });

    wx.cloud.callFunction({
      name: 'getProfileDetail',
      data: {
        profileId: this.data.profileId
      }
    }).then(res => {
      wx.hideLoading();

      if (res.result && res.result.success) {
        const profile = res.result.profile;
        const publisher = res.result.publisher || {};

        // 计算年龄
        const computedAge = this.calculateAge(profile.birthday);

        // 判断是否是当前用户发布的档案
        const currentOpenId = wx.getStorageSync('openid');
        const isOwner = profile._openid === currentOpenId;

        this.setData({
          profile: profile,
          publisher: publisher,
          computedAge: computedAge,
          isOwner: isOwner
        });
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载档案详情失败:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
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

  // 举报档案
  reportProfile() {
    wx.showModal({
      title: '举报',
      content: '确定要举报该档案吗？',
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

  // 收藏档案
  favoriteProfile() {
    wx.showToast({
      title: '收藏成功',
      icon: 'success'
    });
  },

  // 分享档案
  shareProfile() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  },

  // 预览照片
  previewPhoto(e) {
    const url = e.currentTarget.dataset.url;
    const photos = this.data.profile.photos || [];
    wx.previewImage({
      current: url,
      urls: photos
    });
  },

  // 分享功能
  onShareAppMessage() {
    return {
      title: `档案号：${this.data.profile.shortId || '--'}`,
      path: `/pages/profile-detail/profile-detail?id=${this.data.profileId}`
    };
  },

  // 跳转到上传照片页面
  goToUploadPhoto() {
    wx.navigateTo({
      url: `/pages/profile-edit/profile-edit?isEdit=true&profileId=${this.data.profileId}&pageMode=photo`
    });
  },

  // 跳转到修改档案页面
  goToEditProfile() {
    wx.navigateTo({
      url: `/pages/profile-edit/profile-edit?isEdit=true&profileId=${this.data.profileId}`
    });
  },

  // 联系发布者
  sayHello() {
    wx.navigateTo({
      url: `/pages/contact-publisher/contact-publisher?profileId=${this.data.profileId}`
    });
  }
});
