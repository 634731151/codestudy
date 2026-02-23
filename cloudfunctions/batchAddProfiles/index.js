// 云函数：批量添加测试档案数据
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

// 生成随机数据的辅助函数
function generateRandomData() {
  const genders = ['男', '女'];
  const relations = ['本人', '子女', '亲属', '朋友'];
  const maritalStatuses = ['未婚', '离异', '丧偶'];
  const educations = ['初中及以下', '高中', '大专', '本科', '硕士', '博士'];
  const industries = ['IT/互联网', '金融', '教育', '医疗', '制造业', '服务业'];
  const jobs = ['工程师', '教师', '医生', '设计师', '销售', '管理人员'];
  const salaries = ['3000以下', '3000-5000', '5000-8000', '8000-12000', '12000-20000', '20000以上'];
  const heights = Array.from({ length: 50 }, (_, i) => 150 + i);
  const weights = Array.from({ length: 60 }, (_, i) => 40 + i);
  const locations = ['北京市', '上海市', '广州市', '深圳市', '杭州市', '成都市'];
  const nations = ['汉族', '蒙古族', '回族', '藏族', '维吾尔族'];
  const zodiacs = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  const constellations = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'];
  const figures = ['苗条', '中等', '微胖', '健壮'];
  const companyTypes = ['国有企业', '民营企业', '外资企业', '合资企业', '事业单位', '自由职业'];
  const booleanOptions = [true, false];
  
  // 生成随机出生日期（1980-2000年）
  const birthYear = Math.floor(Math.random() * 21) + 1980;
  const birthMonth = Math.floor(Math.random() * 12) + 1;
  const birthDay = Math.floor(Math.random() * 28) + 1;
  const birthday = `${birthYear}-${birthMonth.toString().padStart(2, '0')}-${birthDay.toString().padStart(2, '0')}`;
  
  return {
    // 基础信息
    relation: relations[Math.floor(Math.random() * relations.length)],
    gender: genders[Math.floor(Math.random() * genders.length)],
    birthday: birthday,
    maritalStatus: maritalStatuses[Math.floor(Math.random() * maritalStatuses.length)],
    height: heights[Math.floor(Math.random() * heights.length)],
    weight: weights[Math.floor(Math.random() * weights.length)],
    education: educations[Math.floor(Math.random() * educations.length)],

    // 工作信息
    industry: industries[Math.floor(Math.random() * industries.length)],
    job: jobs[Math.floor(Math.random() * jobs.length)],
    salary: salaries[Math.floor(Math.random() * salaries.length)],

    // 地区信息
    location: [locations[Math.floor(Math.random() * locations.length)]],
    hometown: [locations[Math.floor(Math.random() * locations.length)]],
    ancestralHome: [locations[Math.floor(Math.random() * locations.length)]],

    // 个人介绍
    introduction: `这是一条测试个人介绍，生成于${new Date().toLocaleString()}`,

    // 详细信息
    children: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    companyType: companyTypes[Math.floor(Math.random() * companyTypes.length)],
    house: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    car: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    nation: nations[Math.floor(Math.random() * nations.length)],
    zodiac: zodiacs[Math.floor(Math.random() * zodiacs.length)],
    constellation: constellations[Math.floor(Math.random() * constellations.length)],
    figure: figures[Math.floor(Math.random() * figures.length)],
    parents: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    marriageTime: booleanOptions[Math.floor(Math.random() * booleanOptions.length)] ? `${Math.floor(Math.random() * 10) + 2010}-${Math.floor(Math.random() * 12) + 1}` : null,
    wantChildren: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    smoke: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    drink: booleanOptions[Math.floor(Math.random() * booleanOptions.length)],
    school: `测试大学${Math.floor(Math.random() * 100)}`,
    major: `测试专业${Math.floor(Math.random() * 50)}`,

    // 择偶标准
    mateAgeRange: [20, 35],
    mateContent: '这是一条测试择偶标准',

    // 照片信息
    coverImage: null,
    photos: [],

    // 状态信息
    status: 1,
    isDeleted: false,
    publishTime: new Date()
  };
}

exports.main = async (event, context) => {
  const { count = 50 } = event;
  const { OPENID } = cloud.getWXContext();
  
  try {
    // 生成测试数据
    const testDataList = [];
    for (let i = 0; i < count; i++) {
      const data = generateRandomData();
      data._openid = OPENID; // 关联到当前用户
      data.shortId = Math.floor(10000000 + Math.random() * 90000000).toString(); // 生成8位短ID
      data.createTime = new Date();
      data.updateTime = new Date();
      testDataList.push(data);
    }
    
    // 批量添加数据
    const batchSize = 100;
    const batches = [];
    
    for (let i = 0; i < testDataList.length; i += batchSize) {
      const batchData = testDataList.slice(i, i + batchSize);
      const promises = batchData.map(item => 
        db.collection('profiles').add({ data: item })
      );
      batches.push(Promise.all(promises));
    }
    
    const results = await Promise.all(batches);
    const totalAdded = results.reduce((sum, batch) => sum + batch.length, 0);
    
    return {
      success: true,
      message: `成功添加 ${totalAdded} 条测试档案数据`,
      total: totalAdded
    };
  } catch (err) {
    console.error('批量添加测试数据失败:', err);
    return {
      success: false,
      message: '批量添加测试数据失败',
      error: err.message
    };
  }
};
