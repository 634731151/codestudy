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
    // 数据库监听器
    messageWatcher: null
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
        console.log('解码后的contactAvatar:', decodedContactAvatar);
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
      console.log('清理后的myAvatar:', myAvatar);
    }
    
    console.log('传递的contactAvatar:', contactAvatar);
    console.log('解码后的contactAvatar:', decodedContactAvatar);
    console.log('从本地存储获取的userInfo:', userInfo);
    console.log('从userInfo获取的avatarUrl:', userInfo.avatarUrl);
    console.log('清理后的myAvatar:', myAvatar);
    
    // 设置初始数据
    this.setData({
      contactId: contactId,
      contactName: contactName || '未知',
      contactAvatar: decodedContactAvatar || 'https://img.icons8.com/color/100/000000/user.png',
      myOpenId: myOpenId,
      myAvatar: myAvatar
    });
    
    console.log('设置后的contactAvatar:', this.data.contactAvatar);
    console.log('设置后的myAvatar:', this.data.myAvatar);
    
    // 转换云存储URL为临时下载URL
    this.convertCloudUrls().then(() => {
      console.log('转换云存储URL完成后:');
      console.log('contactAvatar:', this.data.contactAvatar);
      console.log('myAvatar:', this.data.myAvatar);
      
      // 强制更新头像
      this.setData({
        contactAvatar: this.data.contactAvatar,
        myAvatar: this.data.myAvatar
      });
      
      console.log('强制更新后:');
      console.log('contactAvatar:', this.data.contactAvatar);
      console.log('myAvatar:', this.data.myAvatar);
    });
    
    // 加载历史消息
    this.loadMessages();
    
    // 监听新消息
    this.watchNewMessages();
    
    // 如果需要发送打招呼消息
    if (sendGreeting) {
      this.sendGreetingMessage();
    }
  },

  // 页面卸载时关闭监听器
  onUnload() {
    console.log('页面卸载，关闭消息监听器');
    if (this.data.messageWatcher) {
      this.data.messageWatcher.close();
      this.data.messageWatcher = null;
    }
  },

  // 监听新消息
  watchNewMessages() {
    console.log('开始监听新消息');
    
    const db = wx.cloud.database();
    
    // 监听两个用户之间的消息
    this.data.messageWatcher = db.collection('messages')
      .where({
        $or: [
          {
            senderId: this.data.myOpenId,
            receiverId: this.data.contactId
          },
          {
            senderId: this.data.contactId,
            receiverId: this.data.myOpenId
          }
        ]
      })
      .orderBy('createdAt', 'desc')
      .limit(1)
      .watch({
        onChange: (snapshot) => {
          console.log('收到新消息:', snapshot);
          
          if (snapshot.type === 'init') {
            console.log('初始化监听，跳过');
            return;
          }
          
          const docs = snapshot.docs;
          if (docs.length === 0) {
            console.log('没有新消息');
            return;
          }
          
          const newMessage = docs[0];
          console.log('新消息内容:', newMessage);
          
          // 检查是否是新消息（不在当前消息列表中）
          const isExistingMessage = this.data.messages.some(msg => msg.id === newMessage._id);
          if (isExistingMessage) {
            console.log('消息已存在，跳过');
            return;
          }
          
          // 格式化新消息
          const date = new Date(newMessage.createdAt);
          const time = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          
          // 检查是否需要显示时间分组
          let showTime = false;
          if (this.data.messages.length === 0) {
            showTime = true;
          } else {
            const lastMsg = this.data.messages[this.data.messages.length - 1];
            const lastTime = new Date(lastMsg.time);
            const timeDiff = date - lastTime;
            if (timeDiff > 5 * 60 * 1000) { // 5分钟以上显示时间
              showTime = true;
            }
          }
          
          const formattedMessage = {
            id: newMessage._id,
            senderId: newMessage.senderId,
            content: newMessage.content,
            time: time,
            showTime: showTime,
            status: newMessage.senderId === this.data.myOpenId ? 'sent' : ''
          };
          
          // 添加到消息列表
          const updatedMessages = [...this.data.messages, formattedMessage];
          this.setData({
            messages: updatedMessages,
            lastMessageId: formattedMessage.id
          });
          
          console.log('新消息已添加到列表');
        },
        onError: (err) => {
          console.error('监听消息失败:', err);
        }
      });
  },

  // 转换云存储URL为临时下载URL
  async convertCloudUrls() {
    console.log('开始转换云存储URL');
    console.log('当前contactAvatar:', this.data.contactAvatar);
    console.log('当前myAvatar:', this.data.myAvatar);
    
    const cloudUrls = [];
    
    // 收集需要转换的云存储URL
    if (this.data.contactAvatar && this.data.contactAvatar.startsWith('cloud://')) {
      console.log('contactAvatar是云存储URL:', this.data.contactAvatar);
      cloudUrls.push(this.data.contactAvatar);
    }
    if (this.data.myAvatar && this.data.myAvatar.startsWith('cloud://')) {
      console.log('myAvatar是云存储URL:', this.data.myAvatar);
      cloudUrls.push(this.data.myAvatar);
    }
    
    console.log('需要转换的云存储URL:', cloudUrls);
    
    if (cloudUrls.length > 0) {
      try {
        console.log('开始调用getTempFileURL');
        const tempFileResult = await wx.cloud.getTempFileURL({
          fileList: cloudUrls
        });
        
        console.log('getTempFileURL结果:', JSON.stringify(tempFileResult));
        
        if (tempFileResult.fileList && tempFileResult.fileList.length > 0) {
          const tempFileMap = {};
          tempFileResult.fileList.forEach(file => {
            console.log('fileList项:', JSON.stringify(file));
            if (file.status === 0) {
              tempFileMap[file.fileID] = file.tempFileURL;
              console.log('映射云存储URL到临时URL:', file.fileID, '->', file.tempFileURL);
            } else {
              console.error('获取临时URL失败:', file.errMsg);
            }
          });
          
          // 替换云存储URL为临时URL
          const updatedData = {};
          if (this.data.contactAvatar && this.data.contactAvatar.startsWith('cloud://')) {
            const tempUrl = tempFileMap[this.data.contactAvatar];
            if (tempUrl) {
              console.log('替换联系人头像:', this.data.contactAvatar, '->', tempUrl);
              updatedData.contactAvatar = tempUrl;
            }
          }
          if (this.data.myAvatar && this.data.myAvatar.startsWith('cloud://')) {
            const tempUrl = tempFileMap[this.data.myAvatar];
            if (tempUrl) {
              console.log('替换我的头像:', this.data.myAvatar, '->', tempUrl);
              updatedData.myAvatar = tempUrl;
            }
          }
          
          if (Object.keys(updatedData).length > 0) {
            console.log('更新头像URL:', JSON.stringify(updatedData));
            this.setData(updatedData);
            console.log('更新后的contactAvatar:', this.data.contactAvatar);
            console.log('更新后的myAvatar:', this.data.myAvatar);
          }
        }
      } catch (error) {
        console.error('转换云存储URL失败:', error);
      }
    } else {
      console.log('没有需要转换的云存储URL');
    }
  },

  // 加载历史消息
  loadMessages() {
    console.log('开始加载历史消息');
    console.log('我的OpenId:', this.data.myOpenId);
    console.log('联系人OpenId:', this.data.contactId);
    
    this.setData({ isLoading: true });
    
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
      this.setData({ isLoading: false });
      
      if (res.result && res.result.success) {
        const messages = res.result.data.messages || [];
        console.log('获取到的消息:', messages);
        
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
            const timeDiff = date - prevDate;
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
            status: msg.senderId === this.data.myOpenId ? 'sent' : ''
          };
        });
        
        this.setData({
          messages: formattedMessages,
          lastMessageId: formattedMessages.length > 0 ? formattedMessages[formattedMessages.length - 1].id : ''
        });
        console.log('消息加载成功，共加载', formattedMessages.length, '条消息');
      } else {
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
            const timeDiff = date - prevDate;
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
            status: msg.senderId === this.data.myOpenId ? 'sent' : ''
          };
        });
        
        const updatedMessages = [...formattedMessages, ...this.data.messages];
        
        this.setData({
          messages: updatedMessages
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
      messages: updatedMessages,
      lastMessageId: tempMessageId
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
      } else {
        console.log('消息发送成功:', res.result.data);
        
        // 发送成功，更新消息状态为已发送
        const updatedMessages = this.data.messages.map(msg => {
          if (msg.id === tempMessageId) {
            return { ...msg, status: 'sent', id: res.result.data._id };
          }
          return msg;
        });
        this.setData({ messages: updatedMessages });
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
  }
});