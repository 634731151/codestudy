// 私信页面
Page({
  data: {
    // 消息列表数据
    messageList: [],
    isLoading: false,
    // 轮询相关
    pollingTimer: null,
    pollingInterval: 30000 // 30秒轮询一次
  },
  
  // 页面加载
  onLoad() {
    console.log('私信页面加载');
    // 注册更新方法，供聊天页面调用
    const app = getApp();
    app.updateMessageList = () => {
      console.log('收到聊天页面通知，刷新会话列表');
      this.loadConversations();
    };
    this.loadConversations();
  },
  
  // 页面显示时刷新
  onShow() {
    console.log('私信页面显示');
    this.loadConversations();
    this.startPolling();
  },
  
  // 页面隐藏时停止轮询
  onHide() {
    console.log('私信页面隐藏');
    this.stopPolling();
  },
  
  // 页面卸载时停止轮询
  onUnload() {
    console.log('私信页面卸载');
    // 取消注册更新方法
    const app = getApp();
    delete app.updateMessageList;
    this.stopPolling();
  },
  
  // 启动轮询
  startPolling() {
    console.log('启动轮询');
    
    // 先停止现有轮询
    this.stopPolling();
    
    // 启动新轮询
    this.data.pollingTimer = setInterval(() => {
      console.log('执行轮询，检查会话列表更新');
      this.loadConversations();
    }, this.data.pollingInterval);
  },
  
  // 停止轮询
  stopPolling() {
    console.log('停止轮询');
    
    if (this.data.pollingTimer) {
      clearInterval(this.data.pollingTimer);
      this.data.pollingTimer = null;
    }
  },
  
  // 加载会话列表
  loadConversations() {
    const userId = wx.getStorageSync('openid');
    console.log('=== loadConversations 开始执行 ===');
    console.log('当前用户openid:', userId);
    
    if (!userId) {
      console.log('用户未登录');
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }
    
    // 检查本地缓存
    const cacheKey = `conversations_${userId}`;
    const cachedData = wx.getStorageSync(cacheKey);
    const now = Date.now();
    const cacheExpiry = 5 * 60 * 1000; // 5分钟缓存过期
    
    // 如果缓存存在且未过期，使用缓存数据
    if (cachedData && cachedData.timestamp && (now - cachedData.timestamp < cacheExpiry)) {
      console.log('使用本地缓存的会话列表');
      this.setData({ 
        messageList: cachedData.conversations,
        isLoading: false 
      });
      
      // 后台更新最新数据
      this.updateConversationsFromServer(userId, cacheKey);
      return;
    }
    
    this.setData({ isLoading: true });
    
    // 调用云函数获取会话列表
    console.log('开始调用getConversations云函数');
    wx.cloud.callFunction({
      name: 'getConversations',
      data: {
        userId: userId
      }
    }).then(res => {
      console.log('=== getConversations云函数返回 ===');
      console.log('返回结果:', JSON.stringify(res));
      
      this.setData({ isLoading: false });
      
      if (res.result && res.result.success) {
        const data = res.result.data || {};
        const conversations = data.conversations || [];
        console.log('获取到的会话列表:', JSON.stringify(conversations));
        console.log('会话数量:', conversations.length);
        console.log('总未读消息数:', data.totalUnreadCount || 0);

        // 更新未读消息计数
        const app = getApp();
        if (app.updateTabBarBadge) {
          app.updateTabBarBadge(data.totalUnreadCount || 0);
        }
        
        // 直接使用云函数返回的URL（已经转换为临时下载URL）
        const formattedConversations = conversations.map(conv => {
          console.log('格式化会话:', JSON.stringify(conv));
          
          // 格式化时间
          const date = new Date(conv.lastTime);
          const now = new Date();
          const diffTime = now - date;
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
          
          let lastTime = '';
          if (diffDays === 0) {
            // 今天
            lastTime = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          } else if (diffDays === 1) {
            // 昨天
            lastTime = '昨天';
          } else if (diffDays < 7) {
            // 一周内
            lastTime = `${diffDays}天前`;
          } else {
            // 一周以上
            lastTime = `${date.getMonth() + 1}/${date.getDate()}`;
          }
          
          const formattedConv = {
            id: conv.userId,
            name: conv.userName || '未知用户',
            avatar: conv.userAvatar || 'https://via.placeholder.com/100',
            lastMessage: conv.lastMessage.content,
            lastTime: lastTime,
            unreadCount: conv.unreadCount
          };
          
          console.log('格式化后的会话:', JSON.stringify(formattedConv));
          console.log('会话头像URL:', formattedConv.avatar);
          console.log('是否使用默认头像:', formattedConv.avatar === 'https://via.placeholder.com/100');
          return formattedConv;
        });
        
        console.log('所有会话格式化完成，共', formattedConversations.length, '个');
        console.log('设置messageList数据');
        this.setData({ messageList: formattedConversations });
        console.log('messageList设置完成');
        
        // 更新本地缓存
        wx.setStorageSync(cacheKey, {
          conversations: formattedConversations,
          timestamp: now
        });
        console.log('会话列表已缓存到本地');
      } else {
        console.error('获取会话列表失败:', res.result);
        wx.showToast({
          title: res.result.message || '获取消息列表失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      console.error('=== 调用云函数失败 ===');
      console.error('错误信息:', err);
      this.setData({ isLoading: false });
      wx.showToast({
        title: '获取消息列表失败',
        icon: 'none'
      });
    });
  },
  
  // 后台更新会话列表
  updateConversationsFromServer(userId, cacheKey) {
    console.log('后台更新会话列表');
    
    // 调用云函数获取最新会话列表
    wx.cloud.callFunction({
      name: 'getConversations',
      data: {
        userId: userId
      }
    }).then(res => {
      if (res.result && res.result.success) {
        const data = res.result.data || {};
        const conversations = data.conversations || [];
        
        // 格式化会话数据
        const formattedConversations = conversations.map(conv => {
          // 格式化时间
          const date = new Date(conv.lastTime);
          const now = new Date();
          const diffTime = now - date;
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
          
          let lastTime = '';
          if (diffDays === 0) {
            lastTime = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          } else if (diffDays === 1) {
            lastTime = '昨天';
          } else if (diffDays < 7) {
            lastTime = `${diffDays}天前`;
          } else {
            lastTime = `${date.getMonth() + 1}/${date.getDate()}`;
          }
          
          return {
            id: conv.userId,
            name: conv.userName || '未知用户',
            avatar: conv.userAvatar || 'https://via.placeholder.com/100',
            lastMessage: conv.lastMessage.content,
            lastTime: lastTime,
            unreadCount: conv.unreadCount
          };
        });

        // 更新未读消息计数
        const app = getApp();
        if (app.updateTabBarBadge) {
          app.updateTabBarBadge(data.totalUnreadCount || 0);
        }
        
        // 检查是否有更新
        const currentConversations = this.data.messageList;
        const hasChanges = JSON.stringify(formattedConversations) !== JSON.stringify(currentConversations);
        
        if (hasChanges) {
          console.log('会话列表有更新，刷新界面');
          this.setData({ messageList: formattedConversations });
          
          // 更新本地缓存
          wx.setStorageSync(cacheKey, {
            conversations: formattedConversations,
            timestamp: Date.now()
          });
        }
      }
    }).catch(err => {
      console.error('后台更新会话列表失败:', err);
    });
  },
  
  // 进入聊天页面
  enterChat(e) {
    const userId = e.currentTarget.dataset.id;
    const userName = e.currentTarget.dataset.name;
    const userAvatar = e.currentTarget.dataset.avatar;
    wx.navigateTo({
      url: `/pages/chat-room/chat-room?contactId=${userId}&contactName=${userName}&contactAvatar=${encodeURIComponent(userAvatar || 'https://img.icons8.com/color/100/000000/user.png')}`
    });
  },
  
  // 长按消息项
  longPressMessage(e) {
    const userId = e.currentTarget.dataset.id;
    wx.showActionSheet({
      itemList: ['标记已读', '删除聊天'],
      success: (res) => {
        if (res.tapIndex === 0) {
          // 标记已读
          this.markAsRead(userId);
        } else if (res.tapIndex === 1) {
          // 删除聊天
          this.deleteChat(userId);
        }
      }
    });
  },
  
  // 标记已读
  markAsRead(userId) {
    console.log('标记已读:', userId);
    const currentUserId = wx.getStorageSync('openid');
    
    // 调用云函数标记对话为已读
    wx.cloud.callFunction({
      name: 'markConversationAsRead',
      data: {
        userId: currentUserId,
        contactId: userId
      }
    }).then(res => {
      console.log('标记已读云函数返回:', res);
      if (res.result && res.result.success) {
        wx.showToast({
          title: '标记已读成功',
          icon: 'success'
        });
        
        // 重新加载会话列表
        this.loadConversations();
        
        // 更新未读消息计数
        const app = getApp();
        if (app.updateUnreadCount) {
          app.updateUnreadCount();
        }
      } else {
        wx.showToast({
          title: res.result.message || '标记已读失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      console.error('标记已读失败:', err);
      wx.showToast({
        title: '标记已读失败',
        icon: 'none'
      });
    });
  },
  
  // 删除聊天
  deleteChat(userId) {
    const currentUserId = wx.getStorageSync('openid');
    const conversationId = [currentUserId, userId].sort().join('_');
    
    // 显示删除确认对话框
    wx.showModal({
      title: '删除聊天',
      content: '确定要删除此聊天吗？',
      success: (res) => {
        if (res.confirm) {
          // 用户确认删除
          wx.showLoading({
            title: '删除中...'
          });
          
          // 调用云函数删除会话
          wx.cloud.callFunction({
            name: 'deleteConversation',
            data: {
              conversationId: conversationId,
              userId: currentUserId
            }
          }).then(res => {
            wx.hideLoading();
            
            if (res.result && res.result.success) {
              wx.showToast({
                title: '删除聊天成功',
                icon: 'success'
              });
              // 重新加载会话列表
              this.loadConversations();
            } else {
              wx.showToast({
                title: res.result.message || '删除聊天失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            wx.hideLoading();
            console.error('删除聊天失败:', err);
            wx.showToast({
              title: '删除聊天失败',
              icon: 'none'
            });
          });
        }
      }
    });
  },
  
  // 头像加载失败时的处理
  onAvatarError(e) {
    const index = e.currentTarget.dataset.index;
    const messageList = this.data.messageList;
    // 替换为默认头像
    messageList[index].avatar = 'https://img.icons8.com/color/100/000000/user.png';
    this.setData({
      messageList: messageList
    });
  }
});