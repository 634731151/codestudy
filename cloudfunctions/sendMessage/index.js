// 发送消息云函数
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

// 数据库集合名称
const COLLECTIONS = {
  MESSAGES: 'messages',
  CONVERSATIONS: 'conversations'
};

exports.main = async (event, context) => {
  try {
    const { senderId, receiverId, content, type = 'text' } = event;

    console.log('=== sendMessage 开始执行 ===');
    console.log('senderId:', senderId);
    console.log('receiverId:', receiverId);
    console.log('content:', content);
    console.log('type:', type);

    // 验证参数
    if (!senderId || !receiverId || !content) {
      console.log('缺少必要参数');
      return {
        success: false,
        message: '缺少必要参数'
      };
    }

    // 创建消息记录
    const message = {
      _id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      senderId,
      receiverId,
      content,
      type,
      status: 'unread', // unread, read
      createdAt: new Date(),
      updatedAt: new Date()
    };

    console.log('创建的消息:', JSON.stringify(message));

    // 存储消息
    try {
      console.log('开始存储消息到messages集合');
      const addResult = await db.collection(COLLECTIONS.MESSAGES).add({
        data: message
      });
      console.log('消息存储成功:', JSON.stringify(addResult));
    } catch (messageError) {
      console.error('存储消息失败:', messageError);
      // 继续执行，不影响会话更新
    }

    // 更新或创建会话
    const conversationId = [senderId, receiverId].sort().join('_');
    console.log('会话ID:', conversationId);
    
    const conversation = {
      _id: conversationId,
      participants: [senderId, receiverId],
      lastMessage: {
        content,
        type,
        senderId,
        createdAt: new Date()
      },
      updatedAt: new Date()
    };

    console.log('会话数据:', JSON.stringify(conversation));

    // 检查会话是否存在并更新或创建
    try {
      console.log('检查会话是否存在');
      const existingConversation = await db.collection(COLLECTIONS.CONVERSATIONS)
        .where({ _id: conversationId })
        .get();

      console.log('会话查询结果:', JSON.stringify(existingConversation));

      if (existingConversation.data.length > 0) {
        // 更新现有会话，清除删除标记
        console.log('会话已存在，更新会话并清除删除标记');
        console.log('更新前的完整会话:', JSON.stringify(existingConversation.data[0]));
        console.log('更新前的deletedBy:', JSON.stringify(existingConversation.data[0].deletedBy));
        
        // 构建更新数据
        const updateData = {
          lastMessage: conversation.lastMessage,
          updatedAt: conversation.updatedAt,
          deletedBy: _.remove() // 使用remove操作符清空deletedBy字段
        };
        
        console.log('准备更新的数据:', JSON.stringify(updateData));
        
        const updateResult = await db.collection(COLLECTIONS.CONVERSATIONS)
          .doc(conversationId)
          .update({
            data: updateData
          });
        
        console.log('会话更新成功:', JSON.stringify(updateResult));
        
        // 验证更新结果
        try {
          console.log('开始验证更新结果，查询会话ID:', conversationId);
          const updatedConversation = await db.collection(COLLECTIONS.CONVERSATIONS)
            .doc(conversationId)
            .get();
          
          console.log('验证查询结果:', JSON.stringify(updatedConversation));
          
          if (updatedConversation.data) {
            console.log('更新后的完整会话:', JSON.stringify(updatedConversation.data));
            console.log('更新后的deletedBy:', JSON.stringify(updatedConversation.data.deletedBy));
          } else if (updatedConversation.data && updatedConversation.data.length > 0) {
            console.log('更新后的完整会话:', JSON.stringify(updatedConversation.data[0]));
            console.log('更新后的deletedBy:', JSON.stringify(updatedConversation.data[0].deletedBy));
          } else {
            console.log('更新后查询会话失败，可能是文档不存在');
          }
        } catch (verifyError) {
          console.error('验证更新结果失败:', verifyError);
          // 继续执行，不影响整个云函数的返回
        }
      } else {
        // 创建新会话
        console.log('会话不存在，创建新会话');
        // 确保新会话包含deletedBy字段
        const newConversation = {
          ...conversation,
          deletedBy: {}
        };
        const addResult = await db.collection(COLLECTIONS.CONVERSATIONS).add({
          data: newConversation
        });
        console.log('会话创建成功:', JSON.stringify(addResult));
      }
    } catch (conversationError) {
      console.error('更新会话失败:', conversationError);
      // 继续执行，返回消息发送成功
    }

    console.log('=== sendMessage 执行完成 ===');
    return {
      success: true,
      message: '消息发送成功',
      data: message
    };
  } catch (error) {
    console.error('=== sendMessage 执行失败 ===');
    console.error('错误信息:', error);
    return {
      success: false,
      message: '发送消息失败',
      error: error.message
    };
  }
};
