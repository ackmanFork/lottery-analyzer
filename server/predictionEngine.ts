export type PredictionModelId = "bayesian" | "recency" | "omission" | "ensemble";

export interface LotteryDrawLike {
  drawNumber: string;
  drawDate: Date | string;
  red1: number;
  red2: number;
  red3: number;
  red4: number;
  red5: number;
  red6: number;
  blue: number;
}

export interface PredictionLabOptions {
  trainingWindow: number;
  backtestDraws: number;
  recommendationCount: number;
  diversity: number;
  seed: number;
  model: PredictionModelId;
}

interface ProbabilitySnapshot {
  red: Record<PredictionModelId, number[]>;
  blue: Record<PredictionModelId, number[]>;
  redMissing: number[];
  blueMissing: number[];
  pairLift: number[][];
}

export interface NumberSignal {
  number: number;
  probability: number;
  score: number;
  rank: number;
  bayesian: number;
  recency: number;
  omission: number;
  missing: number;
}

export interface ModelBacktestResult {
  id: PredictionModelId | "uniform";
  label: string;
  testedDraws: number;
  averageRedHits: number;
  twoPlusRedRate: number;
  threePlusRedRate: number;
  blueHitRate: number;
  redBrierScore: number;
  blueBrierScore: number;
  redCalibrationError: number;
  blueCalibrationError: number;
  liftVsUniform: number;
}

export interface ModelSnapshot {
  id: PredictionModelId;
  label: string;
  shortLabel: string;
  description: string;
  limitation: string;
  topRed: Array<{ number: number; score: number; probability: number }>;
  topBlue: Array<{ number: number; score: number; probability: number }>;
  confidence: "低" | "中" | "高";
  sampleSize: number;
  backtest: ModelBacktestResult | null;
}

export interface CombinationProfile {
  sum: number;
  sumPercentile: number;
  oddCount: number;
  evenCount: number;
  zoneCounts: [number, number, number];
  consecutivePairs: number;
  structuralScore: number;
  nearestHistoricalRedOverlap: number;
  blueSeenCount: number;
}

export interface Recommendation {
  id: string;
  model: PredictionModelId;
  modelLabel: string;
  style: "稳健" | "均衡" | "探索";
  reds: number[];
  blue: number;
  modelScore: number;
  profile: CombinationProfile;
  rationale: string[];
}

export interface PredictionLabResult {
  sample: {
    totalDraws: number;
    trainingDraws: number;
    latestDrawNumber: string | null;
    latestDrawDate: string | null;
    confidence: "低" | "中" | "高";
    sufficient: boolean;
  };
  theory: {
    jackpotCombinationCount: number;
    jackpotOddsText: string;
    redInclusionProbability: number;
    blueProbability: number;
    expectedRedHits: number;
    warning: string;
  };
  models: ModelSnapshot[];
  backtest: {
    requestedDraws: number;
    testedDraws: number;
    baseline: ModelBacktestResult;
    results: ModelBacktestResult[];
  };
  recommendations: Recommendation[];
  numberMatrix: {
    model: PredictionModelId;
    red: NumberSignal[];
    blue: NumberSignal[];
  };
  insights: string[];
}

type ModelMeta = Omit<ModelSnapshot, "topRed" | "topBlue" | "confidence" | "sampleSize" | "backtest">;

export interface PredictionModelComputationContext {
  draws: LotteryDrawLike[];
  calculatedRed: Partial<Record<PredictionModelId, number[]>>;
  calculatedBlue: Partial<Record<PredictionModelId, number[]>>;
}

export interface PredictionModelPlugin extends ModelMeta {
  dependencies: PredictionModelId[];
  calculate: (context: PredictionModelComputationContext) => { red: number[]; blue: number[] };
}

const predictionModelRegistry = new Map<PredictionModelId, PredictionModelPlugin>();

export function registerPredictionModel(plugin: PredictionModelPlugin) {
  if (predictionModelRegistry.has(plugin.id)) {
    throw new Error(`Prediction model ${plugin.id} is already registered`);
  }
  predictionModelRegistry.set(plugin.id, plugin);
}

export function getPredictionModels() {
  return Array.from(predictionModelRegistry.values());
}

export function getPredictionModel(id: PredictionModelId) {
  const plugin = predictionModelRegistry.get(id);
  if (!plugin) throw new Error(`Prediction model ${id} is not registered`);
  return plugin;
}

function requireCalculated(
  values: Partial<Record<PredictionModelId, number[]>>,
  id: PredictionModelId
) {
  const result = values[id];
  if (!result) throw new Error(`Prediction model dependency ${id} has not been calculated`);
  return result;
}

registerPredictionModel({
  id: "bayesian",
  label: "贝叶斯平滑频率",
  shortLabel: "贝叶斯",
  description: "用 Beta-Binomial 后验平滑长期频率，降低小样本和极端频次的误导。",
  limitation: "主要描述长期样本，不擅长捕捉短期变化。",
  dependencies: [],
  calculate: ({ draws }) => ({
    red: calculateBayesian(draws, RED_MAX, "red"),
    blue: calculateBayesian(draws, BLUE_MAX, "blue"),
  }),
});

