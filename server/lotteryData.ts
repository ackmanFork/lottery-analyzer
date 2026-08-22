export interface LotteryDrawData {
  drawNumber: string;
  drawDate: string;
  red1: number;
  red2: number;
  red3: number;
  red4: number;
  red5: number;
  red6: number;
  blue: number;
}

export type LotteryDataSourceId = "manual" | "cwl" | "five_hundred" | "archive_17500" | "real_snapshot";

export interface DataQualityIssue {
  code:
    | "invalid_draw_number"
    | "invalid_date"
    | "future_date"
    | "invalid_red"
    | "duplicate_red"
    | "invalid_blue"
    | "duplicate_draw_number"
    | "conflicting_draw"
    | "duplicate_date"
    | "missing_draw";
  severity: "error" | "warning" | "info";
  drawNumber?: string;
  message: string;
}

export interface DataQualityReport {
  totalRecords: number;
  validRecords: number;
  uniqueRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  conflictingRecords: number;
  missingDraws: string[];
  coverageYears: number[];
  dateRange: { from: string; to: string } | null;
  expectedObservedRangeRecords: number;
  completenessRate: number;
  qualityScore: number;
  fingerprint: string;
  issues: DataQualityIssue[];
}

const DRAW_NUMBER_PATTERN = /^\d{5}$|^20\d{5}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function canonicalizeDrawNumber(value: string | number) {
  const digits = String(value).trim().replace(/\D/g, "");
  if (/^20\d{5}$/.test(digits)) return digits.slice(2);
  return digits.padStart(5, "0");
}

export function normalizeDrawDate(value: string | Date) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const normalized = String(value).trim().replace(/[/.]/g, "-");
  const match = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return normalized;
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
}

export function normalizeLotteryData(input: LotteryDrawData): LotteryDrawData {
  const reds = [input.red1, input.red2, input.red3, input.red4, input.red5, input.red6]
    .map(Number)
    .sort((a, b) => a - b);
  return {
    drawNumber: canonicalizeDrawNumber(input.drawNumber),
    drawDate: normalizeDrawDate(input.drawDate),
    red1: reds[0],
    red2: reds[1],
    red3: reds[2],
    red4: reds[3],
    red5: reds[4],
    red6: reds[5],
    blue: Number(input.blue),
  };
}

function isRealDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateLotteryData(input: LotteryDrawData) {
  const data = normalizeLotteryData(input);
  const reds = [data.red1, data.red2, data.red3, data.red4, data.red5, data.red6];
  return (
    DRAW_NUMBER_PATTERN.test(data.drawNumber) &&
    isRealDate(data.drawDate) &&
    reds.every((number) => Number.isInteger(number) && number >= 1 && number <= 33) &&
    new Set(reds).size === 6 &&
    Number.isInteger(data.blue) &&
    data.blue >= 1 &&
    data.blue <= 16
  );
}

export function drawSignature(draw: LotteryDrawData) {
  const normalized = normalizeLotteryData(draw);
  return [
    normalized.drawDate,
    normalized.red1,
    normalized.red2,
    normalized.red3,
    normalized.red4,
    normalized.red5,
    normalized.red6,
    normalized.blue,
  ].join("|");
}

export function mergeUniqueDraws(draws: LotteryDrawData[]) {
  const unique = new Map<string, LotteryDrawData>();
  const conflicts: Array<{ drawNumber: string; existing: LotteryDrawData; incoming: LotteryDrawData }> = [];

  for (const input of draws) {
    const draw = normalizeLotteryData(input);
    const existing = unique.get(draw.drawNumber);
    if (!existing) {
      unique.set(draw.drawNumber, draw);
      continue;
    }
    if (drawSignature(existing) !== drawSignature(draw)) {
      conflicts.push({ drawNumber: draw.drawNumber, existing, incoming: draw });
    }
  }

  return {
    draws: Array.from(unique.values()).sort((a, b) => a.drawDate.localeCompare(b.drawDate) || a.drawNumber.localeCompare(b.drawNumber)),
    conflicts,
    duplicateCount: Math.max(draws.length - unique.size - conflicts.length, 0),
  };
}

function yearAndIssue(drawNumber: string) {
  const canonical = canonicalizeDrawNumber(drawNumber);
  if (!/^\d{5}$/.test(canonical)) return null;
  return {
    year: 2000 + Number(canonical.slice(0, 2)),
    issue: Number(canonical.slice(2)),
  };
}

