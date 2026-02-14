// 私信页面
Page({
  data: {
    // 消息列表数据
    messageList: [],
    isLoading: false
  },
  
  // 页面加载
  onLoad() {
    console.log('私信页面加载');
    this.loadConversations();
  },
  
  // 页面显示时刷新
  onShow() {
    this.loadConversations();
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
        const conversations = res.result.data || [];
        console.log('获取到的会话列表:', JSON.stringify(conversations));
        console.log('会话数量:', conversations.length);
        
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
  
  // 搜索聊天
  onSearch() {
    wx.navigateTo({
      url: '/pages/search/search?type=message'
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
    // 这里可以添加标记已读的云函数调用
    wx.showToast({
      title: '标记已读成功',
      icon: 'success'
    });
  },
  
  // 删除聊天
  deleteChat(userId) {
    console.log('删除聊天:', userId);
    // 这里可以添加删除聊天的云函数调用
    wx.showToast({
      title: '删除聊天成功',
      icon: 'success'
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