registerPredictionModel({
  id: "recency",
  label: "指数衰减近期动量",
  shortLabel: "近期动量",
  description: "对近期开奖记录赋予更高权重，默认半衰期为 24 期。",
  limitation: "容易把随机波动误读为趋势，必须结合回测观察。",
  dependencies: [],
  calculate: ({ draws }) => ({
    red: calculateRecency(draws, RED_MAX, "red"),
    blue: calculateRecency(draws, BLUE_MAX, "blue"),
  }),
});

registerPredictionModel({
  id: "omission",
  label: "遗漏节奏指数",
  shortLabel: "遗漏节奏",
  description: "比较当前遗漏期数与理论平均间隔，用于观察等待时间的相对位置。",
  limitation: "高遗漏不代表下一期条件概率更高，不能据此推导“该出了”。",
  dependencies: [],
  calculate: ({ draws }) => ({
    red: calculateOmission(draws, RED_MAX, "red").probabilities,
    blue: calculateOmission(draws, BLUE_MAX, "blue").probabilities,
  }),
});

registerPredictionModel({
  id: "ensemble",
  label: "多因子集成",
  shortLabel: "集成模型",
  description: "综合贝叶斯频率、近期动量、遗漏节奏与号码共现关系。",
  limitation: "权重是产品参数而非自然定律，历史领先可能来自过拟合。",
  dependencies: ["bayesian", "recency", "omission"],
  calculate: ({ calculatedRed, calculatedBlue }) => {
    const redBayesian = requireCalculated(calculatedRed, "bayesian");
    const redRecency = requireCalculated(calculatedRed, "recency");
    const redOmission = requireCalculated(calculatedRed, "omission");
    const blueBayesian = requireCalculated(calculatedBlue, "bayesian");
    const blueRecency = requireCalculated(calculatedBlue, "recency");
    const blueOmission = requireCalculated(calculatedBlue, "omission");
    const redRaw = emptyArray(RED_MAX);
    const blueRaw = emptyArray(BLUE_MAX);
    for (let number = 1; number <= RED_MAX; number++) {
      redRaw[number] = redBayesian[number] * 0.42 + redRecency[number] * 0.38 + redOmission[number] * 0.2;
    }
    for (let number = 1; number <= BLUE_MAX; number++) {
      blueRaw[number] = blueBayesian[number] * 0.46 + blueRecency[number] * 0.36 + blueOmission[number] * 0.18;
    }
    return {
      red: normalizeToInclusion(redRaw, RED_MAX, RED_PICK),
      blue: normalizeToInclusion(blueRaw, BLUE_MAX, 1),
    };
  },
});
const RED_MAX = 33;
const BLUE_MAX = 16;
const RED_PICK = 6;
const MIN_TRAINING_DRAWS = 20;
const HALF_LIFE = 24;
const BACKTEST_BASELINE_SEED = 20260822;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function round(value: number, digits = 4) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function redNumbers(draw: LotteryDrawLike) {
  return [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6];
}

function sortChronologically(draws: LotteryDrawLike[]) {
  return [...draws].sort((a, b) => {
    const timeDiff = new Date(a.drawDate).getTime() - new Date(b.drawDate).getTime();
    return timeDiff !== 0 ? timeDiff : a.drawNumber.localeCompare(b.drawNumber);
  });
}

function emptyArray(max: number, value = 0) {
  return Array.from({ length: max + 1 }, () => value);
}

function normalizeToInclusion(raw: number[], max: number, targetSum: number) {
  const positive = raw.slice(0, max + 1).map((value, index) => (index === 0 ? 0 : Math.max(value, 1e-12)));
  const probabilities = emptyArray(max);
  const active = new Set<number>(Array.from({ length: max }, (_, index) => index + 1));
  let remainingTarget = targetSum;

  while (active.size > 0) {
    const activeIndexes = Array.from(active);
    const total = activeIndexes.reduce((sum, index) => sum + positive[index], 0);
    let cappedAny = false;

    for (const index of activeIndexes) {
      const candidate = total > 0 ? (positive[index] / total) * remainingTarget : remainingTarget / active.size;
      if (candidate >= 1) {
        probabilities[index] = 1;
        remainingTarget -= 1;
        active.delete(index);
        cappedAny = true;
      }
    }

    if (!cappedAny) {
      const remainingIndexes = Array.from(active);
      const currentTotal = remainingIndexes.reduce((sum, index) => sum + positive[index], 0);
      for (const index of remainingIndexes) {
        probabilities[index] = currentTotal > 0
          ? (positive[index] / currentTotal) * remainingTarget
          : remainingTarget / active.size;
      }
      break;
    }
  }

  return probabilities;
}

function calculateMissing(draws: LotteryDrawLike[], max: number, type: "red" | "blue") {
  const missing = emptyArray(max, draws.length);
  const found = new Set<number>();

  for (let age = 0; age < draws.length; age++) {
    const draw = draws[draws.length - 1 - age];
    const numbers = type === "red" ? redNumbers(draw) : [draw.blue];
    for (const number of numbers) {
      if (!found.has(number)) {
        missing[number] = age;
        found.add(number);
      }
    }
    if (found.size === max) break;
  }

  return missing;
}

