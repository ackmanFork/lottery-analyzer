# 代码审查持续状态

**目标：** 删除可验证的无效代码、依赖和公开接口，同时保持数据中心、预测实验室、认证与同步能力无回归。

**审查基线：** `main` 分支提交 `8e740f9`，本地与远端一致，开始时工作区清洁。

## 第一阶段发现

| 检查 | 结果 |
|---|---|
| TypeScript 严格未使用检查 | 发现 7 处真实未使用局部符号或导入 |
| 入口可达性分析 | 120 个 TS/TSX/JS 模块中，59 个由前端、服务端或测试入口可达 |
| 孤立产品组件 | `ComponentShowcase`、`AIChatBox`、`DashboardLayout`、`Map`、`ManusDialog` 等模板遗留未接入产品 |
| 孤立 UI 组件 | 45 个左右 shadcn 组件只服务于上述模板遗留或完全无入口 |
| 孤立后端集成 | LLM、地图、图像、语音、存储、Data API、Heartbeat SDK 均无运行时引用 |
| 未消费公开 API | `lottery.listAll` 与 `lottery.getById` 无前端或测试调用；底层查询仍有内部用途 |
| 未使用导出 | `StatBall`、部分错误构造器和部分旧认证类型无项目引用 |

## 删除原则

只有同时满足以下条件的代码才会删除：

1. 不在前端入口、服务端入口、测试入口或配置入口的静态可达图中；
2. 全仓库不存在运行时、类型或动态字符串引用；
3. 删除后通过 `tsc --noUnusedLocals --noUnusedParameters`、完整测试和生产构建；
4. 浏览器回归确认核心路由与交互正常。

`server/_core/types/cookie.d.ts` 虽然没有显式 import，但属于 TypeScript 自动加载的模块声明，暂不按普通孤立文件处理，需通过删除实验验证。

## 下一步

继续人工审查后端数据、同步、认证与路由边界，再审查前端路由、页面和依赖；随后分批删除并在每批后验证。

## 后端审查结论

| 级别 | 发现 | 处理策略 |
|---|---|---|
| 高 | `lottery.fetchBatch` 按每条记录执行“查重 + 插入”，绕过已存在的批量幂等同步服务 | 删除旧批量抓取 procedure；自动同步统一由数据中心调用 `dataPlatform.sync` |
| 中 | `lottery.fetchLatest`、`fetchRecentLotteryData` 与乐彩网单期解析只服务旧导入链路 | 移除未消费或重复的抓取导出与解析分支 |
| 中 | `lottery.listAll`、`lottery.getById` 未被前端或测试消费 | 从公开 tRPC 契约中移除；保留内部数据库查询供编辑和数据集服务使用 |
| 中 | 周期回调的 500 JSON 响应直接返回堆栈 | 仅写服务端日志，客户端保留任务上下文和通用错误信息 |
| 低 | `dataPlatform.bindSchedule` 手工重复管理员角色判断 | 改用现有 `adminProcedure`，移除冗余 `TRPCError` 和 `protectedProcedure` 引入 |
| 低 | Cookie 工具保留未使用主机/IP 辅助函数和整段注释遗留 | 删除未使用符号与注释分支 |
| 低 | `cookie@1.0.2` 自带类型声明，手工 `cookie.d.ts` 冗余 | 删除本地兼容声明文件 |
| 低 | 共享错误模块仅使用 403 构造器 | 删除未使用的 400/401/404 构造器，保留 `HttpError` 和 `ForbiddenError` |

同步回调不直接使用 `server/_core/heartbeat.ts` 的任务管理 SDK；该 SDK 目前是可选的未来站内任务管理能力。为避免误删刚交付的可部署扩展点，本轮保留该模块，除非前端和管理 API 也被明确移除。

## 前端审查结论

| 级别 | 发现 | 处理策略 |
|---|---|---|
| 高 | `ComponentShowcase.tsx` 为 1,437 行未路由模板演示页，携带未使用 state 和调试输出 | 整页删除，不保留演示路由或占位入口 |
| 高 | `DashboardLayout`、`DashboardLayoutSkeleton`、`ui/sidebar`、`useMobile` 构成未接入的后台模板簇 | 整组删除，当前产品已使用 `PageLayout` 顶部导航 |
| 中 | `AIChatBox`、`Map`、`ManusDialog` 未被任何产品页面消费 | 删除未接入模板组件 |
| 中 | 仅 8 个 UI 基础组件可达；其余 45 个左右 UI 文件仅服务模板演示 | 保留 alert-dialog、button、dialog、input、label、sonner、table、tooltip，删除其余孤立 UI 文件 |
| 中 | 31 个 npm 包仅由孤立模板簇消费 | 在源文件删除后通过 `pnpm remove` 清除 Radix 模块、日历、表单、轮播、抽屉、Markdown、可调面板等无效依赖 |
| 低 | `StatBall`、数据分析页 `reds`、数据中心 `CloudDownload`、Vite 的 `fs` 导入未被使用 | 删除局部死代码并启用严格 TypeScript 未使用检查作为持续约束 |
| 低 | 数据录入页仍有旧自动抓取 UI，而数据中心已承担同步与审计职责 | 移除重复抓取控件，保留手动录入并提供数据中心入口；防止再次绕过统一同步服务 |

登录地址工具在未配置 OAuth 环境变量时返回安全的 `#`，且没有在渲染期写入副作用；无需因本轮清理而删除。
