/**
 * 数据库初始化云函数
 * 用于创建集合和设置权限
 * 调用方式：
 *   wx.cloud.callFunction({ name: 'initDatabase' })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 导入数据库配置
const dbConfig = require('./schema.js');

exports.main = async (event, context) => {
  try {
    console.log('=== initDatabase 开始执行 ===');
    console.log('数据库配置:', JSON.stringify(dbConfig));
    
    // 遍历所有集合并初始化
    for (const collectionName of Object.values(dbConfig.collections)) {
      console.log(`开始处理集合: ${collectionName}`);
      await createCollection(collectionName);
    }
    
    console.log('=== initDatabase 执行完成 ===');
    return {
      success: true,
      message: '数据库初始化成功',
      collections: Object.values(dbConfig.collections)
    };
    
  } catch (err) {
    console.error('数据库初始化失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};

// 创建集合并设置索引
async function createCollection(collectionName) {
  try {
    console.log(`开始处理集合 ${collectionName}`);
    
    // 跳过为users集合添加测试数据，因为users集合应由登录流程创建
    if (collectionName !== 'users') {
      try {
        // 先尝试获取集合中的任意一条记录，检查集合是否存在
        const checkResult = await db.collection(collectionName).limit(1).get();
        if (checkResult.data && checkResult.data.length > 0) {
          console.log(`集合 ${collectionName} 已存在且有数据`);
        } else {
          // 集合存在但无数据，插入测试数据
          await db.collection(collectionName).add({
            data: {
              _init: true,
              _createTime: new Date()
            }
          });
          console.log(`集合 ${collectionName} 测试数据创建成功`);
        }
      } catch (checkErr) {
        // 如果获取数据失败，说明集合可能不存在，尝试创建
        try {
          await db.collection(collectionName).add({
            data: {
              _init: true,
              _createTime: new Date()
            }
          });
          console.log(`集合 ${collectionName} 创建并添加测试数据成功`);
        } catch (addErr) {
          console.log(`集合 ${collectionName} 可能已存在或创建失败:`, addErr.message);
        }
      }
    } else {
      console.log(`跳过为 users 集合添加测试数据，users 集合应由登录流程创建`);
    }
    
    // 创建索引
    const collectionKey = Object.keys(dbConfig.collections).find(
      key => dbConfig.collections[key] === collectionName
    );
    
    if (collectionKey && dbConfig.indexes[collectionKey]) {
      const indexes = dbConfig.indexes[collectionKey];
      
      for (const index of indexes) {
        try {
          await db.collection(collectionName).createIndex({
            name: index.name,
            unique: false,
            keys: index.fields
          });
          console.log(`索引 ${index.name} 创建成功`);
        } catch (indexErr) {
          console.log(`索引 ${index.name} 创建失败或已存在:`, indexErr.message);
        }
      }
    }
    
    console.log(`集合 ${collectionName} 处理完成`);
    
  } catch (err) {
    console.error(`集合 ${collectionName} 处理失败:`, err);
    throw err;
  }
}
