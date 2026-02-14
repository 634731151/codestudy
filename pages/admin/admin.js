Page({

  /**
   * 页面的初始数据
   */
  data: {
    result: ''
  },

  /**
   * 清空数据库
   */
  async clearDatabase() {
    wx.showLoading({
      title: '正在清空数据库...'
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'clearDatabase'
      });

      console.log('清空数据库结果:', result);
      this.setData({
        result: `清空数据库结果:\n${JSON.stringify(result.result, null, 2)}`
      });

      wx.hideLoading();
      wx.showToast({
        title: '数据库已清空',
        icon: 'success'
      });
    } catch (error) {
      console.error('清空数据库失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    }
  },

  /**
   * 初始化数据库
   */
  async initDatabase() {
    wx.showLoading({
      title: '正在初始化数据库...'
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'initDatabase'
      });

      console.log('初始化数据库结果:', result);
      this.setData({
        result: `初始化数据库结果:\n${JSON.stringify(result.result, null, 2)}`
      });

      wx.hideLoading();
      wx.showToast({
        title: '数据库已初始化',
        icon: 'success'
      });
    } catch (error) {
      console.error('初始化数据库失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    }
  },

  /**
   * 清空云存储
   */
  async clearStorage() {
    wx.showLoading({
      title: '正在清空云存储...'
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'clearStorage'
      });

      console.log('清空云存储结果:', result);
      this.setData({
        result: `清空云存储结果:\n${JSON.stringify(result.result, null, 2)}`
      });

      wx.hideLoading();
      wx.showToast({
        title: '云存储已清空',
        icon: 'success'
      });
    } catch (error) {
      console.error('清空云存储失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    }
  },

  /**
   * 重置所有数据
   */
  async resetAllData() {
    wx.showModal({
      title: '警告',
      content: '此操作将清空所有数据，包括数据库和云存储中的所有内容，是否继续？',
      confirmColor: '#ff4d4f',
      success: (res) => {
        if (res.confirm) {
          this.performResetAllData();
        }
      }
    });
  },

  async performResetAllData() {
    wx.showLoading({
      title: '正在重置所有数据...'
    });

    try {
      const result = await wx.cloud.callFunction({
        name: 'resetAllData'
      });

      console.log('重置所有数据结果:', result);
      this.setData({
        result: `重置所有数据结果:\n${JSON.stringify(result.result, null, 2)}`
      });

      wx.hideLoading();
      wx.showToast({
        title: '数据已重置',
        icon: 'success'
      });
    } catch (error) {
      console.error('重置所有数据失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '操作失败',
        icon: 'error'
      });
    }
  }
})