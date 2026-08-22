import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { fetchLatestLotteryData, fetchRecentLotteryData } from "./lotteryFetcher";
import { predictionRouter } from "./predictionRouter";
import { dataPlatformRouter } from "./dataPlatformRouter";

/**
 * 双色球号码校验 schema
 * 红球：1-33，6个互不相同
 * 蓝球：1-16
 */
const redBallSchema = z.number().int().min(1).max(33);
const blueBallSchema = z.number().int().min(1).max(16);

/** 期号格式：7位数字，如 2024001 */
const drawNumberSchema = z
  .string()
  .min(1, "期号不能为空")
  .regex(/^\d{5,7}$/, "期号格式不正确，应为5-7位数字");

/** 日期格式：YYYY-MM-DD */
const drawDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式不正确，应为 YYYY-MM-DD")
  .refine((val) => !isNaN(new Date(val).getTime()), "日期无效");

/**
 * 校验 6 个红球互不相同且已排序
 */
function validateRedBalls(reds: number[]): { valid: boolean; sorted: number[]; error?: string } {
  const unique = new Set(reds);
  if (unique.size !== 6) {
    return { valid: false, sorted: reds, error: "6个红球号码不能重复" };
  }
  const sorted = [...reds].sort((a, b) => a - b);
  return { valid: true, sorted };
}

