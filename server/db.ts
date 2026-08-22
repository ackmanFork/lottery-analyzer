import { eq, desc, asc, sql, count, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  users,
  lotteryDraws,
  InsertLotteryDraw,
  LotteryDraw,
  lotterySyncRuns,
  InsertLotterySyncRun,
  lotterySyncSettings,
} from "../drizzle/schema";
import { drawSignature, normalizeLotteryData, type LotteryDataSourceId, type LotteryDrawData } from "./lotteryData";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

/** 延迟创建数据库连接 */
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

// ========== 用户相关 ==========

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
    const values: InsertUser = { openId: user.openId };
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
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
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

/** 创建开奖记录 */
export async function createLotteryDraw(draw: InsertLotteryDraw): Promise<LotteryDraw> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(lotteryDraws).values(draw);
  const insertedId = Number(result[0].insertId);
  const inserted = await db.select().from(lotteryDraws).where(eq(lotteryDraws.id, insertedId)).limit(1);
  return inserted[0]!;
}

/** 获取所有开奖记录（按日期降序） */
export async function getAllLotteryDraws(sortBy: "date" | "number" = "date", order: "asc" | "desc" = "desc") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const orderFn = order === "desc" ? desc : asc;
  const orderColumn = sortBy === "date" ? lotteryDraws.drawDate : lotteryDraws.drawNumber;
  return db.select().from(lotteryDraws).orderBy(orderFn(orderColumn));
}

/** 分页获取开奖记录 */
export async function getLotteryDrawsPaginated(
  sortBy: "date" | "number" = "date",
  order: "asc" | "desc" = "desc",
  page: number = 1,
  pageSize: number = 50
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const orderFn = order === "desc" ? desc : asc;
  const orderColumn = sortBy === "date" ? lotteryDraws.drawDate : lotteryDraws.drawNumber;
  const offset = (page - 1) * pageSize;

  const [data, totalResult] = await Promise.all([
    db.select().from(lotteryDraws).orderBy(orderFn(orderColumn)).limit(pageSize).offset(offset),
    db.select({ total: count() }).from(lotteryDraws),
  ]);

  const total = totalResult[0]?.total ?? 0;

  return {
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

/** 根据 ID 获取开奖记录 */
export async function getLotteryDrawById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(lotteryDraws).where(eq(lotteryDraws.id, id)).limit(1);
  return result[0] ?? null;
}

/** 根据期号获取开奖记录 */
export async function getLotteryDrawByNumber(drawNumber: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db
    .select()
    .from(lotteryDraws)
    .where(eq(lotteryDraws.drawNumber, drawNumber))
    .limit(1);
  return result[0] ?? null;
}

/** 更新开奖记录 */
export async function updateLotteryDraw(id: number, draw: Partial<InsertLotteryDraw>): Promise<LotteryDraw> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(lotteryDraws).set(draw).where(eq(lotteryDraws.id, id));
  const updated = await db.select().from(lotteryDraws).where(eq(lotteryDraws.id, id)).limit(1);
  if (!updated[0]) throw new Error("记录不存在");
  return updated[0];
}

/** 删除开奖记录 */
export async function deleteLotteryDraw(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(lotteryDraws).where(eq(lotteryDraws.id, id));
}

/** 统计红球出现频率 */
export async function getRedBallFrequency() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const draws = await db.select().from(lotteryDraws);
  const frequency: Record<number, number> = {};

  for (let i = 1; i <= 33; i++) frequency[i] = 0;

  draws.forEach((draw) => {
    [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6].forEach((num) => {
      frequency[num] = (frequency[num] || 0) + 1;
    });
  });

  return {
    frequency,
    totalDraws: draws.length,
  };
}

/** 统计蓝球出现频率 */
export async function getBlueBallFrequency() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const draws = await db.select().from(lotteryDraws);
  const frequency: Record<number, number> = {};

  for (let i = 1; i <= 16; i++) frequency[i] = 0;

  draws.forEach((draw) => {
    frequency[draw.blue] = (frequency[draw.blue] || 0) + 1;
  });

  return {
    frequency,
    totalDraws: draws.length,
  };
}

/** 获取号码走势数据（最近 N 期） */
export async function getNumberTrend(limit: number = 50) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(lotteryDraws).orderBy(desc(lotteryDraws.drawDate)).limit(limit);
}

/** 获取统计概览 */
export async function getLotteryStats() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const draws = await db.select().from(lotteryDraws).orderBy(desc(lotteryDraws.drawDate));

  if (draws.length === 0) {
    return {
      totalDraws: 0,
      latestDraw: null,
      dateRange: null,
    };
  }

  return {
    totalDraws: draws.length,
    latestDraw: draws[0],
    dateRange: {
      from: draws[draws.length - 1].drawDate,
      to: draws[0].drawDate,
    },
  };
}

/**
 * 号码遗漏分析
 * 正确算法：从最新一期开始，找到每个号码首次出现的位置
 */
export async function getMissingAnalysis(limit: number = 50) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const draws = await db
    .select()
    .from(lotteryDraws)
    .orderBy(desc(lotteryDraws.drawDate))
    .limit(limit);

  if (draws.length === 0) {
    return { red: {}, blue: {}, drawCount: 0 };
  }

  // 红球遗漏：从最新一期往前，找到每个号码第一次出现的位置
  const redMissing: Record<number, number> = {};
  const redFound = new Set<number>();
  for (let i = 1; i <= 33; i++) redMissing[i] = draws.length; // 默认为窗口内全部遗漏

  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    const reds = [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6];
    for (const num of reds) {
      if (!redFound.has(num)) {
        redMissing[num] = i; // i 就是从最新一期开始的连续遗漏期数
        redFound.add(num);
      }
    }
    if (redFound.size === 33) break; // 所有号码都找到了
  }

  // 蓝球遗漏
  const blueMissing: Record<number, number> = {};
  const blueFound = new Set<number>();
  for (let i = 1; i <= 16; i++) blueMissing[i] = draws.length;

  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    if (!blueFound.has(draw.blue)) {
      blueMissing[draw.blue] = i;
      blueFound.add(draw.blue);
    }
    if (blueFound.size === 16) break;
  }

  return {
    red: redMissing,
    blue: blueMissing,
    drawCount: draws.length,
  };
}


