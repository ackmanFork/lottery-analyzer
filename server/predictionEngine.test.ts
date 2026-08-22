import { describe, expect, it } from "vitest";
import {
  buildProbabilitySnapshot,
  combinationCount,
  evaluateCombination,
  getPredictionModels,
  runMultiWindowBacktest,
  runPredictionLab,
  type LotteryDrawLike,
} from "./predictionEngine";

function createFixtureDraws(count = 240): LotteryDrawLike[] {
  return Array.from({ length: count }, (_, index) => {
    const reds = Array.from({ length: 6 }, (_, offset) => ((index * 7 + offset * 5) % 33) + 1)
      .sort((a, b) => a - b);
    return {
      drawNumber: String(2024001 + index),
      drawDate: new Date(Date.UTC(2024, 0, index + 1)),
      red1: reds[0],
      red2: reds[1],
      red3: reds[2],
      red4: reds[3],
      red5: reds[4],
      red6: reds[5],
      blue: ((index * 3) % 16) + 1,
    };
  });
}


describe("prediction engine", () => {
  it("calculates the official combination space exactly", () => {
    expect(combinationCount(33, 6)).toBe(1_107_568);
    expect(combinationCount(33, 6) * 16).toBe(17_721_088);
  });

  it("normalizes red and blue inclusion probabilities for every model", () => {
    const snapshot = buildProbabilitySnapshot(createFixtureDraws());

    for (const { id: model } of getPredictionModels()) {
      const redSum = snapshot.red[model].slice(1).reduce((sum, value) => sum + value, 0);
      const blueSum = snapshot.blue[model].slice(1).reduce((sum, value) => sum + value, 0);

      expect(redSum).toBeCloseTo(6, 8);
      expect(blueSum).toBeCloseTo(1, 8);
      expect(snapshot.red[model].slice(1).every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(snapshot.blue[model].slice(1).every((value) => value >= 0 && value <= 1)).toBe(true);
    }
  });

  it("generates legal, unique and reproducible experiment combinations", () => {
    const draws = createFixtureDraws();
    const options = {
      model: "ensemble" as const,
      trainingWindow: 160,
      backtestDraws: 40,
      recommendationCount: 8,
      diversity: 0.7,
      seed: 90210,
    };

    const first = runPredictionLab(draws, options);
    const second = runPredictionLab(draws, options);
    const refreshed = runPredictionLab(draws, { ...options, seed: options.seed + 1 });

    expect(first.recommendations).toEqual(second.recommendations);
    expect(first.recommendations.map((item) => item.id)).not.toEqual(
      refreshed.recommendations.map((item) => item.id)
    );
    expect(first.backtest).toEqual(refreshed.backtest);
    expect(first.recommendations).toHaveLength(8);
    expect(new Set(first.recommendations.map((item) => item.id)).size).toBe(8);

    for (const recommendation of first.recommendations) {
      expect(recommendation.reds).toHaveLength(6);
      expect(new Set(recommendation.reds).size).toBe(6);
      expect(recommendation.reds.every((number) => number >= 1 && number <= 33)).toBe(true);
      expect(recommendation.blue).toBeGreaterThanOrEqual(1);
      expect(recommendation.blue).toBeLessThanOrEqual(16);
      expect(recommendation.modelScore).toBeGreaterThanOrEqual(0);
      expect(recommendation.modelScore).toBeLessThanOrEqual(100);
    }
  });

  it("runs rolling backtests with a uniform baseline and no requested-window overflow", () => {
    const result = runPredictionLab(createFixtureDraws(75), {
      trainingWindow: 50,
      backtestDraws: 80,
      model: "bayesian",
    });

    expect(result.backtest.testedDraws).toBe(55);
    expect(result.backtest.baseline.id).toBe("uniform");
    expect(result.backtest.results).toHaveLength(getPredictionModels().length);
    expect(result.backtest.results.every((item) => item.testedDraws === 55)).toBe(true);
    expect(result.backtest.results.every((item) => item.redBrierScore >= 0)).toBe(true);
    expect(result.backtest.baseline.redCalibrationError).toBeGreaterThanOrEqual(0);
    expect(result.backtest.results.every((item) => item.redCalibrationError >= 0 && item.blueCalibrationError >= 0)).toBe(true);
  });

  it("runs every registered model across multiple training windows", () => {
    const result = runMultiWindowBacktest(createFixtureDraws(180), [50, 100, 100], 30);

    expect(result.windows.map((window) => window.trainingWindow)).toEqual([50, 100]);
    expect(result.windows.every((window) => window.testedDraws === 30)).toBe(true);
    expect(result.stability).toHaveLength(getPredictionModels().length);
    expect(result.stability.every((model) => model.testedWindows === 2)).toBe(true);
    expect(result.stability.every((model) => model.averageRedCalibrationError >= 0)).toBe(true);
    expect(result.diagnostics).toHaveLength(getPredictionModels().length);
    expect(result.diagnostics.every((model) => model.testedWindows === 2)).toBe(true);
    expect(result.diagnostics.every((model) => model.evidence.length === 3)).toBe(true);
    expect(result.diagnostics.every((model) => model.liftRange.min <= model.liftRange.max)).toBe(true);
  });

  it("returns a bounded structural checkup profile", () => {
    const profile = evaluateCombination([1, 8, 12, 19, 24, 33], 9, createFixtureDraws());

    expect(profile.sum).toBe(97);
    expect(profile.oddCount + profile.evenCount).toBe(6);
    expect(profile.zoneCounts.reduce((sum, value) => sum + value, 0)).toBe(6);
    expect(profile.sumPercentile).toBeGreaterThanOrEqual(0);
    expect(profile.sumPercentile).toBeLessThanOrEqual(100);
    expect(profile.structuralScore).toBeGreaterThanOrEqual(0);
    expect(profile.structuralScore).toBeLessThanOrEqual(100);
  });

  it("degrades safely when the history sample is insufficient", () => {
    const result = runPredictionLab(createFixtureDraws(12), {
      recommendationCount: 5,
      model: "ensemble",
    });

    expect(result.sample.sufficient).toBe(false);
    expect(result.sample.confidence).toBe("低");
    expect(result.recommendations).toEqual([]);
    expect(result.insights[0]).toContain("样本不足");
  });
});
