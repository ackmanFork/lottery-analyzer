import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, date, index } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * 双色球开奖记录表
 *
 * 数据约束（应用层保证）：
 * - red1~red6: 范围 1-33，6个互不相同，按升序存储
 * - blue: 范围 1-16
 * - drawNumber: 5-7位数字字符串，唯一
 * - drawDate: 合法日期
 */
export const lotteryDraws = mysqlTable("lottery_draws", {
  id: int("id").autoincrement().primaryKey(),
  /** 期号，例如：2024001 */
  drawNumber: varchar("drawNumber", { length: 20 }).notNull().unique(),
  /** 开奖日期 */
  drawDate: date("drawDate").notNull(),
  /** 红球1（1-33，升序排列中最小） */
  red1: int("red1").notNull(),
  /** 红球2 */
  red2: int("red2").notNull(),
  /** 红球3 */
  red3: int("red3").notNull(),
  /** 红球4 */
  red4: int("red4").notNull(),
  /** 红球5 */
  red5: int("red5").notNull(),
  /** 红球6（升序排列中最大） */
  red6: int("red6").notNull(),
  /** 蓝球（1-16） */
  blue: int("blue").notNull(),
  /** 数据来源标识，用于追踪全量/增量同步来源 */
  source: varchar("source", { length: 32 }).default("manual").notNull(),
  /** 上游记录最后一次同步时间 */
  sourceUpdatedAt: timestamp("sourceUpdatedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LotteryDraw = typeof lotteryDraws.$inferSelect;
export type InsertLotteryDraw = typeof lotteryDraws.$inferInsert;

/**
 * 数据同步运行记录。同步服务幂等，运行表用于可观测、失败定位和产品展示。
 */
export const lotterySyncRuns = mysqlTable("lottery_sync_runs", {
  id: int("id").autoincrement().primaryKey(),
  mode: mysqlEnum("mode", ["full", "incremental"]).notNull(),
  trigger: mysqlEnum("trigger", ["manual", "scheduled", "system"]).notNull(),
  status: mysqlEnum("status", ["running", "success", "partial", "failed"]).default("running").notNull(),
  source: varchar("source", { length: 32 }),
  sourceLabel: varchar("sourceLabel", { length: 128 }),
  fetchedCount: int("fetchedCount").default(0).notNull(),
  validCount: int("validCount").default(0).notNull(),
  insertedCount: int("insertedCount").default(0).notNull(),
  updatedCount: int("updatedCount").default(0).notNull(),
  unchangedCount: int("unchangedCount").default(0).notNull(),
  invalidCount: int("invalidCount").default(0).notNull(),
  conflictCount: int("conflictCount").default(0).notNull(),
  qualityScoreTenths: int("qualityScoreTenths"),
  errorSummary: text("errorSummary"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type LotterySyncRun = typeof lotterySyncRuns.$inferSelect;
export type InsertLotterySyncRun = typeof lotterySyncRuns.$inferInsert;

/** 单例周期同步配置。任务 UID 由平台创建任务后绑定。 */
export const lotterySyncSettings = mysqlTable(
  "lottery_sync_settings",
  {
    id: int("id").primaryKey(),
    scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
    cronExpression: varchar("cronExpression", { length: 64 }).default("0 30 14 * * 2,4,0").notNull(),
    enabled: int("enabled").default(1).notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    taskUidIndex: index("lottery_sync_settings_task_uid_idx").on(table.scheduleCronTaskUid),
  })
);

export type LotterySyncSetting = typeof lotterySyncSettings.$inferSelect;
export type InsertLotterySyncSetting = typeof lotterySyncSettings.$inferInsert;
