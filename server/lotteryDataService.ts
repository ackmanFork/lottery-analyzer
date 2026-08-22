import * as db from "./db";
import { SSQ_RECENT_REAL_SNAPSHOT } from "./data/ssqRecentSnapshot";
import { fetchFullLotteryHistory } from "./lotteryFetcher";
import { analyzeDataQuality, type LotteryDrawData } from "./lotteryData";
import { getLotterySyncRuntimeState } from "./lotterySyncService";

const SUFFICIENT_HISTORY_RECORDS = 1000;
const FULL_DATA_CACHE_TTL_MS = 30 * 60 * 1000;

export type LotteryDatasetSource = "database" | "full_online" | "real_snapshot";

export interface LotteryDataset {
  draws: LotteryDrawData[];
  source: LotteryDatasetSource;
  sourceLabel: string;
  fetchedAt: string;
  databaseRecords: number;
  sufficientForLongWindow: boolean;
}

let fullDataCache: {
  expiresAt: number;
  dataset: LotteryDataset;
} | null = null;

function databaseDrawsToData(
  draws: Awaited<ReturnType<typeof db.getAllLotteryDraws>>
): LotteryDrawData[] {
  return draws.map((draw) => ({
    drawNumber: draw.drawNumber,
    drawDate: draw.drawDate instanceof Date ? draw.drawDate.toISOString().slice(0, 10) : String(draw.drawDate),
    red1: draw.red1,
    red2: draw.red2,
    red3: draw.red3,
    red4: draw.red4,
    red5: draw.red5,
    red6: draw.red6,
    blue: draw.blue,
  }));
}

export async function loadLotteryDataset(): Promise<LotteryDataset> {
  let databaseDraws: LotteryDrawData[] = [];
  if (process.env.DATABASE_URL) {
    try {
      databaseDraws = databaseDrawsToData(await db.getAllLotteryDraws("date", "asc"));
      if (databaseDraws.length >= SUFFICIENT_HISTORY_RECORDS) {
        return {
          draws: databaseDraws,
          source: "database",
          sourceLabel: "站内完整历史数据库",
          fetchedAt: new Date().toISOString(),
          databaseRecords: databaseDraws.length,
          sufficientForLongWindow: true,
        };
      }
    } catch (error) {
      console.warn("[LotteryDataService] Database read failed:", error instanceof Error ? error.message : error);
    }
  }

  const now = Date.now();
  if (fullDataCache && fullDataCache.expiresAt > now) {
    return {
      ...fullDataCache.dataset,
      sourceLabel: `${fullDataCache.dataset.sourceLabel}（缓存）`,
      databaseRecords: databaseDraws.length,
    };
  }

  try {
    const full = await fetchFullLotteryHistory();
    const dataset: LotteryDataset = {
      draws: full.records,
      source: "full_online",
      sourceLabel: full.sourceLabel,
      fetchedAt: full.fetchedAt,
      databaseRecords: databaseDraws.length,
      sufficientForLongWindow: full.records.length >= SUFFICIENT_HISTORY_RECORDS,
    };
    fullDataCache = { expiresAt: now + FULL_DATA_CACHE_TTL_MS, dataset };
    return dataset;
  } catch (error) {
    console.warn("[LotteryDataService] Full history unavailable:", error instanceof Error ? error.message : error);
  }

  if (databaseDraws.length > 0) {
    return {
      draws: databaseDraws,
      source: "database",
      sourceLabel: "站内历史数据库（样本未完整）",
      fetchedAt: new Date().toISOString(),
      databaseRecords: databaseDraws.length,
      sufficientForLongWindow: false,
    };
  }

  return {
    draws: SSQ_RECENT_REAL_SNAPSHOT,
    source: "real_snapshot",
    sourceLabel: "内置真实开奖快照（2026-08-22）",
    fetchedAt: "2026-08-22T00:00:00.000Z",
    databaseRecords: 0,
    sufficientForLongWindow: false,
  };
}

export async function getLotteryDataPlatformOverview() {
  const dataset = await loadLotteryDataset();
  const quality = analyzeDataQuality(dataset.draws);
  let recentRuns: Awaited<ReturnType<typeof db.getRecentLotterySyncRuns>> = [];
  let sourceDistribution: Awaited<ReturnType<typeof db.getLotterySourceDistribution>> = [];
  let syncSetting: Awaited<ReturnType<typeof db.getLotterySyncSetting>> | null = null;

  if (process.env.DATABASE_URL) {
    try {
      [recentRuns, sourceDistribution, syncSetting] = await Promise.all([
        db.getRecentLotterySyncRuns(12),
        db.getLotterySourceDistribution(),
        db.getLotterySyncSetting(),
      ]);
    } catch (error) {
      console.warn("[LotteryDataService] Sync metadata unavailable:", error instanceof Error ? error.message : error);
    }
  }

  return {
    dataset: {
      source: dataset.source,
      sourceLabel: dataset.sourceLabel,
      fetchedAt: dataset.fetchedAt,
      databaseRecords: dataset.databaseRecords,
      activeRecords: dataset.draws.length,
      sufficientForLongWindow: dataset.sufficientForLongWindow,
    },
    quality,
    latestDraws: [...dataset.draws]
      .sort((a, b) => b.drawDate.localeCompare(a.drawDate) || b.drawNumber.localeCompare(a.drawNumber))
      .slice(0, 8),
    recentRuns: recentRuns.map((run) => ({
      ...run,
      qualityScore: run.qualityScoreTenths === null ? null : run.qualityScoreTenths / 10,
    })),
    sourceDistribution,
    schedule: {
      configured: Boolean(syncSetting?.scheduleCronTaskUid),
      taskUid: syncSetting?.scheduleCronTaskUid ?? null,
      cronExpression: syncSetting?.cronExpression ?? "0 30 14 * * 2,4,0",
      enabled: syncSetting?.enabled === 1,
      callbackPath: "/api/scheduled/lottery-sync",
    },
    runtime: getLotterySyncRuntimeState(),
  };
}

export function clearLotteryDatasetCache() {
  fullDataCache = null;
}
