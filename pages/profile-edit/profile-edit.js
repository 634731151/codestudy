// 相亲小程序档案编辑页面
const profileOptions = require('../../config/profile-options.js');

Page({
  data: {
    profileId: null,
    isSubmitting: false,

    selectedAgeRange: null,

    coverImage: null,
    photos: [],

    // 表单数据
    formData: {
      relation: null,          // 关系
      gender: null,            // 性别
      birthday: '',  // 出生日期
      maritalStatus: null,     // 婚史
      height: null,            // 身高
      weight: null,            // 体重
      education: null,         // 学历
      industry: null,          // 从事行业
      job: null,               // 工作内容及职务
      salary: null,            // 月薪
      location: [],          // 常驻地
      hometown: [],          // 户籍地
      ancestralHome: [],     // 祖籍地
      introduction: '',        // 个性介绍
      children: null,          // 子女情况
      companyType: null,       // 单位类型
      house: null,             // 购房情况
      car: null,               // 购车情况
      nation: null,            // 民族
      zodiac: null,            // 属相
      constellation: null,     // 星座
      figure: null,            // 体型
      parents: null,           // 父母状况
      marriageTime: null,      // 何时结婚
      wantChildren: null,      // 要孩子吗
      smoke: null,             // 是否吸烟
      drink: null,             // 是否喝酒
      school: null,            // 毕业院校
      major: null,             // 所学专业
      ageRange: null,          // 择偶年龄范围
      mateContent: ''          // 择偶详细内容
    },

    // 选择器选项 - 从配置文件导入
    ...profileOptions,

    // 年龄范围多列选择器数据（1900-2026年）
    ageRangeArray: [
      (function() { const years = []; for (let i = 1900; i <= 2026; i++) { years.push(i + '年'); } return years; })(),
      (function() { const years = []; for (let i = 1900; i <= 2026; i++) { years.push(i + '年'); } return years; })()
    ],
    ageRangeIndex: [96, 96]
  },
  
  onLoad(options) {
    // 获取传递的参数
    this.profileIndex = options.profileIndex || 0;
    this.isEdit = options.isEdit === 'true';
    this.profileId = options.profileId || null;
    this.pageMode = options.pageMode || 'edit'; // 'edit' = 修改档案, 'photo' = 上传照片

    console.log('页面加载参数:', {
      profileIndex: this.profileIndex,
      isEdit: this.isEdit,
      profileId: this.profileId,
      pageMode: this.pageMode,
      relation: options.relation
    });

    // 设置页面标题
    let pageTitle = '发布档案';
    if (this.pageMode === 'photo') {
      pageTitle = '上传照片';
    } else if (this.isEdit) {
      pageTitle = '修改档案';
    }
    wx.setNavigationBarTitle({
      title: pageTitle
    });

    // 设置页面模式到data，供WXML使用
    this.setData({
      pageMode: this.pageMode
    });
    
    // 编辑模式或上传照片模式：从数据库加载档案数据
    if ((this.isEdit || this.pageMode === 'photo') && this.profileId) {
      this.loadProfileFromCloud(this.profileId);
    } else {
      // 新建模式
      // 检查是否有传递关系
      if (options.relation) {
        // URL 解码关系参数
        const decodedRelation = decodeURIComponent(options.relation);
        const relationIndex = this.data.relationOptions.indexOf(decodedRelation);
        console.log('关系转换:', options.relation, '-> 解码:', decodedRelation, '-> 索引:', relationIndex);
        if (relationIndex !== -1) {
          this.setData({
            'formData.relation': relationIndex
          }, () => {
            console.log('formData.relation 设置完成，当前值:', this.data.formData.relation);
          });
        } else {
          console.log('未找到关系对应的索引');
        }
      } else {
        console.log('没有传递 relation 参数');
      }
      
      // 显示用户承诺弹窗
      this.showCommitmentModal();
    }
    
    // 从本地存储获取用户头像，设置为默认封面照片（仅新建时）
    if (!this.isEdit) {
      const userInfo = wx.getStorageSync('userInfo');
      if (userInfo && userInfo.avatarUrl) {
        this.setData({
          coverImage: userInfo.avatarUrl
        });
      }
    }
  },
  
  // 从云端加载档案数据（编辑模式）
  loadProfileFromCloud(profileId) {
    wx.showLoading({ title: '加载档案...' });
    
    wx.cloud.callFunction({
      name: 'getProfileDetail',
      data: { profileId }
    }).then(res => {
      wx.hideLoading();
      
      if (res.result.success && res.result.profile) {
        const profile = res.result.profile;
        console.log('加载到档案数据:', profile);

        // 上传照片模式只加载照片数据
        if (this.pageMode === 'photo') {
          this.setData({
            profileId: profileId,
            coverImage: profile.coverImage || null,
            photos: profile.photos || [],
            oldCoverImage: profile.coverImage || null,
            oldPhotos: profile.photos || []
          });
        } else {
          // 编辑模式：填充表单数据
          this.setData({
            profileId: profileId,
            isEdit: true,
            // 根据数据库字段映射到表单
            formData: {
              relation: profile.relation,
              gender: profile.gender,
              birthday: profile.birthday,
              maritalStatus: profile.maritalStatus,
              height: profile.height,
              weight: profile.weight,
              education: profile.education,
              industry: profile.industry,
              job: profile.job,
              salary: profile.salary,
              location: profile.location || [],
              hometown: profile.hometown || [],
              ancestralHome: profile.ancestralHome || [],
              introduction: profile.introduction || '',
              children: profile.children,
              companyType: profile.companyType,
              house: profile.house,
              car: profile.car,
              nation: profile.nation,
              zodiac: profile.zodiac,
              constellation: profile.constellation,
              figure: profile.figure,
              parents: profile.parents,
              marriageTime: profile.marriageTime,
              wantChildren: profile.wantChildren,
              smoke: profile.smoke,
              drink: profile.drink,
              school: profile.school,
              major: profile.major,
              ageRange: profile.mateAgeRange,
              mateContent: profile.mateContent || ''
            },
            coverImage: profile.coverImage || null,
            photos: profile.photos || [],
            photosToDelete: [], // 初始化待删除照片数组
            oldCoverImage: profile.coverImage || null, // 保存原始封面照片，用于替换时删除
            oldPhotos: profile.photos || [] // 保存原始照片列表
          });
        }
      } else {
        wx.showToast({ title: '加载档案失败', icon: 'none' });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('加载档案失败:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },
  
  // 显示用户承诺弹窗
  showCommitmentModal() {
    wx.showModal({
      title: '用户承诺',
      content: '非戈相亲角实名制婚恋平台，以成功率为主，服务于单身人士。\n\n您须承诺：我发布的征婚信息绝对真实可靠，如有虚假，我将承担一切后果及法律责任。',
      showCancel: true,
      cancelText: '拒绝',
      cancelColor: '#ff4d4f',
      confirmText: '接受',
      confirmColor: '#52c41a',
      success: (res) => {
        if (res.confirm) {
          // 点击接受，继续填写档案
          console.log('用户已接受承诺');
        } else if (res.cancel) {
          // 点击拒绝，返回关系选择页面
          wx.navigateBack({
            delta: 1 // 返回上一页（关系选择页面）
          });
        }
      }
    });
  },

  // 加载档案数据
  loadProfileData(profileIndex) {
    // 这里可以从本地存储或云数据库加载对应档案的数据
    const profileData = wx.getStorageSync(`profileData_${profileIndex}`) || {};
    if (Object.keys(profileData).length > 0) {
      this.setData({
        formData: profileData
      });
    }
  },

  // 关系选择
  bindRelationChange(e) {
    this.setData({
      'formData.relation': e.detail.value
    });
  },
  
  // 性别选择
  bindGenderChange(e) {
    this.setData({
      'formData.gender': e.detail.value
    });
  },
  
  // 出生日期选择
  bindBirthdayChange(e) {
    const birthday = e.detail.value;
    
    // 计算属相和星座
    const zodiac = this.calculateZodiac(birthday);
    const constellation = this.calculateConstellation(birthday);
    
    this.setData({
      'formData.birthday': birthday,
      'formData.zodiac': zodiac,
      'formData.constellation': constellation
    });
  },

  // 计算属相
  calculateZodiac(birthday) {
    if (!birthday) return null;
    const year = parseInt(birthday.split('-')[0]);
    if (isNaN(year)) return null;
    
    // 属相数组，1900年是鼠年
    const zodiacs = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
    const zodiacIndex = (year - 1900) % 12;
    return zodiacIndex;
  },

  // 计算星座
  calculateConstellation(birthday) {
    if (!birthday) return null;
    const parts = birthday.split('-');
    const month = parseInt(parts[1]);
    const day = parseInt(parts[2]);
    
    if (isNaN(month) || isNaN(day)) return null;
    
    // 星座判断
    if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) {
      return 0; // 白羊座
    } else if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) {
      return 1; // 金牛座
    } else if ((month === 5 && day >= 21) || (month === 6 && day <= 21)) {
      return 2; // 双子座
    } else if ((month === 6 && day >= 22) || (month === 7 && day <= 22)) {
      return 3; // 巨蟹座
    } else if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) {
      return 4; // 狮子座
    } else if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) {
      return 5; // 处女座
    } else if ((month === 9 && day >= 23) || (month === 10 && day <= 23)) {
      return 6; // 天秤座
    } else if ((month === 10 && day >= 24) || (month === 11 && day <= 22)) {
      return 7; // 天蝎座
    } else if ((month === 11 && day >= 23) || (month === 12 && day <= 21)) {
      return 8; // 射手座
    } else if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) {
      return 9; // 摩羯座
    } else if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) {
      return 10; // 水瓶座
    } else if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) {
      return 11; // 双鱼座
    }
    return null;
  },
  
  // 婚史选择
  bindMaritalStatusChange(e) {
    this.setData({
      'formData.maritalStatus': e.detail.value
    });
  },
  
  // 身高选择
  bindHeightChange(e) {
    this.setData({
      'formData.height': e.detail.value
    });
  },
  
  // 体重选择
  bindWeightChange(e) {
    this.setData({
      'formData.weight': e.detail.value
    });
  },
  
  // 学历选择
  bindEducationChange(e) {
    this.setData({
      'formData.education': e.detail.value
    });
  },
  
  // 从事行业选择
  bindIndustryChange(e) {
    this.setData({
      'formData.industry': e.detail.value
    });
  },
  
  // 工作内容及职务选择
  bindJobChange(e) {
    this.setData({
      'formData.job': e.detail.value
    });
  },
  
  // 月薪选择
  bindSalaryChange(e) {
    this.setData({
      'formData.salary': e.detail.value
    });
  },
  
  // 常驻地选择（三级联动）
  bindLocationChange(e) {
    console.log('常驻地选择:', e.detail.value);
    this.setData({
      'formData.location': e.detail.value
    }, () => {
      console.log('常驻地已更新:', this.data.formData.location);
    });
  },
  
  // 户籍地选择（三级联动）
  bindHometownChange(e) {
    console.log('户籍地选择:', e.detail.value);
    this.setData({
      'formData.hometown': e.detail.value
    }, () => {
      console.log('户籍地已更新:', this.data.formData.hometown);
    });
  },
  
  // 祖籍地选择（三级联动）
  bindAncestralHomeChange(e) {
    console.log('祖籍地选择:', e.detail.value);
    this.setData({
      'formData.ancestralHome': e.detail.value
    }, () => {
      console.log('祖籍地已更新:', this.data.formData.ancestralHome);
    });
  },
  
  // 个性介绍输入
  bindIntroductionInput(e) {
    this.setData({
      'formData.introduction': e.detail.value
    });
  },
  
  // 毕业院校选择
  bindSchoolChange(e) {
    this.setData({
      'formData.school': e.detail.value
    });
  },
  
  // 所学专业选择
  bindMajorChange(e) {
    this.setData({
      'formData.major': e.detail.value
    });
  },
  
  // 择偶年龄范围选择（多列选择器）
  bindAgeRangeChange(e) {
    const index = e.detail.value;
    const startYear = this.data.ageRangeArray[0][index[0]];
    const endYear = this.data.ageRangeArray[1][index[1]];
    const ageRange = `${startYear}-${endYear}`;
    this.setData({
      ageRangeIndex: index,
      selectedAgeRange: ageRange,
      'formData.ageRange': ageRange
    });
  },
  
  // 择偶年龄范围列变化（联动效果）
  bindAgeRangeColumnChange(e) {
    const column = e.detail.column;
    const value = e.detail.value;
    const ageRangeArray = this.data.ageRangeArray;
    
    // 如果改变的是第一列（起始年份），则更新第二列的选项
    if (column === 0) {
      // 第二列只显示大于等于第一列选中值的选项
      const allYears = [];
      for (let i = 1900; i <= 2026; i++) {
        allYears.push(i + '年');
      }
      ageRangeArray[1] = allYears.slice(value);
      this.setData({
        ageRangeArray: ageRangeArray
      });
    }
  },
  
  // 择偶详细内容输入
  bindMateContentInput(e) {
    this.setData({
      'formData.mateContent': e.detail.value
    });
  },
  
  // 选择封面照片（只保存临时路径，保存时才上传）
  chooseCoverImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'], // 压缩图片
      sourceType: ['album', 'camera'], // 可从相册选择或拍照
      success: (res) => {
        const tempFilePath = res.tempFilePaths[0];
        const oldCoverImage = this.data.coverImage;

        // 只保存临时路径，标记为待上传
        this.setData({
          coverImage: tempFilePath,
          oldCoverImage: oldCoverImage // 保存旧照片，用于后续删除
        });
        console.log('封面照片选择成功（待上传）:', tempFilePath);
      },
      fail: (res) => {
        console.log('封面照片选择失败:', res);
      }
    });
  },

  // 选择其他照片（只保存临时路径，保存时才上传）
  chooseImage() {
    const maxCount = 9 - this.data.photos.length;
    wx.chooseImage({
      count: maxCount,
      sizeType: ['compressed'], // 压缩图片
      sourceType: ['album', 'camera'], // 可从相册选择或拍照
      success: (res) => {
        const tempFilePaths = res.tempFilePaths;

        // 只保存临时路径，标记为待上传
        const newPhotos = this.data.photos.concat(tempFilePaths);
        this.setData({
          photos: newPhotos
        });
        console.log('照片选择成功（待上传）:', tempFilePaths);
      },
      fail: (res) => {
        console.log('照片选择失败:', res);
      }
    });
  },

  // 压缩图片
  compressImage(filePath) {
    return new Promise((resolve, reject) => {
      // 如果是云存储路径（cloud:// 或 https:// 开头的云存储URL），直接返回，不需要压缩
      if (filePath && (filePath.startsWith('cloud://') || filePath.includes('.tcb.qcloud.la/'))) {
        console.log('云存储路径无需压缩:', filePath);
        resolve(filePath);
        return;
      }

      wx.compressImage({
        src: filePath,
        quality: 70, // 压缩质量 0-100，建议 70
        compressedWidth: 800, // 压缩后宽度，最大 800px
        success: res => {
          console.log('图片压缩成功:', res.tempFilePath);
          resolve(res.tempFilePath);
        },
        fail: err => {
          console.error('图片压缩失败:', err, '路径:', filePath);
          // 压缩失败使用原图（只要不是云存储路径）
          resolve(filePath);
        }
      });
    });
  },

  // 上传图片到云存储
  uploadImageToCloud(filePath, fileName) {
    return new Promise((resolve, reject) => {
      // 如果是云存储路径（cloud:// 或 https:// 开头的云存储URL），直接返回，不需要上传
      if (filePath && (filePath.startsWith('cloud://') || filePath.includes('.tcb.qcloud.la/'))) {
        console.log('云存储路径无需上传:', filePath);
        resolve(filePath);
        return;
      }

      // 检查文件路径是否有效（本地临时文件）
      if (!filePath || (!filePath.startsWith('http://tmp/') && !filePath.startsWith('wxfile://'))) {
        console.error('无效的文件路径:', filePath);
        reject(new Error('无效的文件路径: ' + filePath));
        return;
      }

      const cloudPath = `profiles/${Date.now()}_${fileName}.jpg`;
      wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: filePath,
        success: res => {
          console.log('上传到云存储成功:', res.fileID);
          resolve(res.fileID);
        },
        fail: err => {
          console.error('上传到云存储失败:', err, '路径:', filePath);
          reject(err);
        }
      });
    });
  },

  // 删除云存储文件
  deleteCloudFile(fileID) {
    wx.cloud.deleteFile({
      fileList: [fileID],
      success: res => {
        console.log('删除旧照片成功:', fileID, res);
      },
      fail: err => {
        console.error('删除旧照片失败:', fileID, err);
      }
    });
  },

  // 删除照片
  deletePhoto(e) {
    const index = e.currentTarget.dataset.index;
    const photos = this.data.photos;
    const deletedPhoto = photos[index];

    // 如果是已上传的云存储文件，标记为待删除
    if (deletedPhoto && deletedPhoto.startsWith('cloud://')) {
      const photosToDelete = this.data.photosToDelete || [];
      photosToDelete.push(deletedPhoto);
      this.setData({
        photosToDelete: photosToDelete
      });
    }

    photos.splice(index, 1);
    this.setData({
      photos: photos
    });
    console.log('照片删除成功，索引:', index);
  },
  
  // 子女情况选择
  bindChildrenChange(e) {
    this.setData({
      'formData.children': e.detail.value
    });
  },
  
  // 单位类型选择
  bindCompanyTypeChange(e) {
    this.setData({
      'formData.companyType': e.detail.value
    });
  },
  
  // 购房情况选择
  bindHouseChange(e) {
    this.setData({
      'formData.house': e.detail.value
    });
  },
  
  // 购车情况选择
  bindCarChange(e) {
    this.setData({
      'formData.car': e.detail.value
    });
  },
  
  // 民族选择
  bindNationChange(e) {
    this.setData({
      'formData.nation': e.detail.value
    });
  },
  
  // 属相选择
  bindZodiacChange(e) {
    this.setData({
      'formData.zodiac': e.detail.value
    });
  },
  
  // 星座选择
  bindConstellationChange(e) {
    this.setData({
      'formData.constellation': e.detail.value
    });
  },
  
  // 体型选择
  bindFigureChange(e) {
    this.setData({
      'formData.figure': e.detail.value
    });
  },
  
  // 父母状况选择
  bindParentsChange(e) {
    this.setData({
      'formData.parents': e.detail.value
    });
  },
  
  // 何时结婚选择
  bindMarriageTimeChange(e) {
    this.setData({
      'formData.marriageTime': e.detail.value
    });
  },
  
  // 要孩子吗选择
  bindWantChildrenChange(e) {
    this.setData({
      'formData.wantChildren': e.detail.value
    });
  },
  
  // 是否吸烟选择
  bindSmokeChange(e) {
    this.setData({
      'formData.smoke': e.detail.value
    });
  },
  
  // 是否喝酒选择
  bindDrinkChange(e) {
    this.setData({
      'formData.drink': e.detail.value
    });
  },
  
  // 返回
  goBack() {
    wx.navigateBack({
      delta: 1
    });
  },
  
  // 保存档案到数据库
  saveProfile() {
    if (this.data.isSubmitting) {
      console.log('正在保存中，请勿重复点击');
      return;
    }

    const formData = this.data.formData;
    const isEdit = this.isEdit;
    
    if (!isEdit && formData.gender === null) {
      wx.showToast({ title: '请选择性别', icon: 'none' });
      return;
    }
    if (!isEdit && !formData.birthday) {
      wx.showToast({ title: '请选择出生日期', icon: 'none' });
      return;
    }
    if (!isEdit && formData.maritalStatus === null) {
      wx.showToast({ title: '请选择婚史', icon: 'none' });
      return;
    }
    if (!isEdit && formData.height === null) {
      wx.showToast({ title: '请选择身高', icon: 'none' });
      return;
    }
    if (formData.weight === null) {
      wx.showToast({ title: '请选择体重', icon: 'none' });
      return;
    }
    if (formData.education === null) {
      wx.showToast({ title: '请选择学历', icon: 'none' });
      return;
    }
    if (formData.industry === null) {
      wx.showToast({ title: '请选择从事行业', icon: 'none' });
      return;
    }
    if (formData.job === null) {
      wx.showToast({ title: '请选择工作内容及职务', icon: 'none' });
      return;
    }
    if (formData.salary === null) {
      wx.showToast({ title: '请选择月薪', icon: 'none' });
      return;
    }
    if (!formData.location || formData.location.length === 0) {
      wx.showToast({ title: '请选择常驻地', icon: 'none' });
      return;
    }
    if (!formData.hometown || formData.hometown.length === 0) {
      wx.showToast({ title: '请选择户籍地', icon: 'none' });
      return;
    }
    if (!isEdit && (!formData.ancestralHome || formData.ancestralHome.length === 0)) {
      wx.showToast({ title: '请选择祖籍地', icon: 'none' });
      return;
    }
    
    this.setData({ isSubmitting: true });
    wx.showLoading({ title: '保存中...' });

    // 先上传图片到云存储
    this.uploadAllImages().then(({ coverImage, photos }) => {
      // 将照片数据合并到 formData
      const profileDataWithPhotos = {
        ...formData,
        coverImage: coverImage,
        photos: photos
      };

      // 编辑模式调用 updateProfile，新建模式调用 saveProfile
      const cloudFunctionName = isEdit ? 'updateProfile' : 'saveProfile';
      const cloudData = isEdit ? {
        profileId: this.data.profileId,
        profileData: profileDataWithPhotos
      } : {
        profileId: null,
        profileData: profileDataWithPhotos,
        isPublish: false
      };

      return wx.cloud.callFunction({
        name: cloudFunctionName,
        data: cloudData
      });
    }).then(res => {
      wx.hideLoading();

      if (res.result.success) {
        this.setData({ isSubmitting: false });
        wx.showToast({
          title: '保存成功',
          icon: 'success'
        });

        setTimeout(() => {
          wx.navigateBack({
            delta: 1
          });
        }, 1500);
      } else {
        this.setData({ isSubmitting: false });
        wx.showToast({
          title: res.result.message || '保存失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      this.setData({ isSubmitting: false });
      console.error('保存失败:', err);
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none'
      });
    });
  },

  // 上传所有图片（保存时调用）
  uploadAllImages() {
    return new Promise((resolve, reject) => {
      const coverImage = this.data.coverImage;
      const photos = this.data.photos;
      const oldCoverImage = this.data.oldCoverImage;
      const oldPhotos = this.data.oldPhotos || [];
      const photosToDelete = this.data.photosToDelete || [];

      // 1. 找出当前不在照片列表中的旧云存储照片（用户删除的）
      const currentCloudPhotos = photos.filter(p => p && p.startsWith('cloud://'));
      const deletedOldPhotos = oldPhotos.filter(oldPhoto => 
        oldPhoto && oldPhoto.startsWith('cloud://') && !currentCloudPhotos.includes(oldPhoto)
      );
      
      // 合并手动标记删除的和自动检测到的删除照片
      const allPhotosToDelete = [...new Set([...photosToDelete, ...deletedOldPhotos])];
      
      // 2. 删除需要删除的旧照片
      if (allPhotosToDelete.length > 0) {
        console.log('需要删除的云存储照片:', allPhotosToDelete);
        this.deleteCloudFiles(allPhotosToDelete);
      }

      // 3. 处理封面照片
      let coverPromise;
      if (coverImage && !coverImage.startsWith('cloud://')) {
        // 临时路径，需要上传
        coverPromise = this.compressImage(coverImage).then(compressedPath => {
          return this.uploadImageToCloud(compressedPath, 'cover');
        }).then(cloudPath => {
          // 删除旧封面
          if (oldCoverImage && oldCoverImage.startsWith('cloud://') && oldCoverImage !== cloudPath) {
            this.deleteCloudFile(oldCoverImage);
          }
          return cloudPath;
        });
      } else {
        // 已经是云存储路径或为空
        coverPromise = Promise.resolve(coverImage);
      }

      // 4. 处理其他照片
      const photoPromises = photos
        .filter(photo => photo && photo.trim() !== '') // 过滤掉空值
        .map((photo, index) => {
          if (photo && !photo.startsWith('cloud://')) {
            // 临时路径，需要上传
            return this.compressImage(photo).then(compressedPath => {
              return this.uploadImageToCloud(compressedPath, `photo_${Date.now()}_${index}`);
            });
          } else {
            // 已经是云存储路径
            return Promise.resolve(photo);
          }
        });

      // 等待所有上传完成
      Promise.all([coverPromise, ...photoPromises]).then(results => {
        const newCoverImage = results[0];
        const newPhotos = results.slice(1);
        resolve({ coverImage: newCoverImage, photos: newPhotos });
      }).catch(err => {
        reject(err);
      });
    });
  },

  // 批量删除云存储文件
  deleteCloudFiles(fileIDs) {
    wx.cloud.deleteFile({
      fileList: fileIDs,
      success: res => {
        console.log('批量删除照片成功:', res);
      },
      fail: err => {
        console.error('批量删除照片失败:', err);
      }
    });
  },
  
  // 提交档案
  submitProfile() {
    if (this.data.isSubmitting) {
      console.log('正在提交中，请勿重复点击');
      return;
    }

    const isEdit = this.isEdit;
    const pageMode = this.pageMode;

    console.log('提交档案，isEdit:', isEdit, 'pageMode:', pageMode, 'profileId:', this.data.profileId);

    if (pageMode === 'photo') {
      this.submitPhotos();
      return;
    }

    const formData = this.data.formData;

    if (!isEdit && formData.gender === null) {
      wx.showToast({
        title: '请选择性别',
        icon: 'none'
      });
      return;
    }

    if (!isEdit && !formData.birthday) {
      wx.showToast({
        title: '请选择出生日期',
        icon: 'none'
      });
      return;
    }

    if (!isEdit && formData.maritalStatus === null) {
      wx.showToast({
        title: '请选择婚史',
        icon: 'none'
      });
      return;
    }

    if (!isEdit && formData.height === null) {
      wx.showToast({
        title: '请选择身高',
        icon: 'none'
      });
      return;
    }

    this.setData({ isSubmitting: true });
    wx.showLoading({ title: isEdit ? '更新中...' : '发布中...' });

    // 处理图片上传（编辑模式下也需要上传新添加的本地照片）
    const imagePromise = this.uploadAllImages();

    imagePromise.then(({ coverImage, photos }) => {
      // 将照片数据合并到 formData
      const profileDataWithPhotos = {
        ...formData,
        coverImage: coverImage,
        photos: photos
      };

      // 调试：打印要保存的数据
      console.log('准备保存档案数据:', profileDataWithPhotos);
      console.log('formData 中的 relation:', formData.relation);
      console.log('this.data.formData 中的 relation:', this.data.formData.relation);
      console.log('关系字段:', formData.relation, this.data.relationOptions[formData.relation]);

      // 编辑模式调用 updateProfile，新建模式调用 saveProfile
      const cloudFunctionName = isEdit ? 'updateProfile' : 'saveProfile';
      const cloudData = isEdit ? {
        profileId: this.data.profileId,
        profileData: profileDataWithPhotos
      } : {
        profileId: null,
        profileData: profileDataWithPhotos,
        isPublish: true  // 标记为已发布
      };

      return wx.cloud.callFunction({
        name: cloudFunctionName,
        data: cloudData
      });
    }).then(res => {
      wx.hideLoading();

      if (res.result.success) {
        if (!isEdit) {
          this.setData({
            profileId: res.result.profileId
          });
        }

        this.setData({ isSubmitting: false });
        wx.showToast({
          title: isEdit ? '更新成功' : '发布成功',
          icon: 'success'
        });

        setTimeout(() => {
          wx.switchTab({
            url: '/pages/profile/profile',
            success: () => {
              console.log('跳转成功');
            },
            fail: (err) => {
              console.error('跳转失败:', err);
            }
          });
        }, 1500);
      } else {
        this.setData({ isSubmitting: false });
        wx.showToast({
          title: res.result.message || (isEdit ? '更新失败' : '发布失败'),
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      this.setData({ isSubmitting: false });
      console.error(isEdit ? '更新失败:' : '发布失败:', err);
      wx.showToast({
        title: (isEdit ? '更新' : '发布') + '失败，请重试',
        icon: 'none'
      });
    });
  },

  // 上传照片模式提交
  submitPhotos() {
    if (this.data.isSubmitting) {
      console.log('正在提交中，请勿重复点击');
      return;
    }

    const profileId = this.data.profileId;
    const coverImage = this.data.coverImage;
    const photos = this.data.photos;

    console.log('submitPhotos 数据:', { profileId, coverImage, photos });

    if (!profileId) {
      wx.showToast({
        title: '档案ID无效',
        icon: 'none'
      });
      return;
    }

    const validPhotos = photos.filter(photo => photo && photo.trim() !== '');
    console.log('过滤后的 photos:', validPhotos);

    this.setData({ isSubmitting: true });
    wx.showLoading({ title: '保存中...' });

    // 上传新图片到云存储
    this.uploadAllImages().then(({ coverImage: newCoverImage, photos: newPhotos }) => {
      // 调用云函数更新照片
      return wx.cloud.callFunction({
        name: 'updateProfile',
        data: {
          profileId: profileId,
          profileData: {
            coverImage: newCoverImage,
            photos: newPhotos
          }
        }
      });
    }).then(res => {
      wx.hideLoading();

      if (res.result.success) {
        this.setData({ isSubmitting: false });
        wx.showToast({
          title: '保存成功',
          icon: 'success'
        });

        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        this.setData({ isSubmitting: false });
        wx.showToast({
          title: res.result.message || '保存失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      wx.hideLoading();
      this.setData({ isSubmitting: false });
      console.error('保存照片失败:', err);
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none'
      });
    });
  }
});