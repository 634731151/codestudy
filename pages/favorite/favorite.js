// 收藏页面
Page({
  data: {
    // 收藏列表数据
    favoriteList: [
      {
        id: 1,
        name: '李小姐',
        age: 28,
        avatar: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=beautiful%20Chinese%20woman%20avatar%2C%20natural%20smile%2C%20elegant%20style&image_size=square',
        education: '本科',
        height: '165cm',
        job: '教师',
        collectTime: '2026-02-09'
      },
      {
        id: 2,
        name: '王先生',
        age: 32,
        avatar: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=handsome%20Chinese%20man%20avatar%2C%20confident%20smile%2C%20professional%20style&image_size=square',
        education: '硕士',
        height: '180cm',
        job: '工程师',
        collectTime: '2026-02-08'
      },
      {
        id: 3,
        name: '张女士',
        age: 26,
        avatar: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=pretty%20Chinese%20woman%20avatar%2C%20friendly%20smile%2C%20casual%20style&image_size=square',
        education: '本科',
        height: '160cm',
        job: '设计师',
        collectTime: '2026-02-07'
      }
    ]
  },
  
  // 页面加载
  onLoad() {
    console.log('收藏页面加载');
    // 这里可以添加获取收藏列表的云函数调用
  },
  
  // 搜索收藏
  onSearch() {
    wx.navigateTo({
      url: '/pages/search/search?type=favorite'
    });
  },
  
  // 查看用户详情
  viewUserDetail(e) {
    const userId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/user-detail/user-detail?id=${userId}`
    });
  },
  
  // 取消收藏
  unfavoriteUser(e) {
    const userId = e.currentTarget.dataset.id;
    console.log('取消收藏:', userId);
    
    // 这里可以添加取消收藏的云函数调用
    wx.showToast({
      title: '取消收藏成功',
      icon: 'success'
    });
    
    // 更新本地数据
    const newFavoriteList = this.data.favoriteList.filter(item => item.id !== userId);
    this.setData({
      favoriteList: newFavoriteList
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
    const userId = e.currentTarget.dataset.id;
    wx.showActionSheet({
      itemList: ['查看详情', '取消收藏'],
      success: (res) => {
        if (res.tapIndex === 0) {
          // 查看详情
          this.viewUserDetail(e);
        } else if (res.tapIndex === 1) {
          // 取消收藏
          this.unfavoriteUser(e);
        }
      }
    });
  }
});