// ========== 数据平台与同步运行 ==========

export interface LotteryBatchUpsertResult {
  inserted: number;
  updated: number;
  unchanged: number;
}

function databaseDrawToData(draw: LotteryDraw): LotteryDrawData {
  return normalizeLotteryData({
    drawNumber: draw.drawNumber,
    drawDate: draw.drawDate instanceof Date ? draw.drawDate.toISOString().slice(0, 10) : String(draw.drawDate),
    red1: draw.red1,
    red2: draw.red2,
    red3: draw.red3,
    red4: draw.red4,
    red5: draw.red5,
    red6: draw.red6,
    blue: draw.blue,
  });
}

/**
 * 按 drawNumber 批量幂等写入。先批量读取当前值用于精确计数，再使用数据库唯一键 upsert。
 */
export async function upsertLotteryDraws(
  drawsInput: LotteryDrawData[],
  source: LotteryDataSourceId,
  chunkSize = 300
): Promise<LotteryBatchUpsertResult> {
  const database = await getDb();
  if (!database) throw new Error("Database not available");

  const normalizedMap = new Map<string, LotteryDrawData>();
  for (const draw of drawsInput) {
    const normalized = normalizeLotteryData(draw);
    normalizedMap.set(normalized.drawNumber, normalized);
  }
  const draws = Array.from(normalizedMap.values());
  const result: LotteryBatchUpsertResult = { inserted: 0, updated: 0, unchanged: 0 };

  for (let start = 0; start < draws.length; start += chunkSize) {
    const chunk = draws.slice(start, start + chunkSize);
    const drawNumbers = chunk.map((draw) => draw.drawNumber);
    const existingRows = await database
      .select()
      .from(lotteryDraws)
      .where(inArray(lotteryDraws.drawNumber, drawNumbers));
    const existingByNumber = new Map(existingRows.map((draw) => [draw.drawNumber, draw]));

    for (const draw of chunk) {
      const existing = existingByNumber.get(draw.drawNumber);
      if (!existing) {
        result.inserted += 1;
      } else if (drawSignature(databaseDrawToData(existing)) === drawSignature(draw)) {
        result.unchanged += 1;
      } else {
        result.updated += 1;
      }
    }

    const sourceUpdatedAt = new Date();
    await database
      .insert(lotteryDraws)
      .values(
        chunk.map((draw) => ({
          ...draw,
          drawDate: new Date(`${draw.drawDate}T00:00:00Z`),
          source,
          sourceUpdatedAt,
        }))
      )
      .onDuplicateKeyUpdate({
        set: {
          drawDate: sql`VALUES(drawDate)`,
          red1: sql`VALUES(red1)`,
          red2: sql`VALUES(red2)`,
          red3: sql`VALUES(red3)`,
          red4: sql`VALUES(red4)`,
          red5: sql`VALUES(red5)`,
          red6: sql`VALUES(red6)`,
          blue: sql`VALUES(blue)`,
          source: sql`VALUES(source)`,
          sourceUpdatedAt: sql`VALUES(sourceUpdatedAt)`,
        },
      });
  }

  return result;
}

export async function createLotterySyncRun(
  input: Pick<InsertLotterySyncRun, "mode" | "trigger">
): Promise<number> {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  const insert = await database.insert(lotterySyncRuns).values({ ...input, status: "running" });
  return Number(insert[0].insertId);
}

export async function completeLotterySyncRun(
  id: number,
  update: Partial<Omit<InsertLotterySyncRun, "id" | "mode" | "trigger" | "startedAt" | "createdAt">>
) {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  await database
    .update(lotterySyncRuns)
    .set({ ...update, completedAt: update.completedAt ?? new Date() })
    .where(eq(lotterySyncRuns.id, id));
}

export async function getRecentLotterySyncRuns(limit = 10) {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  return database.select().from(lotterySyncRuns).orderBy(desc(lotterySyncRuns.startedAt)).limit(limit);
}

export async function getLotterySyncSettingByTaskUid(taskUid: string) {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  const rows = await database
    .select()
    .from(lotterySyncSettings)
    .where(eq(lotterySyncSettings.scheduleCronTaskUid, taskUid))
    .limit(1);
  return rows[0] ?? null;
}

export async function getLotterySyncSetting() {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  const rows = await database.select().from(lotterySyncSettings).where(eq(lotterySyncSettings.id, 1)).limit(1);
  return rows[0] ?? null;
}

export async function bindLotterySyncSchedule(taskUid: string, cronExpression: string) {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  await database
    .insert(lotterySyncSettings)
    .values({ id: 1, scheduleCronTaskUid: taskUid, cronExpression, enabled: 1 })
    .onDuplicateKeyUpdate({
      set: { scheduleCronTaskUid: taskUid, cronExpression, enabled: 1 },
    });
  return getLotterySyncSetting();
}

export async function getLotterySourceDistribution() {
  const database = await getDb();
  if (!database) throw new Error("Database not available");
  return database
    .select({ source: lotteryDraws.source, total: count() })
    .from(lotteryDraws)
    .groupBy(lotteryDraws.source)
    .orderBy(desc(count()));
}
