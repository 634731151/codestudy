// 收藏页面
const profileOptions = require('../../config/profile-options.js');

Page({
  data: {
    // 收藏列表数据
    profileList: [],
    // 分页参数
    page: 1,
    pageSize: 10,
    hasMore: true,
    isLoading: false,
    // 选项映射 - 从配置文件导入
    ...profileOptions
  },
  
  // 页面加载
  onLoad() {
    console.log('收藏页面加载');
    // 初始化页面数据
    this.setData({
      profileList: [],
      page: 1,
      hasMore: true
    });
    // 获取收藏列表
    this.getFavoriteList();
  },
  
  // 页面显示
  onShow() {
    console.log('收藏页面显示');
    // 每次页面显示时重新加载收藏列表，确保看到最新的收藏数据
    this.setData({
      profileList: [],
      page: 1,
      hasMore: true
    });
    this.getFavoriteList();
  },
  
  // 下拉刷新
  onPullDownRefresh() {
    // 重置分页参数
    this.setData({
      profileList: [],
      page: 1,
      hasMore: true
    });
    // 重新获取收藏列表
    this.getFavoriteList(() => {
      wx.stopPullDownRefresh();
    });
  },
  
  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.isLoading) {
      this.getFavoriteList();
    }
  },
  
  // 获取缓存键名
  getCacheKey() {
    return `favorite_list_${wx.getStorageSync('openid') || 'unknown'}`;
  },
  
  // 从缓存中读取数据
  getCachedData() {
    const cacheKey = this.getCacheKey();
    const cachedData = wx.getStorageSync(cacheKey);
    return cachedData;
  },
  
  // 将数据存储到缓存中
  setCachedData(data) {
    const cacheKey = this.getCacheKey();
    wx.setStorageSync(cacheKey, data);
  },
  
  // 获取收藏列表
  getFavoriteList(callback) {
    if (this.data.isLoading) return;
    
    this.setData({ isLoading: true });
    
    // 保存原始的page值
    const originalPage = this.data.page;
    
    // 尝试从缓存中读取数据
    const cachedData = this.getCachedData();
    if (cachedData && originalPage === 1) {
      console.log('从缓存中读取收藏列表数据:', cachedData);
      this.setData({
        profileList: cachedData.profileList,
        hasMore: cachedData.hasMore
      });
    }
    
    wx.cloud.callFunction({
      name: 'getFavoriteList',
      data: {
        page: originalPage,
        pageSize: this.data.pageSize
      }
    }).then(res => {
      this.setData({ isLoading: false });
      
      console.log('获取收藏列表 - 云函数返回结果:', res);
      
      if (res.result && res.result.success) {
        const newProfiles = res.result.profileList || [];
        
        console.log('获取收藏列表 - 原始数据:', newProfiles);
        
        // 处理数据，计算年龄等（与首页保持一致）
        const processedList = newProfiles.map(item => {
          console.log('获取收藏列表 - 处理前的item:', item);
          console.log('获取收藏列表 - 处理前的coverImage:', item.coverImage);
          
          // 计算年龄
          let computedAge = '--';
          if (item.birthday) {
            const birthYear = parseInt(item.birthday.split('-')[0]);
            if (!isNaN(birthYear)) {
              const currentYear = new Date().getFullYear();
              computedAge = currentYear - birthYear;
            }
          }

          const processedItem = {
            ...item,
            computedAge
          };
          
          console.log('获取收藏列表 - 处理后的item:', processedItem);
          console.log('获取收藏列表 - 处理后的coverImage:', processedItem.coverImage);

          return processedItem;
        });
        
        console.log('获取收藏列表 - 处理后的列表:', processedList);
        
        const updatedList = originalPage === 1 ? processedList : [...this.data.profileList, ...processedList];
        
        this.setData({
          profileList: updatedList,
          hasMore: res.result.hasMore,
          page: originalPage + 1
        });
        
        console.log('获取收藏列表 - 更新后的profileList:', this.data.profileList);
        
        // 将数据存储到缓存中
        if (originalPage === 1) {
          this.setCachedData({
            profileList: updatedList,
            hasMore: res.result.hasMore,
            page: 1
          });
        }
      } else {
        wx.showToast({
          title: res.result.message || '获取收藏列表失败',
          icon: 'none'
        });
      }
      
      if (callback) callback();
    }).catch(err => {
      this.setData({ isLoading: false });
      console.error('获取收藏列表失败:', err);
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none'
      });
      
      if (callback) callback();
    });
  },
  

  
  // 查看档案详情
  goProfileDetail(e) {
    const profileId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/profile-detail/profile-detail?id=${profileId}`
    });
  },
  
  // 清除缓存
  clearCache() {
    const cacheKey = this.getCacheKey();
    wx.removeStorageSync(cacheKey);
  },
  
  // 取消收藏
  unfavoriteUser(e) {
    const profileId = e.currentTarget.dataset.id;
    console.log('取消收藏:', profileId);
    
    // 显示加载状态
    wx.showLoading({ title: '处理中...' });
    
    // 调用取消收藏云函数
    wx.cloud.callFunction({
      name: 'toggleFavorite',
      data: {
        profileId: profileId
      }
    }).then(res => {
      wx.hideLoading();
      
      if (res.result && res.result.success && !res.result.isFavorite) {
        wx.showToast({
          title: '取消收藏成功',
          icon: 'success'
        });
        
        // 从本地列表中移除被取消收藏的档案，提供更流畅的用户体验
        const newProfileList = this.data.profileList.filter(item => item._id !== profileId);
        this.setData({
          profileList: newProfileList
        });
        
        // 清除缓存，确保下次加载时从服务器获取最新数据
        this.clearCache();
      } else {
        wx.showToast({
          title: res.result.message || '取消收藏失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('取消收藏失败:', err);
      wx.showToast({
        title: '网络错误，请重试',
        icon: 'none'
      });
    });
  },
  
  // 去首页
  goToHome() {
    wx.switchTab({
      url: '/pages/index/index'
    });
  },
  
  // 长按收藏项
  longPressFavorite(e) {
    const profileId = e.currentTarget.dataset.id;
    wx.showActionSheet({
      itemList: ['查看详情', '取消收藏'],
      success: (res) => {
        if (res.tapIndex === 0) {
          // 查看详情
          this.goProfileDetail(e);
        } else if (res.tapIndex === 1) {
          // 取消收藏
          this.unfavoriteUser(e);
        }
      }
    });
  }
});