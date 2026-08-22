import type { LotteryDrawData } from "./lotteryData";
import type { LotteryDataset } from "./lotteryDataService";

export interface LotteryAnalytics {
  stats: {
    totalDraws: number;
    latestDraw: LotteryDrawData | null;
    dateRange: { from: string; to: string } | null;
  };
  redFrequency: { frequency: Record<number, number>; totalDraws: number };
  blueFrequency: { frequency: Record<number, number>; totalDraws: number };
  missingAnalysis: { red: Record<number, number>; blue: Record<number, number>; drawCount: number };
  trend: LotteryDrawData[];
  dataset: Pick<LotteryDataset, "source" | "sourceLabel" | "fetchedAt" | "databaseRecords" | "sufficientForLongWindow">;
}

function sortDrawsByDate(draws: LotteryDrawData[]) {
  return [...draws].sort(
    (left, right) => left.drawDate.localeCompare(right.drawDate) || left.drawNumber.localeCompare(right.drawNumber)
  );
}

function createFrequency(maxNumber: number) {
  return Object.fromEntries(Array.from({ length: maxNumber }, (_, index) => [index + 1, 0])) as Record<number, number>;
}

function calculateMissing(drawsNewestFirst: LotteryDrawData[], maxNumber: number, drawSelector: (draw: LotteryDrawData) => number[]) {
  const missing = createFrequency(maxNumber);
  for (let number = 1; number <= maxNumber; number += 1) {
    let count = 0;
    for (const draw of drawsNewestFirst) {
      if (drawSelector(draw).includes(number)) break;
      count += 1;
    }
    missing[number] = count;
  }
  return missing;
}

/**
 * Calculates all public analysis views from one consistent dataset so database and online-fallback modes share a single statistic definition.
 */
export function buildLotteryAnalytics(dataset: LotteryDataset, trendLimit: number): LotteryAnalytics {
  const chronological = sortDrawsByDate(dataset.draws);
  const newestFirst = [...chronological].reverse();
  const redFrequency = createFrequency(33);
  const blueFrequency = createFrequency(16);

  for (const draw of chronological) {
    for (const red of [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6]) {
      redFrequency[red] += 1;
    }
    blueFrequency[draw.blue] += 1;
  }

  return {
    stats: {
      totalDraws: chronological.length,
      latestDraw: newestFirst[0] ?? null,
      dateRange: chronological.length
        ? { from: chronological[0].drawDate, to: chronological[chronological.length - 1].drawDate }
        : null,
    },
    redFrequency: { frequency: redFrequency, totalDraws: chronological.length },
    blueFrequency: { frequency: blueFrequency, totalDraws: chronological.length },
    missingAnalysis: {
      red: calculateMissing(newestFirst, 33, (draw) => [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6]),
      blue: calculateMissing(newestFirst, 16, (draw) => [draw.blue]),
      drawCount: Math.min(trendLimit, newestFirst.length),
    },
    trend: newestFirst.slice(0, trendLimit),
    dataset: {
      source: dataset.source,
      sourceLabel: dataset.sourceLabel,
      fetchedAt: dataset.fetchedAt,
      databaseRecords: dataset.databaseRecords,
      sufficientForLongWindow: dataset.sufficientForLongWindow,
    },
  };
}
