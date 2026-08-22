import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import PageLayout from "@/components/PageLayout";
import { Ball, BallGroup } from "@/components/BallDisplay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Activity,
  BarChart3,
  Beaker,
  BrainCircuit,
  CheckCircle2,
  Clipboard,
  Dices,
  FlaskConical,
  Gauge,
  Info,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

type ModelId = "bayesian" | "recency" | "omission" | "ensemble";

const MODEL_OPTIONS: Array<{ id: ModelId; label: string; color: string }> = [
  { id: "ensemble", label: "多因子集成", color: "#ef4444" },
  { id: "bayesian", label: "贝叶斯平滑", color: "#8b5cf6" },
  { id: "recency", label: "近期动量", color: "#f59e0b" },
  { id: "omission", label: "遗漏节奏", color: "#0ea5e9" },
];

const MODEL_ICONS: Record<ModelId, React.ReactNode> = {
  bayesian: <BrainCircuit className="h-5 w-5" />,
  recency: <Activity className="h-5 w-5" />,
  omission: <Gauge className="h-5 w-5" />,
  ensemble: <Sparkles className="h-5 w-5" />,
};

function formatRate(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function confidenceClass(confidence: "低" | "中" | "高") {
  if (confidence === "高") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (confidence === "中") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}

export default function PredictionLab() {
  const [model, setModel] = useState<ModelId>("ensemble");
  const [trainingWindow, setTrainingWindow] = useState(160);
  const [backtestDraws, setBacktestDraws] = useState(40);
  const [recommendationCount, setRecommendationCount] = useState(5);
  const [diversity, setDiversity] = useState(0.55);
  const [seed, setSeed] = useState(20260822);
  const [inspectReds, setInspectReds] = useState(["", "", "", "", "", ""]);
  const [inspectBlue, setInspectBlue] = useState("");
  const [inspectRequest, setInspectRequest] = useState<{ reds: number[]; blue: number } | null>(null);

  const labInput = useMemo(
    () => ({ trainingWindow, backtestDraws, recommendationCount, diversity, seed, model }),
    [trainingWindow, backtestDraws, recommendationCount, diversity, seed, model]
  );

  const { data, isLoading, isFetching, error } = trpc.prediction.lab.useQuery(labInput, {
    staleTime: 30_000,
  });

  const multiWindowInput = useMemo(
    () => ({ trainingWindows: [50, 100, 200, 500], backtestDraws: 60 }),
    []
  );
  const {
    data: multiWindowData,
    isLoading: multiWindowLoading,
    error: multiWindowError,
  } = trpc.prediction.multiWindowBacktest.useQuery(multiWindowInput, {
    staleTime: 5 * 60_000,
  });

  const inspectInput = useMemo(
    () => inspectRequest ?? { reds: [1, 2, 3, 4, 5, 6], blue: 1 },
    [inspectRequest]
  );
  const { data: inspection, isFetching: inspectionLoading } = trpc.prediction.inspect.useQuery(inspectInput, {
    enabled: inspectRequest !== null,
  });

  const selectedModel = data?.models.find((item) => item.id === model);
  const backtestChartData = useMemo(() => {
    if (!data) return [];
    return [data.backtest.baseline, ...data.backtest.results].map((item) => ({
      name: item.id === "uniform" ? "随机基线" : item.label.replace("频率", "").replace("指数", ""),
      平均红球命中: item.averageRedHits,
      "2+红球率": Number((item.twoPlusRedRate * 100).toFixed(1)),
    }));
  }, [data]);

  const updateInspectRed = (index: number, value: string) => {
    setInspectRequest(null);
    setInspectReds((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)));
  };

  const runInspection = () => {
    const reds = inspectReds.map(Number);
    const blue = Number(inspectBlue);
    if (reds.some((number) => !Number.isInteger(number) || number < 1 || number > 33)) {
      toast.error("红球号码必须是 1-33 的整数");
      return;
    }
    if (new Set(reds).size !== 6) {
      toast.error("6 个红球号码不能重复");
      return;
    }
    if (!Number.isInteger(blue) || blue < 1 || blue > 16) {
      toast.error("蓝球号码必须是 1-16 的整数");
      return;
    }
    setInspectRequest({ reds, blue });
  };

  const copyCombination = async (reds: number[], blue: number) => {
    const text = `${reds.map((number) => String(number).padStart(2, "0")).join(" ")} + ${String(blue).padStart(2, "0")}`;
    await navigator.clipboard.writeText(text);
    toast.success("实验组合已复制");
  };

  return (
    <PageLayout>
      <section className="relative overflow-hidden rounded-3xl border border-red-100 bg-[radial-gradient(circle_at_top_right,_rgba(248,113,113,0.16),_transparent_42%),linear-gradient(135deg,#fff_0%,#fff7f7_56%,#f8fafc_100%)] p-6 md:p-10">
        <div className="relative z-10 max-w-3xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-200 bg-white/80 px-3 py-1 text-xs font-semibold text-red-700 shadow-sm">
            <FlaskConical className="h-3.5 w-3.5" />
            统计实验 · 可解释 · 可回测
          </div>
          <h1 className="max-w-2xl text-3xl font-black tracking-tight md:text-5xl">
            预测实验室
            <span className="mt-2 block text-lg font-semibold text-muted-foreground md:text-xl">
              让模型先接受随机基线的检验，再谈“看起来有规律”
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">
            使用贝叶斯平滑、指数衰减、遗漏节奏和共现网络观察历史数据。模型输出的是样本评分与实验组合，
            <strong className="font-semibold text-foreground">不是未来中奖概率</strong>。
          </p>
        </div>
        <div className="pointer-events-none absolute -bottom-16 -right-10 h-64 w-64 rounded-full border-[34px] border-red-100/50" />
      </section>

      <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 md:flex md:items-start md:gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <p className="font-semibold text-amber-900">概率责任提示</p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            公平开奖下，每一组合法组合的理论中奖概率相同。遗漏、热号、共现和结构分不会改变单注的理论概率；
            本页面仅用于统计学习、模型回测与娱乐体验，请理性参与。
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm md:p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600">Experiment controls</p>
            <h2 className="mt-1 text-xl font-bold">实验参数</h2>
            <p className="mt-1 text-sm text-muted-foreground">调整参数后自动重算模型、回测和组合。</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              模型
              <select
                value={model}
                onChange={(event) => setModel(event.target.value as ModelId)}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none ring-offset-background focus:ring-2 focus:ring-ring"
              >
                {(data?.models ?? MODEL_OPTIONS).map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              训练窗口
              <select
                value={trainingWindow}
                onChange={(event) => setTrainingWindow(Number(event.target.value))}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                {[80, 160, 300, 500].map((value) => <option key={value} value={value}>最近 {value} 期</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              回测长度
              <select
                value={backtestDraws}
                onChange={(event) => setBacktestDraws(Number(event.target.value))}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                {[20, 40, 80, 120].map((value) => <option key={value} value={value}>最近 {value} 期</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              组合数量
              <select
                value={recommendationCount}
                onChange={(event) => setRecommendationCount(Number(event.target.value))}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                {[3, 5, 8, 10].map((value) => <option key={value} value={value}>{value} 组</option>)}
              </select>
            </label>
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-muted-foreground">新一轮实验</span>
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={() => setSeed((current) => current + 1)}
                disabled={isFetching}
              >
                <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                换一批
              </Button>
            </div>
          </div>
        </div>
        <div className="mt-5 grid items-center gap-3 md:grid-cols-[180px_1fr_120px]">
          <span className="text-xs font-medium text-muted-foreground">探索程度</span>
          <input
            aria-label="探索程度"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={diversity}
            onChange={(event) => setDiversity(Number(event.target.value))}
            className="accent-red-500"
          />
          <span className="rounded-full bg-muted px-3 py-1 text-center text-xs font-semibold">
            {diversity < 0.34 ? "稳健" : diversity < 0.68 ? "均衡" : "探索"} · {Math.round(diversity * 100)}
          </span>
        </div>
      </section>

      {isLoading ? (
        <div className="mt-8 grid min-h-[360px] place-items-center rounded-2xl border border-dashed">
          <div className="text-center text-muted-foreground">
            <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin" />
            正在训练模型并执行滚动回测…
          </div>
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
          模型计算失败：{error.message}
        </div>
      ) : data ? (
        <>
          <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={<Target className="h-5 w-5" />}
              label="一等奖理论组合数"
              value={data.theory.jackpotCombinationCount.toLocaleString("zh-CN")}
              note={data.theory.jackpotOddsText}
            />
            <MetricCard
              icon={<BarChart3 className="h-5 w-5" />}
              label="回测样本"
              value={`${data.backtest.testedDraws} 期`}
              note={`请求 ${data.backtest.requestedDraws} 期 · 无未来数据泄漏`}
            />
            <MetricCard
              icon={<BrainCircuit className="h-5 w-5" />}
              label="训练样本"
              value={`${data.sample.trainingDraws} 期`}
              note={`模型置信度：${data.sample.confidence} · ${data.sample.sourceLabel}`}
            />
            <MetricCard
              icon={<Dices className="h-5 w-5" />}
              label="随机基线期望"
              value={`${data.theory.expectedRedHits} 个红球`}
              note="任取 6 个红球的单期理论期望"
            />
          </section>

          {!data.sample.sufficient && (
            <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
              当前历史数据不足 20 期。系统暂不生成实验组合，建议先在“数据录入”中批量导入历史数据。
            </section>
          )}

          <section className="mt-10">
            <SectionTitle
              eyebrow="MODEL RADAR"
              title="模型雷达"
              description="同一批历史数据交给不同统计假设，比较它们当前看到的信号和自身局限。"
            />
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {data.models.map((item) => {
                const active = item.id === model;
                const option = MODEL_OPTIONS.find((modelOption) => modelOption.id === item.id) ?? {
                  id: item.id as ModelId,
                  label: item.shortLabel,
                  color: "#64748b",
                };
                return (
                  <button
                    key={item.id}
                    onClick={() => setModel(item.id as ModelId)}
                    className={`rounded-2xl border p-5 text-left transition duration-200 active:scale-[0.99] ${
                      active
                        ? "border-red-300 bg-gradient-to-br from-red-50 to-white shadow-md"
                        : "border-foreground/5 bg-card hover:-translate-y-0.5 hover:border-foreground/10 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ backgroundColor: option.color }}>
                          {MODEL_ICONS[item.id as ModelId]}
                        </span>
                        <div>
                          <h3 className="font-bold">{item.label}</h3>
                          <p className="text-xs text-muted-foreground">训练样本 {item.sampleSize} 期</p>
                        </div>
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${confidenceClass(item.confidence)}`}>
                        {item.confidence}置信度
                      </span>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">{item.description}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {item.topRed.slice(0, 6).map((number) => (
                        <Ball key={number.number} number={number.number} type="red" size="sm" />
                      ))}
                      <span className="mx-1 self-center text-muted-foreground/40">+</span>
                      <Ball number={item.topBlue[0]?.number ?? 1} type="blue" size="sm" />
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-3 text-center sm:grid-cols-4">
                      <MiniMetric label="平均红球" value={item.backtest ? item.backtest.averageRedHits.toFixed(3) : "-"} />
                      <MiniMetric label="2+ 红球率" value={item.backtest ? formatRate(item.backtest.twoPlusRedRate) : "-"} />
                      <MiniMetric label="Brier" value={item.backtest ? item.backtest.redBrierScore.toFixed(4) : "-"} />
                      <MiniMetric label="校准误差" value={item.backtest ? item.backtest.redCalibrationError.toFixed(4) : "-"} />
                    </div>
                    <div className="mt-4 flex gap-2 rounded-lg border border-dashed px-3 py-2 text-xs leading-5 text-muted-foreground">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {item.limitation}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-10 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-foreground/5 bg-card p-5 md:p-6">
              <SectionTitle
                eyebrow="ROLLING BACKTEST"
                title="回测擂台"
                description="每个测试期只使用它之前的数据训练，与均匀随机基线同场比较。"
              />
              <div className="mt-5 h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={backtestChartData} margin={{ left: -10, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
                    <YAxis yAxisId="hits" tick={{ fontSize: 10 }} domain={[0, "auto"]} />
                    <YAxis yAxisId="rate" orientation="right" tick={{ fontSize: 10 }} domain={[0, "auto"]} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar yAxisId="hits" dataKey="平均红球命中" fill="#ef4444" radius={[5, 5, 0, 0]} />
                    <Bar yAxisId="rate" dataKey="2+红球率" fill="#cbd5e1" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-foreground/5 bg-slate-950 p-5 text-white md:p-6">
              <div className="flex items-center gap-2 text-red-300">
                <Scale className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-[0.18em]">Evidence check</span>
              </div>
              <h3 className="mt-3 text-xl font-bold">先看证据，再看组合</h3>
              <div className="mt-5 space-y-3">
                {data.insights.map((insight) => (
                  <div key={insight} className="flex gap-3 rounded-xl bg-white/5 p-3 text-sm leading-6 text-slate-200">
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-400" />
                    {insight}
                  </div>
                ))}
              </div>
              {selectedModel?.backtest && (
                <div className="mt-5 rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-slate-400">相对随机基线的红球平均命中差</p>
                  <p className={`mt-1 text-2xl font-black ${selectedModel.backtest.liftVsUniform > 0 ? "text-emerald-400" : "text-slate-200"}`}>
                    {selectedModel.backtest.liftVsUniform > 0 ? "+" : ""}{selectedModel.backtest.liftVsUniform.toFixed(3)}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-slate-400">短回测中的正差异也可能由随机波动造成，不能外推为未来收益。</p>
                </div>
              )}
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm md:p-6">
            <SectionTitle
              eyebrow="WINDOW STABILITY"
              title="多窗口回测工作台"
              description="同时比较 50、100、200、500 期训练窗口，观察模型领先是否稳定，避免只挑一个看起来最好的窗口。"
            />
            {multiWindowLoading ? (
              <div className="mt-5 flex min-h-40 items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin" /> 正在执行跨窗口样本外回测…
              </div>
            ) : multiWindowError ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                多窗口回测暂时不可用：{multiWindowError.message}
              </div>
            ) : multiWindowData ? (
              <>
                <div className="mt-5 overflow-x-auto rounded-xl border border-foreground/5">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-semibold">模型</th>
                        {multiWindowData.windows.map((window) => (
                          <th key={window.trainingWindow} className="px-4 py-3 text-center font-semibold">{window.trainingWindow} 期窗口</th>
                        ))}
                        <th className="px-4 py-3 text-center font-semibold">正提升窗口</th>
                        <th className="px-4 py-3 text-center font-semibold">平均差异</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-foreground/5">
                      {multiWindowData.stability.map((summary) => (
                        <tr key={summary.id} className="transition-colors hover:bg-muted/25">
                          <td className="px-4 py-3">
                            <button className="font-semibold hover:text-primary" onClick={() => setModel(summary.id as ModelId)}>
                              {summary.label}
                            </button>
                          </td>
                          {multiWindowData.windows.map((window) => {
                            const result = window.results.find((item) => item.id === summary.id);
                            const lift = result?.liftVsUniform ?? 0;
                            return (
                              <td key={window.trainingWindow} className="px-4 py-3 text-center tabular-nums">
                                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${lift > 0 ? "bg-emerald-50 text-emerald-700" : lift < 0 ? "bg-rose-50 text-rose-700" : "bg-muted text-muted-foreground"}`}>
                                  {lift > 0 ? "+" : ""}{lift.toFixed(3)}
                                </span>
                              </td>
                            );
                          })}
                          <td className="px-4 py-3 text-center font-semibold tabular-nums">
                            {summary.positiveLiftWindows}/{summary.testedWindows}
                          </td>
                          <td className={`px-4 py-3 text-center font-black tabular-nums ${summary.averageLiftVsUniform > 0 ? "text-emerald-600" : "text-slate-600"}`}>
                            {summary.averageLiftVsUniform > 0 ? "+" : ""}{summary.averageLiftVsUniform.toFixed(3)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-5 grid gap-3 lg:grid-cols-2">
                  {multiWindowData.diagnostics.map((diagnostic) => {
                    const tone = diagnostic.verdict === "存在一致性迹象"
                      ? "border-emerald-200 bg-emerald-50/70"
                      : diagnostic.verdict === "结果对窗口敏感"
                        ? "border-amber-200 bg-amber-50/70"
                        : "border-slate-200 bg-slate-50";
                    return (
                      <article key={diagnostic.id} className={`rounded-xl border p-4 ${tone}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold">{diagnostic.label}</p>
                            <p className="mt-1 text-xs text-muted-foreground">跨窗口研究诊断，不代表未来预测能力。</p>
                          </div>
                          <span className="rounded-full border border-foreground/10 bg-white/75 px-2 py-1 text-xs font-semibold">{diagnostic.verdict}</span>
                        </div>
                        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                          <MiniMetric label="正提升" value={`${diagnostic.positiveLiftWindows}/${diagnostic.testedWindows}`} />
                          <MiniMetric label="Brier 较优" value={`${diagnostic.brierWinWindows}/${diagnostic.testedWindows}`} />
                          <MiniMetric label="校准较优" value={`${diagnostic.calibrationWinWindows}/${diagnostic.testedWindows}`} />
                        </div>
                        <p className="mt-3 text-xs leading-5 text-muted-foreground">命中差异区间：{diagnostic.liftRange.min > 0 ? "+" : ""}{diagnostic.liftRange.min.toFixed(3)} 至 {diagnostic.liftRange.max > 0 ? "+" : ""}{diagnostic.liftRange.max.toFixed(3)}</p>
                      </article>
                    );
                  })}
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <MiniMetric label="活跃历史样本" value={`${multiWindowData.totalDraws} 期`} />
                  <MiniMetric label="每窗口测试" value={`${multiWindowData.requestedTestDraws} 期`} />
                  <MiniMetric label="数据来源" value={multiWindowData.sample.sourceLabel} />
                </div>
                <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {multiWindowData.warning}
                </p>
              </>
            ) : null}
          </section>

          <section className="mt-10">
            <SectionTitle
              eyebrow="EXPERIMENT SETS"
              title="实验组合"
              description={`${selectedModel?.label ?? "当前模型"} · ${data.recommendations.length} 组 · 相同参数与种子可复现`}
            />
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {data.recommendations.map((item, index) => (
                <article key={item.id} className="group rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-red-600">#{String(index + 1).padStart(2, "0")}</span>
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{item.style}</span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{item.modelLabel}</span>
                      </div>
                      <div className="mt-4">
                        <BallGroup reds={item.reds} blue={item.blue} size="md" />
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => copyCombination(item.reds, item.blue)} aria-label="复制组合">
                      <Clipboard className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <MiniMetric label="模型吻合度" value={item.modelScore.toFixed(1)} />
                    <MiniMetric label="和值 / 分位" value={`${item.profile.sum} / ${item.profile.sumPercentile}%`} />
                    <MiniMetric label="奇偶" value={`${item.profile.oddCount}:${item.profile.evenCount}`} />
                    <MiniMetric label="三区" value={item.profile.zoneCounts.join(":")} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {item.rationale.map((reason) => (
                      <span key={reason} className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">{reason}</span>
                    ))}
                  </div>
                </article>
              ))}
              {data.sample.sufficient && data.recommendations.length === 0 && (
                <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground lg:col-span-2">
                  当前约束下没有生成足够多样的组合，请提高探索程度或换一批。
                </div>
              )}
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-foreground/5 bg-card p-5 md:p-6">
            <SectionTitle
              eyebrow="NUMBER MATRIX"
              title="号码信号矩阵"
              description="颜色深浅代表当前模型的相对评分；括号内为从最新一期开始的遗漏期数。"
            />
            <div className="mt-6">
              <h3 className="mb-3 text-sm font-bold">红球 1-33</h3>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-11">
                {data.numberMatrix.red.map((item) => (
                  <SignalCell key={item.number} number={item.number} score={item.score} missing={item.missing} type="red" rank={item.rank} />
                ))}
              </div>
            </div>
            <div className="mt-7">
              <h3 className="mb-3 text-sm font-bold">蓝球 1-16</h3>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-16">
                {data.numberMatrix.blue.map((item) => (
                  <SignalCell key={item.number} number={item.number} score={item.score} missing={item.missing} type="blue" rank={item.rank} />
                ))}
              </div>
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-foreground/5 bg-card p-5 md:p-6">
            <SectionTitle
              eyebrow="COMBINATION CHECKUP"
              title="号码体检"
              description="输入一组号码，查看它在历史样本中的结构位置；体检分不代表中奖率。"
            />
            <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end">
              <div className="flex-1">
                <p className="mb-2 text-xs font-medium text-muted-foreground">6 个红球（1-33，不重复）</p>
                <div className="grid grid-cols-6 gap-2">
                  {inspectReds.map((value, index) => (
                    <Input
                      key={index}
                      type="number"
                      min={1}
                      max={33}
                      value={value}
                      onChange={(event) => updateInspectRed(index, event.target.value)}
                      className="text-center tabular-nums"
                      placeholder={String(index + 1)}
                    />
                  ))}
                </div>
              </div>
              <div className="w-full lg:w-28">
                <p className="mb-2 text-xs font-medium text-muted-foreground">蓝球</p>
                <Input
                  type="number"
                  min={1}
                  max={16}
                  value={inspectBlue}
                  onChange={(event) => { setInspectRequest(null); setInspectBlue(event.target.value); }}
                  className="text-center tabular-nums"
                  placeholder="1-16"
                />
              </div>
              <Button onClick={runInspection} disabled={inspectionLoading} className="gap-2">
                <Beaker className="h-4 w-4" />
                {inspectionLoading ? "体检中…" : "开始体检"}
              </Button>
            </div>

            {inspection && inspectRequest && (
              <div className="mt-6 rounded-2xl bg-muted/50 p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <BallGroup reds={inspection.reds} blue={inspection.blue} size="md" />
                  <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold shadow-sm">
                    历史结构吻合度 {inspection.profile.structuralScore.toFixed(1)}
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
                  <MiniMetric label="和值 / 分位" value={`${inspection.profile.sum} / ${inspection.profile.sumPercentile}%`} />
                  <MiniMetric label="奇偶" value={`${inspection.profile.oddCount}:${inspection.profile.evenCount}`} />
                  <MiniMetric label="三区" value={inspection.profile.zoneCounts.join(":")} />
                  <MiniMetric label="连号对" value={String(inspection.profile.consecutivePairs)} />
                  <MiniMetric label="历史最大重合" value={`${inspection.profile.nearestHistoricalRedOverlap} 个红球`} />
                </div>
                <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {inspection.warning}
                </p>
              </div>
            )}
          </section>
        </>
      ) : null}
    </PageLayout>
  );
}

function SectionTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600">{eyebrow}</p>
      <h2 className="mt-1 text-xl font-bold md:text-2xl">{title}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function MetricCard({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <p className="mt-3 text-2xl font-black tabular-nums">{value}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-background/80 px-2 py-2 text-center">
      <p className="truncate text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-xs font-bold tabular-nums">{value}</p>
    </div>
  );
}

function SignalCell({
  number,
  score,
  missing,
  type,
  rank,
}: {
  number: number;
  score: number;
  missing: number;
  type: "red" | "blue";
  rank: number;
}) {
  const alpha = 0.08 + (score / 100) * 0.84;
  const background = type === "red" ? `rgba(239,68,68,${alpha})` : `rgba(59,130,246,${alpha})`;
  const foreground = score >= 58 ? "#ffffff" : type === "red" ? "#991b1b" : "#1e3a8a";

  return (
    <div
      className="group relative rounded-xl border border-white/70 p-2 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      style={{ backgroundColor: background, color: foreground }}
      title={`排名 #${rank} · 评分 ${score} · 遗漏 ${missing} 期`}
    >
      <p className="text-sm font-black tabular-nums">{String(number).padStart(2, "0")}</p>
      <p className="mt-0.5 text-[10px] opacity-80">漏 {missing}</p>
    </div>
  );
}