function calculateBayesian(draws: LotteryDrawLike[], max: number, type: "red" | "blue") {
  const counts = emptyArray(max);
  for (const draw of draws) {
    const numbers = type === "red" ? redNumbers(draw) : [draw.blue];
    for (const number of numbers) counts[number] += 1;
  }

  const alpha = type === "red" ? 2 : 1;
  const beta = type === "red" ? 9 : 15;
  const raw = emptyArray(max);
  for (let number = 1; number <= max; number++) {
    raw[number] = (counts[number] + alpha) / (draws.length + alpha + beta);
  }

  return normalizeToInclusion(raw, max, type === "red" ? RED_PICK : 1);
}

function calculateRecency(draws: LotteryDrawLike[], max: number, type: "red" | "blue") {
  const weightedCounts = emptyArray(max);
  let totalWeight = 0;

  for (let age = 0; age < draws.length; age++) {
    const draw = draws[draws.length - 1 - age];
    const weight = Math.exp((-Math.log(2) * age) / HALF_LIFE);
    totalWeight += weight;
    const numbers = type === "red" ? redNumbers(draw) : [draw.blue];
    for (const number of numbers) weightedCounts[number] += weight;
  }

  const baseline = type === "red" ? RED_PICK / RED_MAX : 1 / BLUE_MAX;
  const raw = emptyArray(max);
  for (let number = 1; number <= max; number++) {
    const observed = totalWeight > 0 ? weightedCounts[number] / totalWeight : baseline;
    raw[number] = observed * 0.88 + baseline * 0.12;
  }

  return normalizeToInclusion(raw, max, type === "red" ? RED_PICK : 1);
}

function calculateOmission(draws: LotteryDrawLike[], max: number, type: "red" | "blue") {
  const missing = calculateMissing(draws, max, type);
  const inclusionProbability = type === "red" ? RED_PICK / RED_MAX : 1 / BLUE_MAX;
  const expectedGap = 1 / inclusionProbability;
  const raw = emptyArray(max);

  for (let number = 1; number <= max; number++) {
    const ratio = missing[number] / expectedGap;
    raw[number] = 0.35 + Math.log1p(ratio) + 0.15 * Math.sqrt(ratio);
  }

  return {
    probabilities: normalizeToInclusion(raw, max, type === "red" ? RED_PICK : 1),
    missing,
  };
}

function calculatePairLift(draws: LotteryDrawLike[]) {
  const pairCounts = Array.from({ length: RED_MAX + 1 }, () => emptyArray(RED_MAX));
  const counts = emptyArray(RED_MAX);

  for (const draw of draws) {
    const reds = redNumbers(draw).sort((a, b) => a - b);
    for (const red of reds) counts[red] += 1;
    for (let i = 0; i < reds.length; i++) {
      for (let j = i + 1; j < reds.length; j++) {
        pairCounts[reds[i]][reds[j]] += 1;
        pairCounts[reds[j]][reds[i]] += 1;
      }
    }
  }

  const lift = Array.from({ length: RED_MAX + 1 }, () => emptyArray(RED_MAX, 1));
  const sample = Math.max(draws.length, 1);
  for (let a = 1; a <= RED_MAX; a++) {
    for (let b = 1; b <= RED_MAX; b++) {
      if (a === b) continue;
      const expected = (counts[a] * counts[b]) / sample;
      lift[a][b] = clamp((pairCounts[a][b] + 1) / (expected + 1), 0.55, 1.8);
    }
  }
  return lift;
}

export function buildProbabilitySnapshot(
  drawsInput: LotteryDrawLike[],
  options: { includePairLift?: boolean } = {}
): ProbabilitySnapshot {
  const draws = sortChronologically(drawsInput);
  const calculatedRed: Partial<Record<PredictionModelId, number[]>> = {};
  const calculatedBlue: Partial<Record<PredictionModelId, number[]>> = {};

  for (const plugin of getPredictionModels()) {
    for (const dependency of plugin.dependencies) {
      if (!calculatedRed[dependency] || !calculatedBlue[dependency]) {
        throw new Error(`Prediction model ${plugin.id} requires unavailable dependency ${dependency}`);
      }
    }
    const calculated = plugin.calculate({ draws, calculatedRed, calculatedBlue });
    calculatedRed[plugin.id] = normalizeToInclusion(calculated.red, RED_MAX, RED_PICK);
    calculatedBlue[plugin.id] = normalizeToInclusion(calculated.blue, BLUE_MAX, 1);
  }

  const redMissing = calculateMissing(draws, RED_MAX, "red");
  const blueMissing = calculateMissing(draws, BLUE_MAX, "blue");
  return {
    red: calculatedRed as Record<PredictionModelId, number[]>,
    blue: calculatedBlue as Record<PredictionModelId, number[]>,
    redMissing,
    blueMissing,
    pairLift: options.includePairLift === false
      ? Array.from({ length: RED_MAX + 1 }, () => emptyArray(RED_MAX, 1))
      : calculatePairLift(draws),
  };
}

