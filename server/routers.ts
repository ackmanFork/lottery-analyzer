import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { dataPlatformRouter } from "./dataPlatformRouter";
import { canonicalizeDrawNumber } from "./lotteryData";
import { predictionRouter } from "./predictionRouter";

const redBallSchema = z.number().int().min(1).max(33);
const blueBallSchema = z.number().int().min(1).max(16);

function isCalendarDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const drawNumberSchema = z
  .string()
  .min(1, "期号不能为空")
  .regex(/^\d{5,7}$/, "期号格式不正确，应为5-7位数字");

const drawDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式不正确，应为 YYYY-MM-DD")
  .refine(isCalendarDate, "日期无效");

function validateRedBalls(reds: number[]): { valid: boolean; sorted: number[]; error?: string } {
  if (new Set(reds).size !== 6) {
    return { valid: false, sorted: reds, error: "6个红球号码不能重复" };
  }
  return { valid: true, sorted: [...reds].sort((a, b) => a - b) };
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
    list: publicProcedure
      .input(
        z.object({
          sortBy: z.enum(["date", "number"]).optional().default("date"),
          order: z.enum(["asc", "desc"]).optional().default("desc"),
          page: z.number().int().min(1).optional().default(1),
          pageSize: z.number().int().min(1).max(100).optional().default(50),
        })
      )
      .query(({ input }) => db.getLotteryDrawsPaginated(input.sortBy, input.order, input.page, input.pageSize)),

    create: adminProcedure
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
        const { valid, sorted, error } = validateRedBalls([
          input.red1,
          input.red2,
          input.red3,
          input.red4,
          input.red5,
          input.red6,
        ]);
        if (!valid) throw new Error(error);

        const drawNumber = canonicalizeDrawNumber(input.drawNumber);
        if (await db.getLotteryDrawByNumber(drawNumber)) {
          throw new Error(`期号 ${drawNumber} 已存在`);
        }

        return db.createLotteryDraw({
          drawNumber,
          drawDate: new Date(`${input.drawDate}T00:00:00Z`),
          red1: sorted[0],
          red2: sorted[1],
          red3: sorted[2],
          red4: sorted[3],
          red5: sorted[4],
          red6: sorted[5],
          blue: input.blue,
        });
      }),

    update: adminProcedure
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
        const redFields = [data.red1, data.red2, data.red3, data.red4, data.red5, data.red6];

        if (redFields.some((value) => value !== undefined)) {
          const current = await db.getLotteryDrawById(id);
          if (!current) throw new Error("记录不存在");

          const { valid, sorted, error } = validateRedBalls([
            data.red1 ?? current.red1,
            data.red2 ?? current.red2,
            data.red3 ?? current.red3,
            data.red4 ?? current.red4,
            data.red5 ?? current.red5,
            data.red6 ?? current.red6,
          ]);
          if (!valid) throw new Error(error);

          [data.red1, data.red2, data.red3, data.red4, data.red5, data.red6] = sorted;
        }

        if (data.drawNumber) {
          data.drawNumber = canonicalizeDrawNumber(data.drawNumber);
          const existing = await db.getLotteryDrawByNumber(data.drawNumber);
          if (existing && existing.id !== id) {
            throw new Error(`期号 ${data.drawNumber} 已被其他记录使用`);
          }
        }

        return db.updateLotteryDraw(id, {
          ...data,
          ...(drawDate ? { drawDate: new Date(`${drawDate}T00:00:00Z`) } : {}),
        });
      }),

    delete: adminProcedure
      .input(z.object({ id: z.number().int() }))
      .mutation(async ({ input }) => {
        await db.deleteLotteryDraw(input.id);
        return { success: true };
      }),

    redBallFrequency: publicProcedure.query(() => db.getRedBallFrequency()),
    blueBallFrequency: publicProcedure.query(() => db.getBlueBallFrequency()),
    trend: publicProcedure
      .input(z.object({ limit: z.number().int().min(1).max(200).optional().default(50) }))
      .query(({ input }) => db.getNumberTrend(input.limit)),
    stats: publicProcedure.query(() => db.getLotteryStats()),
    missingAnalysis: publicProcedure
      .input(z.object({ limit: z.number().int().min(1).max(200).optional().default(50) }))
      .query(({ input }) => db.getMissingAnalysis(input.limit)),
  }),
});

export type AppRouter = typeof appRouter;
