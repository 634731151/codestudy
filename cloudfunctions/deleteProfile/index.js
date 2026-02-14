/**
 * 删除档案云函数（逻辑删除）
 * 用于标记删除用户档案，不真正删除数据
 * 调用方式：
 *   wx.cloud.callFunction({
 *     name: 'deleteProfile',
 *     data: { profileId: 'xxx' }
 *   })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const COLLECTIONS = {
  PROFILES: 'profiles',
  USERS: 'users'
};

exports.main = async (event, context) => {
  const { profileId } = event;
  const { OPENID } = cloud.getWXContext();
  
  if (!profileId) {
    return { success: false, message: '档案ID不能为空' };
  }
  
  try {
    // 先查询档案，确认权限
    const profile = await db.collection(COLLECTIONS.PROFILES).doc(profileId).get();
    
    if (!profile.data) {
      return { success: false, message: '档案不存在' };
    }
    
    // 检查是否是该用户的档案
    if (profile.data._openid !== OPENID) {
      return { success: false, message: '无权删除此档案' };
    }
    
    // 逻辑删除：更新 isDeleted 字段和 deleteTime
    await db.collection(COLLECTIONS.PROFILES).doc(profileId).update({
      data: {
        isDeleted: true,
        deleteTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    });
    
    // 从用户的档案列表中移除
    const userRes = await db.collection(COLLECTIONS.USERS)
      .where({ _openid: OPENID })
      .get();
    
    if (userRes.data.length > 0) {
      const userId = userRes.data[0]._id;
      const profileIds = userRes.data[0].profileIds || [];
      const newProfileIds = profileIds.filter(id => id !== profileId);
      
      await db.collection(COLLECTIONS.USERS).doc(userId).update({
        data: {
          profileIds: newProfileIds,
          updateTime: db.serverDate()
        }
      });
    }
    
    console.log('档案逻辑删除成功:', profileId);
    
    return {
      success: true,
      message: '删除成功'
    };
    
  } catch (err) {
    console.error('删除档案失败:', err);
    return {
      success: false,
      message: err.message
    };
  }
};
