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

    // 更新未读消息计数
    this.updateUnreadCount();
  },

  onShow() {
    // 应用显示时再次检查登录状态
    this.checkLoginStatus();

    // 更新未读消息计数
    this.updateUnreadCount();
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

      // 用户已登录，更新未读消息计数
      this.updateUnreadCount();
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
    openid: null,
    unreadCount: 0
  },

  // 更新未读消息计数
  updateUnreadCount() {
    const userId = wx.getStorageSync('openid');
    if (!userId) return;
    
    console.log('开始更新未读消息计数');
    
    // 调用 getConversations 云函数获取会话列表和总未读消息数
    wx.cloud.callFunction({
      name: 'getConversations',
      data: { userId }
    }).then(res => {
      console.log('getConversations云函数返回:', res);
      if (res.result && res.result.success) {
        const data = res.result.data || {};
        const totalUnreadCount = data.totalUnreadCount || 0;
        this.globalData.unreadCount = totalUnreadCount;
        this.updateTabBarBadge(totalUnreadCount);
        console.log('未读消息计数更新为:', totalUnreadCount);
      }
    }).catch(err => {
      console.error('更新未读消息计数失败:', err);
    });
  },

  // 更新TabBar角标
  updateTabBarBadge(count) {
    console.log('更新TabBar角标，计数:', count);
    if (count > 0) {
      wx.setTabBarBadge({
        index: 1, // 私信tab是第2个（索引1）
        text: count > 99 ? '99+' : count.toString(),
        success: () => {
          console.log('TabBar角标设置成功');
        },
        fail: (err) => {
          console.error('TabBar角标设置失败:', err);
        }
      });
    } else {
      wx.removeTabBarBadge({
        index: 1,
        success: () => {
          console.log('TabBar角标移除成功');
        },
        fail: (err) => {
          console.error('TabBar角标移除失败:', err);
        }
      });
    }
  }
});