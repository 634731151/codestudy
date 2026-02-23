const cloud = require('wx-server-sdk')
const axios = require('axios')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const { code } = event
  
  try {
    // 配置微信开放平台信息
    const appId = '你的网站应用AppID'
    const appSecret = '你的网站应用AppSecret'
    
    // 1. 用 code 换取 access_token
    const tokenResponse = await axios.get('https://api.weixin.qq.com/sns/oauth2/access_token', {
      params: {
        appid: appId,
        secret: appSecret,
        code: code,
        grant_type: 'authorization_code'
      }
    })
    
    const { access_token, openid } = tokenResponse.data
    
    // 2. 获取用户信息
    const userResponse = await axios.get('https://api.weixin.qq.com/sns/userinfo', {
      params: {
        access_token: access_token,
        openid: openid,
        lang: 'zh_CN'
      }
    })
    
    const userInfo = userResponse.data
    
    // 3. 生成自定义登录态
    const token = await cloud.database().collection('admin_users')
      .where({ openid: openid })
      .get()
    
    let adminUser
    if (token.data.length === 0) {
      // 新用户，创建记录
      const result = await cloud.database().collection('admin_users')
        .add({
          openid: openid,
          nickname: userInfo.nickname,
          avatar: userInfo.headimgurl,
          createdAt: new Date()
        })
      
      adminUser = {
        _id: result.id,
        openid: openid,
        nickname: userInfo.nickname,
        avatar: userInfo.headimgurl
      }
    } else {
      // 老用户，更新信息
      await cloud.database().collection('admin_users')
        .doc(token.data[0]._id)
        .update({
          data: {
            nickname: userInfo.nickname,
            avatar: userInfo.headimgurl,
            updatedAt: new Date()
          }
        })
      
      adminUser = token.data[0]
    }
    
    return {
      success: true,
      data: {
        token: 'wechat_' + openid,
        user: adminUser
      }
    }
  } catch (error) {
    console.error('获取微信 token 失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}
