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

    console.log('收藏记录中的profileId列表:', actualFavoriteList);

    // 查询对应的档案详情
    console.log('查询档案详情 - profileIds:', profileIds);
    const profileResult = await db.collection(COLLECTIONS.PROFILES)
      .where({
        _id: db.command.in(profileIds),
        status: 1, // 只查询已发布的档案
        isDeleted: db.command.neq(true) // 排除已删除的档案
      })
      .get();
    console.log('档案查询结果 - 数量:', profileResult.data.length);
    console.log('档案查询结果 - 数据:', profileResult.data);

    // 构建档案ID到档案详情的映射
    const profileMap = {};
    profileResult.data.forEach(profile => {
      console.log('构建profileMap - key:', profile._id, 'value:', profile);
      profileMap[profile._id] = profile;
    });

    console.log('构建后的profileMap:', profileMap);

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

    // 计算年龄的函数（与首页保持一致）
    function calculateAge(birthday) {
      if (!birthday) return '--';
      const birthYear = parseInt(birthday.split('-')[0]);
      if (!isNaN(birthYear)) {
        const currentYear = new Date().getFullYear();
        return currentYear - birthYear;
      }
      return '--';
    }

    // 处理档案数据，添加发布者信息和收藏时间
    const processedProfileList = await Promise.all(actualFavoriteList.map(async favoriteItem => {
      const profile = profileMap[favoriteItem.profileId];
      if (!profile) return null;

      console.log('处理档案 - profileId:', favoriteItem.profileId);
      console.log('处理档案 - 原始数据:', profile);
      console.log('处理档案 - coverImage:', profile.coverImage);

      const publisher = publisherMap[profile._openid] || {
        nickName: '未知',
        avatarUrl: ''
      };

      // 处理封面图片的临时链接
      let coverImage = profile.coverImage;
      console.log('处理档案 - 处理前的coverImage:', coverImage);
      if (coverImage && coverImage.startsWith('cloud://')) {
        try {
          console.log('处理档案 - 获取临时链接:', coverImage);
          const result = await cloud.getTempFileURL({
            fileList: [coverImage]
          });
          console.log('处理档案 - 获取临时链接结果:', result);
          if (result.fileList && result.fileList[0] && result.fileList[0].tempFileURL) {
            coverImage = result.fileList[0].tempFileURL;
            console.log('处理档案 - 处理后的coverImage:', coverImage);
          }
        } catch (err) {
          console.error('获取封面图片临时链接失败:', err);
        }
      }

      // 处理相册图片的临时链接
      let photos = profile.photos || [];
      if (photos.length > 0) {
        try {
          const cloudPhotos = photos.filter(photo => photo && photo.startsWith('cloud://'));
          if (cloudPhotos.length > 0) {
            const result = await cloud.getTempFileURL({
              fileList: cloudPhotos
            });
            if (result.fileList && result.fileList.length > 0) {
              const tempUrlMap = {};
              result.fileList.forEach(item => {
                if (item.fileID && item.tempFileURL) {
                  tempUrlMap[item.fileID] = item.tempFileURL;
                }
              });
              photos = photos.map(photo => tempUrlMap[photo] || photo);
            }
          }
        } catch (err) {
          console.error('获取相册图片临时链接失败:', err);
        }
      }

      // 计算年龄
      const computedAge = calculateAge(profile.birthday);

      const processedItem = {
        ...profile,
        coverImage: coverImage,
        photos: photos,
        computedAge: computedAge,
        publisherName: publisher.nickName || publisher.nickname || '未知',
        publisherAvatar: publisher.avatarUrl || '',
        favoriteTime: favoriteItem.createTime
      };

      console.log('处理档案 - 处理后的结果:', processedItem);

      return processedItem;
    }));
    
    // 过滤掉 null 项
    const filteredProfileList = processedProfileList.filter(Boolean); // 过滤掉不存在的档案

    return {
      success: true,
      profileList: filteredProfileList,
      hasMore: hasMore,
      page: page,
      total: filteredProfileList.length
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
