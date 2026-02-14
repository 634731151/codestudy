/**
 * 更新档案状态云函数
 * 用于发布、暂停、重新发布档案
 * 调用方式：
 *   wx.cloud.callFunction({
 *     name: 'updateProfileStatus',
 *     data: { profileId: 'xxx', status: 1 }
 *   })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const COLLECTIONS = {
  PROFILES: 'profiles'
};

exports.main = async (event, context) => {
  const { profileId, status } = event;
  const { OPENID } = cloud.getWXContext();
  
  if (!profileId) {
    return { success: false, message: '档案ID不能为空' };
  }
  
  if (status === undefined || status === null) {
    return { success: false, message: '状态不能为空' };
  }
  
  try {
    // 先查询档案，确认权限
    const profile = await db.collection(COLLECTIONS.PROFILES).doc(profileId).get();
    
    if (!profile.data) {
      return { success: false, message: '档案不存在' };
    }
    
    // 检查是否是该用户的档案
    if (profile.data._openid !== OPENID) {
      return { success: false, message: '无权操作此档案' };
    }
    
    // 更新状态
    const updateData = {
      status: status,
      updateTime: db.serverDate()
    };
    
    // 如果是发布操作，设置发布时间
    if (status === 1) {
      updateData.publishTime = db.serverDate();
    }
    
    await db.collection(COLLECTIONS.PROFILES).doc(profileId).update({
      data: updateData
    });
    
    console.log('档案状态更新成功:', profileId, '新状态:', status);
    
    return {
      success: true,
      message: '状态更新成功'
    };
    
  } catch (err) {
    console.error('更新档案状态失败:', err);
    return {
      success: false,
      message: err.message
    };
  }
};
