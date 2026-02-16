// 更新消息状态云函数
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
    const { messageIds, status } = event;

    console.log('=== updateMessageStatus 开始执行 ===');
    console.log('messageIds:', messageIds);
    console.log('status:', status);

    // 验证参数
    if (!messageIds || !status || !Array.isArray(messageIds)) {
      console.log('缺少必要参数');
      return {
        success: false,
        message: '缺少必要参数'
      };
    }

    // 验证状态值
    if (status !== 'read' && status !== 'unread') {
      console.log('状态值无效');
      return {
        success: false,
        message: '状态值无效，只能是 read 或 unread'
      };
    }

    if (messageIds.length === 0) {
      console.log('消息ID列表为空');
      return {
        success: true,
        message: '没有需要更新的消息',
        data: {
          updatedCount: 0
        }
      };
    }

    // 更新消息状态
    try {
      console.log('开始更新消息状态');
      const updateResult = await db.collection(COLLECTIONS.MESSAGES)
        .where({
          _id: _.in(messageIds)
        })
        .update({
          data: {
            status: status,
            updatedAt: new Date()
          }
        });

      console.log('消息状态更新成功:', JSON.stringify(updateResult));

      return {
        success: true,
        message: '消息状态更新成功',
        data: {
          updatedCount: updateResult.stats.updated
        }
      };

    } catch (updateError) {
      console.error('更新消息状态失败:', updateError);
      
      // 如果消息不存在，返回成功但更新数量为0
      if (updateError.message.includes('DATABASE_COLLECTION_NOT_EXIST') || 
          updateError.message.includes('DATABASE_DOC_NOT_EXIST')) {
        return {
          success: true,
          message: '消息不存在',
          data: {
            updatedCount: 0
          }
        };
      }
      
      throw updateError;
    }

  } catch (error) {
    console.error('=== updateMessageStatus 执行失败 ===');
    console.error('错误信息:', error);
    return {
      success: false,
      message: '更新消息状态失败',
      error: error.message
    };
  }
};