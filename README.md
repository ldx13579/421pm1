# 社区养老系统

一个完整的社区养老系统，包含前后端实现，支持本地部署运行。

## 功能模块

### 老人模块（家属端）
- ✅ 家属注册登录
- ✅ 修改个人信息
- ✅ 添加老人信息（年龄、健康状况、既往病史、饮食禁忌等）
- ✅ 老人信息管理（增删改查）
- ✅ 创建预约服务
- ✅ 查看服务记录

### 护工模块
- ✅ 护工注册登录
- ✅ 修改个人信息
- ✅ 查看预约订单
- ✅ 确认服务、标记服务完成
- ✅ 记录上门服务详情、老人健康状况

### 医护模块
- ✅ 医护人员注册登录
- ✅ 查看服务记录
- ✅ 查看老人健康状况

## 技术栈

### 后端
- **Node.js** + **Express** - Web框架
- **SQLite** - 数据库（轻量级，无需额外安装）
- **JWT** - 用户认证
- **bcryptjs** - 密码加密
- **cors** - 跨域处理

### 前端
- **HTML5** + **CSS3** + **JavaScript** - 原生前端技术
- **Font Awesome** - 图标库
- 响应式设计，支持移动端

## 项目结构

```
421pm1/
├── backend/                    # 后端代码
│   ├── database/              # 数据库相关
│   │   ├── init.sql          # 数据库初始化脚本
│   │   └── db.js             # 数据库连接封装
│   ├── middleware/            # 中间件
│   │   └── auth.js           # JWT认证中间件
│   ├── routes/                # API路由
│   │   ├── auth.js           # 用户认证API
│   │   ├── elders.js         # 老人信息API
│   │   ├── appointments.js   # 预约订单API
│   │   └── service-records.js # 服务记录API
│   ├── .env                   # 环境变量配置
│   ├── package.json           # 后端依赖配置
│   └── server.js             # 后端入口文件
├── frontend/                   # 前端代码
│   ├── css/                   # 样式文件
│   │   └── style.css         # 主样式文件
│   ├── js/                    # JavaScript文件
│   │   ├── api.js            # API封装
│   │   ├── app.js            # 通用工具函数
│   │   ├── family.js         # 家属端逻辑
│   │   └── caregiver.js      # 护工端逻辑
│   ├── index.html             # 登录/注册页面
│   ├── family-dashboard.html  # 家属仪表板
│   ├── caregiver-dashboard.html # 护工仪表板
│   └── medical-dashboard.html # 医护仪表板
├── package.json               # 根项目配置
└── README.md                  # 项目说明
```

## 数据库设计

### 主要数据表

| 表名 | 说明 |
|------|------|
| `users` | 用户表（家属、护工、医护人员） |
| `family_members` | 家属详细信息表 |
| `caregivers` | 护工详细信息表 |
| `medical_staff` | 医护人员详细信息表 |
| `elders` | 老人信息表 |
| `appointments` | 预约订单表 |
| `service_records` | 服务记录表 |

### 预约订单状态

| 状态 | 说明 |
|------|------|
| `pending` | 待确认 |
| `confirmed` | 已确认 |
| `in_progress` | 进行中 |
| `completed` | 已完成 |
| `cancelled` | 已取消 |

### 服务类型

| 类型 | 说明 |
|------|------|
| `daily_care` | 日常照料 |
| `medical_care` | 医疗护理 |
| `companionship` | 陪伴服务 |
| `housekeeping` | 家政服务 |

## 安装部署

### 环境要求

- **Node.js** >= 14.0.0
- **npm** (Node.js包管理器)

### 安装步骤

1. **安装后端依赖**
   ```bash
   cd backend
   npm install
   ```

   或者在项目根目录运行：
   ```bash
   npm run install:all
   ```

2. **启动后端服务**
   ```bash
   cd backend
   npm start
   ```
   
   后端服务将在 `http://localhost:3000` 启动

3. **启动前端服务**（使用任意HTTP服务器）
   
   方法一：使用Node.js的serve（推荐）
   ```bash
   # 在项目根目录安装serve
   npm install -g serve
   
   # 启动前端
   serve frontend -p 8080
   ```

   方法二：使用Python（如果已安装）
   ```bash
   cd frontend
   python -m http.server 8080
   ```

   方法三：使用VS Code的Live Server插件
   
   在VS Code中安装"Live Server"插件，右键点击`frontend/index.html`选择"Open with Live Server"

4. **访问系统**
   
   打开浏览器访问：`http://localhost:8080`（或您启动的前端服务地址）

### 快速启动（Windows）

