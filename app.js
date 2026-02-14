// app.js
App({
  onLaunch() {
    // 初始化微信云开发
    wx.cloud.init({
      env: 'cloudbase-6g92wv4o2e311372', // 替换为你的云开发环境ID
      traceUser: true
    });

    // 检查登录状态，如果没有登录则调用initDatabase可能不会成功
    this.checkLoginStatus();

    // 展示本地存储能力
    const logs = wx.getStorageSync('logs') || [];
    logs.unshift(Date.now());
    wx.setStorageSync('logs', logs);
  },

  onShow() {
    // 应用显示时再次检查登录状态
    this.checkLoginStatus();
  },

  // 检查登录状态
  checkLoginStatus() {
    const userInfo = wx.getStorageSync('userInfo');
    const openid = wx.getStorageSync('openid');
    
    if (userInfo && openid) {
      // 用户已登录，更新全局数据
      this.globalData.userInfo = userInfo;
      this.globalData.openid = openid;
      
      // 初始化数据库（仅在用户已登录时）
      wx.cloud.callFunction({
        name: 'initDatabase',
        data: { collection: 'profiles' }
      }).catch(err => {
        console.error('初始化数据库失败:', err);
      });
    } else {
      // 用户未登录，不执行数据库初始化
      console.log('用户未登录，跳过数据库初始化');
    }
  },

  // 全局导航拦截，检查登录状态
  navigateToWithAuth(url) {
    const userInfo = wx.getStorageSync('userInfo');
    const openid = wx.getStorageSync('openid');
    
    if (userInfo && openid) {
      // 用户已登录，允许导航
      wx.navigateTo({ url });
    } else {
      // 用户未登录，跳转到登录页
      wx.redirectTo({
        url: '/pages/login/login'
      });
    }
  },

  globalData: {
    userInfo: null,
    openid: null
  }
});