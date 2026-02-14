# 数据清空功能修复说明（更新版）

## 问题描述
之前调用 `clearDatabase` 云函数时出现错误：
```
Error: collection.remove:fail -501007 invalid parameters. Param query can't be empty
```

## 问题原因
1. 云函数部署时，相对路径的模块引用 (`../initDatabase/schema.js`) 在云端环境中无法正确解析
2. 使用 `.remove()` 方法时，不能使用空的查询条件 `{}`

## 解决方案
1. 修复了模块引用路径问题（之前已完成）
2. 修复了删除查询条件问题：使用 `_.in` 批量删除替代空查询条件

### 修改内容：
1. `cloudfunctions/clearDatabase/index.js` - 重构删除逻辑，使用批量删除方式
2. `cloudfunctions/clearDatabase/schema.js` - 复制数据库配置文件
3. `cloudfunctions/initDatabase/index.js` - 改进了集合存在性检查逻辑
4. `cloudfunctions/clearStorage/index.js` - 添加了数据库命令引用

## 修复后的 clearDatabase 逻辑
新的实现方式：
1. 首先使用 `.count()` 获取集合中文档总数
2. 如果总数大于0，则使用 `.get()` 获取所有文档的 `_id`
3. 将文档ID按批次（每批最多100个）分组
4. 使用 `_.in` 操作符按批次删除文档

这种方法避免了空查询条件的问题，并且能够有效处理大量数据的删除。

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
    // 检查 res.result.results 中每个集合的删除情况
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

返回结果格式：
```javascript
{
  success: true,
  message: '数据库清空操作完成',
  results: {
    users: { deleted: 10, success: true },
    profiles: { deleted: 5, success: true },
    // ...
  }
}
```

## 批量删除的优势
1. 避免了空查询参数错误
2. 能够处理大量数据（分批处理）
3. 提供更精确的删除统计
4. 减少单次操作的负载