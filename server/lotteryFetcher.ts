import axios from "axios";
import * as cheerio from "cheerio";
import {
  normalizeLotteryData,
  validateLotteryData,
  type LotteryDataSourceId,
  type LotteryDrawData,
} from "./lotteryData";

export type FetchedLotteryData = LotteryDrawData;

export interface LotteryFetchResult {
  source: LotteryDataSourceId;
  sourceLabel: string;
  records: FetchedLotteryData[];
  fetchedAt: string;
}

export interface DataSourceAdapter {
  id: LotteryDataSourceId;
  label: string;
  supportsFull: boolean;
  supportsRecent: boolean;
  fetchFull: () => Promise<FetchedLotteryData[]>;
  fetchRecent: (limit: number) => Promise<FetchedLotteryData[]>;
}

export interface LotterySourceCatalogItem {
  id: LotteryDataSourceId;
  label: string;
  modes: Array<"full" | "incremental">;
}

export interface LotterySourceHealth extends LotterySourceCatalogItem {
  status: "healthy" | "degraded";
  checkedAt: string;
  latencyMs: number;
  validRecords: number;
  error: string | null;
}

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};

function createFetchResult(adapter: DataSourceAdapter, records: FetchedLotteryData[]): LotteryFetchResult {
  return { source: adapter.id, sourceLabel: adapter.label, records, fetchedAt: new Date().toISOString() };
}

async function retryFetch<T>(operation: () => Promise<T>, retries = 2, delayMs = 1000): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < retries) await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
  throw lastError;
}

// ------------------------------------------------------------------
// 17500 Archive Adapter (Full History Only)
// ------------------------------------------------------------------

export function parse17500Archive(text: string): FetchedLotteryData[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const fields = line.trim().split(/\s+/);
    if (fields.length < 9 || !/^20\d{5}$/.test(fields[0])) return [];
    const entry = normalizeLotteryData({
      drawNumber: fields[0],
      drawDate: fields[1],
      red1: Number(fields[2]), red2: Number(fields[3]), red3: Number(fields[4]),
      red4: Number(fields[5]), red5: Number(fields[6]), red6: Number(fields[7]),
      blue: Number(fields[8]),
    });
    return validateLotteryData(entry) ? [entry] : [];
  });
}

const archive17500Adapter: DataSourceAdapter = {
  id: "archive_17500",
  label: "17500 全量历史文本",
  supportsFull: true,
  supportsRecent: false,
  fetchFull: async () => {
    const urls = ["https://e.17500.cn/getData/ssq.TXT", "http://e.17500.cn/getData/ssq.TXT"];
    let lastError: unknown;
    for (const url of urls) {
      try {
        const response = await axios.get(url, { headers: HEADERS, timeout: 20_000, responseType: "text" });
        const records = parse17500Archive(String(response.data));
        if (records.length > 1000) return records;
      } catch (error) { lastError = error; }
    }
    throw lastError instanceof Error ? lastError : new Error("17500 archive unavailable");
  },
  fetchRecent: async () => { throw new Error("17500 does not support incremental fetch"); }
};

// ------------------------------------------------------------------
// 500.com Adapter (Full & Recent)
// ------------------------------------------------------------------

export function parse500HistoryHtml(html: string, count?: number): FetchedLotteryData[] {
  const $ = cheerio.load(html);
  const records: FetchedLotteryData[] = [];
  const rows = $("#tdata tr").length > 0 ? $("#tdata tr") : $("table tbody tr");

  rows.each((_, row) => {
    if (count && records.length >= count) return false;
    const cells = $(row).find("td").map((__, cell) => $(cell).text().replace(/\s+/g, " ").trim()).get();
    if (cells.length < 9 || !/^\d{5,7}$/.test(cells[0])) return;
    const drawDate = cells.find((cell) => /^\d{4}-\d{2}-\d{2}$/.test(cell));
    if (!drawDate) return;

    const entry = normalizeLotteryData({
      drawNumber: cells[0], drawDate,
      red1: Number(cells[1]), red2: Number(cells[2]), red3: Number(cells[3]),
      red4: Number(cells[4]), red5: Number(cells[5]), red6: Number(cells[6]),
      blue: Number(cells[7]),
    });
    if (validateLotteryData(entry)) records.push(entry);
  });
  return records;
}

const fiveHundredAdapter: DataSourceAdapter = {
  id: "five_hundred",
  label: "500 历史数据页",
  supportsFull: true,
  supportsRecent: true,
  fetchFull: async () => {
    const currentYear = String(new Date().getUTCFullYear()).slice(2);
    const response = await axios.get("https://datachart.500.com/ssq/history/newinc/history.php", {
      params: { start: "03001", end: `${currentYear}999` },
      headers: HEADERS, timeout: 25_000, responseType: "text",
    });
    return parse500HistoryHtml(String(response.data));
  },
  fetchRecent: async (limit: number) => {
    const response = await axios.get("https://datachart.500.com/ssq/history/history.shtml", {
      params: { limit: Math.min(Math.max(limit, 30), 100) },
      headers: HEADERS, timeout: 12_000, responseType: "text",
    });
    return parse500HistoryHtml(String(response.data), limit);
  }
};

