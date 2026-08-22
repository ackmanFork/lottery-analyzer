import { describe, expect, it } from "vitest";
import { SSQ_RECENT_REAL_SNAPSHOT } from "./data/ssqRecentSnapshot";
import { parse17500Archive } from "./lotteryFetcher";
import {
  analyzeDataQuality,
  canonicalizeDrawNumber,
  normalizeLotteryData,
  validateLotteryData,
} from "./lotteryData";

describe("lottery data platform", () => {
  it("canonicalizes seven-digit archive issues to the shared five-digit key", () => {
    expect(canonicalizeDrawNumber("2003001")).toBe("03001");
    expect(canonicalizeDrawNumber("26096")).toBe("26096");
  });

  it("parses the real full-archive text format", () => {
    const text = [
      "2003001 2003-02-23 10 11 12 13 26 28 11 26 28 11 13 10 12 0 0",
      "2003002 2003-02-27 04 09 19 20 21 26 12 09 04 26 21 19 20 0 0",
    ].join("\n");

    const parsed = parse17500Archive(text);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      drawNumber: "03001",
      drawDate: "2003-02-23",
      red1: 10,
      red6: 28,
      blue: 11,
    });
  });

  it("normalizes red order and rejects duplicate red balls", () => {
    const normalized = normalizeLotteryData({
      drawNumber: "2026096",
      drawDate: "2026/08/20",
      red1: 31,
      red2: 1,
      red3: 22,
      red4: 4,
      red5: 26,
      red6: 16,
      blue: 4,
    });
    expect(normalized).toMatchObject({ drawNumber: "26096", drawDate: "2026-08-20", red1: 1, red6: 31 });
    expect(validateLotteryData(normalized)).toBe(true);
    expect(validateLotteryData({ ...normalized, red2: 1 })).toBe(false);
  });

  it("reports the contiguous real snapshot as complete inside its observed range", () => {
    const report = analyzeDataQuality(SSQ_RECENT_REAL_SNAPSHOT, new Date("2026-08-22T00:00:00Z"));
    expect(report.uniqueRecords).toBe(30);
    expect(report.invalidRecords).toBe(0);
    expect(report.missingDraws).toEqual([]);
    expect(report.completenessRate).toBe(1);
    expect(report.dateRange).toEqual({ from: "2026-06-14", to: "2026-08-20" });
  });

  it("detects internal missing issues and conflicting duplicate issues", () => {
    const latest = SSQ_RECENT_REAL_SNAPSHOT[0];
    const older = SSQ_RECENT_REAL_SNAPSHOT[2];
    const conflict = { ...latest, blue: latest.blue === 16 ? 15 : latest.blue + 1 };
    const report = analyzeDataQuality([latest, older, conflict], new Date("2026-08-22T00:00:00Z"));

    expect(report.missingDraws).toContain("26095");
    expect(report.conflictingRecords).toBe(1);
    expect(report.issues.some((issue) => issue.code === "conflicting_draw")).toBe(true);
  });
});
