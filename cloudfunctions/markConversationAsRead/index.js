// 标记对话为已读云函数
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

// 数据库集合名称
const COLLECTIONS = {
  MESSAGES: 'messages'
};

exports.main = async (event, context) => {
  try {
    const { userId, contactId } = event;

    console.log('=== markConversationAsRead 开始执行 ===');
    console.log('userId:', userId);
    console.log('contactId:', contactId);

    // 验证参数
    if (!userId || !contactId) {
      console.log('缺少必要参数');
      return {
        success: false,
        message: '缺少必要参数'
      };
    }

    // 更新该对话的所有未读消息为已读
    let updateResult;
    try {
      console.log('开始更新对话的未读消息为已读');
      updateResult = await db.collection(COLLECTIONS.MESSAGES)
        .where({
          senderId: contactId,
          receiverId: userId,
          status: 'unread'
        })
        .update({
          data: {
            status: 'read',
            updatedAt: new Date()
          }
        });
      
      console.log('消息状态更新结果:', JSON.stringify(updateResult));
      console.log('更新的消息数量:', updateResult.stats ? updateResult.stats.updated : 0);
    } catch (updateError) {
      console.error('更新消息状态失败:', updateError);
      return {
        success: false,
        message: '更新消息状态失败',
        error: updateError.message
      };
    }

    console.log('=== markConversationAsRead 执行完成 ===');
    return {
      success: true,
      message: '标记对话为已读成功',
      data: {
        updatedCount: updateResult.stats ? updateResult.stats.updated : 0
      }
    };
  } catch (error) {
    console.error('=== markConversationAsRead 执行失败 ===');
    console.error('错误信息:', error);
    return {
      success: false,
      message: '标记对话为已读失败',
      error: error.message
    };
  }
};