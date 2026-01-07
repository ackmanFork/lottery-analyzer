import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { fetchLatestLotteryData } from "./lotteryFetcher";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  lottery: router({
    // 获取所有开奖记录
    list: publicProcedure
      .input(z.object({
        sortBy: z.enum(['date', 'number']).optional().default('date'),
        order: z.enum(['asc', 'desc']).optional().default('desc'),
      }))
      .query(async ({ input }) => {
        return db.getAllLotteryDraws(input.sortBy, input.order);
      }),
    
    // 创建开奖记录
    create: protectedProcedure
      .input(z.object({
        drawNumber: z.string().min(1),
        drawDate: z.string(), // 格式：YYYY-MM-DD
        red1: z.number().min(1).max(33),
        red2: z.number().min(1).max(33),
        red3: z.number().min(1).max(33),
        red4: z.number().min(1).max(33),
        red5: z.number().min(1).max(33),
        red6: z.number().min(1).max(33),
        blue: z.number().min(1).max(16),
      }))
      .mutation(async ({ input }) => {
        const { drawDate, ...rest } = input;
        return db.createLotteryDraw({
          ...rest,
          drawDate: new Date(drawDate),
        });
      }),
    
    // 更新开奖记录
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        drawNumber: z.string().min(1).optional(),
        drawDate: z.string().optional(),
        red1: z.number().min(1).max(33).optional(),
        red2: z.number().min(1).max(33).optional(),
        red3: z.number().min(1).max(33).optional(),
        red4: z.number().min(1).max(33).optional(),
        red5: z.number().min(1).max(33).optional(),
        red6: z.number().min(1).max(33).optional(),
        blue: z.number().min(1).max(16).optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, drawDate, ...data } = input;
        const updateData = {
          ...data,
          ...(drawDate ? { drawDate: new Date(drawDate) } : {}),
        };
        return db.updateLotteryDraw(id, updateData);
      }),
    
    // 删除开奖记录
    delete: protectedProcedure
      .input(z.object({
        id: z.number(),
      }))
      .mutation(async ({ input }) => {
        await db.deleteLotteryDraw(input.id);
        return { success: true };
      }),
    
    // 获取红球频率统计
    redBallFrequency: publicProcedure.query(async () => {
      return db.getRedBallFrequency();
    }),
    
    // 获取蓝球频率统计
    blueBallFrequency: publicProcedure.query(async () => {
      return db.getBlueBallFrequency();
    }),
    
    // 获取号码走势
    trend: publicProcedure
      .input(z.object({
        limit: z.number().optional().default(30),
      }))
      .query(async ({ input }) => {
        return db.getNumberTrend(input.limit);
      }),
    
    // 抓取最新开奖数据
    fetchLatest: protectedProcedure.mutation(async () => {
      const data = await fetchLatestLotteryData();
      
      if (!data) {
        return {
          success: false,
          message: "无法获取最新开奖数据，请手动输入",
        };
      }
      
      try {
        // 检查是否已存在该期号
        const draws = await db.getAllLotteryDraws();
        const exists = draws.some(d => d.drawNumber === data.drawNumber);
        
        if (exists) {
          return {
            success: false,
            message: `期号 ${data.drawNumber} 已存在`,
          };
        }
        
        // 保存到数据库
        await db.createLotteryDraw({
          ...data,
          drawDate: new Date(data.drawDate),
        });
        
        return {
          success: true,
          message: "成功抓取并保存最新开奖数据",
          data,
        };
      } catch (error) {
        return {
          success: false,
          message: "保存数据失败",
        };
      }
    }),
  }),
});

export type AppRouter = typeof appRouter;
