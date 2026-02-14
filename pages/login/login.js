// pages/login/login.js
Page({
  data: {
    isLoggedIn: false,
    isLoggingIn: false,
    userInfo: {
      avatarUrl: '',
      nickName: ''
    },
  },

  onLoad() {
    console.log('登录页面加载');
    // 页面加载时检查登录状态
    this.checkLoginStatus();
  },

  // 检查登录状态
  checkLoginStatus() {
    const userInfo = wx.getStorageSync('userInfo');
    const openid = wx.getStorageSync('openid');
    console.log('从本地存储获取的用户信息:', userInfo);
    
    if (userInfo && openid) {
      this.setData({
        isLoggedIn: true,
        userInfo: userInfo
      });
      
      // 如果已经登录，延迟后跳转到首页
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/index/index'
        });
      }, 1500);
    }
  },

  // 选择头像
  onChooseAvatar(e) {
    console.log('选择头像:', e);
    const { avatarUrl } = e.detail;
    this.setData({
      'userInfo.avatarUrl': avatarUrl
    });
  },

  // 输入昵称
  onNicknameInput(e) {
    console.log('输入昵称:', e);
    const nickName = e.detail.value;
    this.setData({
      'userInfo.nickName': nickName
    });
  },

  // 处理登录
  handleLogin() {
    const { userInfo, isLoggingIn } = this.data;
    
    if (isLoggingIn) {
      console.log('正在登录中，请勿重复点击');
      return;
    }
    
    if (!userInfo.avatarUrl) {
      wx.showToast({
        title: '请选择头像',
        icon: 'none'
      });
      return;
    }
    
    if (!userInfo.nickName || userInfo.nickName.trim() === '') {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none'
      });
      return;
    }

    console.log('用户点击登录按钮，用户信息:', userInfo);
    
    this.setData({ isLoggingIn: true });
    wx.showLoading({ title: '登录中...' });
    
    // 处理头像上传
    const uploadAvatar = async () => {
      let avatarUrl = userInfo.avatarUrl;
      
      try {
        if (avatarUrl && avatarUrl.startsWith('wxfile://')) {
          console.log('需要上传临时头像文件:', avatarUrl);
          
          // 提取文件名
          const openid = wx.getStorageSync('openid') || 'temp';
          const fileName = `avatars/${openid}_${Date.now()}.jpg`;
          console.log('上传目标路径:', fileName);
          
          // 上传文件到云存储
          const uploadResult = await wx.cloud.uploadFile({
            cloudPath: fileName,
            filePath: avatarUrl
          });
          
          console.log('上传结果:', uploadResult);
          if (uploadResult.fileID) {
            avatarUrl = uploadResult.fileID;
            console.log('获取到永久头像URL:', avatarUrl);
          } else {
            console.error('上传失败，无fileID返回');
          }
        } else {
          console.log('头像URL不需要上传:', avatarUrl);
        }
      } catch (uploadError) {
        console.error('头像上传失败:', uploadError);
        // 继续执行，使用原头像URL
      }
      
      return avatarUrl;
    };
    
    // 先上传头像，再调用登录云函数
    uploadAvatar().then(avatarUrl => {
      console.log('准备调用登录云函数，头像URL:', avatarUrl);
      
      wx.cloud.callFunction({
        name: 'login',
        data: {
          userInfo: {
            ...userInfo,
            avatarUrl: avatarUrl
          }
        }
      }).then((cloudRes) => {
        wx.hideLoading();
        console.log('云函数调用结果:', cloudRes);
        
        if (cloudRes.result && cloudRes.result.success) {
          console.log('准备保存的用户信息:', { ...userInfo, avatarUrl });
          wx.setStorageSync('userInfo', { ...userInfo, avatarUrl });
          wx.setStorageSync('openid', cloudRes.result.openid);
          console.log('保存用户信息成功');
          
          this.setData({
            isLoggedIn: true,
            isLoggingIn: false
          });
          
          wx.showToast({
            title: '登录成功',
            icon: 'success'
          });
          
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/index/index'
            });
          }, 1500);
        } else {
          console.error('云函数返回失败:', cloudRes.result);
          this.setData({ isLoggingIn: false });
          wx.showToast({
            title: '登录失败',
            icon: 'none'
          });
        }
      }).catch((err) => {
        wx.hideLoading();
        console.error('登录云函数调用失败:', err);
        this.setData({ isLoggingIn: false });
        wx.showToast({
          title: '登录失败',
          icon: 'none'
        });
      });
    }).catch((uploadErr) => {
      wx.hideLoading();
      console.error('头像上传过程出错:', uploadErr);
      this.setData({ isLoggingIn: false });
      wx.showToast({
        title: '登录失败',
        icon: 'none'
      });
    });
  },

  // 进入首页
  goToHome() {
    wx.switchTab({
      url: '/pages/index/index'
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
          
          this.setData({
            isLoggedIn: false,
            userInfo: {
              avatarUrl: '',
              nickName: ''
            }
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