function topNumbers(probabilities: number[], max: number, count: number) {
  const ranked = Array.from({ length: max }, (_, index) => index + 1)
    .sort((a, b) => probabilities[b] - probabilities[a] || a - b);
  const highest = Math.max(...ranked.map((number) => probabilities[number]), 1e-12);
  return ranked.slice(0, count).map((number) => ({
    number,
    score: round((probabilities[number] / highest) * 100, 1),
    probability: round(probabilities[number], 4),
  }));
}

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(
  probabilities: number[],
  max: number,
  count: number,
  random: () => number,
  diversity: number,
  pairLift?: number[][]
) {
  const selected: number[] = [];
  const available = new Set(Array.from({ length: max }, (_, index) => index + 1));
  const uniform = count / max;

  while (selected.length < count && available.size > 0) {
    const candidates = Array.from(available);
    const weights = candidates.map((number) => {
      const blended = probabilities[number] * (1 - diversity * 0.72) + uniform * diversity * 0.72;
      let pairFactor = 1;
      if (pairLift && selected.length > 0) {
        const averageLift = selected.reduce((sum, chosen) => sum + pairLift[number][chosen], 0) / selected.length;
        pairFactor = 1 + (averageLift - 1) * 0.22 * (1 - diversity * 0.5);
      }
      return Math.max(blended * pairFactor, 1e-8);
    });

    const total = weights.reduce((sum, value) => sum + value, 0);
    let cursor = random() * total;
    let picked = candidates[candidates.length - 1];
    for (let index = 0; index < candidates.length; index++) {
      cursor -= weights[index];
      if (cursor <= 0) {
        picked = candidates[index];
        break;
      }
    }

    selected.push(picked);
    available.delete(picked);
  }

  return selected.sort((a, b) => a - b);
}

function percentile(sortedValues: number[], value: number) {
  if (sortedValues.length === 0) return 50;
  const belowOrEqual = sortedValues.filter((item) => item <= value).length;
  return clamp((belowOrEqual / sortedValues.length) * 100, 0, 100);
}

export function evaluateCombination(redsInput: number[], blue: number, drawsInput: LotteryDrawLike[]): CombinationProfile {
  const draws = sortChronologically(drawsInput);
  const reds = [...redsInput].sort((a, b) => a - b);
  const sum = reds.reduce((total, number) => total + number, 0);
  const oddCount = reds.filter((number) => number % 2 === 1).length;
  const zoneCounts: [number, number, number] = [
    reds.filter((number) => number <= 11).length,
    reds.filter((number) => number >= 12 && number <= 22).length,
    reds.filter((number) => number >= 23).length,
  ];
  const consecutivePairs = reds.slice(1).filter((number, index) => number - reds[index] === 1).length;

  const historicalSums = draws
    .map((draw) => redNumbers(draw).reduce((total, number) => total + number, 0))
    .sort((a, b) => a - b);
  const sumPercentile = percentile(historicalSums, sum);
  const sumCenterScore = 100 - Math.abs(sumPercentile - 50) * 2;

  const oddFrequency = emptyArray(RED_PICK);
  const zoneFrequency = new Map<string, number>();
  for (const draw of draws) {
    const historicalReds = redNumbers(draw);
    const historicalOdd = historicalReds.filter((number) => number % 2 === 1).length;
    oddFrequency[historicalOdd] += 1;
    const zones = [
      historicalReds.filter((number) => number <= 11).length,
      historicalReds.filter((number) => number >= 12 && number <= 22).length,
      historicalReds.filter((number) => number >= 23).length,
    ];
    const key = zones.join("-");
    zoneFrequency.set(key, (zoneFrequency.get(key) ?? 0) + 1);
  }

  const maxOddFrequency = Math.max(...oddFrequency, 1);
  const oddScore = (oddFrequency[oddCount] / maxOddFrequency) * 100;
  const maxZoneFrequency = Math.max(...Array.from(zoneFrequency.values()), 1);
  const zoneScore = ((zoneFrequency.get(zoneCounts.join("-")) ?? 0) / maxZoneFrequency) * 100;

  let nearestHistoricalRedOverlap = 0;
  let blueSeenCount = 0;
  for (const draw of draws) {
    const historicalSet = new Set(redNumbers(draw));
    const overlap = reds.filter((number) => historicalSet.has(number)).length;
    nearestHistoricalRedOverlap = Math.max(nearestHistoricalRedOverlap, overlap);
    if (draw.blue === blue) blueSeenCount += 1;
  }

  return {
    sum,
    sumPercentile: round(sumPercentile, 1),
    oddCount,
    evenCount: RED_PICK - oddCount,
    zoneCounts,
    consecutivePairs,
    structuralScore: round(sumCenterScore * 0.5 + oddScore * 0.25 + zoneScore * 0.25, 1),
    nearestHistoricalRedOverlap,
    blueSeenCount,
  };
}

function brierScore(probabilities: number[], actual: Set<number>, max: number) {
  let total = 0;
  for (let number = 1; number <= max; number++) {
    const outcome = actual.has(number) ? 1 : 0;
    total += (probabilities[number] - outcome) ** 2;
  }
  return total / max;
}

/** Expected calibration error (ECE) across probability buckets; lower values indicate probabilities that better match historical outcomes. */
function calibrationError(probabilities: number[], actual: Set<number>, max: number, buckets = 5) {
  const bins = Array.from({ length: buckets }, () => ({ count: 0, predicted: 0, observed: 0 }));
  for (let number = 1; number <= max; number++) {
    const probability = clamp(probabilities[number], 0, 1);
    const index = Math.min(buckets - 1, Math.floor(probability * buckets));
    const bin = bins[index];
    bin.count += 1;
    bin.predicted += probability;
    bin.observed += actual.has(number) ? 1 : 0;
  }
  return bins.reduce((total, bin) => {
    if (bin.count === 0) return total;
    return total + (bin.count / max) * Math.abs(bin.predicted / bin.count - bin.observed / bin.count);
  }, 0);
}

