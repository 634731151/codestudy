// pages/profile-detail/profile-detail.js
const app = getApp();
const profileOptions = require('../../config/profile-options.js');

Page({
  data: {
    profileId: null,
    profile: {},
    publisher: {},
    computedAge: null,
    isFavorite: false, // 收藏状态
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
    // 先检查缓存
    const cacheKey = `profile_${this.data.profileId}`;
    const cachedData = wx.getStorageSync(cacheKey);
    const now = Date.now();
    const cacheExpiry = 5 * 60 * 1000; // 5分钟过期
    
    if (cachedData && (now - cachedData.timestamp < cacheExpiry)) {
      // 使用缓存数据
      console.log('使用缓存数据');
      this.setData({
        profile: cachedData.profile,
        publisher: cachedData.publisher,
        computedAge: this.calculateAge(cachedData.profile.birthday),
        isOwner: cachedData.isOwner
      });
      
      // 检查收藏状态（无论是否使用缓存，都需要检查收藏状态）
      this.checkFavoriteStatus();
      
      // 后台更新最新数据
      this.updateProfileDetail();
    } else {
      // 从服务器获取数据
      this.fetchProfileDetail();
    }
  },

  // 检查收藏状态
  checkFavoriteStatus() {
    if (!this.data.profileId) return;

    wx.cloud.callFunction({
      name: 'toggleFavorite',
      data: {
        profileId: this.data.profileId,
        checkOnly: true
      }
    }).then(res => {
      if (res.result && res.result.success) {
        this.setData({
          isFavorite: res.result.isFavorite
        });
      }
    }).catch(err => {
      console.error('检查收藏状态失败:', err);
    });
  },

  // 从服务器获取档案详情
  fetchProfileDetail() {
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

        // 检查收藏状态
        this.checkFavoriteStatus();

        // 更新缓存
        const cacheKey = `profile_${this.data.profileId}`;
        wx.setStorageSync(cacheKey, {
          profile: profile,
          publisher: publisher,
          isOwner: isOwner,
          timestamp: Date.now()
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

  // 后台更新档案详情
  updateProfileDetail() {
    wx.cloud.callFunction({
      name: 'getProfileDetail',
      data: {
        profileId: this.data.profileId
      }
    }).then(res => {
      if (res.result && res.result.success) {
        const profile = res.result.profile;
        const publisher = res.result.publisher || {};

        // 计算年龄
        const computedAge = this.calculateAge(profile.birthday);

        // 判断是否是当前用户发布的档案
        const currentOpenId = wx.getStorageSync('openid');
        const isOwner = profile._openid === currentOpenId;

        // 检查数据是否有变化
        const hasChanges = JSON.stringify(profile) !== JSON.stringify(this.data.profile);
        
        if (hasChanges) {
          this.setData({
            profile: profile,
            publisher: publisher,
            computedAge: computedAge,
            isOwner: isOwner
          });

          // 更新缓存
          const cacheKey = `profile_${this.data.profileId}`;
          wx.setStorageSync(cacheKey, {
            profile: profile,
            publisher: publisher,
            isOwner: isOwner,
            timestamp: Date.now()
          });
        }
        
        // 检查收藏状态
        this.checkFavoriteStatus();
      }
    }).catch(err => {
      console.error('后台更新档案详情失败:', err);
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
    // 显示加载状态
    wx.showLoading({ title: '处理中...' });
    
    // 调用切换收藏状态云函数
    wx.cloud.callFunction({
      name: 'toggleFavorite',
      data: {
        profileId: this.data.profileId
      }
    }).then(res => {
      wx.hideLoading();
      
      if (res.result && res.result.success) {
        // 更新收藏状态
        this.setData({
          isFavorite: res.result.isFavorite
        });
        
        wx.showToast({
          title: res.result.isFavorite ? '收藏成功' : '取消收藏成功',
          icon: 'success'
        });
        
        // 清除收藏列表的缓存，确保返回收藏列表页面时能看到最新数据
        const openid = wx.getStorageSync('openid') || 'unknown';
        const cacheKey = `favorite_list_${openid}`;
        wx.removeStorageSync(cacheKey);
      } else {
        wx.showToast({
          title: res.result.message || '操作失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('收藏操作失败:', err);
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none'
      });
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
