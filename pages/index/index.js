// pages/index/index.js
const profileOptions = require('../../config/profile-options.js');

Page({
  data: {
    // 当前城市
    currentCity: '杭州市',
    // 当前地区（省-市）
    currentRegion: ['浙江省', '杭州市'],
    // 档案列表
    profileList: [],
    // 是否加载中
    isLoading: false,
    // 是否有更多数据
    hasMore: true,
    // 页码
    page: 1,
    // 每页数量
    pageSize: 10,
    // 选项数据 - 从配置文件导入
    relationOptions: profileOptions.relationOptions,
    educationOptions: profileOptions.educationOptions,
    maritalStatusOptions: profileOptions.maritalStatusOptions,
    heightOptions: profileOptions.heightOptions
  },

  onLoad() {
    // 加载档案列表
    this.loadProfileList();
  },

  onShow() {
    // 每次显示页面时刷新数据
    this.loadProfileList();
  },

  // 加载档案列表
  loadProfileList() {
    if (this.data.isLoading) return;

    this.setData({ isLoading: true });

    wx.cloud.callFunction({
      name: 'getProfileList',
      data: {
        page: this.data.page,
        pageSize: this.data.pageSize,
        city: this.data.currentCity
      }
    }).then(res => {
      this.setData({ isLoading: false });

      if (res.result.success) {
        const list = res.result.list || [];

        // 处理数据，计算年龄等
        const processedList = list.map(item => {
          // 计算年龄
          let computedAge = '--';
          if (item.birthday) {
            const birthYear = parseInt(item.birthday.split('-')[0]);
            if (!isNaN(birthYear)) {
              const currentYear = new Date().getFullYear();
              computedAge = currentYear - birthYear;
            }
          }

          // 获取发布者名称（从用户信息中获取）
          const publisherName = item.publisherName || '未知';

          return {
            ...item,
            computedAge,
            publisherName
          };
        });

        this.setData({
          profileList: this.data.page === 1 ? processedList : [...this.data.profileList, ...processedList],
          hasMore: list.length >= this.data.pageSize
        });
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      this.setData({ isLoading: false });
      console.error('加载档案列表失败:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    });
  },

  // 加载更多
  loadMore() {
    if (!this.data.hasMore || this.data.isLoading) return;

    this.setData({
      page: this.data.page + 1
    }, () => {
      this.loadProfileList();
    });
  },

  // 选择城市（使用微信内置的region选择器）
  bindRegionChange(e) {
    const region = e.detail.value;
    console.log('选择的地区:', region);
    
    // 更新当前地区和城市
    this.setData({
      currentRegion: region,
      currentCity: region[1], // 使用市作为当前城市
      page: 1,
      profileList: []
    }, () => {
      this.loadProfileList();
    });
  },

  // 显示筛选
  showFilter() {
    wx.showToast({
      title: '筛选功能开发中',
      icon: 'none'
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

  // 去发布档案
  goPublish() {
    wx.switchTab({
      url: '/pages/profile/profile'
    });
  }
});
