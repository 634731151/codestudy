/**
 * 重置所有数据云函数
 * 用于清空数据库和云存储中的所有数据，然后重新初始化
 * 调用方式：
 *   wx.cloud.callFunction({ name: 'resetAllData' })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event, context) => {
  try {
    console.log('=== resetAllData 开始执行 ===');
    
    // 第一步：清空数据库
    console.log('开始清空数据库...');
    const clearDbResult = await cloud.callFunction({
      name: 'clearDatabase'
    });
    
    console.log('数据库清空结果:', clearDbResult.result);
    
    // 第二步：清空云存储
    console.log('开始清空云存储...');
    const clearStorageResult = await cloud.callFunction({
      name: 'clearStorage'
    });
    
    console.log('云存储清空结果:', clearStorageResult.result);
    
    // 第三步：重新初始化数据库
    console.log('开始重新初始化数据库...');
    const initDbResult = await cloud.callFunction({
      name: 'initDatabase'
    });
    
    console.log('数据库初始化结果:', initDbResult.result);
    
    console.log('=== resetAllData 执行完成 ===');
    
    return {
      success: true,
      message: '所有数据已重置完成',
      databaseClearResult: clearDbResult.result,
      storageClearResult: clearStorageResult.result,
      initResult: initDbResult.result
    };
    
  } catch (err) {
    console.error('重置数据失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};