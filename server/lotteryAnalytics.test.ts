import { describe, expect, it } from "vitest";
import { buildLotteryAnalytics } from "./lotteryAnalytics";
import type { LotteryDataset } from "./lotteryDataService";

const dataset: LotteryDataset = {
  source: "full_online",
  sourceLabel: "测试全量来源",
  fetchedAt: "2026-08-22T00:00:00.000Z",
  databaseRecords: 0,
  sufficientForLongWindow: true,
  draws: [
    { drawNumber: "24001", drawDate: "2024-01-01", red1: 1, red2: 2, red3: 3, red4: 4, red5: 5, red6: 6, blue: 1 },
    { drawNumber: "24002", drawDate: "2024-01-03", red1: 2, red2: 7, red3: 8, red4: 9, red5: 10, red6: 11, blue: 2 },
    { drawNumber: "24003", drawDate: "2024-01-05", red1: 3, red2: 12, red3: 13, red4: 14, red5: 15, red6: 16, blue: 3 },
  ],
};

describe("buildLotteryAnalytics", () => {
  it("computes public analysis consistently from the supplied dataset", () => {
    const analytics = buildLotteryAnalytics(dataset, 2);

    expect(analytics.stats).toEqual({
      totalDraws: 3,
      latestDraw: dataset.draws[2],
      dateRange: { from: "2024-01-01", to: "2024-01-05" },
    });
    expect(analytics.redFrequency.frequency[2]).toBe(2);
    expect(analytics.redFrequency.frequency[33]).toBe(0);
    expect(analytics.blueFrequency.frequency[1]).toBe(1);
    expect(analytics.missingAnalysis.red[3]).toBe(0);
    expect(analytics.missingAnalysis.red[2]).toBe(1);
    expect(analytics.missingAnalysis.red[1]).toBe(2);
    expect(analytics.missingAnalysis.red[33]).toBe(3);
    expect(analytics.missingAnalysis.blue[3]).toBe(0);
    expect(analytics.missingAnalysis.blue[1]).toBe(2);
    expect(analytics.trend.map((draw) => draw.drawNumber)).toEqual(["24003", "24002"]);
    expect(analytics.dataset).toMatchObject({ source: "full_online", sourceLabel: "测试全量来源" });
  });
});
