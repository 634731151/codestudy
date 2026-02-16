// 删除会话云函数
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

// 数据库集合名称
const COLLECTIONS = {
  CONVERSATIONS: 'conversations'
};

exports.main = async (event, context) => {
  try {
    const { conversationId, userId } = event;

    // 验证参数
    if (!conversationId || !userId) {
      return {
        success: false,
        message: '缺少必要参数'
      };
    }

    // 软删除会话记录（只标记当前用户的删除状态）
    await db.collection(COLLECTIONS.CONVERSATIONS)
      .doc(conversationId)
      .update({
        data: {
          [`deletedBy.${userId}`]: true,
          deletedAt: new Date()
        }
      });

    return {
      success: true,
      message: '删除会话成功'
    };
  } catch (error) {
    console.error('删除会话失败:', error);
    return {
      success: false,
      message: '删除会话失败',
      error: error.message
    };
  }
};