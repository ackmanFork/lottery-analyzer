import { z } from "zod";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { clearLotteryDatasetCache, getLotteryDataPlatformOverview } from "./lotteryDataService";
import { getLotterySourceCatalog, probeLotterySources } from "./lotteryFetcher";
import { runLotterySync } from "./lotterySyncService";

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
        sourceCatalog: getLotterySourceCatalog(),
      },
      methodology: {
        completeness: "按每个自然年已观测的最小与最大期号区间计算内部连续性，不虚构未来期数。",
        qualityScore: "完整率为主，结合非法记录、冲突和内部缺期扣分。",
      },
    };
  }),

  sourceHealth: adminProcedure
    .input(z.object({ force: z.boolean().optional().default(false) }))
    .query(({ input }) => probeLotterySources(input.force)),

  bindSchedule: adminProcedure
    .input(
      z.object({
        taskUid: z.string().min(1).max(65),
        cronExpression: z.string().refine(
          (value) => value.trim().split(/\s+/).length === 6,
          "cron 必须使用包含秒字段的六段 UTC 表达式"
        ),
      })
    )
    .mutation(({ input }) => {
      if (!process.env.DATABASE_URL) {
        throw new Error("当前环境未配置数据库");
      }
      return db.bindLotterySyncSchedule(input.taskUid, input.cronExpression);
    }),

  sync: adminProcedure
    .input(z.object({ mode: z.enum(["full", "incremental"]) }))
    .mutation(async ({ input }) => {
      if (!process.env.DATABASE_URL) {
        throw new Error("当前环境未配置数据库，不能执行写入同步；仍可使用全量在线数据进行只读分析。");
      }
      const result = await runLotterySync(input.mode, "manual");
      clearLotteryDatasetCache();
      return result;
    }),
});
