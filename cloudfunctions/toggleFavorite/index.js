/**
 * 切换档案收藏状态云函数
 * 用于收藏或取消收藏档案
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTIONS = {
  FAVORITES: 'favorites',
  PROFILES: 'profiles'
};

exports.main = async (event, context) => {
  const { profileId, checkOnly } = event;
  const openid = cloud.getWXContext().OPENID;

  if (!profileId) {
    return {
      success: false,
      message: '档案ID不能为空'
    };
  }

  try {
    // 验证档案是否存在
    const profileResult = await db.collection(COLLECTIONS.PROFILES)
      .doc(profileId)
      .get();

    if (!profileResult.data) {
      return {
        success: false,
        message: '档案不存在'
      };
    }

    // 检查是否已经收藏
    const favoriteResult = await db.collection(COLLECTIONS.FAVORITES)
      .where({
        _openid: openid,
        profileId: profileId
      })
      .get();

    const isFavorite = favoriteResult.data.length > 0;

    // 如果只是检查收藏状态，直接返回
    if (checkOnly) {
      return {
        success: true,
        isFavorite: isFavorite,
        message: '检查收藏状态成功'
      };
    }

    // 切换收藏状态
    if (isFavorite) {
      // 已经收藏，取消收藏
      await db.collection(COLLECTIONS.FAVORITES)
        .doc(favoriteResult.data[0]._id)
        .remove();

      return {
        success: true,
        isFavorite: false,
        message: '取消收藏成功'
      };
    } else {
      // 未收藏，添加收藏
      await db.collection(COLLECTIONS.FAVORITES)
        .add({
          data: {
            _openid: openid,
            profileId: profileId,
            createTime: new Date()
          }
        });

      return {
        success: true,
        isFavorite: true,
        message: '收藏成功'
      };
    }

  } catch (err) {
    console.error('切换收藏状态失败:', err);
    return {
      success: false,
      message: '操作失败',
      error: err.message
    };
  }
};
