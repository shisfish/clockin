# 微信小程序打卡技能文档

## 项目概述
这是一个微信小程序打卡应用，主要实现日常记录打卡功能，支持自定义打卡类型。

## 技术架构

### 目录结构
```
clockin/
├── app.js                 # 全局应用
├── app.json              # 应用配置
├── app.wxss              # 全局样式
├── pages/
│   └── index/
│       ├── index.js      # 主页逻辑
│       ├── index.wxml    # 主页结构
│       ├── index.wxss    # 主页样式
│       └── index.json    # 主页配置
└── components/
    └── addTypeDialog/
        ├── addTypeDialog.js     # 弹框组件逻辑
        ├── addTypeDialog.wxml   # 弹框组件结构
        ├── addTypeDialog.wxss   # 弹框组件样式
        └── addTypeDialog.json   # 弹框组件配置
```

## 核心功能

### 1. 打卡功能
- 显示当前时间（每秒更新）
- 每日首次打卡
- 选择打卡类型
- 记录打卡时间（格式：yyyy-MM-dd HH:mm:ss）

### 2. 自定义打卡类型
- 默认类型：学习📚、运动🏃、阅读📖、其他✨
- 用户可添加自定义类型
- 支持选择 emoji 图标
- 最多添加 10 个自定义类型
- 类型名称限制：1-10 个字符，不能重复

### 3. 历史记录
- 显示最近 7 条打卡记录
- 每条记录包含：类型名称、图标、打卡时间

## 组件开发规范

### 弹框组件 (addTypeDialog)

#### 属性
- `visible`: Boolean - 控制弹框显示/隐藏

#### 事件
- `bind:cancel`: 点击取消按钮或遮罩层时触发
- `bind:confirm`: 点击确定按钮时触发，返回 `{name, icon}`

#### 使用方法
```xml
<add-type-dialog 
  visible="{{isAddTypeDialogVisible}}" 
  bind:cancel="hideAddTypeDialog"
  bind:confirm="onConfirmAddType"
/>
```

#### 父页面调用
```javascript
// 显示弹框
showAddTypeDialog() {
  this.setData({ isAddTypeDialogVisible: true });
}

// 隐藏弹框
hideAddTypeDialog() {
  this.setData({ isAddTypeDialogVisible: false });
}

// 处理确认添加
onConfirmAddType(e) {
  const { name, icon } = e.detail;
  // 处理添加逻辑
}
```

## 关键技术点

### 1. 事件处理
- 使用 `catchtap` 阻止事件冒泡
- 弹框内容区域使用 `catchtap="noop"` 防止点击关闭
- 遮罩层使用 `bindtap` 实现点击关闭

### 2. 组件通信
- 父组件通过 `properties` 传递数据给子组件
- 子组件通过 `this.triggerEvent()` 触发父组件事件

### 3. 数据存储
- 使用 `wx.setStorageSync` 和 `wx.getStorageSync` 进行本地存储
- 存储键：
  - `clockinData`: 打卡记录数组
  - `customClockTypes`: 自定义类型数组

### 4. 数据验证
- 类型名称不能为空
- 类型名称不能只包含空格
- 类型名称长度限制：1-10 个字符
- 类型名称不能重复
- 自定义类型数量限制：最多 10 个

### 5. 生命周期管理
- `onLoad()`: 页面初始化
- `onShow()`: 页面显示时（用于刷新数据）
- `onUnload()`: 页面卸载时清理定时器

## 常见问题及解决方案

### 问题 1：弹框默认显示
**原因**：没有在 data 中初始化 `isAddTypeDialogVisible: false`

**解决方案**：
```javascript
data: {
  isAddTypeDialogVisible: false  // 必须初始化为 false
}
```

### 问题 2：弹框无法关闭
**原因**：
1. 使用 `bindtap` 而不是 `catchtap`，导致事件冒泡
2. 弹框内容区域没有阻止事件冒泡

**解决方案**：
- 取消按钮和遮罩层使用 `catchtap` 绑定关闭方法
- 内容区域使用 `catchtap="noop"` 阻止事件冒泡
- 添加 noop 空函数：
```javascript
noop() {
  // 空函数，阻止事件冒泡
}
```

### 问题 3：点击弹框内容时关闭了弹框
**原因**：事件冒泡到遮罩层，触发了关闭事件

**解决方案**：在弹框内容区域添加 `catchtap="noop"`，阻止事件冒泡到遮罩层

### 问题 4：组件方法不触发
**原因**：
1. 使用 `bindtap` 而不是 `catchtap`
2. 组件事件没有正确触发

**解决方案**：
- 确保使用 `catchtap` 而不是 `bindtap`
- 检查组件的 `triggerEvent` 是否正确调用
- 确保组件的 methods 中定义了相应的方法

### 问题 5：页面结构混乱
**原因**：同时存在弹窗和独立页面两种方式

**解决方案**：
- 统一使用组件方式
- 删除无效的页面文件（pages/addType）
- 在 app.json 中移除无效页面配置

### 问题 6：UI 样式过时
**原因**：使用传统的扁平化设计，缺乏视觉吸引力

**解决方案**：
- 采用渐变色背景
- 添加卡片阴影和圆角
- 使用毛玻璃效果（backdrop-filter）
- 添加动画效果
- 优化按钮和交互反馈

## 代码规范

### 命名规范
- 文件名：使用小写驼峰命名（如：addTypeDialog）
- 函数名：使用小写驼峰命名（如：showAddTypeDialog）
- 变量名：使用小写驼峰命名（如：isAddTypeDialogVisible）

### 注释规范
- 关键函数必须添加注释
- 复杂逻辑需要详细说明
- 使用中文注释

### 错误处理
- 所有存储操作使用 try-catch 包裹
- 用户操作失败时显示友好提示
- 使用 `wx.showToast` 提供用户反馈

## 性能优化

### 1. 减少 setData 调用
- 只在数据变化时调用 setData
- 避免频繁更新（如时间显示）

### 2. 定时器管理
- 在 `onUnload()` 中清理定时器
- 避免内存泄漏

### 3. 数据加载
- 使用 `onShow()` 刷新数据
- 避免重复加载

## 扩展建议

### 1. 后端集成
- 将本地存储替换为 API 调用
- 实现数据同步
- 添加用户认证

### 2. 数据统计
- 添加打卡统计图表
- 显示打卡趋势
- 设置打卡目标

### 3. 提醒功能
- 添加定时提醒
- 自定义提醒时间
- 提醒消息推送

## 开发工具
- 微信开发者工具
- 调试模式：开启 Console 查看日志
- 真机预览：测试实际效果

## 注意事项
1. 所有用户输入都需要进行验证
2. 存储操作需要错误处理
3. 组件事件绑定使用 `catchtap` 防止冒泡
4. 定时器必须在页面卸载时清理
5. 使用标准化的日期格式：yyyy-MM-dd HH:mm:ss
