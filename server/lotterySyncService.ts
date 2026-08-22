import * as db from "./db";
import {
  fetchFullLotteryHistory,
  fetchRecentLotteryDataDetailed,
  type LotteryFetchResult,
} from "./lotteryFetcher";
import {
  analyzeDataQuality,
  mergeUniqueDraws,
  validateLotteryData,
  type DataQualityReport,
  type LotteryDrawData,
} from "./lotteryData";

export type LotterySyncMode = "full" | "incremental";
export type LotterySyncTrigger = "manual" | "scheduled" | "system";

export interface LotterySyncResult {
  runId: number;
  mode: LotterySyncMode;
  trigger: LotterySyncTrigger;
  status: "success" | "partial";
  source: LotteryFetchResult["source"];
  sourceLabel: string;
  fetched: number;
  valid: number;
  inserted: number;
  updated: number;
  unchanged: number;
  invalid: number;
  conflicts: number;
  quality: DataQualityReport;
  completedAt: string;
}

let activeSync: Promise<LotterySyncResult> | null = null;
let activeMode: LotterySyncMode | null = null;

export function getLotterySyncRuntimeState() {
  return {
    running: activeSync !== null,
    mode: activeMode,
  };
}

async function fetchForMode(mode: LotterySyncMode): Promise<LotteryFetchResult> {
  if (mode === "full") return fetchFullLotteryHistory();
  const result = await fetchRecentLotteryDataDetailed(200);
  if (!result) throw new Error("近期增量数据源均不可用");
  return result;
}

function validUniqueRecords(records: LotteryDrawData[]) {
  const valid = records.filter(validateLotteryData);
  return {
    valid,
    unique: mergeUniqueDraws(valid).draws,
  };
}

async function executeLotterySync(mode: LotterySyncMode, trigger: LotterySyncTrigger) {
  const runId = await db.createLotterySyncRun({ mode, trigger });
  try {
    const fetched = await fetchForMode(mode);
    const quality = analyzeDataQuality(fetched.records);
    const records = validUniqueRecords(fetched.records);
    const write = await db.upsertLotteryDraws(records.unique, fetched.source);
    const status = quality.invalidRecords > 0 || quality.conflictingRecords > 0 ? "partial" : "success";
    const completedAt = new Date();

    await db.completeLotterySyncRun(runId, {
      status,
      source: fetched.source,
      sourceLabel: fetched.sourceLabel,
      fetchedCount: fetched.records.length,
      validCount: records.valid.length,
      insertedCount: write.inserted,
      updatedCount: write.updated,
      unchangedCount: write.unchanged,
      invalidCount: quality.invalidRecords,
      conflictCount: quality.conflictingRecords,
      qualityScoreTenths: Math.round(quality.qualityScore * 10),
      completedAt,
      errorSummary: quality.conflictingRecords > 0 ? `检测到 ${quality.conflictingRecords} 条期号冲突` : null,
    });

    return {
      runId,
      mode,
      trigger,
      status,
      source: fetched.source,
      sourceLabel: fetched.sourceLabel,
      fetched: fetched.records.length,
      valid: records.valid.length,
      inserted: write.inserted,
      updated: write.updated,
      unchanged: write.unchanged,
      invalid: quality.invalidRecords,
      conflicts: quality.conflictingRecords,
      quality,
      completedAt: completedAt.toISOString(),
    } satisfies LotterySyncResult;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db.completeLotterySyncRun(runId, {
      status: "failed",
      completedAt: new Date(),
      errorSummary: message.slice(0, 2000),
    });
    throw error;
  }
}

/**
 * 同一进程内只允许一个同步执行。重复请求复用同一个 Promise，避免重复抓取和写库。
 */
export async function runLotterySync(
  mode: LotterySyncMode,
  trigger: LotterySyncTrigger
): Promise<LotterySyncResult> {
  if (activeSync) return activeSync;
  activeMode = mode;
  activeSync = executeLotterySync(mode, trigger).finally(() => {
    activeSync = null;
    activeMode = null;
  });
  return activeSync;
}