function fnv1a(input: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function analyzeDataQuality(drawsInput: LotteryDrawData[], now: Date = new Date()): DataQualityReport {
  const issues: DataQualityIssue[] = [];
  const normalized = drawsInput.map(normalizeLotteryData);
  const valid: LotteryDrawData[] = [];
  const futureBoundary = now.toISOString().slice(0, 10);

  for (const draw of normalized) {
    const reds = [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6];
    let recordValid = true;
    if (!DRAW_NUMBER_PATTERN.test(draw.drawNumber)) {
      issues.push({ code: "invalid_draw_number", severity: "error", drawNumber: draw.drawNumber, message: `期号 ${draw.drawNumber} 格式非法` });
      recordValid = false;
    }
    if (!isRealDate(draw.drawDate)) {
      issues.push({ code: "invalid_date", severity: "error", drawNumber: draw.drawNumber, message: `期号 ${draw.drawNumber} 日期非法` });
      recordValid = false;
    } else if (draw.drawDate > futureBoundary) {
      issues.push({ code: "future_date", severity: "warning", drawNumber: draw.drawNumber, message: `期号 ${draw.drawNumber} 日期晚于当前日期` });
    }
    if (!reds.every((number) => Number.isInteger(number) && number >= 1 && number <= 33)) {
      issues.push({ code: "invalid_red", severity: "error", drawNumber: draw.drawNumber, message: `期号 ${draw.drawNumber} 存在非法红球` });
      recordValid = false;
    }
    if (new Set(reds).size !== 6) {
      issues.push({ code: "duplicate_red", severity: "error", drawNumber: draw.drawNumber, message: `期号 ${draw.drawNumber} 红球重复` });
      recordValid = false;
    }
    if (!Number.isInteger(draw.blue) || draw.blue < 1 || draw.blue > 16) {
      issues.push({ code: "invalid_blue", severity: "error", drawNumber: draw.drawNumber, message: `期号 ${draw.drawNumber} 蓝球非法` });
      recordValid = false;
    }
    if (recordValid) valid.push(draw);
  }

  const merged = mergeUniqueDraws(valid);
  for (const conflict of merged.conflicts) {
    issues.push({ code: "conflicting_draw", severity: "error", drawNumber: conflict.drawNumber, message: `期号 ${conflict.drawNumber} 存在号码冲突` });
  }

  const byNumberCount = new Map<string, number>();
  for (const draw of valid) byNumberCount.set(draw.drawNumber, (byNumberCount.get(draw.drawNumber) ?? 0) + 1);
  for (const [drawNumber, count] of Array.from(byNumberCount.entries())) {
    if (count > 1) {
      issues.push({ code: "duplicate_draw_number", severity: "warning", drawNumber, message: `期号 ${drawNumber} 重复 ${count} 次` });
    }
  }

  const byDate = new Map<string, string[]>();
  for (const draw of merged.draws) byDate.set(draw.drawDate, [...(byDate.get(draw.drawDate) ?? []), draw.drawNumber]);
  for (const [date, drawNumbers] of Array.from(byDate.entries())) {
    if (drawNumbers.length > 1) {
      issues.push({ code: "duplicate_date", severity: "info", message: `${date} 对应多个期号：${drawNumbers.join("、")}` });
    }
  }

  const issuesByYear = new Map<number, Set<number>>();
  for (const draw of merged.draws) {
    const parsed = yearAndIssue(draw.drawNumber);
    if (!parsed) continue;
    const yearIssues = issuesByYear.get(parsed.year) ?? new Set<number>();
    yearIssues.add(parsed.issue);
    issuesByYear.set(parsed.year, yearIssues);
  }

  const missingDraws: string[] = [];
  let expectedObservedRangeRecords = 0;
  const coverageYears = Array.from(issuesByYear.keys()).sort((a, b) => a - b);
  for (const year of coverageYears) {
    const observed = Array.from(issuesByYear.get(year) ?? []).sort((a, b) => a - b);
    if (observed.length === 0) continue;
    const min = observed[0];
    const max = observed[observed.length - 1];
    expectedObservedRangeRecords += max - min + 1;
    const observedSet = new Set(observed);
    for (let issue = min; issue <= max; issue++) {
      if (!observedSet.has(issue)) {
        const drawNumber = `${String(year).slice(2)}${String(issue).padStart(3, "0")}`;
        missingDraws.push(drawNumber);
        issues.push({ code: "missing_draw", severity: "warning", drawNumber, message: `历史序列内部缺少期号 ${drawNumber}` });
      }
    }
  }

  const ordered = [...merged.draws].sort((a, b) => a.drawDate.localeCompare(b.drawDate) || a.drawNumber.localeCompare(b.drawNumber));
  const completenessRate = expectedObservedRangeRecords > 0 ? merged.draws.length / expectedObservedRangeRecords : 0;
  const errorCount = issues.filter((issue) => issue.severity === "error").length;
  const warningCount = issues.filter((issue) => issue.severity === "warning").length;
  const score = Math.max(0, Math.min(100, completenessRate * 100 - errorCount * 2.5 - warningCount * 0.15));
  const fingerprintPayload = ordered.map((draw) => `${draw.drawNumber}:${drawSignature(draw)}`).join("\n");

  return {
    totalRecords: drawsInput.length,
    validRecords: valid.length,
    uniqueRecords: merged.draws.length,
    invalidRecords: drawsInput.length - valid.length,
    duplicateRecords: Array.from(byNumberCount.values()).reduce((sum, count) => sum + Math.max(count - 1, 0), 0),
    conflictingRecords: merged.conflicts.length,
    missingDraws,
    coverageYears,
    dateRange: ordered.length > 0 ? { from: ordered[0].drawDate, to: ordered[ordered.length - 1].drawDate } : null,
    expectedObservedRangeRecords,
    completenessRate: Math.round(completenessRate * 10000) / 10000,
    qualityScore: Math.round(score * 10) / 10,
    fingerprint: fnv1a(fingerprintPayload),
    issues,
  };
}
