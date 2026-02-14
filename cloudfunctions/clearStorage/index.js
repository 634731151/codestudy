/**
 * 清空云存储云函数
 * 用于删除云存储中的档案相关文件
 * 调用方式：
 *   wx.cloud.callFunction({ name: 'clearStorage' })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    console.log('=== clearStorage 开始执行 ===');
    
    // 由于微信云开发的限制，云函数无法直接列出所有云存储文件
    // 我们只能删除指定路径下的已知文件
    // 因此，我们需要先从数据库中获取所有档案的图片路径
    
    const db = cloud.database();
    const _ = db.command;
    
    // 获取所有档案信息，提取其中的图片路径
    let allPhotos = [];
    
    try {
      // 获取所有档案
      const profiles = await db.collection('profiles').get();
      console.log(`找到 ${profiles.data.length} 个档案`);
      
      for (const profile of profiles.data) {
        // 收集封面图片
        if (profile.coverImage && profile.coverImage.startsWith('cloud://')) {
          allPhotos.push(profile.coverImage);
        }
        
        // 收集相册图片
        if (profile.photos && Array.isArray(profile.photos)) {
          for (const photo of profile.photos) {
            if (photo && photo.startsWith('cloud://')) {
              allPhotos.push(photo);
            }
          }
        }
      }
    } catch (profileErr) {
      console.log('获取档案数据时出错（可能集合不存在）:', profileErr.message);
    }
    
    // 获取所有用户头像（如果存储在云存储中）
    try {
      const users = await db.collection('users').get();
      console.log(`找到 ${users.data.length} 个用户`);
      
      for (const user of users.data) {
        if (user.avatarUrl && user.avatarUrl.startsWith('cloud://')) {
          allPhotos.push(user.avatarUrl);
        }
      }
    } catch (userErr) {
      console.log('获取用户数据时出错（可能集合不存在）:', userErr.message);
    }
    
    // 合并并去重
    const uniquePhotos = [...new Set(allPhotos)];
    console.log(`总共找到 ${uniquePhotos.length} 个云存储文件`);
    
    if (uniquePhotos.length > 0) {
      // 删除所有找到的文件
      try {
        const deleteResult = await cloud.deleteFile({
          fileList: uniquePhotos
        });
        
        console.log('删除结果:', deleteResult.fileList);
        
        // 统计成功和失败的数量
        const successCount = deleteResult.fileList.filter(file => file.status === 0).length;
        const failCount = deleteResult.fileList.filter(file => file.status !== 0).length;
        
        console.log(`成功删除 ${successCount} 个文件，${failCount} 个文件删除失败`);
        
        return {
          success: true,
          message: `云存储清理完成`,
          stats: {
            totalFound: uniquePhotos.length,
            successfullyDeleted: successCount,
            failedToDelete: failCount,
            fileList: uniquePhotos
          }
        };
      } catch (deleteErr) {
        console.error('删除文件时出错:', deleteErr);
        return {
          success: false,
          message: '删除文件时出错',
          error: deleteErr.message
        };
      }
    } else {
      console.log('没有找到需要删除的云存储文件');
      
      return {
        success: true,
        message: '没有找到需要删除的云存储文件',
        stats: {
          totalFound: 0,
          successfullyDeleted: 0
        }
      };
    }
  } catch (err) {
    console.error('清空云存储失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};