function createEmptyAccumulator(id: PredictionModelId | "uniform", label: string) {
  return {
    id,
    label,
    testedDraws: 0,
    redHits: 0,
    twoPlus: 0,
    threePlus: 0,
    blueHits: 0,
    redBrier: 0,
    blueBrier: 0,
    redCalibration: 0,
    blueCalibration: 0,
  };
}

function finalizeBacktest(
  accumulator: ReturnType<typeof createEmptyAccumulator>,
  baselineAverage = 0
): ModelBacktestResult {
  const tested = Math.max(accumulator.testedDraws, 1);
  const averageRedHits = accumulator.redHits / tested;
  return {
    id: accumulator.id,
    label: accumulator.label,
    testedDraws: accumulator.testedDraws,
    averageRedHits: round(averageRedHits, 3),
    twoPlusRedRate: round(accumulator.twoPlus / tested, 4),
    threePlusRedRate: round(accumulator.threePlus / tested, 4),
    blueHitRate: round(accumulator.blueHits / tested, 4),
    redBrierScore: round(accumulator.redBrier / tested, 5),
    blueBrierScore: round(accumulator.blueBrier / tested, 5),
    redCalibrationError: round(accumulator.redCalibration / tested, 5),
    blueCalibrationError: round(accumulator.blueCalibration / tested, 5),
    liftVsUniform: round(averageRedHits - baselineAverage, 3),
  };
}

export function runBacktest(drawsInput: LotteryDrawLike[], trainingWindow: number, requestedDraws: number, seed: number) {
  const draws = sortChronologically(drawsInput);
  const modelPlugins = getPredictionModels();
  const availableTests = Math.max(draws.length - MIN_TRAINING_DRAWS, 0);
  const testCount = Math.min(requestedDraws, availableTests);
  const startIndex = draws.length - testCount;
  const accumulators = new Map<PredictionModelId, ReturnType<typeof createEmptyAccumulator>>(
    modelPlugins.map((plugin) => [plugin.id, createEmptyAccumulator(plugin.id, plugin.label)])
  );
  const baselineAccumulator = createEmptyAccumulator("uniform", "均匀随机基线");

  for (let testIndex = startIndex; testIndex < draws.length; testIndex++) {
    const training = draws.slice(Math.max(0, testIndex - trainingWindow), testIndex);
    if (training.length < MIN_TRAINING_DRAWS) continue;

    const actual = draws[testIndex];
    const actualReds = new Set(redNumbers(actual));
    const actualBlue = new Set([actual.blue]);
    const snapshot = buildProbabilitySnapshot(training, { includePairLift: false });

    for (const { id } of modelPlugins) {
      const accumulator = accumulators.get(id)!;
      const predictedReds = topNumbers(snapshot.red[id], RED_MAX, RED_PICK).map((item) => item.number);
      const predictedBlue = topNumbers(snapshot.blue[id], BLUE_MAX, 1)[0].number;
      const hits = predictedReds.filter((number) => actualReds.has(number)).length;

      accumulator.testedDraws += 1;
      accumulator.redHits += hits;
      accumulator.twoPlus += hits >= 2 ? 1 : 0;
      accumulator.threePlus += hits >= 3 ? 1 : 0;
      accumulator.blueHits += predictedBlue === actual.blue ? 1 : 0;
      accumulator.redBrier += brierScore(snapshot.red[id], actualReds, RED_MAX);
      accumulator.blueBrier += brierScore(snapshot.blue[id], actualBlue, BLUE_MAX);
      accumulator.redCalibration += calibrationError(snapshot.red[id], actualReds, RED_MAX);
      accumulator.blueCalibration += calibrationError(snapshot.blue[id], actualBlue, BLUE_MAX);
    }

    const baselineRandom = seededRandom(seed + testIndex * 7919);
    const uniformRed = emptyArray(RED_MAX, RED_PICK / RED_MAX);
    const uniformBlue = emptyArray(BLUE_MAX, 1 / BLUE_MAX);
    const baselineReds = weightedPick(uniformRed, RED_MAX, RED_PICK, baselineRandom, 1);
    const baselineBlue = weightedPick(uniformBlue, BLUE_MAX, 1, baselineRandom, 1)[0];
    const baselineHits = baselineReds.filter((number) => actualReds.has(number)).length;

    baselineAccumulator.testedDraws += 1;
    baselineAccumulator.redHits += baselineHits;
    baselineAccumulator.twoPlus += baselineHits >= 2 ? 1 : 0;
    baselineAccumulator.threePlus += baselineHits >= 3 ? 1 : 0;
    baselineAccumulator.blueHits += baselineBlue === actual.blue ? 1 : 0;
    baselineAccumulator.redBrier += brierScore(uniformRed, actualReds, RED_MAX);
    baselineAccumulator.blueBrier += brierScore(uniformBlue, actualBlue, BLUE_MAX);
    baselineAccumulator.redCalibration += calibrationError(uniformRed, actualReds, RED_MAX);
    baselineAccumulator.blueCalibration += calibrationError(uniformBlue, actualBlue, BLUE_MAX);
  }

  const baseline = finalizeBacktest(baselineAccumulator);
  const results = modelPlugins.map(({ id }) => finalizeBacktest(accumulators.get(id)!, baseline.averageRedHits));
  return { requestedDraws, testedDraws: baseline.testedDraws, baseline, results };
}