1. 打开命令行，进入项目目录
2. 运行：
   ```bash
   # 安装依赖
   cd backend
   npm install
   
   # 启动后端
   npm start
   ```
3. 新打开一个命令行窗口：
   ```bash
   # 进入frontend目录，使用任意HTTP服务器
   cd frontend
   npx serve -p 8080
   ```

## API接口说明

### 认证接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| POST | `/api/auth/register` | 用户注册 | 公开 |
| POST | `/api/auth/login` | 用户登录 | 公开 |
| GET | `/api/auth/profile` | 获取当前用户信息 | 已登录 |
| PUT | `/api/auth/profile` | 更新用户信息 | 已登录 |
| PUT | `/api/auth/password` | 修改密码 | 已登录 |

### 老人信息接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/elders` | 获取老人列表 | 家属 |
| GET | `/api/elders/:id` | 获取老人详情 | 家属/护工/医护 |
| POST | `/api/elders` | 添加老人 | 家属 |
| PUT | `/api/elders/:id` | 更新老人信息 | 家属 |
| DELETE | `/api/elders/:id` | 删除老人 | 家属 |

### 预约订单接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/appointments` | 获取预约列表 | 已登录 |
| GET | `/api/appointments/:id` | 获取预约详情 | 已登录 |
| POST | `/api/appointments` | 创建预约 | 家属 |
| PUT | `/api/appointments/:id/confirm` | 确认预约 | 护工 |
| PUT | `/api/appointments/:id/start` | 开始服务 | 护工 |
| PUT | `/api/appointments/:id/complete` | 完成服务 | 护工 |
| PUT | `/api/appointments/:id/cancel` | 取消预约 | 已登录 |

### 服务记录接口

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/service-records` | 获取服务记录列表 | 已登录 |
| GET | `/api/service-records/:id` | 获取服务记录详情 | 已登录 |
| POST | `/api/service-records` | 创建服务记录 | 护工 |
| PUT | `/api/service-records/:id` | 更新服务记录 | 护工 |
| DELETE | `/api/service-records/:id` | 删除服务记录 | 护工 |

## 使用说明

### 家属用户操作流程

1. **注册/登录**
   - 在登录页面选择"家属"角色
   - 新用户点击"立即注册"填写信息
   - 已有账号直接登录

2. **添加老人信息**
   - 登录后进入"老人管理"页面
   - 点击"添加老人"按钮
   - 填写老人信息（姓名、年龄、健康状况、既往病史、饮食禁忌等）
   - 保存后老人信息将显示在列表中

3. **创建预约**
   - 进入"预约管理"页面
   - 点击"创建预约"
   - 选择老人、服务类型、日期时间
   - 填写备注信息后提交

4. **查看服务记录**
   - 进入"服务记录"页面
   - 查看护工完成的服务记录和老人健康状况

### 护工用户操作流程

1. **注册/登录**
   - 在登录页面选择"护工"角色
   - 注册或登录账号

2. **处理预约订单**
   - 进入"预约订单"页面
   - 查看待确认的预约
   - 点击"确认接单"或"拒绝"
   - 服务开始时点击"开始服务"
   - 服务完成时点击"完成服务"

3. **记录服务详情**
   - 在服务进行中或完成后
   - 点击"记录服务"
   - 填写老人健康状况（血压、心率、体温等）
   - 记录服务详情和用药情况
   - 保存服务记录

### 医护人员操作流程

1. **注册/登录**
   - 在登录页面选择"医护"角色

2. **查看服务记录**
   - 查看所有老人的服务记录
   - 了解老人健康状况和护理情况

## 注意事项

1. **数据库位置**：后端启动后会自动创建数据库文件 `backend/database/care_system.db`

2. **测试账号**：首次启动时会创建一些测试数据（密码与用户名相同）：
   - 家属账号：`family1`
   - 护工账号：`caregiver1`
   - 医护账号：`medical1`

3. **密码安全**：生产环境请修改 `.env` 中的 `JWT_SECRET`

4. **跨域问题**：前端和后端需要在不同端口运行，后端已配置CORS支持

## 常见问题

### Q: 启动后端时提示"找不到模块"
A: 请确保已运行 `npm install` 安装依赖

### Q: 前端无法访问后端API
A: 请检查：
- 后端服务是否已启动（默认端口3000）
- 前端的API_BASE_URL配置是否正确
- 防火墙是否阻止了端口访问

### Q: 数据库文件在哪里
A: 数据库文件位于 `backend/database/care_system.db`，删除此文件可以重置所有数据

### Q: 如何修改服务端口
A: 修改 `backend/.env` 文件中的 `PORT` 配置

## 许可证

MIT License
