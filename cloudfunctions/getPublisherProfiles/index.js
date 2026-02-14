// 云函数：获取发布者的所有公开档案
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const { publisherOpenId } = event;

    if (!publisherOpenId) {
      return {
        success: false,
        message: '发布者OpenId不能为空'
      };
    }

    // 查询发布者的所有公开档案
    const result = await db.collection('profiles')
      .where({
        _openid: publisherOpenId,
        status: _.eq(1) // 1表示公开
      })
      .orderBy('createdAt', 'desc') // 按创建时间倒序排序
      .get();

    return {
      success: true,
      profiles: result.data
    };
  } catch (error) {
    console.error('获取发布者档案失败:', error);
    return {
      success: false,
      message: '获取发布者档案失败',
      error: error.message
    };
  }
};
