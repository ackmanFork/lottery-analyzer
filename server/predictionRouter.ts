import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";
import { loadLotteryDataset } from "./lotteryDataService";
import {
  evaluateCombination,
  getPredictionModels,
  runMultiWindowBacktest,
  runPredictionLab,
  type PredictionModelId,
} from "./predictionEngine";

const predictionModelSchema = z.string().refine(
  (value) => getPredictionModels().some((model) => model.id === value),
  "未注册的预测模型"
);
async function loadPredictionDraws() {
  const dataset = await loadLotteryDataset();
  return {
    draws: dataset.draws,
    source: dataset.source,
    sourceLabel: dataset.sourceLabel,
    fetchedAt: dataset.fetchedAt,
    sufficientForLongWindow: dataset.sufficientForLongWindow,
  };
}

export const predictionRouter = router({
  /**
   * 预测实验室主接口：返回模型快照、滚动回测、号码矩阵与实验组合。
   * 所有模型均为历史统计实验，不表达未来开奖保证。
   */
  lab: publicProcedure
    .input(
      z.object({
        trainingWindow: z.number().int().min(30).max(1000).optional().default(160),
        backtestDraws: z.number().int().min(10).max(200).optional().default(40),
        recommendationCount: z.number().int().min(1).max(12).optional().default(5),
        diversity: z.number().min(0).max(1).optional().default(0.55),
        seed: z.number().int().optional().default(20260822),
        model: predictionModelSchema.optional().default("ensemble"),
      })
    )
    .query(async ({ input }) => {
      const { draws, source, sourceLabel, fetchedAt, sufficientForLongWindow } = await loadPredictionDraws();
      const result = runPredictionLab(draws, {
        ...input,
        model: input.model as PredictionModelId,
      });
      return {
        ...result,
        sample: {
          ...result.sample,
          source,
          sourceLabel,
          fetchedAt,
          sufficientForLongWindow,
        },
      };
    }),

  /** 跨训练窗口评估模型稳定性，避免只看单一窗口偶然领先。 */
  multiWindowBacktest: publicProcedure
    .input(
      z.object({
        trainingWindows: z.array(z.number().int().min(30).max(1000)).min(2).max(6).default([50, 100, 200, 500]),
        backtestDraws: z.number().int().min(10).max(120).default(60),
      })
    )
    .query(async ({ input }) => {
      const dataset = await loadPredictionDraws();
      return {
        ...runMultiWindowBacktest(dataset.draws, input.trainingWindows, input.backtestDraws),
        sample: {
          source: dataset.source,
          sourceLabel: dataset.sourceLabel,
          fetchedAt: dataset.fetchedAt,
          sufficientForLongWindow: dataset.sufficientForLongWindow,
        },
        warning: "窗口稳定性只描述历史样本外表现，不代表未来开奖可预测。",
      };
    }),

  /** 对用户输入的一组号码做历史结构体检，不评价其真实中奖概率。 */
  inspect: publicProcedure
    .input(
      z
        .object({
          reds: z.array(z.number().int().min(1).max(33)).length(6),
          blue: z.number().int().min(1).max(16),
        })
        .refine((input) => new Set(input.reds).size === 6, "6个红球号码不能重复")
    )
    .query(async ({ input }) => {
      const { draws, sourceLabel } = await loadPredictionDraws();
      return {
        reds: [...input.reds].sort((a, b) => a - b),
        blue: input.blue,
        profile: evaluateCombination(input.reds, input.blue, draws),
        sourceLabel,
        warning: "结构体检仅比较历史样本分布，不代表中奖概率更高或更低。",
      };
    }),
});
