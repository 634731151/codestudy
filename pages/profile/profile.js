// 相亲小程序「我的」页面
Page({
  data: {
    userInfo: {},
    activeProfile: 0,
    // 剩余可发布的档案数
    remainingProfileCount: 3,
    // 档案数据，从数据库加载
    profiles: [
      { id: 1, name: '档案一', status: 'empty', data: null },
      { id: 2, name: '档案二', status: 'empty', data: null },
      { id: 3, name: '档案三', status: 'empty', data: null }
    ],
    relationOptions: ['本人', '父亲', '母亲', '子女', '亲属', '亲戚', '朋友'],
    genderOptions: ['男', '女'],
    educationOptions: ['小学', '初中', '高中', '中专', '大专', '本科', '硕士', '博士'],
    maritalStatusOptions: ['未婚', '离异', '丧偶'],
    // 身高选项（140-200cm）
    heightOptions: (function() { const arr = []; for (let i = 140; i <= 200; i++) { arr.push(i + 'cm'); } return arr; })()
  },

  onLoad() {
    // 设置页面标题
    wx.setNavigationBarTitle({
      title: '我的'
    });
    
    // 获取用户信息
    const userInfo = wx.getStorageSync('userInfo') || {};
    this.setData({ userInfo });
    
    // 加载用户的档案数据
    this.loadUserProfiles();
  },
  
  onShow() {
    // 验证用户登录状态
    this.checkUserAuth();
  },
  
  // 验证用户是否已登录（数据库中存在）
  checkUserAuth() {
    const openid = wx.getStorageSync('openid');
    
    if (!openid) {
      // 没有openid，跳转到登录页
      wx.redirectTo({
        url: '/pages/login/login'
      });
      return;
    }
    
    // 验证数据库中用户是否存在
    wx.cloud.callFunction({
      name: 'checkUserExists',
      data: { openid }
    }).then(res => {
      if (res.result.exists) {
        // 用户存在，加载档案
        this.loadUserProfiles();
      } else {
        // 用户不存在，清除本地存储并跳转到登录页
        wx.removeStorageSync('userInfo');
        wx.removeStorageSync('openid');
        wx.redirectTo({
          url: '/pages/login/login'
        });
      }
    }).catch(err => {
      console.error('验证用户失败:', err);
      // 出错时仍然尝试加载档案
      this.loadUserProfiles();
    });
  },

  // 从数据库加载用户档案
  loadUserProfiles() {
    wx.showLoading({ title: '加载中...' });
    
    wx.cloud.callFunction({
      name: 'getUserProfiles'
    }).then(res => {
      wx.hideLoading();
      
      if (res.result.success) {
        const profileList = res.result.profiles || [];
        console.log('从云函数获取的档案列表:', profileList);
        
        // 计算已存在的档案数
        const existingProfileCount = profileList.length;
        // 计算剩余可发布的档案数
        const remainingProfileCount = Math.max(0, 3 - existingProfileCount);
        
        // 按创建时间排序（最早的在前）
        profileList.sort((a, b) => new Date(a.createTime) - new Date(b.createTime));
        
        // 将档案数据分配到三个档案槽位（按创建时间顺序）
        const profiles = this.data.profiles.map((slot, index) => {
          // 按顺序分配档案
          const profileData = profileList[index];
          
          if (profileData) {
            console.log(`档案槽位${index + 1}数据:`, profileData);
            console.log(`档案槽位${index + 1} ID:`, profileData._id);
            console.log(`档案槽位${index + 1} birthday:`, profileData.birthday);
            console.log(`档案槽位${index + 1} education:`, profileData.education);

            // 计算年龄
            let computedAge = '--';
            if (profileData.birthday) {
              const birthYear = parseInt(profileData.birthday.split('-')[0]);
              if (!isNaN(birthYear)) {
                const currentYear = new Date().getFullYear();
                computedAge = currentYear - birthYear;
              }
            }

            // 使用数据库中的短ID（8位数字），如果没有则使用原ID后6位
            const displayId = profileData.shortId || (profileData._id ? profileData._id.slice(-6) : '');
            
            // 转换状态：1=published(展示中), 2=offline(已暂停)
            // 默认为 published，只有明确为 2 时才显示为 offline
            let statusStr = 'published';
            if (profileData.status === 2) {
              statusStr = 'offline';
            }
            
            console.log(`档案槽位${index + 1} 原始状态:`, profileData.status, '转换后:', statusStr);
            
            return {
              ...slot,
              status: statusStr,
              data: profileData,
              profileId: profileData._id,
              shortId: displayId,
              computedAge: computedAge
            };
          }
          return { 
            ...slot, 
            status: 'empty', 
            data: null, 
            profileId: null, 
            shortId: null,
            remainingCount: remainingProfileCount
          };
        });
        
        // 自动切换到第一个有档案的槽位（如果没有当前选中的槽位有档案）
        const currentProfile = profiles[this.data.activeProfile];
        if (currentProfile.status === 'empty') {
          const firstNonEmptyIndex = profiles.findIndex(p => p.status !== 'empty');
          if (firstNonEmptyIndex !== -1) {
            this.setData({ 
              profiles,
              activeProfile: firstNonEmptyIndex,
              remainingProfileCount: remainingProfileCount
            });
          } else {
            this.setData({ 
              profiles,
              remainingProfileCount: remainingProfileCount
            });
          }
        } else {
          this.setData({ 
            profiles,
            remainingProfileCount: remainingProfileCount
          });
        }
      } else {
        console.error('加载档案失败:', res.result.message);
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载档案失败:', err);
    });
  },

  // 切换档案
  switchProfile(e) {
    const index = e.currentTarget.dataset.index || 0;
    
    // 先移除动画类，确保动画可以重新触发
    this.setData({
      activeProfile: index
    }, () => {
      // 强制重排，确保动画重新触发
      setTimeout(() => {
        this.setData({});
      }, 10);
    });
  },

  // 轮播图切换
  swiperChange(e) {
    const index = e.detail.current;
    
    // 先移除动画类，确保动画可以重新触发
    this.setData({
      activeProfile: index
    }, () => {
      // 强制重排，确保动画重新触发
      setTimeout(() => {
        this.setData({});
      }, 10);
    });
  },

  // 跳转到关系选择页面（传递档案索引）
  goPublishProfile(e) {
    const profileIndex = this.data.activeProfile;
    wx.navigateTo({
      url: `/pages/relation-select/relation-select?profileIndex=${profileIndex}`
    });
  },

  // 跳转到个人中心
  goPersonalCenter() {
    wx.navigateTo({
      url: '/pages/personal-center/personal-center'
    });
  },



  // 跳转到招呼语设置
  goGreetingSetting() {
    wx.navigateTo({
      url: '/pages/greeting-setting/greeting-setting'
    });
  },

  // 跳转到联系方式
  goContactInfo() {
    wx.navigateTo({
      url: '/pages/contact-info/contact-info'
    });
  },

  // 跳转到系统通知
  goSystemNotice() {
    wx.navigateTo({
      url: '/pages/system-notice/system-notice'
    });
  },

  // 跳转到联系客服
  goCustomerService() {
    wx.navigateTo({
      url: '/pages/customer-service/customer-service'
    });
  },

  // 跳转到更多设置
  goMore() {
    wx.navigateTo({
      url: '/pages/more-settings/more-settings'
    });
  },

  // 清理缓存
  clearCache() {
    wx.showModal({
      title: '清理缓存',
      content: '确定要清理所有缓存吗？',
      success: (res) => {
        if (res.confirm) {
          wx.clearStorageSync();
          wx.showToast({
            title: '缓存清理成功',
            icon: 'success'
          });
        }
      }
    });
  },

  // 跳转到邀请好友
  goInvite() {
    wx.navigateTo({
      url: '/pages/invite-friends/invite-friends'
    });
  },

  // 发布档案（从草稿状态发布）
  // 暂停展示档案
  pauseProfile() {
    const profile = this.data.profiles[this.data.activeProfile];
    if (!profile.profileId) return;

    wx.showModal({
      title: '暂停展示',
      content: '确定要暂停展示该档案吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });

          wx.cloud.callFunction({
            name: 'updateProfileStatus',
            data: {
              profileId: profile.profileId,
              status: 2 // 已下架
            }
          }).then(res => {
            wx.hideLoading();
            if (res.result.success) {
              wx.showToast({ title: '已暂停展示', icon: 'success' });
              this.loadUserProfiles(); // 刷新数据
            } else {
              wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('操作失败:', err);
            wx.showToast({ title: '操作失败', icon: 'none' });
          });
        }
      }
    });
  },

  // 开始展示档案（从暂停状态恢复展示）
  startShowProfile() {
    const profile = this.data.profiles[this.data.activeProfile];
    if (!profile.profileId) return;

    wx.showLoading({ title: '开启展示中...' });

    wx.cloud.callFunction({
      name: 'updateProfileStatus',
      data: {
        profileId: profile.profileId,
        status: 1 // 展示中
      }
    }).then(res => {
      wx.hideLoading();
      if (res.result.success) {
        wx.showToast({ title: '已开始展示', icon: 'success' });
        this.loadUserProfiles(); // 刷新数据
      } else {
        wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('操作失败:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  // 修改档案
  editProfile() {
    const profileIndex = this.data.activeProfile;
    const profile = this.data.profiles[profileIndex];

    if (!profile.profileId) {
      // 没有档案，去创建
      wx.navigateTo({
        url: `/pages/relation-select/relation-select?profileIndex=${profileIndex}`
      });
    } else {
      // 有档案，去编辑（只显示基本信息、详细信息、择偶信息）
      wx.navigateTo({
        url: `/pages/profile-edit/profile-edit?profileIndex=${profileIndex}&profileId=${profile.profileId}&isEdit=true&pageMode=edit`
      });
    }
  },

  // 删除档案
  deleteProfile() {
    const profile = this.data.profiles[this.data.activeProfile];
    if (!profile.profileId) return;

    wx.showModal({
      title: '删除档案',
      content: '确定要删除该档案吗？此操作不可恢复',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });

          wx.cloud.callFunction({
            name: 'deleteProfile',
            data: {
              profileId: profile.profileId
            }
          }).then(res => {
            wx.hideLoading();
            if (res.result.success) {
              wx.showToast({ title: '删除成功', icon: 'success' });
              this.loadUserProfiles(); // 刷新数据
            } else {
              wx.showToast({ title: res.result.message || '删除失败', icon: 'none' });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('删除失败:', err);
            wx.showToast({ title: '删除失败', icon: 'none' });
          });
        }
      }
    });
  },

  // 上传照片
  uploadPhotos() {
    const profileIndex = this.data.activeProfile;
    const profile = this.data.profiles[profileIndex];

    if (!profile.profileId) {
      wx.showToast({ title: '请先创建档案', icon: 'none' });
      return;
    }

    // 跳转到照片上传页面
    wx.navigateTo({
      url: `/pages/profile-edit/profile-edit?profileIndex=${profileIndex}&profileId=${profile.profileId}&isEdit=true&pageMode=photo`
    });
  },

  // 处理退出登录
  handleLogout() {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除本地存储的用户信息
          wx.removeStorageSync('userInfo');
          wx.removeStorageSync('openid');
          
          // 跳转到登录页面
          wx.reLaunch({
            url: '/pages/login/login'
          });
          
          wx.showToast({
            title: '退出成功',
            icon: 'success'
          });
        }
      }
    });
  }
});