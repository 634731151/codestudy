/**
 * 数据库 Schema 定义
 * 
 * 设计理念：
 * 1. 一个用户（openid）可以创建多份档案（为自己、家人、朋友等）
 * 2. 用户与档案是一对多关系
 * 3. 每份档案有独立的档案ID（_id）
 * 4. 档案通过 _openid 字段关联到用户
 * 
 * 集合说明：
 * - users: 用户集合，记录用户信息和其创建的档案ID列表
 * - profiles: 档案集合，存储所有档案数据
 */

// ==================== 用户集合 (users) ====================
const userSchema = {
  _id: 'String',           // 系统自动生成的用户记录ID
  _openid: 'String',       // 微信用户唯一标识（用户ID）
  nickName: 'String',      // 用户昵称
  avatarUrl: 'String',     // 用户头像
  profileIds: ['String'],  // 该用户创建的所有档案ID列表
  createTime: 'Date',      // 用户记录创建时间
  updateTime: 'Date'       // 用户记录更新时间
};

// 用户集合索引
const userIndexes = [
  { name: '_openid', fields: { _openid: 1 }, unique: true },
  { name: 'createTime', fields: { createTime: -1 } }
];

// ==================== 档案集合 (profiles) ====================
const profileSchema = {
  // 系统字段
  _id: 'String',           // 档案唯一ID（档案ID）
  _openid: 'String',       // 创建者用户ID（关联到 users._openid）
  
  // 基础信息
  relation: 'Number',      // 关系：0=本人, 1=父亲, 2=母亲, 3=子女, 4=亲属, 5=亲戚, 6=朋友
  gender: 'Number',        // 性别：0=男, 1=女
  birthday: 'String',      // 出生日期：YYYY-MM-DD
  maritalStatus: 'Number', // 婚史：0=未婚, 1=离异, 2=丧偶
  height: 'Number',        // 身高索引（对应 heightOptions）
  weight: 'Number',        // 体重索引（对应 weightOptions）
  education: 'Number',     // 学历索引（对应 educationOptions）
  
  // 工作信息
  industry: 'Number',      // 从事行业索引
  job: 'Number',           // 工作内容及职务索引
  salary: 'Number',        // 月薪索引
  
  // 地区信息（数组格式：[省, 市, 区]）
  location: ['String'],    // 常驻地
  hometown: ['String'],    // 户籍地
  ancestralHome: ['String'], // 祖籍地
  
  // 个人介绍
  introduction: 'String',  // 个性介绍
  
  // 详细信息
  children: 'Number',      // 子女情况
  companyType: 'Number',   // 单位类型
  house: 'Number',         // 购房情况
  car: 'Number',           // 购车情况
  nation: 'Number',        // 民族
  zodiac: 'Number',        // 属相
  constellation: 'Number', // 星座
  figure: 'Number',        // 体型
  parents: 'Number',       // 父母状况
  marriageTime: 'Number',  // 何时结婚
  wantChildren: 'Number',  // 要孩子吗
  smoke: 'Number',         // 是否吸烟
  drink: 'Number',         // 是否喝酒
  school: 'Number',        // 毕业院校
  major: 'Number',         // 所学专业
  
  // 择偶标准
  mateAgeRange: 'String',  // 择偶年龄范围，如 "1992年-2000年"
  mateContent: 'String',   // 择偶详细内容
  
  // 照片信息
  coverImage: 'String',    // 封面照片URL
  photos: ['String'],      // 其他照片URL列表
  
  // 状态信息
  status: 'Number',        // 0=草稿, 1=已发布, 2=已下架
  isDeleted: 'Boolean',    // 是否已删除（逻辑删除标记）
  createTime: 'Date',      // 档案创建时间
  updateTime: 'Date',      // 档案更新时间
  publishTime: 'Date',     // 发布时间（status=1时有值）
  deleteTime: 'Date'       // 删除时间（isDeleted=true时有值）
};

// 档案集合索引
const profileIndexes = [
  { name: '_openid', fields: { _openid: 1 } },           // 按用户查询
  { name: '_openid_isDeleted', fields: { _openid: 1, isDeleted: 1 } },  // 按用户和删除状态查询
  { name: 'status', fields: { status: 1 } },             // 按状态查询
  { name: 'gender', fields: { gender: 1 } },             // 按性别查询
  { name: 'createTime', fields: { createTime: -1 } }     // 按时间倒序
];

// ==================== 会话集合 (conversations) ====================
const conversationSchema = {
  _id: 'String',           // 会话ID（两个用户openid排序后拼接）
  participants: ['String'], // 参与者的openid列表，如 [openid1, openid2]
  lastMessage: {
    content: 'String',    // 最后一条消息内容
    type: 'String',       // 消息类型：text, image等
    senderId: 'String',  // 发送者openid
    createdAt: 'Date'     // 消息创建时间
  },
  updatedAt: 'Date'       // 会话更新时间
};

// 会话集合索引
const conversationIndexes = [
  { name: '_id', fields: { _id: 1 } },
  { name: 'participants', fields: { participants: 1 } },
  { name: 'updatedAt', fields: { updatedAt: -1 } }
];

// ==================== 消息集合 (messages) ====================
const messageSchema = {
  _id: 'String',       // 消息ID
  senderId: 'String',   // 发送者openid
  receiverId: 'String', // 接收者openid
  content: 'String',   // 消息内容
  type: 'String',      // 消息类型：text, image等
  status: 'String',    // 消息状态：sent, delivered, read
  createdAt: 'Date',   // 消息创建时间
  updatedAt: 'Date'    // 消息更新时间
};

// 消息集合索引
const messageIndexes = [
  { name: 'senderId', fields: { senderId: 1 } },
  { name: 'receiverId', fields: { receiverId: 1 } },
  { name: 'createdAt', fields: { createdAt: -1 } },
  { name: 'status', fields: { status: 1 } }
];

// ==================== 数据关系说明 ====================
/**
 * 用户与档案关系：
 * 
 * users 集合                    profiles 集合
 * ┌─────────────────┐           ┌─────────────────┐
 * │ _id             │           │ _id             │
 * │ _openid  ───────┼───────────┼──► _openid      │
 * │ profileIds[]    │◄──────────┼── _id           │
 * │   [profile1_id] │           │   ...           │
 * │   [profile2_id] │           │                 │
 * └─────────────────┘           └─────────────────┘
 * 
 * 查询示例：
 * 
 * 1. 获取某用户的所有档案：
 *    db.collection('profiles').where({ _openid: userOpenid }).get()
 * 
 * 2. 获取某用户的档案ID列表：
 *    db.collection('users').where({ _openid: userOpenid }).get()
 *    返回的 profileIds 数组包含所有档案ID
 * 
 * 3. 获取某档案的详细信息：
 *    db.collection('profiles').doc(profileId).get()
 */

// ==================== 导出配置 ====================
module.exports = {
  collections: {
    USERS: 'users',
    PROFILES: 'profiles',
    CONVERSATIONS: 'conversations',
    MESSAGES: 'messages'
  },
  schemas: {
    user: userSchema,
    profile: profileSchema,
    conversation: conversationSchema,
    message: messageSchema
  },
  indexes: {
    user: userIndexes,
    profile: profileIndexes,
    conversation: conversationIndexes,
    message: messageIndexes
  }
};
