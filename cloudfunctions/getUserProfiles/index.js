/**
 * 获取用户档案列表云函数
 * 用于获取当前用户创建的所有档案
 * 调用方式：
 *   wx.cloud.callFunction({ name: 'getUserProfiles' })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 数据库集合名称
const COLLECTIONS = {
  PROFILES: 'profiles'
};

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  
  try {
    // 查询该用户的所有未删除档案
    const result = await db.collection(COLLECTIONS.PROFILES)
      .where({
        _openid: OPENID,
        isDeleted: db.command.neq(true)  // 过滤已删除的档案
      })
      .orderBy('createTime', 'desc')
      .get();
    
    console.log('查询到档案数量:', result.data.length);
    
    return {
      success: true,
      profiles: result.data,
      count: result.data.length
    };
    
  } catch (err) {
    console.error('获取档案列表失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};
