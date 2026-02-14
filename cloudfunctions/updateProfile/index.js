// 云函数：更新档案（编辑模式）
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTIONS = {
  PROFILES: 'profiles'
};

exports.main = async (event, context) => {
  const { profileId, profileData } = event;
  const { OPENID } = cloud.getWXContext();
  
  if (!profileId) {
    return {
      success: false,
      message: '档案ID不能为空'
    };
  }
  
  try {
    // 获取原档案数据
    const profileRes = await db.collection(COLLECTIONS.PROFILES).doc(profileId).get();
    
    if (!profileRes.data) {
      return {
        success: false,
        message: '档案不存在'
      };
    }
    
    const existingProfile = profileRes.data;
    
    // 检查权限：只能修改自己的档案
    if (existingProfile._openid !== OPENID) {
      return {
        success: false,
        message: '无权修改此档案'
      };
    }
    
    // 构建更新数据（保留不可修改字段的原始值）
    const updateData = {
      // 可修改字段
      weight: profileData.weight,
      education: profileData.education,
      industry: profileData.industry,
      job: profileData.job,
      salary: profileData.salary,
      location: profileData.location,
      hometown: profileData.hometown,
      introduction: profileData.introduction,
      children: profileData.children,
      companyType: profileData.companyType,
      house: profileData.house,
      car: profileData.car,
      nation: profileData.nation,
      zodiac: profileData.zodiac,
      constellation: profileData.constellation,
      figure: profileData.figure,
      parents: profileData.parents,
      marriageTime: profileData.marriageTime,
      wantChildren: profileData.wantChildren,
      smoke: profileData.smoke,
      drink: profileData.drink,
      school: profileData.school,
      major: profileData.major,
      mateAgeRange: profileData.ageRange,
      mateContent: profileData.mateContent,
      coverImage: profileData.coverImage,
      photos: profileData.photos || [],
      
      // 更新后自动变为发布状态
      status: 1,
      
      // 更新时间
      updateTime: db.serverDate()
    };
    
    // 更新档案
    await db.collection(COLLECTIONS.PROFILES).doc(profileId).update({
      data: updateData
    });
    
    return {
      success: true,
      message: '档案更新成功',
      profileId: profileId
    };
    
  } catch (err) {
    console.error('更新档案失败:', err);
    return {
      success: false,
      message: '更新档案失败',
      error: err.message
    };
  }
};