export interface MultiWindowModelSummary {
  id: PredictionModelId;
  label: string;
  testedWindows: number;
  positiveLiftWindows: number;
  averageLiftVsUniform: number;
  averageRedBrierScore: number;
  averageBlueBrierScore: number;
  averageRedCalibrationError: number;
  averageBlueCalibrationError: number;
}

export interface ModelResearchDiagnostic {
  id: PredictionModelId;
  label: string;
  testedWindows: number;
  positiveLiftWindows: number;
  brierWinWindows: number;
  calibrationWinWindows: number;
  averageLiftVsUniform: number;
  liftRange: { min: number; max: number };
  verdict: "窗口不足" | "未观察到稳定优势" | "结果对窗口敏感" | "存在一致性迹象";
  evidence: string[];
}

export interface MultiWindowBacktestResult {
  totalDraws: number;
  requestedTestDraws: number;
  windows: Array<{
    trainingWindow: number;
    testedDraws: number;
    baseline: ModelBacktestResult;
    results: ModelBacktestResult[];
  }>;
  stability: MultiWindowModelSummary[];
  diagnostics: ModelResearchDiagnostic[];
}

export function runMultiWindowBacktest(
  drawsInput: LotteryDrawLike[],
  trainingWindows: number[] = [50, 100, 200, 500],
  requestedDraws = 60,
  seed = BACKTEST_BASELINE_SEED
): MultiWindowBacktestResult {
  const windows = Array.from(new Set(trainingWindows.map((window) => clamp(Math.trunc(window), 30, 1000))))
    .sort((a, b) => a - b)
    .map((trainingWindow) => {
      const result = runBacktest(drawsInput, trainingWindow, requestedDraws, seed);
      return {
        trainingWindow,
        testedDraws: result.testedDraws,
        baseline: result.baseline,
        results: result.results,
      };
    });

  const evidence = getPredictionModels().map((plugin) => {
    const pairs = windows.flatMap((window) => {
      const result = window.results.find((item) => item.id === plugin.id);
      return result && result.testedDraws > 0 ? [{ result, baseline: window.baseline }] : [];
    });
    const values = pairs.map((pair) => pair.result);
    const divisor = Math.max(values.length, 1);
    const positiveLiftWindows = values.filter((value) => value.liftVsUniform > 0).length;
    const brierWinWindows = pairs.filter(({ result, baseline }) => result.redBrierScore < baseline.redBrierScore).length;
    const calibrationWinWindows = pairs.filter(({ result, baseline }) => result.redCalibrationError < baseline.redCalibrationError).length;
    const lifts = values.map((value) => value.liftVsUniform);
    const minLift = lifts.length > 0 ? Math.min(...lifts) : 0;
    const maxLift = lifts.length > 0 ? Math.max(...lifts) : 0;
    let verdict: ModelResearchDiagnostic["verdict"];
    if (values.length < 2) verdict = "窗口不足";
    else if (positiveLiftWindows === values.length && brierWinWindows >= Math.ceil(values.length * 0.75)) verdict = "存在一致性迹象";
    else if (positiveLiftWindows <= Math.floor(values.length / 2) && brierWinWindows <= Math.floor(values.length / 2)) verdict = "未观察到稳定优势";
    else verdict = "结果对窗口敏感";

    const summary = {
      id: plugin.id,
      label: plugin.label,
      testedWindows: values.length,
      positiveLiftWindows,
      averageLiftVsUniform: round(lifts.reduce((sum, value) => sum + value, 0) / divisor, 3),
      averageRedBrierScore: round(values.reduce((sum, value) => sum + value.redBrierScore, 0) / divisor, 5),
      averageBlueBrierScore: round(values.reduce((sum, value) => sum + value.blueBrierScore, 0) / divisor, 5),
      averageRedCalibrationError: round(values.reduce((sum, value) => sum + value.redCalibrationError, 0) / divisor, 5),
      averageBlueCalibrationError: round(values.reduce((sum, value) => sum + value.blueCalibrationError, 0) / divisor, 5),
    } satisfies MultiWindowModelSummary;

    const diagnostic = {
      id: plugin.id,
      label: plugin.label,
      testedWindows: values.length,
      positiveLiftWindows,
      brierWinWindows,
      calibrationWinWindows,
      averageLiftVsUniform: summary.averageLiftVsUniform,
      liftRange: { min: round(minLift, 3), max: round(maxLift, 3) },
      verdict,
      evidence: [
        `红球平均命中相对随机基线为正的窗口：${positiveLiftWindows}/${values.length}`,
        `红球 Brier 分数优于随机基线的窗口：${brierWinWindows}/${values.length}`,
        `红球校准误差低于随机基线的窗口：${calibrationWinWindows}/${values.length}`,
      ],
    } satisfies ModelResearchDiagnostic;
    return { summary, diagnostic };
  });

  return {
    totalDraws: drawsInput.length,
    requestedTestDraws: requestedDraws,
    windows,
    stability: evidence.map((item) => item.summary),
    diagnostics: evidence.map((item) => item.diagnostic),
  };
}

