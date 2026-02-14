const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const { openid } = event;
  
  if (!openid) {
    return {
      exists: false,
      message: 'openid不能为空'
    };
  }
  
  try {
    const result = await db.collection('users')
      .where({ _openid: openid })
      .get();
    
    return {
      exists: result.data.length > 0,
      user: result.data[0] || null
    };
  } catch (err) {
    console.error('检查用户存在失败:', err);
    return {
      exists: false,
      error: err.message
    };
  }
};
