// 获取会话列表云函数
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

// 数据库集合名称
const COLLECTIONS = {
  CONVERSATIONS: 'conversations',
  MESSAGES: 'messages',
  USERS: 'users'
};

exports.main = async (event, context) => {
  try {
    const { userId } = event;

    console.log('=== getConversations 开始执行 ===');
    console.log('userId:', userId);

    // 验证参数
    if (!userId) {
      console.log('缺少userId参数');
      return {
        success: false,
        message: '缺少必要参数'
      };
    }

    // 尝试查询用户参与的会话
    let result;
    try {
      console.log('开始查询conversations集合');
      console.log('查询条件: participants字段包含userId:', userId);
      
      // 先查询所有会话，看看数据库中有什么数据
      const allConversations = await db.collection(COLLECTIONS.CONVERSATIONS)
        .get();
      console.log('数据库中所有会话:', JSON.stringify(allConversations));
      
      result = await db.collection(COLLECTIONS.CONVERSATIONS)
        .where({
          participants: userId,
          [`deletedBy.${userId}`]: _.neq(true) // 过滤当前用户标记为已删除的会话
        })
        .orderBy('updatedAt', 'desc')
        .get();
        
      console.log('查询结果:', JSON.stringify(result));
      console.log('查询到的会话数量:', result.data.length);
      
      // 如果查询结果为空，尝试使用另一种查询方式
      if (result.data.length === 0) {
        console.log('使用第一种查询方式未找到会话，尝试使用_.in()方式');
        result = await db.collection(COLLECTIONS.CONVERSATIONS)
          .where({
            participants: _.in([userId]),
            [`deletedBy.${userId}`]: _.neq(true) // 过滤当前用户标记为已删除的会话
          })
          .orderBy('updatedAt', 'desc')
          .get();
        console.log('使用_.in()方式查询结果:', JSON.stringify(result));
        console.log('查询到的会话数量:', result.data.length);
      }
    } catch (collectionError) {
      console.error('查询conversations集合失败:', collectionError);
      // 如果集合不存在，返回空数组
      if (collectionError.message.includes('DATABASE_COLLECTION_NOT_EXIST')) {
        console.log('集合不存在，返回空会话列表');
        return {
          success: true,
          message: '获取会话列表成功',
          data: []
        };
      }
      throw collectionError;
    }

    // 处理会话列表，计算未读消息数
    const conversations = [];
    console.log('开始处理会话列表，共', result.data.length, '个会话');
    
    for (let i = 0; i < result.data.length; i++) {
      const conv = result.data[i];
      console.log(`处理第 ${i + 1} 个会话:`, JSON.stringify(conv));
      
      // 找到对方的ID
      const otherId = conv.participants.find(id => id !== userId);
      console.log('对方ID:', otherId);
      
      if (!otherId) {
        console.log('未找到对方ID，跳过该会话');
        continue;
      }

      // 查询未读消息数
      let unreadCount = 0;
      try {
        console.log('查询未读消息数，senderId:', otherId, ', receiverId:', userId);
        const unreadResult = await db.collection(COLLECTIONS.MESSAGES)
          .where({
            senderId: otherId,
            receiverId: userId,
            status: 'unread'
          })
          .count();
        unreadCount = unreadResult.total;
        console.log('未读消息数:', unreadCount);
      } catch (messageError) {
        console.error('查询未读消息数失败:', messageError);
        // 继续执行，未读消息数设为0
      }

      // 查询对方用户信息
      let userName = '未知用户';
      let userAvatar = 'https://via.placeholder.com/100';
      try {
        console.log('=== 查询用户信息开始 ===');
        console.log('查询用户信息，openid:', otherId);
        const userResult = await db.collection(COLLECTIONS.USERS)
          .where({ _openid: otherId })
          .field({ nickName: true, avatarUrl: true })
          .get();
        
        console.log('用户查询结果 - 完整:', JSON.stringify(userResult));
        console.log('用户查询结果 - 数据长度:', userResult.data ? userResult.data.length : 0);
        
        if (userResult.data && userResult.data.length > 0) {
          const user = userResult.data[0];
          console.log('用户数据 - 完整:', JSON.stringify(user));
          userName = user.nickName || '未知用户';
          userAvatar = user.avatarUrl || 'https://via.placeholder.com/100';
          console.log('用户信息 - 昵称:', userName, ', 头像:', userAvatar);
          console.log('头像是否存在:', !!user.avatarUrl);
        } else {
          console.log('未找到用户信息');
        }
        console.log('=== 查询用户信息结束 ===');
      } catch (userError) {
        console.error('查询用户信息失败:', userError);
        // 继续执行，使用默认值
      }

      // 格式化会话数据
      const conversation = {
        id: conv._id,
        userId: otherId,
        userName: userName,
        userAvatar: userAvatar,
        lastMessage: conv.lastMessage,
        lastTime: conv.updatedAt,
        unreadCount: unreadCount
      };
      
      console.log('会话数据包含头像:', conversation.userAvatar ? '是' : '否');
      console.log('头像URL:', conversation.userAvatar);

      console.log('格式化后的会话数据:', JSON.stringify(conversation));
      conversations.push(conversation);
    }

    console.log('=== getConversations 执行完成 ===');
    console.log('返回的会话数量:', conversations.length);
    
    // 获取所有云存储头像的临时下载URL
    const cloudUrls = [];
    conversations.forEach(conv => {
      if (conv.userAvatar && conv.userAvatar.startsWith('cloud://')) {
        cloudUrls.push(conv.userAvatar);
      }
    });
    
    console.log('需要转换的云存储URL数量:', cloudUrls.length);
    
    if (cloudUrls.length > 0) {
      try {
        console.log('开始获取临时下载URL...');
        const tempFileResult = await cloud.getTempFileURL({
          fileList: cloudUrls
        });
        
        console.log('获取临时下载URL结果:', JSON.stringify(tempFileResult));
        
        if (tempFileResult.fileList && tempFileResult.fileList.length > 0) {
          const tempFileMap = {};
          tempFileResult.fileList.forEach(file => {
            if (file.status === 0) {
              tempFileMap[file.fileID] = file.tempFileURL;
            }
          });
          
          console.log('临时下载URL映射:', JSON.stringify(tempFileMap));
          
          // 替换云存储URL为临时URL
          conversations.forEach(conv => {
            if (conv.userAvatar && conv.userAvatar.startsWith('cloud://')) {
              const tempUrl = tempFileMap[conv.userAvatar];
              if (tempUrl) {
                console.log('替换头像URL:', conv.userAvatar, '->', tempUrl);
                conv.userAvatar = tempUrl;
              }
            }
          });
        }
      } catch (tempFileError) {
        console.error('获取临时下载URL失败:', tempFileError);
        // 继续执行，使用原始URL
      }
    }
    
    // 计算总未读消息数
    let totalUnreadCount = 0;
    conversations.forEach(conv => {
      totalUnreadCount += conv.unreadCount || 0;
    });
    console.log('总未读消息数:', totalUnreadCount);
    
    return {
      success: true,
      message: '获取会话列表成功',
      data: {
        conversations: conversations,
        totalUnreadCount: totalUnreadCount
      }
    };
  } catch (error) {
    console.error('=== getConversations 执行失败 ===');
    console.error('错误信息:', error);
    return {
      success: false,
      message: '获取会话列表失败',
      error: error.message
    };
  }
};