function modelFitScore(reds: number[], blue: number, snapshot: ProbabilitySnapshot, model: PredictionModelId) {
  const redAverage = reds.reduce((sum, number) => sum + snapshot.red[model][number], 0) / RED_PICK;
  const redBaseline = RED_PICK / RED_MAX;
  const blueBaseline = 1 / BLUE_MAX;
  const redRatio = redAverage / redBaseline;
  const blueRatio = snapshot.blue[model][blue] / blueBaseline;
  return clamp(((redRatio * 0.78 + blueRatio * 0.22) / 1.75) * 100, 0, 100);
}

function styleFor(diversity: number, index: number): Recommendation["style"] {
  const adjusted = clamp(diversity + (index % 3 - 1) * 0.12, 0, 1);
  if (adjusted < 0.34) return "稳健";
  if (adjusted < 0.68) return "均衡";
  return "探索";
}

function buildRationale(
  reds: number[],
  blue: number,
  snapshot: ProbabilitySnapshot,
  model: PredictionModelId,
  profile: CombinationProfile
) {
  const topModelReds = new Set(topNumbers(snapshot.red[model], RED_MAX, 10).map((item) => item.number));
  const strongCount = reds.filter((number) => topModelReds.has(number)).length;
  const highMissing = reds.filter((number) => snapshot.redMissing[number] >= 6).length;
  const rationale = [
    `${strongCount} 个红球位于当前模型前 10 名`,
    `和值 ${profile.sum}，处于历史样本约 ${profile.sumPercentile}% 分位`,
    `奇偶 ${profile.oddCount}:${profile.evenCount}，三区 ${profile.zoneCounts.join(":")}`,
  ];
  if (highMissing > 0) rationale.push(`包含 ${highMissing} 个遗漏 6 期以上号码（仅描述节奏）`);
  if (snapshot.blueMissing[blue] === 0) rationale.push("蓝球为最新一期刚出现号码");
  return rationale;
}

