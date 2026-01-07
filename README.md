# 双色球数据分析系统

一个基于历史开奖数据的双色球分析系统，提供号码频率统计、走势分析等多维度数据洞察。

## 功能特性

- **数据录入**：支持手动输入开奖号码和自动抓取最新数据
- **历史记录**：以表格形式展示所有历史开奖记录，支持按日期/期号排序和筛选
- **号码频率统计**：统计每个红球和蓝球的出现次数，以图表形式展示热门号码和冷门号码
- **走势分析**：展示近期号码出现趋势，包括连续未出现期数、间隔期数等指标
- **数据管理**：支持编辑和删除已录入的开奖记录

## 技术栈

### 前端
- **React 19** - UI框架
- **Tailwind CSS 4** - 样式框架
- **Recharts** - 数据可视化
- **Wouter** - 路由管理
- **shadcn/ui** - UI组件库

### 后端
- **Express 4** - Web框架
- **tRPC 11** - RPC框架
- **Drizzle ORM** - 数据库ORM
- **MySQL** - 数据库

## 项目结构

```
lottery-analyzer/
├── client/                 # 前端代码
│   ├── src/
│   │   ├── pages/         # 页面组件
│   │   ├── components/    # 可复用组件
│   │   ├── lib/           # 工具函数
│   │   └── App.tsx        # 主应用
│   └── public/            # 静态资源
├── server/                # 后端代码
│   ├── routers.ts         # tRPC路由定义
│   ├── db.ts              # 数据库查询函数
│   └── lotteryFetcher.ts  # 数据抓取模块
├── drizzle/               # 数据库迁移
│   └── schema.ts          # 数据库表定义
└── package.json           # 项目配置
```

## 快速开始

### 安装依赖
```bash
pnpm install
```

### 初始化数据库
```bash
pnpm db:push
```

### 启动开发服务器
```bash
pnpm dev
```

访问 `http://localhost:3000` 查看应用。

### 运行测试
```bash
pnpm test
```

## 数据库表结构

### users 表
存储用户信息和认证数据

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| openId | varchar | Manus OAuth ID |
| name | text | 用户名 |
| email | varchar | 邮箱 |
| role | enum | 用户角色（user/admin） |
| createdAt | timestamp | 创建时间 |
| updatedAt | timestamp | 更新时间 |

### lottery_draws 表
存储双色球开奖记录

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| drawNumber | varchar | 期号 |
| drawDate | date | 开奖日期 |
| red1-red6 | int | 红球号码（1-33） |
| blue | int | 蓝球号码（1-16） |
| createdAt | timestamp | 创建时间 |
| updatedAt | timestamp | 更新时间 |

## API 接口

### 获取开奖记录列表
```
GET /api/trpc/lottery.list
```

### 创建开奖记录
```
POST /api/trpc/lottery.create
```

### 获取红球频率
```
GET /api/trpc/lottery.redBallFrequency
```

### 获取蓝球频率
```
GET /api/trpc/lottery.blueBallFrequency
```

### 获取号码走势
```
GET /api/trpc/lottery.trend
```

## 设计风格

采用国际字体排印风格设计：
- **色彩**：纯白画布（oklch(100% 0 0)）+ 醒目红色（oklch(55% 0.22 25)）
- **字体**：无衬线字体（-apple-system, BlinkMacSystemFont, Segoe UI）
- **布局**：简洁非对称网格系统，严格而动态的视觉层次
- **细节**：细黑分割线、充足留白、红色方形装饰元素

## 开发指南

### 添加新的数据库表

1. 在 `drizzle/schema.ts` 中定义表结构
2. 运行 `pnpm db:push` 生成迁移文件
3. 在 `server/db.ts` 中添加查询函数
4. 在 `server/routers.ts` 中创建 tRPC 过程

### 添加新的前端页面

1. 在 `client/src/pages/` 中创建新组件
2. 在 `client/src/App.tsx` 中注册路由
3. 使用 `trpc.*` hooks 调用后端 API

### 编写测试

在 `server/*.test.ts` 中编写 vitest 测试用例，运行 `pnpm test` 执行测试。

## 许可证

MIT

## 作者

Lottery Analyzer Team
