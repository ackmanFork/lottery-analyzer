import { eq, desc, asc, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, lotteryDraws, InsertLotteryDraw, LotteryDraw } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ========== 双色球数据查询函数 ==========

/**
 * 创建开奖记录
 */
export async function createLotteryDraw(draw: InsertLotteryDraw): Promise<LotteryDraw> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(lotteryDraws).values(draw);
  const insertedId = Number(result[0].insertId);
  
  const inserted = await db.select().from(lotteryDraws).where(eq(lotteryDraws.id, insertedId)).limit(1);
  return inserted[0]!;
}

/**
 * 获取所有开奖记录（按日期降序）
 */
export async function getAllLotteryDraws(sortBy: 'date' | 'number' = 'date', order: 'asc' | 'desc' = 'desc') {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const orderFn = order === 'desc' ? desc : asc;
  const orderColumn = sortBy === 'date' ? lotteryDraws.drawDate : lotteryDraws.drawNumber;
  
  return db.select().from(lotteryDraws).orderBy(orderFn(orderColumn));
}

/**
 * 根据ID获取开奖记录
 */
export async function getLotteryDrawById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(lotteryDraws).where(eq(lotteryDraws.id, id)).limit(1);
  return result[0];
}

/**
 * 更新开奖记录
 */
export async function updateLotteryDraw(id: number, draw: Partial<InsertLotteryDraw>): Promise<LotteryDraw> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(lotteryDraws).set(draw).where(eq(lotteryDraws.id, id));
  
  const updated = await db.select().from(lotteryDraws).where(eq(lotteryDraws.id, id)).limit(1);
  return updated[0]!;
}

/**
 * 删除开奖记录
 */
export async function deleteLotteryDraw(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(lotteryDraws).where(eq(lotteryDraws.id, id));
}

/**
 * 统计红球出现频率
 */
export async function getRedBallFrequency() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const draws = await db.select().from(lotteryDraws);
  const frequency: Record<number, number> = {};
  
  // 初始化1-33的频率为0
  for (let i = 1; i <= 33; i++) {
    frequency[i] = 0;
  }
  
  // 统计每个红球的出现次数
  draws.forEach(draw => {
    [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6].forEach(num => {
      frequency[num] = (frequency[num] || 0) + 1;
    });
  });
  
  return frequency;
}

/**
 * 统计蓝球出现频率
 */
export async function getBlueBallFrequency() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const draws = await db.select().from(lotteryDraws);
  const frequency: Record<number, number> = {};
  
  // 初始化1-16的频率为0
  for (let i = 1; i <= 16; i++) {
    frequency[i] = 0;
  }
  
  // 统计蓝球的出现次数
  draws.forEach(draw => {
    frequency[draw.blue] = (frequency[draw.blue] || 0) + 1;
  });
  
  return frequency;
}

/**
 * 获取号码走势数据（最近N期）
 */
export async function getNumberTrend(limit: number = 30) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(lotteryDraws).orderBy(desc(lotteryDraws.drawDate)).limit(limit);
}
