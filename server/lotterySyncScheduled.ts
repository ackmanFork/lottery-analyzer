import type { RequestHandler } from "express";
import * as db from "./db";
import { sdk } from "./_core/sdk";
import { clearLotteryDatasetCache } from "./lotteryDataService";
import { runLotterySync } from "./lotterySyncService";

export const lotterySyncScheduledHandler: RequestHandler = async (req, res) => {
  let actor: Awaited<ReturnType<typeof sdk.authenticateRequest>>;
  try {
    actor = await sdk.authenticateRequest(req);
  } catch (error) {
    return res.status(403).json({
      error: "cron-only",
      message: error instanceof Error ? error.message : "周期任务身份验证失败",
      timestamp: new Date().toISOString(),
    });
  }

  if (!actor.isCron || !actor.taskUid) {
    return res.status(403).json({
      error: "cron-only",
      message: "该入口仅接受平台周期任务身份",
      timestamp: new Date().toISOString(),
    });
  }

  try {
    if (!process.env.DATABASE_URL) {
      return res.status(503).json({
        error: "database-unavailable",
        context: { url: req.originalUrl, taskUid: actor.taskUid },
        timestamp: new Date().toISOString(),
      });
    }

    const setting = await db.getLotterySyncSettingByTaskUid(actor.taskUid);
    if (!setting) {
      return res.json({ ok: true, skipped: "orphan-task", taskUid: actor.taskUid });
    }
    if (setting.enabled !== 1) {
      return res.json({ ok: true, skipped: "schedule-disabled", taskUid: actor.taskUid });
    }

    const result = await runLotterySync("incremental", "scheduled");
    clearLotteryDatasetCache();
    return res.json({
      ok: true,
      taskUid: actor.taskUid,
      result,
    });
  } catch (error) {
    const normalized = error instanceof Error ? error : new Error(String(error));
    console.error("[LotterySyncScheduled] Incremental sync failed", {
      taskUid: actor.taskUid,
      url: req.originalUrl,
      message: normalized.message,
      stack: normalized.stack,
    });
    return res.status(500).json({
      error: "scheduled-sync-failed",
      message: "周期同步执行失败，请在服务端日志中使用任务上下文排查。",
      context: { url: req.originalUrl, taskUid: actor.taskUid },
      timestamp: new Date().toISOString(),
    });
  }
};
