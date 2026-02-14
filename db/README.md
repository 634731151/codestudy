# 数据库使用说明

## 📁 文件说明

```
db/
├── schema.js      # 数据库结构定义（只需要改这个文件）
└── README.md      # 使用说明（本文件）

cloudfunctions/
├── initDatabase/  # 初始化数据库云函数
└── saveProfile/   # 保存档案云函数
```

## 🚀 第一步：初始化数据库

### 1. 上传云函数

在微信开发者工具中：
1. 右键点击 `cloudfunctions/initDatabase` 文件夹
2. 选择 "创建并部署：云端安装依赖"

### 2. 调用初始化函数

在小程序页面中调用：

```javascript
// 在 app.js 或首页的 onLoad 中调用
wx.cloud.callFunction({
  name: 'initDatabase',
  data: { collection: 'profiles' }
}).then(res => {
  console.log('数据库初始化成功', res)
}).catch(err => {
  console.error('数据库初始化失败', err)
})
```

### 3. 设置权限（重要！）

初始化完成后，打开云开发控制台：
1. 进入 "数据库"
2. 找到 `profiles` 集合
3. 点击 "权限设置"
4. 选择 "自定义权限"
5. 粘贴以下内容：

```json
{
  "read": "doc._openid == auth.openid",
  "create": true,
  "update": "doc._openid == auth.openid",
  "delete": "doc._openid == auth.openid"
}
```

## 💾 第二步：保存档案数据

### 1. 上传云函数

在微信开发者工具中：
1. 右键点击 `cloudfunctions/saveProfile` 文件夹
2. 选择 "创建并部署：云端安装依赖"

### 2. 在页面中调用

在 `profile-edit.js` 中，保存按钮的点击事件：

```javascript
// 保存草稿
saveDraft() {
  wx.cloud.callFunction({
    name: 'saveProfile',
    data: {
      profileData: this.data.formData,
      isPublish: false  // false = 草稿
    }
  }).then(res => {
    if (res.result.success) {
      wx.showToast({ title: '保存成功' })
    } else {
      wx.showToast({ title: res.result.message, icon: 'none' })
    }
  })
},

// 发布档案
publishProfile() {
  wx.cloud.callFunction({
    name: 'saveProfile',
    data: {
      profileData: this.data.formData,
      isPublish: true   // true = 发布
    }
  }).then(res => {
    if (res.result.success) {
      wx.showToast({ title: '发布成功' })
      wx.navigateBack()
    } else {
      wx.showToast({ title: res.result.message, icon: 'none' })
    }
  })
}
```

## 📝 第三步：修改数据库字段（开发中常用）

### 场景1：添加新字段

打开 `db/schema.js`，在 `PROFILE_SCHEMA` 中添加：

```javascript
// 例如在 "基础信息" 部分添加 "血型"
bloodType: {
  type: 'number',
  description: '血型',
  options: ['A型', 'B型', 'AB型', 'O型', '未知'],
  default: null
},
```

### 场景2：修改选项

找到对应的字段，修改 `options` 数组：

```javascript
// 例如修改学历选项
education: {
  type: 'number',
  description: '学历',
  options: ['小学', '初中', '高中', '中专', '大专', '本科', '硕士', '博士', '博士后'],  // 添加了博士后
  default: null
},
```

### 场景3：添加索引（优化查询）

在 `PROFILE_INDEXES` 数组中添加：

```javascript
const PROFILE_INDEXES = [
  { name: '_openid', fields: [{ _openid: 1 }] },
  { name: 'status', fields: [{ status: 1 }] },
  { name: 'gender', fields: [{ gender: 1 }] },
  { name: 'createTime', fields: [{ createTime: -1 }] },
  // 添加新的索引，例如按生日查询
  { name: 'birthday', fields: [{ birthday: 1 }] }
];
```

## 📊 数据库字段对照表

| 页面字段 | 数据库字段 | 类型 | 说明 |
|---------|-----------|------|------|
| 关系 | relation | number | 0=本人, 1=父亲... |
| 性别 | gender | number | 0=男, 1=女 |
| 出生日期 | birthday | string | 格式：YYYY-MM-DD |
| 婚史 | maritalStatus | number | 0=未婚, 1=离异, 2=丧偶 |
| 身高 | height | number | 索引值，140cm=0 |
| 体重 | weight | number | 索引值，40kg=0 |
| 学历 | education | number | 0=小学, 1=初中... |
| 从事行业 | industry | number | 0=IT互联网... |
| 月薪 | salary | number | 0=3000以下... |
| 常驻地 | location | array | [省, 市, 区] |
| 择偶年龄范围 | mateAgeRange | string | 1990年-2000年 |
| 封面照片 | coverImage | string | 云存储URL |
| 档案状态 | status | number | 0=草稿, 1=已发布, 2=已下架 |

## ❓ 常见问题

### Q: 如何查看数据库中的数据？
A: 在微信开发者工具中，点击 "云开发" → "数据库" → "profiles" 集合

### Q: 如何删除测试数据？
A: 在云开发控制台的数据库中，勾选文档后点击删除

### Q: 修改 schema.js 后需要重新部署吗？
A: 不需要！schema.js 只是配置文件，修改后立即生效

### Q: 如何添加更多集合（如收藏、消息）？
A: 
1. 在 `COLLECTIONS` 中添加新集合名称
2. 在 `initDatabase` 云函数中添加初始化逻辑
3. 创建对应的云函数（如 saveFavorite、getMessages）