function generateRecommendations(
  draws: LotteryDrawLike[],
  snapshot: ProbabilitySnapshot,
  options: PredictionLabOptions
) {
  const recommendations: Recommendation[] = [];
  const seen = new Set<string>();
  const candidateCount = Math.max(options.recommendationCount * 50, 120);

  for (let attempt = 0; attempt < candidateCount; attempt++) {
    const random = seededRandom(options.seed + attempt * 104729);
    const localDiversity = clamp(options.diversity + ((attempt % 7) - 3) * 0.025, 0, 1);
    const reds = weightedPick(
      snapshot.red[options.model],
      RED_MAX,
      RED_PICK,
      random,
      localDiversity,
      options.model === "ensemble" ? snapshot.pairLift : undefined
    );
    const blue = weightedPick(snapshot.blue[options.model], BLUE_MAX, 1, random, localDiversity)[0];
    const key = `${reds.join("-")}|${blue}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const profile = evaluateCombination(reds, blue, draws);
    const fit = modelFitScore(reds, blue, snapshot, options.model);
    const overlapPenalty = recommendations.reduce((max, item) => {
      const overlap = reds.filter((number) => item.reds.includes(number)).length;
      return Math.max(max, overlap);
    }, 0);
    const diversityBonus = recommendations.length === 0 ? 8 : Math.max(0, 6 - overlapPenalty) * options.diversity * 2;
    const totalScore = fit * 0.72 + profile.structuralScore * 0.28 + diversityBonus;

    recommendations.push({
      id: key,
      model: options.model,
      modelLabel: getPredictionModel(options.model).label,
      style: styleFor(localDiversity, attempt),
      reds,
      blue,
      modelScore: round(clamp(totalScore, 0, 100), 1),
      profile,
      rationale: buildRationale(reds, blue, snapshot, options.model, profile),
    });
  }

  const selected: Recommendation[] = [];
  for (const candidate of recommendations.sort((a, b) => b.modelScore - a.modelScore)) {
    const maxOverlap = selected.reduce((max, item) => {
      const overlap = candidate.reds.filter((number) => item.reds.includes(number)).length;
      return Math.max(max, overlap);
    }, 0);
    const allowedOverlap = options.diversity >= 0.66 ? 3 : options.diversity >= 0.33 ? 4 : 5;
    if (selected.length === 0 || maxOverlap <= allowedOverlap) selected.push(candidate);
    if (selected.length >= options.recommendationCount) break;
  }

  return selected;
}

function buildNumberSignals(snapshot: ProbabilitySnapshot, model: PredictionModelId, max: number, type: "red" | "blue") {
  const probabilities = type === "red" ? snapshot.red[model] : snapshot.blue[model];
  const ranked = Array.from({ length: max }, (_, index) => index + 1)
    .sort((a, b) => probabilities[b] - probabilities[a] || a - b);
  const ranks = new Map(ranked.map((number, index) => [number, index + 1]));
  const highest = Math.max(...ranked.map((number) => probabilities[number]), 1e-12);

  return Array.from({ length: max }, (_, index) => {
    const number = index + 1;
    return {
      number,
      probability: round(probabilities[number], 4),
      score: round((probabilities[number] / highest) * 100, 1),
      rank: ranks.get(number)!,
      bayesian: round((type === "red" ? snapshot.red.bayesian : snapshot.blue.bayesian)[number], 4),
      recency: round((type === "red" ? snapshot.red.recency : snapshot.blue.recency)[number], 4),
      omission: round((type === "red" ? snapshot.red.omission : snapshot.blue.omission)[number], 4),
      missing: (type === "red" ? snapshot.redMissing : snapshot.blueMissing)[number],
    } satisfies NumberSignal;
  });
}

function buildInsights(snapshot: ProbabilitySnapshot, backtest: ReturnType<typeof runBacktest>, model: PredictionModelId) {
  const topRed = topNumbers(snapshot.red[model], RED_MAX, 3).map((item) => String(item.number).padStart(2, "0"));
  const longestMissingRed = Array.from({ length: RED_MAX }, (_, index) => index + 1)
    .sort((a, b) => snapshot.redMissing[b] - snapshot.redMissing[a])[0];
  const selectedBacktest = backtest.results.find((item) => item.id === model)!;

  return [
    `${getPredictionModel(model).shortLabel}当前红球前三为 ${topRed.join("、")}，这是样本评分排序而非未来开奖概率承诺。`,
    `红球 ${String(longestMissingRed).padStart(2, "0")} 当前遗漏 ${snapshot.redMissing[longestMissingRed]} 期；独立开奖下，遗漏不会自动提高下一期概率。`,
    `滚动回测 ${selectedBacktest.testedDraws} 期，模型红球平均命中 ${selectedBacktest.averageRedHits} 个，均匀随机基线为 ${backtest.baseline.averageRedHits} 个。`,
  ];
}

function confidenceFor(sampleSize: number): "低" | "中" | "高" {
  if (sampleSize >= 120) return "高";
  if (sampleSize >= 50) return "中";
  return "低";
}

export function runPredictionLab(drawsInput: LotteryDrawLike[], optionsInput: Partial<PredictionLabOptions> = {}): PredictionLabResult {
  const options: PredictionLabOptions = {
    trainingWindow: clamp(Math.trunc(optionsInput.trainingWindow ?? 160), 30, 1000),
    backtestDraws: clamp(Math.trunc(optionsInput.backtestDraws ?? 40), 10, 200),
    recommendationCount: clamp(Math.trunc(optionsInput.recommendationCount ?? 5), 1, 12),
    diversity: clamp(optionsInput.diversity ?? 0.55, 0, 1),
    seed: Math.trunc(optionsInput.seed ?? 20260822),
    model: optionsInput.model ?? "ensemble",
  };

  const allDraws = sortChronologically(drawsInput);
  const trainingDraws = allDraws.slice(-options.trainingWindow);
  const snapshot = buildProbabilitySnapshot(trainingDraws);
  const backtest = runBacktest(allDraws, options.trainingWindow, options.backtestDraws, BACKTEST_BASELINE_SEED);
  const confidence = confidenceFor(trainingDraws.length);
  const recommendations = trainingDraws.length >= MIN_TRAINING_DRAWS
    ? generateRecommendations(trainingDraws, snapshot, options)
    : [];

  const backtestByModel = new Map(backtest.results.map((item) => [item.id, item]));
  const models = getPredictionModels().map(({ calculate: _calculate, dependencies: _dependencies, ...meta }) => ({
    ...meta,
    id: meta.id,
    topRed: topNumbers(snapshot.red[meta.id], RED_MAX, 8),
    topBlue: topNumbers(snapshot.blue[meta.id], BLUE_MAX, 5),
    confidence,
    sampleSize: trainingDraws.length,
    backtest: backtestByModel.get(meta.id) ?? null,
  }));

  const latest = allDraws[allDraws.length - 1] ?? null;
  const jackpotCombinationCount = combinationCount(RED_MAX, RED_PICK) * BLUE_MAX;

  return {
    sample: {
      totalDraws: allDraws.length,
      trainingDraws: trainingDraws.length,
      latestDrawNumber: latest?.drawNumber ?? null,
      latestDrawDate: latest ? new Date(latest.drawDate).toISOString().slice(0, 10) : null,
      confidence,
      sufficient: trainingDraws.length >= MIN_TRAINING_DRAWS,
    },
    theory: {
      jackpotCombinationCount,
      jackpotOddsText: `1 / ${jackpotCombinationCount.toLocaleString("zh-CN")}`,
      redInclusionProbability: round(RED_PICK / RED_MAX, 6),
      blueProbability: round(1 / BLUE_MAX, 6),
      expectedRedHits: round((RED_PICK * RED_PICK) / RED_MAX, 4),
      warning: "每一组合法组合的理论中奖概率相同；模型仅用于历史统计实验，不构成投注建议。",
    },
    models,
    backtest,
    recommendations,
    numberMatrix: {
      model: options.model,
      red: buildNumberSignals(snapshot, options.model, RED_MAX, "red"),
      blue: buildNumberSignals(snapshot, options.model, BLUE_MAX, "blue"),
    },
    insights: trainingDraws.length >= MIN_TRAINING_DRAWS
      ? buildInsights(snapshot, backtest, options.model)
      : ["历史样本不足 20 期，暂不生成模型组合。请先补充数据。"],
  };
}

export function combinationCount(n: number, k: number) {
  if (k < 0 || k > n) return 0;
  const effectiveK = Math.min(k, n - k);
  let result = 1;
  for (let index = 1; index <= effectiveK; index++) {
    result = (result * (n - effectiveK + index)) / index;
  }
  return Math.round(result);
}
