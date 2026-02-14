// 择偶标准页面
Page({
  data: {
    selectedAgeRange: null, // 选中的年龄范围
    content: '', // 详细内容
    ageRangeOptions: [
      '不限',
      '18-20岁',
      '20-25岁',
      '25-30岁',
      '30-35岁',
      '35-40岁',
      '40-45岁',
      '45岁以上'
    ]
  },

  onLoad() {
    // 设置页面标题
    wx.setNavigationBarTitle({
      title: '择偶标准'
    });
  },

  // 选择年龄范围
  selectAgeRange() {
    wx.showActionSheet({
      itemList: this.data.ageRangeOptions,
      success: (res) => {
        const selectedIndex = res.tapIndex;
        this.setData({
          selectedAgeRange: this.data.ageRangeOptions[selectedIndex]
        });
      },
      fail: (res) => {
        console.log('选择年龄范围失败:', res);
      }
    });
  },

  // 输入详细内容
  bindContentInput(e) {
    this.setData({
      content: e.detail.value
    });
  },

  // 上一步
  goBack() {
    wx.navigateBack({
      delta: 1
    });
  },

  // 下一步
  goNext() {
    // 保存择偶标准数据
    const mateData = {
      ageRange: this.data.selectedAgeRange || '不限',
      content: this.data.content
    };
    
    // 保存到本地存储
    wx.setStorageSync('mateData', mateData);
    console.log('择偶标准数据已保存:', mateData);
    
    // 显示保存成功提示
    wx.showToast({
      title: '保存成功',
      icon: 'success'
    });
    
    // 这里可以根据实际需求跳转到下一步页面
    // 例如：跳转到照片上传页面或确认提交页面
    wx.navigateTo({
      url: '/pages/profile/profile' // 暂时跳回个人中心页面
    });
  }
});