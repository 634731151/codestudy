// 聊天页面
const app = getApp();

Page({
  data: {
    // 联系人信息
    contactId: '',
    contactName: '',
    contactAvatar: '',
    // 我的信息
    myOpenId: '',
    myAvatar: '',
    // 消息列表
    messages: [],
    // 输入框内容
    inputValue: '',
    // 加载状态
    isLoading: false,
    // 显示系统消息
    showSystemMessage: true,
    // 最后一条消息ID
    lastMessageId: '',
    // 智能轮询相关
    pollingTimer: null,
    pollingInterval: 5000, // 5秒基础间隔
    lastCheckTime: 0,
    isPollingActive: false
  },

  onLoad(options) {
    console.log('聊天页面加载参数:', options);
    
    // 获取传递的参数
    const { contactId, contactName, contactAvatar, sendGreeting } = options;
    
    // 解码 URL 编码的头像参数
    let decodedContactAvatar = contactAvatar;
    if (contactAvatar) {
      try {
        decodedContactAvatar = decodeURIComponent(contactAvatar);
      } catch (e) {
        console.error('解码contactAvatar失败:', e);
      }
    }
    
    // 获取我的OpenId
    const myOpenId = wx.getStorageSync('openid') || '';
    const userInfo = wx.getStorageSync('userInfo') || {};
    let myAvatar = userInfo.avatarUrl || 'https://img.icons8.com/color/100/000000/user.png';
    
    // 清理 myAvatar 中的反引号
    if (typeof myAvatar === 'string') {
      myAvatar = myAvatar.replace(/`/g, '');
    }
    
    // 设置页面标题
    wx.setNavigationBarTitle({
      title: contactName || '聊天'
    });
    
    // 设置初始数据
    this.setData({
      contactId: contactId,
      contactName: contactName || '未知',
      contactAvatar: decodedContactAvatar || 'https://img.icons8.com/color/100/000000/user.png',
      myOpenId: myOpenId,
      myAvatar: myAvatar
    });
    
    // 转换云存储URL为临时下载URL
    this.convertCloudUrls().then(() => {
      // 强制更新头像
      this.setData({
        contactAvatar: this.data.contactAvatar,
        myAvatar: this.data.myAvatar
      });
    });
    
    // 加载历史消息
    this.loadMessages();
    
    // 启动智能轮询（替代实时监听）
    this.startSmartPolling();
    
    // 如果需要发送打招呼消息
    if (sendGreeting) {
      this.sendGreetingMessage();
    }
  },

  // 页面卸载时停止轮询
  onUnload() {
    console.log('页面卸载，停止智能轮询');
    this.stopSmartPolling();

    // 更新未读消息计数
    const app = getApp();
    if (app.updateUnreadCount) {
      console.log('更新未读消息计数');
      app.updateUnreadCount();
    }
  },
  
  // 页面隐藏时暂停轮询
  onHide() {
    console.log('页面隐藏，暂停轮询');
    this.stopSmartPolling();
  },
  
  // 页面显示时恢复轮询
  onShow() {
    console.log('页面显示，恢复轮询');
    if (this.data.isPollingActive) {
      this.startSmartPolling();
    }
  },
  
  // 页面初次渲染完成
  onReady() {
    console.log('页面onReady，检查是否需要滚动');
    
    // 延迟检查，确保所有数据都已加载完成
    setTimeout(() => {
      console.log('onReady中检查滚动状态');
      console.log('当前messages长度:', this.data.messages.length);
      
      // 如果已经有消息，确保直接定位到最新位置
      if (this.data.messages.length > 0) {
        console.log('直接定位到最新消息');
        this.directScrollToLatest();
      } else {
        console.log('没有消息，等待消息加载完成');
      }
    }, 300);
  },

  // 启动智能轮询（替代实时监听）
  startSmartPolling() {
    console.log('启动智能轮询');
    
    if (this.data.pollingTimer) {
      clearTimeout(this.data.pollingTimer);
    }
    
    this.setData({
      isPollingActive: true,
      lastCheckTime: Date.now()
    });
    
    this.executePolling();
  },
  
  // 停止智能轮询
  stopSmartPolling() {
    console.log('停止智能轮询');
    
    if (this.data.pollingTimer) {
      clearTimeout(this.data.pollingTimer);
      this.data.pollingTimer = null;
    }
    
    this.setData({
      isPollingActive: false
    });
  },
  
  // 执行轮询检查
  async executePolling() {
    if (!this.data.isPollingActive) return;
    
    try {
      console.log('执行轮询检查，上次检查时间:', new Date(this.data.lastCheckTime));
      
      // 调用云函数检查新消息
      const newMessages = await this.checkNewMessages(this.data.lastCheckTime);
      
      if (newMessages.length > 0) {
        console.log('发现新消息:', newMessages.length);
        this.handleNewMessages(newMessages);
        
        // 有新消息时缩短轮询间隔
        this.adjustPollingInterval(true);
      } else {
        console.log('没有新消息');
        // 无新消息时延长轮询间隔
        this.adjustPollingInterval(false);
      }
      
      // 更新最后检查时间
      this.setData({
        lastCheckTime: Date.now()
      });
      
    } catch (error) {
      console.error('轮询检查失败:', error);
      // 错误时延长轮询间隔
      this.adjustPollingInterval(false, true);
    }
    
    // 安排下一次轮询
    this.scheduleNextPolling();
  },
  
  // 检查新消息
  async checkNewMessages(sinceTime) {
    // 收集本地消息的ID，用于查询状态变化
    const messageIds = this.data.messages.map(msg => msg.id);
    
    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'getMessages',
        data: {
          userId: this.data.myOpenId,
          contactId: this.data.contactId,
          limit: 20,
          offset: 0,
          sinceTime: sinceTime, // 只检查指定时间之后的消息
          messageIds: messageIds // 传入本地消息ID，用于查询状态变化
        }
      }).then(res => {
        if (res.result && res.result.success) {
          const messages = res.result.data.messages || [];
          const statusChanges = res.result.data.statusChanges || [];
          
          // 过滤出真正的新消息（创建时间在sinceTime之后）
          const newMessages = messages.filter(msg => {
            const msgTime = new Date(msg.createdAt).getTime();
            return msgTime > sinceTime;
          });
          
          // 处理消息状态变化
          if (statusChanges.length > 0) {
            this.handleMessageStatusChanges(statusChanges);
          }
          
          resolve(newMessages);
        } else {
          reject(new Error(res.result?.message || '获取消息失败'));
        }
      }).catch(reject);
    });
  },
  
  // 处理消息状态变化
  handleMessageStatusChanges(statusChanges) {
    console.log('处理消息状态变化:', statusChanges.length, '条消息');
    
    // 更新本地消息状态
    const updatedMessages = this.data.messages.map(msg => {
      const changedMsg = statusChanges.find(change => change._id === msg.id);
      if (changedMsg && changedMsg.status !== msg.status) {
        console.log('消息状态变化:', msg.content, '从', msg.status, '变为', changedMsg.status);
        return { ...msg, status: changedMsg.status };
      }
      return msg;
    });
    
    // 检查是否有状态变化
    const hasChanges = JSON.stringify(updatedMessages) !== JSON.stringify(this.data.messages);
    
    if (hasChanges) {
      this.setData({ messages: updatedMessages });
      // 更新本地缓存
      this.updateLocalCache(updatedMessages);
    }
  },
  
  // 处理新消息
  handleNewMessages(newMessages) {
    if (newMessages.length === 0) return;
    
    // 过滤掉已经存在的消息（避免重复添加）
    const filteredMessages = newMessages.filter(newMsg => {
      // 检查消息ID是否已存在
      const isExistingById = this.data.messages.some(existingMsg => 
        existingMsg.id === newMsg._id
      );
      
      // 检查是否是刚刚发送的消息（内容、发送者、时间匹配）
      const isJustSent = this.data.messages.some(existingMsg => 
        existingMsg.senderId === newMsg.senderId && 
        existingMsg.content === newMsg.content &&
        Math.abs(new Date(existingMsg.time).getTime() - new Date(newMsg.createdAt).getTime()) < 3000 &&
        existingMsg.status === 'unread'
      );
      
      if (isExistingById || isJustSent) {
        console.log('过滤掉已存在的消息:', newMsg.content, '原因:', isExistingById ? 'ID重复' : '刚发送的消息');
        return false;
      }
      
      return true;
    });
    
    console.log('原始新消息数量:', newMessages.length);
    console.log('过滤后新消息数量:', filteredMessages.length);
    
    // 格式化新消息
    const formattedMessages = filteredMessages.map(msg => {
      const date = new Date(msg.createdAt);
      const time = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      
      // 检查是否需要显示时间分组
      let showTime = false;
      if (this.data.messages.length === 0) {
        showTime = true;
      } else {
        const lastMsg = this.data.messages[this.data.messages.length - 1];
        const lastTime = new Date(lastMsg.time);
        const timeDiff = date - lastTime;
        if (timeDiff > 5 * 60 * 1000) {
          showTime = true;
        }
      }
      
      return {
        id: msg._id,
        senderId: msg.senderId,
        content: msg.content,
        time: time,
        showTime: showTime,
        status: msg.senderId === this.data.myOpenId ? msg.status : '' // 显示已读/未读状态
      };
    });
    
    // 添加到消息列表（如果有新消息）
    if (filteredMessages.length > 0) {
      const updatedMessages = [...this.data.messages, ...formattedMessages];
      this.setData({
        messages: updatedMessages
      });
      
      // 更新本地缓存
      this.updateLocalCache(updatedMessages);
      
      // 直接定位到最新消息
      setTimeout(() => {
        this.directScrollToLatest();
      }, 100);
    }
    
    // 重要：即使没有新消息添加，也要检查回执状态更新
    // 因为可能有已存在的消息需要更新回执状态
    this.updateReadStatus(newMessages);
  },
  
  // 更新已读状态（只有接收者才能更新回执状态）
  async updateReadStatus(newMessages) {
    // 找出当前用户接收的未读消息（只有接收者才能更新回执）
    const receivedUnreadMessages = newMessages.filter(msg => 
      msg.receiverId === this.data.myOpenId && msg.status === 'unread'
    );
    
    if (receivedUnreadMessages.length === 0) {
      console.log('没有需要更新回执状态的消息（当前用户是接收者）');
      return;
    }
    
    console.log('发现需要更新回执状态的消息:', receivedUnreadMessages.length, '条（当前用户是接收者）');
    
    try {
      // 调用云函数更新已读状态
      await wx.cloud.callFunction({
        name: 'updateMessageStatus',
        data: {
          messageIds: receivedUnreadMessages.map(msg => msg._id || msg.id), // 兼容 _id 和 id
          status: 'read'
        }
      });
      console.log(`已将 ${receivedUnreadMessages.length} 条接收的消息更新为已读状态`);
      
      // 更新本地消息状态
      const updatedMessages = this.data.messages.map(msg => {
        const unreadMsg = receivedUnreadMessages.find(unreadMsg => 
          unreadMsg._id === msg.id || unreadMsg.id === msg.id
        );
        if (unreadMsg) {
          console.log('更新消息回执状态:', msg.content, '从未读变为已读（接收者阅读）');
          return { ...msg, status: 'read' };
        }
        return msg;
      });
      
      this.setData({ messages: updatedMessages });
      this.updateLocalCache(updatedMessages);
      
    } catch (error) {
      console.error('更新已读状态失败:', error);
    }
  },
  
  // 调整轮询间隔
  adjustPollingInterval(hasNewMessages, isError = false) {
    let newInterval = this.data.pollingInterval;
    
    if (isError) {
      // 错误时延长间隔
      newInterval = Math.min(newInterval * 2, 30000); // 最大30秒
    } else if (hasNewMessages) {
      // 有新消息时缩短间隔
      newInterval = Math.max(1000, newInterval / 2); // 最小1秒
    } else {
      // 无新消息时延长间隔
      newInterval = Math.min(30000, newInterval * 1.5); // 最大30秒
    }
    
    console.log('调整轮询间隔:', newInterval, 'ms');
    this.setData({
      pollingInterval: newInterval
    });
  },
  
  // 安排下一次轮询
  scheduleNextPolling() {
    if (!this.data.isPollingActive) return;
    
    this.data.pollingTimer = setTimeout(() => {
      this.executePolling();
    }, this.data.pollingInterval);
  },

  // 转换云存储URL为临时下载URL
  async convertCloudUrls() {
    const cloudUrls = [];
    
    // 收集需要转换的云存储URL
    if (this.data.contactAvatar && this.data.contactAvatar.startsWith('cloud://')) {
      cloudUrls.push(this.data.contactAvatar);
    }
    if (this.data.myAvatar && this.data.myAvatar.startsWith('cloud://')) {
      cloudUrls.push(this.data.myAvatar);
    }
    
    if (cloudUrls.length > 0) {
      try {
        const tempFileResult = await wx.cloud.getTempFileURL({
          fileList: cloudUrls
        });
        
        if (tempFileResult.fileList && tempFileResult.fileList.length > 0) {
          const tempFileMap = {};
          tempFileResult.fileList.forEach(file => {
            if (file.status === 0) {
              tempFileMap[file.fileID] = file.tempFileURL;
            }
          });
          
          // 替换云存储URL为临时URL
          const updatedData = {};
          if (this.data.contactAvatar && this.data.contactAvatar.startsWith('cloud://')) {
            const tempUrl = tempFileMap[this.data.contactAvatar];
            if (tempUrl) {
              updatedData.contactAvatar = tempUrl;
            }
          }
          if (this.data.myAvatar && this.data.myAvatar.startsWith('cloud://')) {
            const tempUrl = tempFileMap[this.data.myAvatar];
            if (tempUrl) {
              updatedData.myAvatar = tempUrl;
            }
          }
          
          if (Object.keys(updatedData).length > 0) {
            this.setData(updatedData);
          }
        }
      } catch (error) {
        console.error('转换云存储URL失败:', error);
      }
    }
  },

  // 加载历史消息
  loadMessages() {
    console.log('开始加载历史消息');
    console.log('我的OpenId:', this.data.myOpenId);
    console.log('联系人OpenId:', this.data.contactId);
    
    this.setData({ isLoading: true });
    
    // 先检查本地缓存是否有聊天记录
    const cacheKey = `chat_${this.data.myOpenId}_${this.data.contactId}`;
    const cacheData = wx.getStorageSync(cacheKey);
    const cachedMessages = cacheData && cacheData.messages ? cacheData.messages : [];
    
    // 检查缓存是否过期
    const isExpired = this.isCacheExpired(cacheData);
    
    if (cachedMessages.length > 0 && !isExpired) {
      console.log('使用本地缓存的消息:', cachedMessages.length);
      console.log('缓存消息第一条:', cachedMessages[0]?.content);
      console.log('缓存消息最后一条:', cachedMessages[cachedMessages.length - 1]?.content);
      
      // 使用缓存的消息，并设置lastMessageId
      this.setData({
        messages: cachedMessages,
        lastMessageId: cachedMessages.length > 0 ? cachedMessages[cachedMessages.length - 1].id : '',
        isLoading: false
      });
      
      console.log('消息加载成功，共加载', cachedMessages.length, '条消息');
      console.log('缓存消息第一条:', cachedMessages[0]?.content);
      console.log('缓存消息最后一条:', cachedMessages[cachedMessages.length - 1]?.content);
      console.log('设置的lastMessageId:', cachedMessages.length > 0 ? cachedMessages[cachedMessages.length - 1].id : '空');
      
      // 直接定位到最新消息
      setTimeout(() => {
        console.log('直接定位到最新消息 - 缓存消息');
        this.directScrollToLatest();
      }, 100);
      
      // 立即在后台更新最新的消息（不等待延迟）
      console.log('立即开始后台更新消息');
      this.updateMessagesFromServer();
    } else if (cachedMessages.length > 0 && isExpired) {
      console.log('缓存已过期，直接重新加载服务器消息');
      this.fetchMessagesFromServer();
    } else {
      // 从服务器获取消息
      this.fetchMessagesFromServer();
    }
  },
  
  // 从服务器获取消息
  fetchMessagesFromServer() {
    console.log('从服务器获取消息');
    
    // 调用云函数获取历史消息
    wx.cloud.callFunction({
      name: 'getMessages',
      data: {
        userId: this.data.myOpenId,
        contactId: this.data.contactId,
        limit: 20,
        offset: 0
      }
    }).then(res => {
      console.log('获取消息云函数返回:', res);
      
      if (res.result && res.result.success) {
        const messages = res.result.data.messages || [];
        console.log('获取到的消息:', messages);
        
        // 云函数已经返回了正序的消息（最早的在最前面）
        console.log('服务器返回的消息顺序（最早的在最前面）:', messages);
        
        // 格式化消息时间和状态
        const formattedMessages = messages.map((msg, index) => {
          const date = new Date(msg.createdAt);
          const time = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          
          // 检查是否需要显示时间分组
          let showTime = false;
          if (index === 0) {
            showTime = true;
          } else {
            const prevMsg = messages[index - 1];
            const prevDate = new Date(prevMsg.createdAt);
            const timeDiff = date - prevDate; // 消息是正序的，所以用date - prevDate
            if (timeDiff > 5 * 60 * 1000) { // 5分钟以上显示时间
              showTime = true;
            }
          }
          
          return {
            id: msg._id,
            senderId: msg.senderId,
            content: msg.content,
            time: time,
            showTime: showTime,
            status: msg.senderId === this.data.myOpenId ? msg.status : '' // 显示已读/未读状态
          };
        });
        
        // 直接设置消息列表，并设置lastMessageId
        this.setData({
          messages: formattedMessages,
          lastMessageId: formattedMessages.length > 0 ? formattedMessages[formattedMessages.length - 1].id : '',
          isLoading: false
        });
        
        console.log('消息加载成功，共加载', formattedMessages.length, '条消息');
        console.log('服务器消息第一条:', formattedMessages[0]?.content);
        console.log('服务器消息最后一条:', formattedMessages[formattedMessages.length - 1]?.content);
        console.log('设置的lastMessageId:', formattedMessages.length > 0 ? formattedMessages[formattedMessages.length - 1].id : '空');
        
        // 存储到本地缓存
        const cacheKey = `chat_${this.data.myOpenId}_${this.data.contactId}`;
        wx.setStorageSync(cacheKey, formattedMessages);
        console.log('消息已存储到本地缓存');
        
        // 直接定位到最新消息
        setTimeout(() => {
          console.log('直接定位到最新消息 - 服务器消息');
          this.directScrollToLatest();
        }, 100);
      } else {
        this.setData({ isLoading: false });
        console.error('获取消息失败:', res.result);
        wx.showToast({
          title: res.result.message || '加载消息失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      this.setData({ isLoading: false });
      console.error('加载消息失败:', err);
      wx.showToast({
        title: '加载消息失败',
        icon: 'none'
      });
    });
  },
  
  // 在后台更新最新的消息
  updateMessagesFromServer() {
    console.log('在后台更新最新的消息');
    
    // 调用云函数获取最新消息
    wx.cloud.callFunction({
      name: 'getMessages',
      data: {
        userId: this.data.myOpenId,
        contactId: this.data.contactId,
        limit: 20,
        offset: 0
      }
    }).then(res => {
      console.log('后台更新消息云函数返回:', res);
      
      if (res.result && res.result.success) {
        const messages = res.result.data.messages || [];
        
        // 云函数已经返回了正序的消息（最早的在最前面）
        console.log('后台更新：服务器返回的消息顺序（最早的在最前面）:', messages);
        
        // 格式化消息时间和状态
        const formattedMessages = messages.map((msg, index) => {
          const date = new Date(msg.createdAt);
          const time = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          
          // 检查是否需要显示时间分组
          let showTime = false;
          if (index === 0) {
            showTime = true;
          } else {
            const prevMsg = messages[index - 1];
            const prevDate = new Date(prevMsg.createdAt);
            const timeDiff = date - prevDate; // 消息是正序的，所以用date - prevDate
            if (timeDiff > 5 * 60 * 1000) { // 5分钟以上显示时间
              showTime = true;
            }
          }
          
          return {
            id: msg._id,
            senderId: msg.senderId,
            content: msg.content,
            time: time,
            showTime: showTime,
            status: msg.senderId === this.data.myOpenId ? msg.status : '' // 显示已读/未读状态
          };
        });
        
        // 检查是否有新消息 - 更准确的新消息检测逻辑
        const currentMessages = this.data.messages;
        let hasNewMessages = false;
        
        if (formattedMessages.length > currentMessages.length) {
          // 消息数量增加，肯定有新消息
          hasNewMessages = true;
          console.log('发现新消息：消息数量增加');
        } else if (formattedMessages.length === currentMessages.length) {
          // 消息数量相同，检查最后一条消息是否不同
          if (formattedMessages.length > 0 && currentMessages.length > 0) {
            const lastServerMsg = formattedMessages[formattedMessages.length - 1];
            const lastCurrentMsg = currentMessages[currentMessages.length - 1];
            if (lastServerMsg.id !== lastCurrentMsg.id) {
              hasNewMessages = true;
              console.log('发现新消息：最后一条消息不同');
            }
          }
        } else {
          // 消息数量减少（理论上不应该发生），重新加载
          hasNewMessages = true;
          console.log('消息数量异常，重新加载消息列表');
        }
        
        if (hasNewMessages) {
          console.log('发现新消息，更新消息列表');
          console.log('服务器消息数量:', formattedMessages.length, '本地消息数量:', currentMessages.length);
          
          this.setData({
            messages: formattedMessages
          });
          
          // 更新本地缓存
          this.updateLocalCache(formattedMessages);
          console.log('消息已更新到本地缓存');
          
          // 直接定位到最新消息
          setTimeout(() => {
            this.directScrollToLatest();
          }, 100);
        } else {
          console.log('没有发现新消息，保持当前消息列表');
        }
      }
    }).catch(err => {
      console.error('后台更新消息失败:', err);
    });
  },
  
  // 直接定位到最新消息（无动画）
  directScrollToLatest() {
    console.log('执行直接定位到最新消息');
    console.log('当前消息数量:', this.data.messages.length);
    
    if (this.data.messages.length === 0) {
      console.log('没有消息，无需滚动');
      return;
    }
    
    const lastMessageId = this.data.messages[this.data.messages.length - 1].id;
    console.log('最新消息ID:', lastMessageId);
    
    // 关键：先设置lastMessageId，然后立即强制滚动
    this.setData({
      lastMessageId: lastMessageId
    }, () => {
      console.log('页面更新完成，开始强制滚动');
      
      // 立即强制滚动到底部，无动画
      this.forceScrollToBottomImmediately();
    });
  },
  
  // 立即强制滚动到底部（无动画）
  forceScrollToBottomImmediately() {
    console.log('执行立即强制滚动');
    
    // 使用最直接的方法，确保立即滚动
    wx.createSelectorQuery().select('#messageList').scrollOffset((res) => {
      if (res) {
        const scrollHeight = res.scrollHeight;
        const viewportHeight = res.height || 600; // 获取scroll-view的实际高度
        
        // 计算需要滚动的距离，考虑输入框的高度
        const targetScrollTop = scrollHeight - viewportHeight;
        console.log('强制滚动到位置:', targetScrollTop, '总高度:', scrollHeight, '可视高度:', viewportHeight);
        
        // 方法1：使用wx.pageScrollTo（最可靠）
        wx.pageScrollTo({
          scrollTop: targetScrollTop,
          duration: 0, // 无动画
          success: () => {
            console.log('强制滚动成功');
          },
          fail: (err) => {
            console.error('强制滚动失败:', err);
            // 备用方法
            this.backupForceScroll(targetScrollTop);
          }
        });
      }
    }).exec();
  },
  
  // 备用强制滚动方法
  backupForceScroll(scrollHeight) {
    console.log('执行备用强制滚动方法');
    
    // 使用更底层的方法
    const query = wx.createSelectorQuery();
    query.select('#messageList').node((res) => {
      if (res && res.node) {
        console.log('获取到scroll-view节点，直接设置scrollTop');
        res.node.scrollTop = scrollHeight;
      }
    }).exec();
  },
  
  // 确保滚动位置正确
  ensureScrollPosition() {
    console.log('检查并确保滚动位置正确');
    
    wx.createSelectorQuery().select('#messageList').scrollOffset((res) => {
      if (res) {
        const scrollHeight = res.scrollHeight;
        const currentScrollTop = res.scrollTop;
        const viewportHeight = res.height || 600; // 获取scroll-view的实际高度
        
        // 计算底部位置，考虑输入框的高度
        const bottomPosition = scrollHeight - viewportHeight;
        console.log('当前滚动位置:', currentScrollTop, '总高度:', scrollHeight, '可视高度:', viewportHeight, '底部位置:', bottomPosition);
        
        // 如果不在底部（距离底部超过50px），则强制滚动到底部
        if (Math.abs(currentScrollTop - bottomPosition) > 50) {
          console.log('需要强制滚动到底部');
          
          // 使用最直接的方法，无动画
          wx.pageScrollTo({
            scrollTop: bottomPosition,
            duration: 0
          });
        } else {
          console.log('已经在底部，无需滚动');
        }
      }
    }).exec();
  },
  
  // 检查消息元素是否已经渲染
  checkMessageElementRendered() {
    return new Promise((resolve, reject) => {
      const lastMessageId = this.data.messages[this.data.messages.length - 1].id;
      let retryCount = 0;
      const maxRetries = 10;
      
      const checkElement = () => {
        wx.createSelectorQuery().select(`#${lastMessageId}`).boundingClientRect((res) => {
          if (res && res.height > 0) {
            console.log('消息元素已渲染，高度:', res.height);
            resolve();
          } else {
            retryCount++;
            if (retryCount < maxRetries) {
              console.log(`消息元素未渲染，第${retryCount}次重试`);
              setTimeout(checkElement, 100);
            } else {
              console.error('消息元素渲染超时');
              reject(new Error('消息元素渲染超时'));
            }
          }
        }).exec();
      };
      
      checkElement();
    });
  },
  
  // 使用selector query滚动到底部
  scrollToBottomWithSelector() {
    wx.createSelectorQuery().select('#messageList').node((res) => {
      if (res && res.node) {
        console.log('获取到scroll-view节点');
        res.node.scrollTo({
          top: 999999,
          animated: false
        });
      } else {
        console.error('无法获取scroll-view节点');
      }
    }).exec();
  },
  
  // 检查滚动位置
  checkScrollPosition() {
    wx.createSelectorQuery().select('#messageList').scrollOffset((res) => {
      if (res) {
        console.log('检查滚动位置 - 当前滚动位置:', res.scrollTop);
        console.log('检查滚动位置 - scroll-view总高度:', res.scrollHeight);
        
        const scrollViewHeight = 600; // 估计的scroll-view高度
        const isAtBottom = res.scrollHeight - res.scrollTop <= scrollViewHeight + 50;
        
        if (!isAtBottom) {
          console.log('滚动位置不在底部，再次尝试滚动');
          // 使用更激进的滚动方法
          this.forceScrollToBottom();
        } else {
          console.log('滚动位置正确，已在底部');
        }
      }
    }).exec();
  },
  
  // 强制滚动到底部
  forceScrollToBottom() {
    console.log('执行强制滚动到底部');
    
    // 方法1：直接设置scroll-top属性
    wx.createSelectorQuery().select('#messageList').scrollOffset((res) => {
      if (res) {
        const targetScrollTop = res.scrollHeight;
        console.log('强制滚动到位置:', targetScrollTop);
        
        // 使用wx.pageScrollTo
        wx.pageScrollTo({
          scrollTop: targetScrollTop,
          duration: 0
        });
        
        // 延迟再次检查
        setTimeout(() => {
          this.checkScrollPosition();
        }, 300);
      }
    }).exec();
  },
  
  // 更新本地缓存
  updateLocalCache(messages) {
    console.log('更新本地缓存，消息数量:', messages.length);
    const cacheKey = `chat_${this.data.myOpenId}_${this.data.contactId}`;
    const cacheData = {
      messages: messages,
      timestamp: Date.now(), // 添加时间戳，用于判断缓存是否过期
      messageCount: messages.length
    };
    wx.setStorageSync(cacheKey, cacheData);
    console.log('本地缓存更新成功，时间戳:', cacheData.timestamp);
  },
  
  // 检查缓存是否过期（超过5分钟视为过期）
  isCacheExpired(cacheData) {
    if (!cacheData || !cacheData.timestamp) {
      return true; // 没有时间戳，视为过期
    }
    const now = Date.now();
    const cacheAge = now - cacheData.timestamp;
    const isExpired = cacheAge > 5 * 60 * 1000; // 5分钟过期
    console.log('缓存年龄:', cacheAge, 'ms, 是否过期:', isExpired);
    return isExpired;
  },

  // 发送打招呼消息
  sendGreetingMessage() {
    const greetingContent = '你好，我对你发的档案很感兴趣，可以认识下吗';
    
    // 调用云函数发送消息
    this.sendRealMessage(greetingContent);
  },

  // 加载更多消息
  loadMoreMessages() {
    if (this.data.isLoading) return;
    
    this.setData({ isLoading: true });
    
    const offset = this.data.messages.length;
    
    // 调用云函数获取更多消息
    wx.cloud.callFunction({
      name: 'getMessages',
      data: {
        userId: this.data.myOpenId,
        contactId: this.data.contactId,
        limit: 20,
        offset: offset
      }
    }).then(res => {
      this.setData({ isLoading: false });
      
      if (res.result && res.result.success) {
        const moreMessages = res.result.data.messages || [];
        
        // 云函数已经返回了正序的消息（最早的在最前面）
        console.log('加载更多：服务器返回的消息顺序（最早的在最前面）:', moreMessages);
        
        // 格式化消息时间和状态
        const formattedMessages = moreMessages.map((msg, index) => {
          const date = new Date(msg.createdAt);
          const time = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          
          // 检查是否需要显示时间分组
          let showTime = false;
          if (index === 0) {
            showTime = true;
          } else {
            const prevMsg = moreMessages[index - 1];
            const prevDate = new Date(prevMsg.createdAt);
            const timeDiff = date - prevDate; // 消息是正序的，所以用date - prevDate
            if (timeDiff > 5 * 60 * 1000) { // 5分钟以上显示时间
              showTime = true;
            }
          }
          
          return {
            id: msg._id,
            senderId: msg.senderId,
            content: msg.content,
            time: time,
            showTime: showTime,
            status: msg.senderId === this.data.myOpenId ? msg.status : '' // 显示已读/未读状态
          };
        });
        
        // 正确合并消息：将新加载的较早消息放在现有消息之前
        const updatedMessages = [...formattedMessages, ...this.data.messages];
        
        console.log('加载更多消息完成，新消息数量:', formattedMessages.length);
        console.log('合并后总消息数量:', updatedMessages.length);
        console.log('第一条消息:', updatedMessages[0]?.content);
        console.log('最后一条消息:', updatedMessages[updatedMessages.length - 1]?.content);
        
        this.setData({
          messages: updatedMessages,
          lastMessageId: this.data.messages.length > 0 ? this.data.messages[this.data.messages.length - 1].id : '' // 保持lastMessageId指向最新消息（列表末尾）
        });
      } else {
        wx.showToast({
          title: res.result.message || '加载消息失败',
          icon: 'none'
        });
      }
    }).catch(err => {
      this.setData({ isLoading: false });
      console.error('加载消息失败:', err);
      wx.showToast({
        title: '加载消息失败',
        icon: 'none'
      });
    });
  },

  // 发送真正的消息
  sendRealMessage(content) {
    console.log('开始发送消息:', content);
    console.log('发送者OpenId:', this.data.myOpenId);
    console.log('接收者OpenId:', this.data.contactId);
    
    const now = new Date();
    const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    
    // 先添加到消息列表，实现即时反馈
    const tempMessageId = Date.now().toString();
    const tempMessage = {
      id: tempMessageId,
      senderId: this.data.myOpenId,
      content: content,
      time: time,
      status: 'sending',
      showTime: false
    };
    
    // 检查是否需要显示时间分组
    if (this.data.messages.length === 0) {
      tempMessage.showTime = true;
    } else {
      const lastMsg = this.data.messages[this.data.messages.length - 1];
      const lastTime = new Date(lastMsg.time);
      const timeDiff = now - lastTime;
      if (timeDiff > 5 * 60 * 1000) { // 5分钟以上显示时间
        tempMessage.showTime = true;
      }
    }
    
    const updatedMessages = [...this.data.messages, tempMessage];
    
    this.setData({
      messages: updatedMessages
    }, () => {
      // 立即滚动到最新消息，确保新消息可见
      console.log('发送消息后立即滚动到最新位置');
      this.directScrollToLatest();
    });
    
    // 调用云函数发送消息
    wx.cloud.callFunction({
      name: 'sendMessage',
      data: {
        senderId: this.data.myOpenId,
        receiverId: this.data.contactId,
        content: content,
        type: 'text'
      }
    }).then(res => {
      console.log('发送消息云函数返回:', res);
      if (!res.result || !res.result.success) {
        console.error('发送消息失败:', res.result);
        wx.showToast({
          title: res.result.message || '发送消息失败',
          icon: 'none'
        });
        
        // 发送失败，更新消息状态为发送失败
        const updatedMessages = this.data.messages.map(msg => {
          if (msg.id === tempMessageId) {
            return { ...msg, status: 'failed' };
          }
          return msg;
        });
        this.setData({ messages: updatedMessages });
        
        // 更新本地缓存
        this.updateLocalCache(updatedMessages);
      } else {
        console.log('消息发送成功:', res.result.data);
        
        // 发送成功，更新消息状态为已发送
        const updatedMessages = this.data.messages.map(msg => {
          if (msg.id === tempMessageId) {
            return { 
              ...msg, 
              status: 'unread', 
              id: res.result.data._id,
              // 添加标记，避免智能轮询重复检测
              _isRealMessage: true 
            };
          }
          return msg;
        });
        this.setData({ messages: updatedMessages });
        
        // 更新本地缓存
        this.updateLocalCache(updatedMessages);
        
        // 立即触发一次轮询检查，确保消息状态同步
        setTimeout(() => {
          this.executePolling();
        }, 500);
        
        // 通知消息页面刷新会话列表
        const app = getApp();
        if (app.updateMessageList) {
          console.log('通知消息页面刷新会话列表');
          app.updateMessageList();
        }

        // 更新未读消息计数
        if (app.updateUnreadCount) {
          console.log('更新未读消息计数');
          app.updateUnreadCount();
        }
      }
    }).catch(err => {
      console.error('发送消息失败:', err);
      wx.showToast({
        title: '发送消息失败',
        icon: 'none'
      });
      
      // 发送失败，更新消息状态为发送失败
      const updatedMessages = this.data.messages.map(msg => {
        if (msg.id === tempMessageId) {
          return { ...msg, status: 'failed' };
        }
        return msg;
      });
      this.setData({ messages: updatedMessages });
      
      // 更新本地缓存
      this.updateLocalCache(updatedMessages);
    });
  },

  // 输入框内容变化
  inputChange(e) {
    this.setData({ inputValue: e.detail.value });
  },

  // 发送消息
  sendMessage() {
    const content = this.data.inputValue.trim();
    if (!content) return;
    
    // 调用发送真正消息的方法
    this.sendRealMessage(content);
    
    // 清空输入框
    this.setData({ inputValue: '' });
  },

  // 返回上一页
  goBack() {
    wx.navigateBack();
  },

  // 头像加载失败处理
  onAvatarError(e) {
    const type = e.currentTarget.dataset.type;
    console.error(`${type}头像加载失败:`, e);
    
    // 加载失败时使用默认头像
    if (type === 'contact') {
      console.log('替换联系人头像为默认头像');
      this.setData({ contactAvatar: 'https://img.icons8.com/color/100/000000/user.png' });
    } else if (type === 'my') {
      console.log('替换我的头像为默认头像');
      this.setData({ myAvatar: 'https://img.icons8.com/color/100/000000/user.png' });
    }
  },

  // 点击对方头像
  onContactAvatarTap() {
    console.log('点击对方头像，跳转到联系发布者页面');
    wx.navigateTo({
      url: `/pages/contact-publisher/contact-publisher?contactId=${this.data.contactId}&contactName=${encodeURIComponent(this.data.contactName)}&contactAvatar=${encodeURIComponent(this.data.contactAvatar)}`
    });
  },

  // 点击自己头像
  onMyAvatarTap() {
    console.log('点击自己头像，跳转到我的页面');
    wx.switchTab({
      url: '/pages/profile/profile'
    });
  }
});