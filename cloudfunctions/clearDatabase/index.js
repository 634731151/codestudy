/**
 * 清空数据库云函数
 * 用于删除所有集合中的数据
 * 调用方式：
 *   wx.cloud.callFunction({ name: 'clearDatabase' })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// 导入数据库配置
const dbConfig = require('./schema.js');

exports.main = async (event, context) => {
  try {
    console.log('=== clearDatabase 开始执行 ===');
    
    // 遍历所有集合并清空数据
    const results = {};
    
    for (const [key, collectionName] of Object.entries(dbConfig.collections)) {
      console.log(`开始清空集合: ${collectionName}`);
      
      try {
        // 获取集合中的所有文档
        const countResult = await db.collection(collectionName).count();
        console.log(`${collectionName} 集合当前文档数量:`, countResult.total);
        
        if (countResult.total > 0) {
          // 分批删除文档，每次最多删除100个
          let totalDeleted = 0;
          
          // 获取所有文档的_id列表
          const allDocs = await db.collection(collectionName).field({_id: true}).get();
          const docIds = allDocs.data.map(doc => doc._id);
          
          // 按批次删除文档
          for (let i = 0; i < docIds.length; i += 100) {
            const batchIds = docIds.slice(i, i + 100);
            const deleteResult = await db.collection(collectionName).where({
              _id: _.in(batchIds)
            }).remove();
            
            totalDeleted += deleteResult.stats.removed || 0;
            console.log(`${collectionName} 集合批次删除:`, deleteResult.stats.removed || 0, '个文档');
          }
          
          results[collectionName] = {
            deleted: totalDeleted,
            success: true
          };
        } else {
          results[collectionName] = {
            deleted: 0,
            success: true
          };
        }
      } catch (err) {
        console.error(`清空集合 ${collectionName} 失败:`, err);
        results[collectionName] = {
          success: false,
          error: err.message
        };
      }
    }
    
    console.log('=== clearDatabase 执行完成 ===');
    return {
      success: true,
      message: '数据库清空操作完成',
      results: results
    };
    
  } catch (err) {
    console.error('清空数据库失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};