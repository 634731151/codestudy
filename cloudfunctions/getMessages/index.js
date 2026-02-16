// 获取消息列表云函数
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
    const { userId, contactId, limit = 20, offset = 0, messageIds = [] } = event;

    // 验证参数
    if (!userId || !contactId) {
      return {
        success: false,
        message: '缺少必要参数'
      };
    }

    // 构建查询条件
    let query = db.collection(COLLECTIONS.MESSAGES)
      .where({
        $or: [
          {
            senderId: userId,
            receiverId: contactId
          },
          {
            senderId: contactId,
            receiverId: userId
          }
        ]
      });
    
    // 如果指定了sinceTime，添加时间过滤条件
    if (event.sinceTime) {
      query = query.where({
        createdAt: _.gt(new Date(event.sinceTime))
      });
    }
    
    // 尝试查询两个用户之间的消息
    let result;
    try {
      result = await query
        .orderBy('createdAt', 'desc')
        .skip(offset)
        .limit(limit)
        .get();
    } catch (collectionError) {
      // 如果集合不存在，返回空数组
      if (collectionError.message.includes('DATABASE_COLLECTION_NOT_EXIST')) {
        console.log('集合不存在，返回空消息列表');
        return {
          success: true,
          message: '获取消息列表成功',
          data: {
            messages: [],
            total: 0,
            statusChanges: []
          }
        };
      }
      throw collectionError;
    }
    
    // 处理消息状态变化
    let statusChanges = [];
    if (messageIds && messageIds.length > 0) {
      try {
        const statusResult = await db.collection(COLLECTIONS.MESSAGES)
          .where({
            _id: _.in(messageIds)
          })
          .get();
        
        statusChanges = statusResult.data;
      } catch (error) {
        console.error('查询消息状态变化失败:', error);
        // 继续执行，不影响返回结果
      }
    }

    // 反转消息顺序，使最早的消息在前
    const messages = result.data.reverse();

    // 更新消息状态为已读（只更新接收者是当前用户且状态为未读的消息）
    if (messages.length > 0) {
      const messageIds = messages
        .filter(msg => msg.receiverId === userId && msg.status === 'unread')
        .map(msg => msg._id);

      if (messageIds.length > 0) {
        try {
          await db.collection(COLLECTIONS.MESSAGES)
            .where({
              _id: _.in(messageIds)
            })
            .update({
              data: {
                status: 'read',
                updatedAt: new Date()
              }
            });
          console.log(`已将 ${messageIds.length} 条消息标记为已读`);
        } catch (updateError) {
          console.error('更新消息状态失败:', updateError);
          // 继续执行，不影响返回结果
        }
      }
    }

    return {
      success: true,
      message: '获取消息列表成功',
      data: {
        messages,
        total: result.data.length,
        statusChanges
      }
    };
  } catch (error) {
    console.error('获取消息列表失败:', error);
    return {
      success: false,
      message: '获取消息列表失败',
      error: error.message
    };
  }
};