export const appRouter = router({
  system: systemRouter,
  prediction: predictionRouter,
  dataPlatform: dataPlatformRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  lottery: router({
    /** 获取开奖记录列表（支持分页） */
    list: publicProcedure
      .input(
        z.object({
          sortBy: z.enum(["date", "number"]).optional().default("date"),
          order: z.enum(["asc", "desc"]).optional().default("desc"),
          page: z.number().int().min(1).optional().default(1),
          pageSize: z.number().int().min(1).max(100).optional().default(50),
        })
      )
      .query(async ({ input }) => {
        return db.getLotteryDrawsPaginated(input.sortBy, input.order, input.page, input.pageSize);
      }),

    /** 获取全部记录（用于统计） */
    listAll: publicProcedure.query(async () => {
      return db.getAllLotteryDraws();
    }),

    /** 根据 ID 获取单条记录 */
    getById: publicProcedure
      .input(z.object({ id: z.number().int() }))
      .query(async ({ input }) => {
        const draw = await db.getLotteryDrawById(input.id);
        if (!draw) throw new Error("记录不存在");
        return draw;
      }),

    /** 创建开奖记录 */
    create: protectedProcedure
      .input(
        z.object({
          drawNumber: drawNumberSchema,
          drawDate: drawDateSchema,
          red1: redBallSchema,
          red2: redBallSchema,
          red3: redBallSchema,
          red4: redBallSchema,
          red5: redBallSchema,
          red6: redBallSchema,
          blue: blueBallSchema,
        })
      )
      .mutation(async ({ input }) => {
        const reds = [input.red1, input.red2, input.red3, input.red4, input.red5, input.red6];
        const { valid, sorted, error } = validateRedBalls(reds);
        if (!valid) throw new Error(error);

        // 检查期号是否已存在
        const existing = await db.getLotteryDrawByNumber(input.drawNumber);
        if (existing) throw new Error(`期号 ${input.drawNumber} 已存在`);

        return db.createLotteryDraw({
          drawNumber: input.drawNumber,
          drawDate: new Date(input.drawDate),
          red1: sorted[0],
          red2: sorted[1],
          red3: sorted[2],
          red4: sorted[3],
          red5: sorted[4],
          red6: sorted[5],
          blue: input.blue,
        });
      }),

    /** 更新开奖记录 */
    update: protectedProcedure
      .input(
        z.object({
          id: z.number().int(),
          drawNumber: drawNumberSchema.optional(),
          drawDate: drawDateSchema.optional(),
          red1: redBallSchema.optional(),
          red2: redBallSchema.optional(),
          red3: redBallSchema.optional(),
          red4: redBallSchema.optional(),
          red5: redBallSchema.optional(),
          red6: redBallSchema.optional(),
          blue: blueBallSchema.optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, drawDate, ...data } = input;

        // 如果更新了红球，需要校验完整性
        const redFields = [data.red1, data.red2, data.red3, data.red4, data.red5, data.red6];
        const hasRedUpdate = redFields.some((v) => v !== undefined);

        if (hasRedUpdate) {
          // 获取当前记录，合并未更新的字段
          const current = await db.getLotteryDrawById(id);
          if (!current) throw new Error("记录不存在");

          const merged = [
            data.red1 ?? current.red1,
            data.red2 ?? current.red2,
            data.red3 ?? current.red3,
            data.red4 ?? current.red4,
            data.red5 ?? current.red5,
            data.red6 ?? current.red6,
          ];
          const { valid, sorted, error } = validateRedBalls(merged);
          if (!valid) throw new Error(error);

          data.red1 = sorted[0];
          data.red2 = sorted[1];
          data.red3 = sorted[2];
          data.red4 = sorted[3];
          data.red5 = sorted[4];
          data.red6 = sorted[5];
        }

        // 检查期号是否与其他记录冲突
        if (data.drawNumber) {
          const existing = await db.getLotteryDrawByNumber(data.drawNumber);
          if (existing && existing.id !== id) {
            throw new Error(`期号 ${data.drawNumber} 已被其他记录使用`);
          }
        }

        const updateData = {
          ...data,
          ...(drawDate ? { drawDate: new Date(drawDate) } : {}),
        };
        return db.updateLotteryDraw(id, updateData);
      }),

    /** 删除开奖记录 */
    delete: protectedProcedure
      .input(z.object({ id: z.number().int() }))
      .mutation(async ({ input }) => {
        await db.deleteLotteryDraw(input.id);
        return { success: true };
      }),

    /** 获取红球频率统计 */
    redBallFrequency: publicProcedure.query(async () => {
      return db.getRedBallFrequency();
    }),

    /** 获取蓝球频率统计 */
    blueBallFrequency: publicProcedure.query(async () => {
      return db.getBlueBallFrequency();
    }),

    /** 获取号码走势（最近 N 期） */
    trend: publicProcedure
      .input(z.object({ limit: z.number().int().min(1).max(200).optional().default(50) }))
      .query(async ({ input }) => {
        return db.getNumberTrend(input.limit);
      }),

    /** 获取统计概览 */
    stats: publicProcedure.query(async () => {
      return db.getLotteryStats();
    }),

    /** 获取号码遗漏数据 */
    missingAnalysis: publicProcedure
      .input(z.object({ limit: z.number().int().min(1).max(200).optional().default(50) }))
      .query(async ({ input }) => {
        return db.getMissingAnalysis(input.limit);
      }),

    /** 抓取最新开奖数据 */
    fetchLatest: protectedProcedure.mutation(async () => {
      const data = await fetchLatestLotteryData();

      if (!data) {
        return {
          success: false,
          message: "无法获取最新开奖数据，请手动输入",
        };
      }

      try {
        const existing = await db.getLotteryDrawByNumber(data.drawNumber);
        if (existing) {
          return {
            success: false,
            message: `期号 ${data.drawNumber} 已存在`,
          };
        }

        await db.createLotteryDraw({
          ...data,
          drawDate: new Date(data.drawDate),
        });

        return {
          success: true,
          message: `成功抓取并保存第 ${data.drawNumber} 期开奖数据`,
          data,
        };
      } catch (error) {
        return {
          success: false,
          message: "保存数据失败",
        };
      }
    }),

    /** 批量抓取历史数据 */
    fetchBatch: protectedProcedure
      .input(z.object({ count: z.number().int().min(1).max(100).optional().default(30) }))
      .mutation(async ({ input }) => {
        const dataList = await fetchRecentLotteryData(input.count);

        if (dataList.length === 0) {
          return {
            success: false,
            message: "无法获取历史开奖数据",
            imported: 0,
            skipped: 0,
          };
        }

        let imported = 0;
        let skipped = 0;

        for (const data of dataList) {
          try {
            const existing = await db.getLotteryDrawByNumber(data.drawNumber);
            if (existing) {
              skipped++;
              continue;
            }
            await db.createLotteryDraw({
              ...data,
              drawDate: new Date(data.drawDate),
            });
            imported++;
          } catch {
            skipped++;
          }
        }

        return {
          success: true,
          message: `成功导入 ${imported} 期数据，跳过 ${skipped} 期（已存在或无效）`,
          imported,
          skipped,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
