/**
 * 保存档案云函数
 * 用于保存用户档案到数据库
 * 支持一个用户创建多份档案（为本人、家人、朋友等）
 * 调用方式：
 *   wx.cloud.callFunction({
 *     name: 'saveProfile',
 *     data: { 
 *       profileId: 'xxx',  // 可选，有则更新，无则创建
 *       profileData: {...},
 *       isPublish: false
 *     }
 *   })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 数据库集合名称
const COLLECTIONS = {
  PROFILES: 'profiles',
  USERS: 'users'
};

// 生成唯一8位短ID
async function generateShortId() {
  const maxAttempts = 10; // 最大尝试次数
  
  for (let i = 0; i < maxAttempts; i++) {
    // 生成8位随机数字
    const shortId = Math.floor(10000000 + Math.random() * 90000000).toString();
    
    // 检查是否已存在
    const existing = await db.collection(COLLECTIONS.PROFILES)
      .where({ shortId: shortId })
      .get();
    
    if (existing.data.length === 0) {
      return shortId;
    }
    
    console.log(`短ID ${shortId} 已存在，重新生成...`);
  }
  
  throw new Error('无法生成唯一短ID，请重试');
}

exports.main = async (event, context) => {
  const { profileId, profileData } = event;
  const { OPENID } = cloud.getWXContext();

  // 调试日志
  console.log('接收到保存请求:', {
    profileId: profileId || '新建',
    relation: profileData.relation,
    openid: OPENID
  });

  try {
    // 1. 验证必填字段
    const validation = validateProfile(profileData);
    if (!validation.valid) {
      return { success: false, message: validation.message };
    }

    // 2. 确保用户记录存在（创建用户ID与档案的关联）
    await ensureUserExists(OPENID);

    // 3. 准备档案数据（默认已发布状态）
    const data = prepareProfileData(profileData);
    data._openid = OPENID;  // 关联到用户ID
    
    // 4. 保存档案
    const collection = db.collection(COLLECTIONS.PROFILES);
    let result;
    
    if (profileId) {
      // 更新现有档案 - 不修改 profileIndex
      result = await collection.doc(profileId).update({
        data: {
          ...data,
          updateTime: db.serverDate()
        }
      });
      console.log('档案更新成功:', profileId);
      
      return {
        success: true,
        message: '档案更新成功',
        profileId: profileId
      };
    } else {
      // 创建新档案 - 生成唯一短ID
      const shortId = await generateShortId();
      console.log('生成短ID:', shortId);
      
      result = await collection.add({
        data: {
          ...data,
          shortId: shortId,  // 8位唯一短ID
          createTime: db.serverDate(),
          updateTime: db.serverDate()
        }
      });
      console.log('档案创建成功:', result._id, '短ID:', shortId);
      
      // 将新档案ID添加到用户的档案列表中
      await addProfileToUser(OPENID, result._id);
      
      return {
        success: true,
        message: '档案创建成功',
        profileId: result._id,
        shortId: shortId
      };
    }
    
  } catch (err) {
    console.error('保存档案失败:', err);
    return { success: false, error: err.message };
  }
};

// 确保用户记录存在
async function ensureUserExists(openid) {
  const userCollection = db.collection(COLLECTIONS.USERS);
  const user = await userCollection.where({ _openid: openid }).get();
  
  if (user.data.length === 0) {
    // 创建新用户记录
    await userCollection.add({
      data: {
        _openid: openid,
        profileIds: [],
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    });
    console.log('新用户记录创建成功:', openid);
  }
}

// 将档案ID添加到用户的档案列表
async function addProfileToUser(openid, profileId) {
  const userCollection = db.collection(COLLECTIONS.USERS);
  const user = await userCollection.where({ _openid: openid }).get();
  
  if (user.data.length > 0) {
    const userId = user.data[0]._id;
    const profileIds = user.data[0].profileIds || [];
    
    // 避免重复添加
    if (!profileIds.includes(profileId)) {
      profileIds.push(profileId);
      await userCollection.doc(userId).update({
        data: {
          profileIds: profileIds,
          updateTime: db.serverDate()
        }
      });
      console.log('档案ID已添加到用户:', profileId);
    }
  }
}

// 验证档案数据
function validateProfile(data) {
  // 基础信息验证
  if (data.gender === null || data.gender === undefined) {
    return { valid: false, message: '请选择性别' };
  }
  if (!data.birthday) {
    return { valid: false, message: '请选择出生日期' };
  }
  if (data.maritalStatus === null || data.maritalStatus === undefined) {
    return { valid: false, message: '请选择婚史' };
  }
  if (data.height === null || data.height === undefined) {
    return { valid: false, message: '请选择身高' };
  }
  if (data.weight === null || data.weight === undefined) {
    return { valid: false, message: '请选择体重' };
  }
  if (data.education === null || data.education === undefined) {
    return { valid: false, message: '请选择学历' };
  }
  if (data.industry === null || data.industry === undefined) {
    return { valid: false, message: '请选择从事行业' };
  }
  if (data.job === null || data.job === undefined) {
    return { valid: false, message: '请选择工作内容及职务' };
  }
  if (data.salary === null || data.salary === undefined) {
    return { valid: false, message: '请选择月薪' };
  }
  if (!data.location || data.location.length === 0) {
    return { valid: false, message: '请选择常驻地' };
  }
  if (!data.hometown || data.hometown.length === 0) {
    return { valid: false, message: '请选择户籍地' };
  }
  if (!data.ancestralHome || data.ancestralHome.length === 0) {
    return { valid: false, message: '请选择祖籍地' };
  }
  
  return { valid: true };
}

// 准备档案数据
function prepareProfileData(formData) {
  return {
    // 基础信息
    relation: formData.relation,
    gender: formData.gender,
    birthday: formData.birthday,
    maritalStatus: formData.maritalStatus,
    height: formData.height,
    weight: formData.weight,
    education: formData.education,

    // 工作信息
    industry: formData.industry,
    job: formData.job,
    salary: formData.salary,

    // 地区信息
    location: formData.location || [],
    hometown: formData.hometown || [],
    ancestralHome: formData.ancestralHome || [],

    // 个人介绍
    introduction: formData.introduction || '',

    // 详细信息
    children: formData.children,
    companyType: formData.companyType,
    house: formData.house,
    car: formData.car,
    nation: formData.nation,
    zodiac: formData.zodiac,
    constellation: formData.constellation,
    figure: formData.figure,
    parents: formData.parents,
    marriageTime: formData.marriageTime,
    wantChildren: formData.wantChildren,
    smoke: formData.smoke,
    drink: formData.drink,
    school: formData.school,
    major: formData.major,

    // 择偶标准
    mateAgeRange: formData.ageRange,
    mateContent: formData.mateContent || '',

    // 照片信息
    coverImage: formData.coverImage || null,
    photos: formData.photos || [],

    // 状态信息：默认1=展示中，2=暂停展示
    status: 1,
    publishTime: db.serverDate()
  };
}
