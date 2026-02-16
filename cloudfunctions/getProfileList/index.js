/**
 * 获取档案列表云函数
 * 用于首页展示所有已发布的档案
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTIONS = {
  PROFILES: 'profiles',
  USERS: 'users'
};

exports.main = async (event, context) => {
  const { page = 1, pageSize = 10, city, publisherOpenId } = event;

  try {
    // 基础查询条件：已发布、未删除的档案
    const baseCondition = {
      status: 1,  // 1=展示中
      isDeleted: db.command.neq(true)
    };

    // 如果指定了发布者OpenId，则过滤出该发布者的档案
    if (publisherOpenId) {
      baseCondition._openid = publisherOpenId;
    }

    // 构建最终查询条件
    let queryCondition = baseCondition;

    // 如果指定了城市，则过滤出常驻地或户籍地的城市部分等于该城市的档案
    if (city) {
      // 使用 db.command.or() 构建或条件
      queryCondition = db.command.and([
        baseCondition,
        db.command.or([
          // 匹配常驻地的城市部分（数组第二个元素）
          { "location.1": city },
          // 匹配户籍地的城市部分（数组第二个元素）
          { "hometown.1": city }
        ])
      ]);
    }

    // 获取档案总数
    const countResult = await db.collection(COLLECTIONS.PROFILES)
      .where(queryCondition)
      .count();

    const total = countResult.total;

    // 分页查询档案
    const profileResult = await db.collection(COLLECTIONS.PROFILES)
      .where(queryCondition)
      .orderBy('publishTime', 'desc')  // 按发布时间倒序
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    const profiles = profileResult.data || [];

    // 获取所有档案的发布者信息
    const openids = [...new Set(profiles.map(p => p._openid).filter(Boolean))];
    console.log('档案发布者openid列表:', openids);
    let userMap = {};

    if (openids.length > 0) {
      const userResult = await db.collection(COLLECTIONS.USERS)
        .where({
          _openid: db.command.in(openids)
        })
        .get();
      
      console.log('查询到的用户数据:', userResult.data);

      userMap = userResult.data.reduce((map, user) => {
        console.log('用户数据:', user._openid, 'nickName:', user.nickName, 'nickname:', user.nickname);
        map[user._openid] = user;
        return map;
      }, {});
    }

    // 处理档案数据
    const processedProfiles = await Promise.all(profiles.map(async profile => {
      const user = userMap[profile._openid] || {};

      // 获取封面图片的临时访问链接
      let coverImageUrl = profile.coverImage;
      if (coverImageUrl && coverImageUrl.startsWith('cloud://')) {
        try {
          const result = await cloud.getTempFileURL({
            fileList: [coverImageUrl]
          });
          if (result.fileList && result.fileList[0] && result.fileList[0].tempFileURL) {
            coverImageUrl = result.fileList[0].tempFileURL;
          }
        } catch (err) {
          console.error('获取封面图片临时链接失败:', err);
        }
      }

      return {
        ...profile,
        coverImage: coverImageUrl,
        // 发布者名称使用用户的昵称（兼容 nickName 和 nickname）
        publisherName: user.nickName || user.nickname || '未知',
        // 是否实名认证（可以根据实际业务逻辑调整）
        isRealName: false,
        // 是否VIP（可以根据实际业务逻辑调整）
        isVip: false
      };
    }));

    return {
      success: true,
      list: processedProfiles,
      total: total,
      page: page,
      pageSize: pageSize,
      hasMore: total > page * pageSize
    };

  } catch (err) {
    console.error('获取档案列表失败:', err);
    return {
      success: false,
      message: '获取档案列表失败',
      error: err.message
    };
  }
};
