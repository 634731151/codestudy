/**
 * 获取档案详情云函数
 * 用于展示档案的详细信息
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
  const { profileId } = event;

  if (!profileId) {
    return {
      success: false,
      message: '档案ID不能为空'
    };
  }

  try {
    // 查询档案详情
    const profileResult = await db.collection(COLLECTIONS.PROFILES)
      .doc(profileId)
      .get();

    if (!profileResult.data) {
      return {
        success: false,
        message: '档案不存在'
      };
    }

    const profile = profileResult.data;

    // 获取发布者信息
    let publisher = {};
    if (profile._openid) {
      const userResult = await db.collection(COLLECTIONS.USERS)
        .where({
          _openid: profile._openid
        })
        .get();
      
      if (userResult.data.length > 0) {
        const user = userResult.data[0];
        publisher = {
          nickName: user.nickName || user.nickname || '未知',
          avatarUrl: user.avatarUrl || ''
        };
      }
    }

    // 处理封面图片和相册的临时链接
    let coverImage = profile.coverImage;
    let photos = profile.photos || [];

    // 获取封面图片临时链接
    if (coverImage && coverImage.startsWith('cloud://')) {
      try {
        const result = await cloud.getTempFileURL({
          fileList: [coverImage]
        });
        if (result.fileList && result.fileList[0] && result.fileList[0].tempFileURL) {
          coverImage = result.fileList[0].tempFileURL;
        }
      } catch (err) {
        console.error('获取封面图片临时链接失败:', err);
      }
    }

    // 获取相册图片临时链接
    if (photos.length > 0) {
      const cloudPhotos = photos.filter(url => url && url.startsWith('cloud://'));
      if (cloudPhotos.length > 0) {
        try {
          const result = await cloud.getTempFileURL({
            fileList: cloudPhotos
          });
          if (result.fileList) {
            const urlMap = {};
            result.fileList.forEach(item => {
              if (item.tempFileURL) {
                urlMap[item.fileID] = item.tempFileURL;
              }
            });
            photos = photos.map(url => urlMap[url] || url);
          }
        } catch (err) {
          console.error('获取相册图片临时链接失败:', err);
        }
      }
    }

    // 处理档案数据
    const processedProfile = {
      ...profile,
      coverImage: coverImage,
      photos: photos,
      // 发布者名称
      publisherName: publisher.nickName || '未知',
      // 是否实名认证（可以根据实际业务逻辑调整）
      isRealName: false,
      // 是否VIP（可以根据实际业务逻辑调整）
      isVip: false
    };

    return {
      success: true,
      profile: processedProfile,
      publisher: publisher
    };

  } catch (err) {
    console.error('获取档案详情失败:', err);
    return {
      success: false,
      message: '获取档案详情失败',
      error: err.message
    };
  }
};
