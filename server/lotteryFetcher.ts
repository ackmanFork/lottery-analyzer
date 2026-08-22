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

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};

function createFetchResult(
  source: LotteryDataSourceId,
  sourceLabel: string,
  records: FetchedLotteryData[]
): LotteryFetchResult {
  return { source, sourceLabel, records, fetchedAt: new Date().toISOString() };
}

function parseCwlRecords(payload: unknown): FetchedLotteryData[] {
  const items = (payload as { result?: Array<{ code?: string; date?: string; red?: string; blue?: string }> })?.result;
  if (!Array.isArray(items)) return [];

  return items.flatMap((item) => {
    const reds = item.red?.split(",").map(Number) ?? [];
    const entry = normalizeLotteryData({
      drawNumber: item.code ?? "",
      drawDate: item.date ?? "",
      red1: reds[0],
      red2: reds[1],
      red3: reds[2],
      red4: reds[3],
      red5: reds[4],
      red6: reds[5],
      blue: Number(item.blue),
    });
    return validateLotteryData(entry) ? [entry] : [];
  });
}

async function fetchMultipleFromCwl(count: number): Promise<FetchedLotteryData[]> {
  const response = await axios.get("https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice", {
    params: { name: "ssq", issueCount: String(count) },
    headers: { ...HEADERS, Referer: "https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/" },
    timeout: 15_000,
  });
  return parseCwlRecords(response.data);
}

export function parse500HistoryHtml(html: string, count?: number): FetchedLotteryData[] {
  const $ = cheerio.load(html);
  const records: FetchedLotteryData[] = [];
  const rows = $("#tdata tr").length > 0 ? $("#tdata tr") : $("table tbody tr");

  rows.each((_, row) => {
    if (count && records.length >= count) return false;
    const cells = $(row)
      .find("td")
      .map((__, cell) => $(cell).text().replace(/\s+/g, " ").trim())
      .get();
    if (cells.length < 9 || !/^\d{5,7}$/.test(cells[0])) return;

    const drawDate = cells.find((cell) => /^\d{4}-\d{2}-\d{2}$/.test(cell));
    if (!drawDate) return;

    const entry = normalizeLotteryData({
      drawNumber: cells[0],
      drawDate,
      red1: Number(cells[1]),
      red2: Number(cells[2]),
      red3: Number(cells[3]),
      red4: Number(cells[4]),
      red5: Number(cells[5]),
      red6: Number(cells[6]),
      blue: Number(cells[7]),
    });
    if (validateLotteryData(entry)) records.push(entry);
  });

  return records;
}

async function fetchMultipleFrom500(count: number): Promise<FetchedLotteryData[]> {
  const response = await axios.get("https://datachart.500.com/ssq/history/history.shtml", {
    params: { limit: Math.min(Math.max(count, 30), 100) },
    headers: HEADERS,
    timeout: 12_000,
    responseType: "text",
  });
  return parse500HistoryHtml(String(response.data), count);
}

/**
 * 最近 N 期抓取仅用于统一增量同步服务；按 500 历史页、福彩接口顺序降级。
 */
export async function fetchRecentLotteryDataDetailed(count = 30): Promise<LotteryFetchResult | null> {
  const sources: Array<{
    source: LotteryDataSourceId;
    sourceLabel: string;
    fetch: () => Promise<FetchedLotteryData[]>;
  }> = [
    { source: "five_hundred", sourceLabel: "500 历史数据页", fetch: () => fetchMultipleFrom500(count) },
    { source: "cwl", sourceLabel: "中国福利彩票开奖接口", fetch: () => fetchMultipleFromCwl(count) },
  ];

  for (const source of sources) {
    try {
      const records = await source.fetch();
      if (records.length > 0) return createFetchResult(source.source, source.sourceLabel, records);
    } catch (error) {
      console.warn(`[LotteryFetcher] Recent source ${source.source} failed:`, error instanceof Error ? error.message : error);
    }
  }

  return null;
}

export function parse17500Archive(text: string): FetchedLotteryData[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const fields = line.trim().split(/\s+/);
    if (fields.length < 9 || !/^20\d{5}$/.test(fields[0])) return [];

    const entry = normalizeLotteryData({
      drawNumber: fields[0],
      drawDate: fields[1],
      red1: Number(fields[2]),
      red2: Number(fields[3]),
      red3: Number(fields[4]),
      red4: Number(fields[5]),
      red5: Number(fields[6]),
      red6: Number(fields[7]),
      blue: Number(fields[8]),
    });
    return validateLotteryData(entry) ? [entry] : [];
  });
}

async function fetchFullFrom17500(): Promise<FetchedLotteryData[]> {
  const urls = ["https://e.17500.cn/getData/ssq.TXT", "http://e.17500.cn/getData/ssq.TXT"];
  let lastError: unknown;

  for (const url of urls) {
    try {
      const response = await axios.get(url, { headers: HEADERS, timeout: 20_000, responseType: "text" });
      const records = parse17500Archive(String(response.data));
      if (records.length > 1000) return records;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("17500 archive unavailable");
}

async function fetchFullFrom500(): Promise<FetchedLotteryData[]> {
  const currentYear = String(new Date().getUTCFullYear()).slice(2);
  const response = await axios.get("https://datachart.500.com/ssq/history/newinc/history.php", {
    params: { start: "03001", end: `${currentYear}999` },
    headers: HEADERS,
    timeout: 25_000,
    responseType: "text",
  });
  return parse500HistoryHtml(String(response.data));
}

/**
 * 全量抓取为数据中心的校准入口，要求至少 1,000 条有效记录才接受来源。
 */
export async function fetchFullLotteryHistory(): Promise<LotteryFetchResult> {
  const sources: Array<{
    source: LotteryDataSourceId;
    sourceLabel: string;
    fetch: () => Promise<FetchedLotteryData[]>;
  }> = [
    { source: "archive_17500", sourceLabel: "17500 全量历史文本", fetch: fetchFullFrom17500 },
    { source: "five_hundred", sourceLabel: "500 历史数据页", fetch: fetchFullFrom500 },
  ];

  for (const source of sources) {
    try {
      const records = await source.fetch();
      if (records.length > 1000) return createFetchResult(source.source, source.sourceLabel, records);
    } catch (error) {
      console.warn(`[LotteryFetcher] Full source ${source.source} failed:`, error instanceof Error ? error.message : error);
    }
  }

  throw new Error("所有全量历史数据源均不可用");
}
