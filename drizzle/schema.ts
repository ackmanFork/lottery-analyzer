import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, date } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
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
 * 存储每期开奖的完整信息
 */
export const lotteryDraws = mysqlTable("lottery_draws", {
  id: int("id").autoincrement().primaryKey(),
  /** 期号，例如：2024001 */
  drawNumber: varchar("drawNumber", { length: 20 }).notNull().unique(),
  /** 开奖日期 */
  drawDate: date("drawDate").notNull(),
  /** 红球1（1-33） */
  red1: int("red1").notNull(),
  /** 红球2（1-33） */
  red2: int("red2").notNull(),
  /** 红球3（1-33） */
  red3: int("red3").notNull(),
  /** 红球4（1-33） */
  red4: int("red4").notNull(),
  /** 红球5（1-33） */
  red5: int("red5").notNull(),
  /** 红球6（1-33） */
  red6: int("red6").notNull(),
  /** 蓝球（1-16） */
  blue: int("blue").notNull(),
  /** 创建时间 */
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  /** 更新时间 */
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LotteryDraw = typeof lotteryDraws.$inferSelect;
export type InsertLotteryDraw = typeof lotteryDraws.$inferInsert;
