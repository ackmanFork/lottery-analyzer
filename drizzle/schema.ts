import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, date } from "drizzle-orm/mysql-core";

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
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LotteryDraw = typeof lotteryDraws.$inferSelect;
export type InsertLotteryDraw = typeof lotteryDraws.$inferInsert;