// ------------------------------------------------------------------
// CWL Official API Adapter (Recent Only)
// ------------------------------------------------------------------

function parseCwlRecords(payload: unknown): FetchedLotteryData[] {
  const items = (payload as { result?: Array<{ code?: string; date?: string; red?: string; blue?: string }> })?.result;
  if (!Array.isArray(items)) return [];

  return items.flatMap((item) => {
    const reds = item.red?.split(",").map(Number) ?? [];
    const entry = normalizeLotteryData({
      drawNumber: item.code ?? "", drawDate: item.date ?? "",
      red1: reds[0], red2: reds[1], red3: reds[2],
      red4: reds[3], red5: reds[4], red6: reds[5],
      blue: Number(item.blue),
    });
    return validateLotteryData(entry) ? [entry] : [];
  });
}

const cwlAdapter: DataSourceAdapter = {
  id: "cwl",
  label: "中国福利彩票开奖接口",
  supportsFull: false,
  supportsRecent: true,
  fetchFull: async () => { throw new Error("CWL does not support full fetch"); },
  fetchRecent: async (limit: number) => {
    const response = await axios.get("https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice", {
      params: { name: "ssq", issueCount: String(limit) },
      headers: { ...HEADERS, Referer: "https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/" },
      timeout: 15_000,
    });
    return parseCwlRecords(response.data);
  }
};

// ------------------------------------------------------------------
// Registry & Orchestration
// ------------------------------------------------------------------

const adapters = [archive17500Adapter, fiveHundredAdapter, cwlAdapter];
const SOURCE_HEALTH_TTL_MS = 10 * 60 * 1000;
let sourceHealthCache: { expiresAt: number; result: LotterySourceHealth[] } | null = null;

export function getLotterySourceCatalog(): LotterySourceCatalogItem[] {
  return adapters.map((adapter) => ({
    id: adapter.id,
    label: adapter.label,
    modes: [
      ...(adapter.supportsFull ? ["full" as const] : []),
      ...(adapter.supportsRecent ? ["incremental" as const] : []),
    ],
  }));
}

/**
 * Performs a bounded, cached capability probe. It is deliberately separate from data loading so the UI can inspect sources without coupling view rendering to external requests.
 */
export async function probeLotterySources(force = false): Promise<LotterySourceHealth[]> {
  const now = Date.now();
  if (!force && sourceHealthCache && sourceHealthCache.expiresAt > now) return sourceHealthCache.result;

  const result = await Promise.all(adapters.map(async (adapter): Promise<LotterySourceHealth> => {
    const startedAt = Date.now();
    try {
      const records = await retryFetch(
        () => adapter.supportsRecent ? adapter.fetchRecent(5) : adapter.fetchFull(),
        1
      );
      return {
        ...getLotterySourceCatalog().find((source) => source.id === adapter.id)!,
        status: records.length > 0 ? "healthy" : "degraded",
        checkedAt: new Date().toISOString(),
        latencyMs: Date.now() - startedAt,
        validRecords: records.length,
        error: records.length > 0 ? null : "来源返回空记录",
      };
    } catch (error) {
      return {
        ...getLotterySourceCatalog().find((source) => source.id === adapter.id)!,
        status: "degraded",
        checkedAt: new Date().toISOString(),
        latencyMs: Date.now() - startedAt,
        validRecords: 0,
        error: error instanceof Error ? error.message.slice(0, 160) : "来源请求失败",
      };
    }
  }));

  sourceHealthCache = { expiresAt: now + SOURCE_HEALTH_TTL_MS, result };
  return result;
}

export async function fetchRecentLotteryDataDetailed(count = 30): Promise<LotteryFetchResult | null> {
  const recentAdapters = adapters.filter(a => a.supportsRecent);
  for (const adapter of recentAdapters) {
    try {
      const records = await retryFetch(() => adapter.fetchRecent(count), 2);
      if (records.length > 0) return createFetchResult(adapter, records);
    } catch (error) {
      console.warn(`[LotteryFetcher] Recent source ${adapter.id} failed:`, error instanceof Error ? error.message : error);
    }
  }
  return null;
}

export async function fetchFullLotteryHistory(): Promise<LotteryFetchResult> {
  const fullAdapters = adapters.filter(a => a.supportsFull);
  for (const adapter of fullAdapters) {
    try {
      const records = await retryFetch(() => adapter.fetchFull(), 2);
      if (records.length > 1000) return createFetchResult(adapter, records);
    } catch (error) {
      console.warn(`[LotteryFetcher] Full source ${adapter.id} failed:`, error instanceof Error ? error.message : error);
    }
  }
  throw new Error("所有全量历史数据源均不可用");
}
