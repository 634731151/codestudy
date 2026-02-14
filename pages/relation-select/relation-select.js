// 关系选择页面
Page({
  data: {
    selectedRelation: null, // 选中的关系
    profileIndex: 0 // 档案索引
  },

  onLoad(options) {
    // 设置页面标题
    wx.setNavigationBarTitle({
      title: '选择关系'
    });
    
    // 保存档案索引
    if (options.profileIndex) {
      this.setData({
        profileIndex: options.profileIndex
      });
    }
  },

  // 选择关系
  selectRelation(e) {
    const relation = e.currentTarget.dataset.relation;
    this.setData({
      selectedRelation: relation
    });
  },

  // 跳转到档案编辑页面
  goToProfileEdit() {
    if (!this.data.selectedRelation) {
      wx.showToast({
        title: '请选择关系',
        icon: 'none'
      });
      return;
    }

    // 跳转到档案编辑页面，并传递选中的关系和档案索引
    wx.navigateTo({
      url: `/pages/profile-edit/profile-edit?relation=${encodeURIComponent(this.data.selectedRelation)}&profileIndex=${this.data.profileIndex}`
    });
  },

  // 查看已发布的档案
  viewProfiles() {
    wx.navigateTo({
      url: '/pages/profile/profile'
    });
  }
});