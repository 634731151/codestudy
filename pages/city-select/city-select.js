// 城市选择页面
Page({
  data: {
    // 省份列表
    provinces: [
      { id: '110000', name: '北京市' },
      { id: '310000', name: '上海市' },
      { id: '440000', name: '广东省' },
      { id: '330000', name: '浙江省' },
      { id: '320000', name: '江苏省' },
      { id: '120000', name: '天津市' },
      { id: '500000', name: '重庆市' },
      { id: '420000', name: '湖北省' },
      { id: '430000', name: '湖南省' },
      { id: '360000', name: '江西省' },
      { id: '340000', name: '安徽省' },
      { id: '370000', name: '山东省' },
      { id: '210000', name: '辽宁省' },
      { id: '220000', name: '吉林省' },
      { id: '230000', name: '黑龙江省' },
      { id: '130000', name: '河北省' },
      { id: '140000', name: '山西省' },
      { id: '150000', name: '内蒙古自治区' },
      { id: '610000', name: '陕西省' },
      { id: '620000', name: '甘肃省' },
      { id: '630000', name: '青海省' },
      { id: '640000', name: '宁夏回族自治区' },
      { id: '650000', name: '新疆维吾尔自治区' },
      { id: '510000', name: '四川省' },
      { id: '520000', name: '贵州省' },
      { id: '530000', name: '云南省' },
      { id: '540000', name: '西藏自治区' },
      { id: '450000', name: '广西壮族自治区' },
      { id: '460000', name: '海南省' },
      { id: '710000', name: '台湾省' },
      { id: '810000', name: '香港特别行政区' },
      { id: '820000', name: '澳门特别行政区' }
    ],
    // 城市列表（按省份ID分组）
    cities: {
      '110000': [{ id: '110100', name: '北京市' }],
      '310000': [{ id: '310100', name: '上海市' }],
      '330000': [
        { id: '330100', name: '杭州市' },
        { id: '330200', name: '宁波市' },
        { id: '330300', name: '温州市' },
        { id: '330400', name: '嘉兴市' },
        { id: '330500', name: '湖州市' },
        { id: '330600', name: '绍兴市' },
        { id: '330700', name: '金华市' },
        { id: '330800', name: '衢州市' },
        { id: '330900', name: '舟山市' },
        { id: '331000', name: '台州市' },
        { id: '331100', name: '丽水市' }
      ],
      '320000': [
        { id: '320100', name: '南京市' },
        { id: '320200', name: '无锡市' },
        { id: '320300', name: '徐州市' },
        { id: '320400', name: '常州市' },
        { id: '320500', name: '苏州市' },
        { id: '320600', name: '南通市' },
        { id: '320700', name: '连云港市' },
        { id: '320800', name: '淮安市' },
        { id: '320900', name: '盐城市' },
        { id: '321000', name: '扬州市' },
        { id: '321100', name: '镇江市' },
        { id: '321200', name: '泰州市' },
        { id: '321300', name: '宿迁市' }
      ],
      '440000': [
        { id: '440100', name: '广州市' },
        { id: '440300', name: '深圳市' },
        { id: '440400', name: '珠海市' },
        { id: '440500', name: '汕头市' },
        { id: '440600', name: '佛山市' },
        { id: '440700', name: '江门市' },
        { id: '440800', name: '湛江市' },
        { id: '440900', name: '茂名市' },
        { id: '441200', name: '肇庆市' },
        { id: '441300', name: '惠州市' },
        { id: '441400', name: '梅州市' },
        { id: '441500', name: '汕尾市' },
        { id: '441600', name: '河源市' },
        { id: '441700', name: '阳江市' },
        { id: '441800', name: '清远市' },
        { id: '441900', name: '东莞市' },
        { id: '442000', name: '中山市' },
        { id: '445100', name: '潮州市' },
        { id: '445200', name: '揭阳市' },
        { id: '445300', name: '云浮市' }
      ]
    },
    // 当前选中的省份
    selectedProvince: null,
    // 当前选中的城市
    selectedCity: null,
    // 当前显示的城市列表
    currentCities: []
  },

  onLoad(options) {
    console.log('城市选择页面加载参数:', options);
    // 如果有默认城市，设置选中状态
    if (options.defaultCity) {
      this.setDefaultCity(options.defaultCity);
    }
  },

  // 设置默认城市
  setDefaultCity(defaultCity) {
    // 遍历省份和城市，找到匹配的城市并设置选中状态
    for (const province of this.data.provinces) {
      const cities = this.data.cities[province.id] || [];
      for (const city of cities) {
        if (city.name === defaultCity) {
          this.setData({
            selectedProvince: province,
            selectedCity: city,
            currentCities: cities
          });
          return;
        }
      }
    }
  },

  // 选择省份
  selectProvince(e) {
    const provinceId = e.currentTarget.dataset.id;
    const province = this.data.provinces.find(p => p.id === provinceId);
    
    this.setData({
      selectedProvince: province,
      selectedCity: null,
      currentCities: this.data.cities[provinceId] || []
    });
  },

  // 选择城市
  selectCity(e) {
    const cityId = e.currentTarget.dataset.id;
    const city = this.data.currentCities.find(c => c.id === cityId);
    
    this.setData({
      selectedCity: city
    });
  },

  // 确认选择
  confirmSelection() {
    if (!this.data.selectedCity) {
      wx.showToast({
        title: '请选择城市',
        icon: 'none'
      });
      return;
    }
    
    // 返回选择的城市
    wx.navigateBack({
      delta: 1,
      success: () => {
        const eventChannel = this.getOpenerEventChannel();
        if (eventChannel) {
          eventChannel.emit('citySelected', {
            city: this.data.selectedCity.name,
            province: this.data.selectedProvince.name
          });
        }
      }
    });
  },

  // 取消选择
  cancelSelection() {
    wx.navigateBack({ delta: 1 });
  }
});
