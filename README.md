# 双色球数据分析系统

基于历史开奖数据的双色球多维度分析平台，提供号码频率统计、遗漏追踪、走势可视化等专业数据洞察。

## 功能特性

### 数据管理
- **手动录入**：完整的前后端校验（红球不重复、自动排序、期号格式、日期格式）
- **自动抓取**：从中国福利彩票官网 JSON API 自动获取最新开奖数据，多数据源容错
- **批量导入**：一键导入最近 N 期历史数据，自动跳过已存在记录
- **编辑/删除**：支持对已录入记录的编辑（对话框）和删除（确认对话框）
- **分页浏览**：历史记录支持分页展示和多维度排序

### 数据分析
- **频率统计**：红球（1-33）和蓝球（1-16）出现频率，热门/冷门排行
- **遗漏分析**：每个号码从最新一期开始的连续未出现期数
- **走势图表**：红球和值走势、蓝球走势、奇偶/大小分布走势
- **统计概览**：总期数、最新开奖、数据范围等关键指标

### UI/交互
- **响应式设计**：完整的移动端适配
- **圆形渐变号码球**：直观的红蓝球视觉展示
- **进度条式排行**：频率和遗漏数据以进度条形式展示
- **Tab 切换分析**：频率统计、遗漏分析、走势图表三维度切换
- **粘性导航栏**：毛玻璃效果的固定顶部导航

## 技术栈

### 前端
- **React 19** + **TypeScript**
- **Tailwind CSS 4** + **shadcn/ui**
- **Recharts** — 数据可视化
- **Wouter** — 轻量路由
- **tRPC React Query** — 类型安全 API

### 后端
- **Express 4** + **tRPC 11**
- **Drizzle ORM** + **MySQL**
- **Zod** — 运行时校验
- **Cheerio** — HTML 解析（备用数据源）

## 项目结构

```
lottery-analyzer/
├── client/src/
│   ├── components/
│   │   ├── NavBar.tsx           # 公共导航栏
│   │   ├── PageLayout.tsx       # 公共页面布局
│   │   ├── BallDisplay.tsx      # 号码球展示组件
│   │   ├── StatsCard.tsx        # 统计卡片组件
│   │   ├── EditDrawDialog.tsx   # 编辑对话框
│   │   └── ui/                  # shadcn/ui 基础组件
│   ├── pages/
│   │   ├── Home.tsx             # 首页
│   │   ├── DataEntry.tsx        # 数据录入
│   │   ├── History.tsx          # 历史记录
│   │   └── Analysis.tsx         # 数据分析
│   └── lib/
├── server/
│   ├── routers.ts               # tRPC 路由
│   ├── db.ts                    # 数据库查询
│   ├── lotteryFetcher.ts        # 多数据源抓取
│   └── lottery.test.ts          # 单元测试
├── drizzle/
│   └── schema.ts                # 数据库表定义
└── package.json
```

## 快速开始

```bash
pnpm install      # 安装依赖
pnpm db:push       # 初始化数据库
pnpm dev           # 启动开发服务器
pnpm test          # 运行测试
```

## 数据校验规则

| 字段 | 规则 | 说明 |
|------|------|------|
| drawNumber | 5-7位数字 | 期号，如 2024001 |
| drawDate | YYYY-MM-DD | 合法日期 |
| red1-red6 | 1-33 整数 | 6个互不相同，自动升序排列 |
| blue | 1-16 整数 | 蓝球号码 |

## 许可证

MIT
