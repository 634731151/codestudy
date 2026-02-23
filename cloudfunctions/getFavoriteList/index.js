/**
 * 获取用户收藏档案列表云函数
 * 用于获取用户收藏的档案列表，支持分页
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTIONS = {
  FAVORITES: 'favorites',
  PROFILES: 'profiles',
  USERS: 'users'
};

exports.main = async (event, context) => {
  const { page = 1, pageSize = 10 } = event;
  const openid = cloud.getWXContext().OPENID;

  try {
    // 计算跳过的记录数
    const skip = (page - 1) * pageSize;

    // 查询用户的收藏记录，按收藏时间倒序
    console.log('查询收藏记录 - openid:', openid);
    console.log('查询收藏记录 - 参数:', { skip, pageSize });
    const favoriteResult = await db.collection(COLLECTIONS.FAVORITES)
      .where({
        _openid: openid
      })
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize + 1) // 多查询一条，用于判断是否有下一页
      .get();

    console.log('收藏记录查询结果 - 数量:', favoriteResult.data.length);
    console.log('收藏记录查询结果 - 数据:', favoriteResult.data);
    
    const favoriteList = favoriteResult.data;
    const hasMore = favoriteList.length > pageSize;
    const actualFavoriteList = hasMore ? favoriteList.slice(0, pageSize) : favoriteList;
    
    console.log('处理后的收藏记录 - 数量:', actualFavoriteList.length);

    if (actualFavoriteList.length === 0) {
      return {
        success: true,
        profileList: [],
        hasMore: false,
        page: page,
        total: 0
      };
    }

    // 提取档案ID列表
    const profileIds = actualFavoriteList.map(item => item.profileId);

    // 查询对应的档案详情
    console.log('查询档案详情 - profileIds:', profileIds);
    const profileResult = await db.collection(COLLECTIONS.PROFILES)
      .where({
        _id: db.command.in(profileIds),
        status: 1, // 只查询已发布的档案
        isDeleted: false // 排除已删除的档案
      })
      .get();
    console.log('档案查询结果 - 数量:', profileResult.data.length);
    console.log('档案查询结果 - 数据:', profileResult.data);

    // 构建档案ID到档案详情的映射
    const profileMap = {};
    profileResult.data.forEach(profile => {
      profileMap[profile._id] = profile;
    });

    // 获取发布者信息
    const publisherOpenids = [...new Set(profileResult.data.map(p => p._openid))];
    const publisherMap = {};

    if (publisherOpenids.length > 0) {
      const userResult = await db.collection(COLLECTIONS.USERS)
        .where({
          _openid: db.command.in(publisherOpenids)
        })
        .get();

      userResult.data.forEach(user => {
        publisherMap[user._openid] = {
          nickName: user.nickName || user.nickname || '未知',
          avatarUrl: user.avatarUrl || ''
        };
      });
    }

    // 处理档案数据，添加发布者信息和收藏时间
    const processedProfileList = actualFavoriteList.map(favoriteItem => {
      const profile = profileMap[favoriteItem.profileId];
      if (!profile) return null;

      const publisher = publisherMap[profile._openid] || {
        nickName: '未知',
        avatarUrl: ''
      };

      // 处理封面图片和相册的临时链接
      let coverImage = profile.coverImage;
      let photos = profile.photos || [];

      // 这里不需要获取临时链接，因为前端会处理

      return {
        ...profile,
        coverImage: coverImage,
        photos: photos,
        publisherName: publisher.nickName,
        publisherAvatar: publisher.avatarUrl,
        isRealName: false, // 可以根据实际业务逻辑调整
        isVip: false, // 可以根据实际业务逻辑调整
        favoriteTime: favoriteItem.createTime
      };
    }).filter(Boolean); // 过滤掉不存在的档案

    return {
      success: true,
      profileList: processedProfileList,
      hasMore: hasMore,
      page: page,
      total: processedProfileList.length
    };

  } catch (err) {
    console.error('获取收藏列表失败:', err);
    return {
      success: false,
      message: '获取收藏列表失败',
      error: err.message
    };
  }
};
