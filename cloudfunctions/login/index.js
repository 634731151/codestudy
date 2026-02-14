// cloudfunctions/login/index.js
const cloud = require('wx-server-sdk');

// 初始化云开发环境
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    console.log('云函数被调用，参数:', event);
    
    const { userInfo } = event;
    
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    console.log('获取到openid:', openid);
    
    const userResult = await db.collection('users').where({ _openid: openid }).get();
    console.log('用户查询结果:', userResult);
    
    if (userResult.data.length === 0) {
      console.log('创建新用户:', userInfo);
      await db.collection('users').add({
        data: {
          _openid: openid,
          nickName: userInfo.nickName,
          avatarUrl: userInfo.avatarUrl,
          profileIds: [],
          createTime: db.serverDate(),
          updateTime: db.serverDate()
        }
      });
    } else {
      console.log('更新用户信息:', userInfo);
      await db.collection('users').where({ _openid: openid }).update({
        data: {
          nickName: userInfo.nickName,
          avatarUrl: userInfo.avatarUrl,
          updateTime: db.serverDate()
        }
      });
    }
    
    return {
      success: true,
      openid,
      userInfo
    };
  } catch (error) {
    console.error('登录处理失败:', error);
    return {
      success: false,
      error: error.message
    };
  }
};