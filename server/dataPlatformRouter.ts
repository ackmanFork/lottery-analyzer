import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { clearLotteryDatasetCache, getLotteryDataPlatformOverview } from "./lotteryDataService";
import { runLotterySync } from "./lotterySyncService";
import * as db from "./db";

export const dataPlatformRouter = router({
  overview: publicProcedure.query(async () => {
    const overview = await getLotteryDataPlatformOverview();
    return {
      ...overview,
      capabilities: {
        databaseAvailable: Boolean(process.env.DATABASE_URL),
        manualSyncAvailable: Boolean(process.env.DATABASE_URL),
        scheduledSyncReady: Boolean(process.env.DATABASE_URL),
        scheduledSyncConfigured: overview.schedule.configured,
      },
      methodology: {
        completeness: "按每个自然年已观测的最小与最大期号区间计算内部连续性，不虚构未来期数。",
        qualityScore: "完整率为主，结合非法记录、冲突和内部缺期扣分。",
      },
    };
  }),

  bindSchedule: protectedProcedure
    .input(
      z.object({
        taskUid: z.string().min(1).max(65),
        cronExpression: z.string().refine(
          (value) => value.trim().split(/\s+/).length === 6,
          "cron 必须使用包含秒字段的六段 UTC 表达式"
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "仅管理员可绑定周期同步任务" });
      }
      if (!process.env.DATABASE_URL) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "当前环境未配置数据库" });
      }
      return db.bindLotterySyncSchedule(input.taskUid, input.cronExpression);
    }),

  sync: protectedProcedure
    .input(z.object({ mode: z.enum(["full", "incremental"]) }))
    .mutation(async ({ input }) => {
      if (!process.env.DATABASE_URL) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "当前环境未配置数据库，不能执行写入同步；仍可使用全量在线数据进行只读分析。",
        });
      }
      const result = await runLotterySync(input.mode, "manual");
      clearLotteryDatasetCache();
      return result;
    }),
});
