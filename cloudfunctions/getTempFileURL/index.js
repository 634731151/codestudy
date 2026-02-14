/**
 * 获取临时文件URL云函数
 * 用于将云存储URL转换为临时下载URL
 * 调用方式：
 *   wx.cloud.callFunction({ 
 *     name: 'getTempFileURL', 
 *     data: { fileList: ['cloud://xxx'] } 
 *   })
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event, context) => {
  const { fileList } = event;
  
  try {
    console.log('获取临时文件URL，文件列表:', fileList);
    
    if (!fileList || fileList.length === 0) {
      return {
        success: false,
        message: '文件列表为空'
      };
    }
    
    const result = await cloud.getTempFileURL({
      fileList: fileList
    });
    
    console.log('获取临时文件URL结果:', result);
    
    return {
      success: true,
      fileList: result.fileList
    };
    
  } catch (err) {
    console.error('获取临时文件URL失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};