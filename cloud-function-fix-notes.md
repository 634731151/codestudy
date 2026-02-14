# 数据清空功能修复说明

## 问题描述
之前调用 `clearDatabase` 云函数时出现错误：
```
Error: cloud.callFunction:fail Error: errCode: -504002 functions execute fail | errMsg: Error: Cannot find module '../initDatabase/schema.js'
```

## 问题原因
云函数部署时，相对路径的模块引用 (`../initDatabase/schema.js`) 在云端环境中无法正确解析。

## 解决方案
为了解决此问题，我将 `schema.js` 文件复制到了每个需要引用它的云函数目录中，并更新了引用路径。

### 修改内容：
1. `cloudfunctions/clearDatabase/index.js` - 更新引用路径为 `./schema.js`
2. `cloudfunctions/clearDatabase/schema.js` - 复制数据库配置文件

## 云函数列表及其依赖关系

### 1. clearDatabase（已修复）
- 用途：清空所有数据库集合中的数据
- 引用：本地 `./schema.js`
- 已修复相对路径问题

### 2. clearStorage
- 用途：删除云存储中的档案相关文件
- 无外部依赖，无需修改

### 3. resetAllData
- 用途：一键重置所有数据（调用其他云函数）
- 仅调用微信云函数接口，无外部依赖

### 4. initDatabase
- 用途：初始化数据库集合
- 引用：本地 `./schema.js`，无需修改

## 如何部署和使用

### 部署步骤：
1. 在微信开发者工具中，右键点击以下云函数目录并选择"上传并部署"：
   - `clearDatabase`
   - `clearStorage` 
   - `resetAllData`
   - `initDatabase`

2. 部署顺序建议：
   - 先部署 `initDatabase` 和 `clearDatabase`
   - 再部署 `clearStorage`
   - 最后部署 `resetAllData`

### 调用方式：
```javascript
// 清空数据库（现在应该可以正常工作）
wx.cloud.callFunction({
  name: 'clearDatabase',
  success: res => {
    console.log('数据库清空结果:', res.result);
  },
  fail: err => {
    console.error('清空失败:', err);
  }
});

// 清空云存储
wx.cloud.callFunction({
  name: 'clearStorage'
});

// 重置所有数据
wx.cloud.callFunction({
  name: 'resetAllData'
});
```

## 注意事项
1. 所有操作都是不可逆的，请谨慎使用
2. 部署时请确保所有云函数都已上传
3. 在正式环境中使用前，请先在测试环境中验证
4. `resetAllData` 会依次调用其他云函数，确保它们都已部署

## 验证方法
部署完成后，可以通过管理页面 (`/pages/admin/admin`) 或直接调用云函数来验证功能是否正常工作。