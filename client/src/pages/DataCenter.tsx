import { useAuth } from "@/_core/hooks/useAuth";
import PageLayout from "@/components/PageLayout";
import StatsCard from "@/components/StatsCard";
import { BallGroup } from "@/components/BallDisplay";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  CalendarRange,
  CheckCircle2,
  CircleAlert,
  Database,
  Fingerprint,
  HardDriveDownload,
  Layers3,
  Loader2,
  Network,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusStyle(status: string) {
  if (status === "success") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "partial") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "failed") return "border-red-200 bg-red-50 text-red-700";
  return "border-sky-200 bg-sky-50 text-sky-700";
}

function statusLabel(status: string) {
  return { success: "成功", partial: "部分完成", failed: "失败", running: "运行中" }[status] ?? status;
}

export default function DataCenter() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const utils = trpc.useUtils();
  const { data, isLoading, isFetching, error } = trpc.dataPlatform.overview.useQuery(undefined, {
    staleTime: 60_000,
    refetchInterval: (query) => query.state.data?.runtime.running ? 3_000 : false,
  });

  const sourceHealth = trpc.dataPlatform.sourceHealth.useQuery(
    { force: false },
    { enabled: false, retry: false, staleTime: 10 * 60_000 }
  );

  const sync = trpc.dataPlatform.sync.useMutation({
    onSuccess: async (result) => {
      toast.success(
        `${result.mode === "full" ? "全量校准" : "增量同步"}完成：新增 ${result.inserted}，更新 ${result.updated}，未变化 ${result.unchanged}`
      );
      await Promise.all([
        utils.dataPlatform.overview.invalidate(),
        utils.prediction.lab.invalidate(),
        utils.prediction.multiWindowBacktest.invalidate(),
      ]);
    },
    onError: (syncError) => toast.error(syncError.message),
  });

  const runSync = (mode: "full" | "incremental") => {
    sync.mutate({ mode });
  };

  return (
    <PageLayout>
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[radial-gradient(circle_at_85%_20%,rgba(59,130,246,0.14),transparent_34%),linear-gradient(135deg,#f8fafc_0%,#ffffff_56%,#fff7f7_100%)] p-6 md:p-10">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-3 py-1 text-xs font-semibold text-sky-700 shadow-sm">
            <Database className="h-3.5 w-3.5" />
            Data foundation · 真实数据 · 可追溯
          </div>
          <h1 className="mt-5 text-3xl font-black tracking-tight md:text-5xl">历史数据中心</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">
            维护完整、连续、可审计的双色球历史数据。模型和回测统一从这里读取样本，先确认数据质量，再解释统计结果。
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              className="gap-2"
              onClick={() => runSync("incremental")}
              disabled={!data?.capabilities.manualSyncAvailable || !isAdmin || sync.isPending}
            >
              {sync.isPending && sync.variables?.mode === "incremental" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              增量同步
            </Button>
            <Button
              variant="outline"
              className="gap-2 bg-white/70"
              onClick={() => runSync("full")}
              disabled={!data?.capabilities.manualSyncAvailable || !isAdmin || sync.isPending}
            >
              {sync.isPending && sync.variables?.mode === "full" ? <Loader2 className="h-4 w-4 animate-spin" /> : <HardDriveDownload className="h-4 w-4" />}
              全量校准
            </Button>
          </div>
          {data?.capabilities.manualSyncAvailable && !isAdmin ? (
            <p className="mt-4 text-xs text-muted-foreground">全量校准与增量同步仅向管理员开放；当前页面仍可查看所有数据质量和运行状态。</p>
          ) : null}
        </div>
        <div className="pointer-events-none absolute -bottom-20 -right-16 h-72 w-72 rounded-full border-[38px] border-sky-100/60" />
      </section>

      {isLoading ? (
        <div className="mt-8 grid min-h-[360px] place-items-center rounded-2xl border border-dashed">
          <div className="text-center text-sm text-muted-foreground">
            <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
            正在读取全量历史数据并执行质量检查…
          </div>
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
          数据中心加载失败：{error.message}
        </div>
      ) : data ? (
        <>
          <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatsCard
              title="有效历史记录"
              value={data.quality.uniqueRecords.toLocaleString("zh-CN")}
              description={`${data.quality.dateRange?.from ?? "—"} 至 ${data.quality.dateRange?.to ?? "—"}`}
              icon={<Database className="h-5 w-5" />}
            />
            <StatsCard
              title="区间完整率"
              value={`${(data.quality.completenessRate * 100).toFixed(2)}%`}
              description={`观测区间应有 ${data.quality.expectedObservedRangeRecords.toLocaleString("zh-CN")} 期`}
              icon={<CalendarRange className="h-5 w-5" />}
              trend={data.quality.missingDraws.length === 0 ? "up" : "down"}
            />
            <StatsCard
              title="数据质量分"
              value={data.quality.qualityScore.toFixed(1)}
              description={`${data.quality.invalidRecords} 条非法 · ${data.quality.conflictingRecords} 条冲突`}
              icon={<ShieldCheck className="h-5 w-5" />}
              trend={data.quality.qualityScore >= 99 ? "up" : "neutral"}
            />
            <StatsCard
              title="数据版本指纹"
              value={data.quality.fingerprint.toUpperCase()}
              description={`${data.quality.coverageYears[0] ?? "—"}—${data.quality.coverageYears.at(-1) ?? "—"} · ${data.quality.coverageYears.length} 个年份`}
              icon={<Fingerprint className="h-5 w-5" />}
            />
          </section>

          <section className="mt-7 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm md:p-6">
              <SectionHeader
                icon={<ShieldCheck className="h-5 w-5" />}
                eyebrow="QUALITY CONTROL"
                title="数据质量体检"
                description={data.methodology.completeness}
              />
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <QualityItem label="内部缺期" value={data.quality.missingDraws.length} ok={data.quality.missingDraws.length === 0} />
                <QualityItem label="非法记录" value={data.quality.invalidRecords} ok={data.quality.invalidRecords === 0} />
                <QualityItem label="期号冲突" value={data.quality.conflictingRecords} ok={data.quality.conflictingRecords === 0} />
              </div>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-[width] duration-300"
                  style={{ width: `${Math.max(2, data.quality.qualityScore)}%` }}
                />
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{data.methodology.qualityScore}</p>

              {data.quality.issues.length > 0 ? (
                <div className="mt-5 space-y-2">
                  {data.quality.issues.slice(0, 8).map((issue, index) => (
                    <div key={`${issue.code}-${issue.drawNumber ?? index}`} className="flex gap-3 rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-sm text-amber-900">
                      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p>{issue.message}</p>
                        <p className="mt-1 text-[11px] uppercase tracking-wide text-amber-700">{issue.severity} · {issue.code}</p>
                      </div>
                    </div>
                  ))}
                  {data.quality.issues.length > 8 && (
                    <p className="text-xs text-muted-foreground">另有 {data.quality.issues.length - 8} 项质量提示未展开。</p>
                  )}
                </div>
              ) : (
                <div className="mt-5 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" />
                  当前数据在已观测期号区间内连续，未发现非法值或同一期号冲突。
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-foreground/5 bg-slate-950 p-5 text-white shadow-sm md:p-6">
              <SectionHeader
                icon={<Network className="h-5 w-5" />}
                eyebrow="SOURCE PIPELINE"
                title="数据来源与运行状态"
                description="数据库优先；样本不足时使用全量在线档案，网络失败才降级到真实快照。"
                dark
              />
              <div className="mt-5 space-y-3">
                <SourceRow label="当前分析来源" value={data.dataset.sourceLabel} active />
                <SourceRow label="活跃样本" value={`${data.dataset.activeRecords.toLocaleString("zh-CN")} 期`} active={data.dataset.sufficientForLongWindow} />
                <SourceRow label="站内数据库" value={`${data.dataset.databaseRecords.toLocaleString("zh-CN")} 期`} active={data.capabilities.databaseAvailable} />
                <SourceRow label="最后读取" value={formatDate(data.dataset.fetchedAt)} active />
                <SourceRow label="同步运行" value={data.runtime.running ? `${data.runtime.mode === "full" ? "全量" : "增量"}同步中` : "空闲"} active={!data.runtime.running} />
                <SourceRow label="周期任务" value={data.schedule.configured ? `${data.schedule.cronExpression} UTC` : "部署后待绑定"} active={data.schedule.configured && data.schedule.enabled} />
                <SourceRow label="回调入口" value={data.schedule.callbackPath} active={data.capabilities.scheduledSyncReady} />
              </div>
              <div className="mt-5 rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">来源注册表</p>
                    <p className="mt-1 text-xs text-slate-300">解析、请求和同步分别解耦；新增来源无需改动同步编排。</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                    disabled={!isAdmin || sourceHealth.isFetching}
                    onClick={() => sourceHealth.refetch()}
                  >
                    {sourceHealth.isFetching ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Activity className="mr-2 h-3.5 w-3.5" />}
                    检测来源
                  </Button>
                </div>
                <div className="mt-4 space-y-2">
                  {data.capabilities.sourceCatalog.map((source) => {
                    const health = sourceHealth.data?.find((item) => item.id === source.id);
                    const label = health
                      ? health.status === "healthy"
                        ? `${health.latencyMs}ms · ${health.validRecords.toLocaleString("zh-CN")} 条`
                        : health.error ?? "不可用"
                      : source.modes.map((mode) => mode === "full" ? "全量" : "增量").join(" / ");
                    return <SourceRow key={source.id} label={source.label} value={label} active={health ? health.status === "healthy" : true} />;
                  })}
                </div>
                {!isAdmin ? <p className="mt-3 text-xs text-slate-300">来源探测会产生外部请求，仅向管理员开放。</p> : null}
              </div>
              {!data.capabilities.databaseAvailable ? (
                <div className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/10 p-4 text-xs leading-5 text-amber-100">
                  当前环境未配置数据库，页面仍使用真实全量在线档案进行只读分析；部署并配置数据库后即可执行增量同步和全量校准。
                </div>
              ) : !data.schedule.configured ? (
                <div className="mt-5 rounded-xl border border-sky-300/20 bg-sky-300/10 p-4 text-xs leading-5 text-sky-100">
                  周期同步代码已就绪。站点部署后创建平台 Heartbeat，并由管理员绑定任务 UID，才会正式自动执行。
                </div>
              ) : null}
            </div>
          </section>

          <section className="mt-7 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm md:p-6">
              <SectionHeader
                icon={<Activity className="h-5 w-5" />}
                eyebrow="SYNC AUDIT"
                title="最近同步运行"
                description="每次运行记录来源、数量、状态与质量分，重复执行不会生成重复开奖。"
              />
              <div className="mt-5 space-y-3">
                {data.recentRuns.length > 0 ? data.recentRuns.map((run) => (
                  <article key={run.id} className="rounded-xl border border-foreground/5 bg-muted/35 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold">{run.mode === "full" ? "全量校准" : "增量同步"} #{run.id}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{run.sourceLabel ?? "等待数据源"} · {formatDate(run.startedAt)}</p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle(run.status)}`}>
                        {statusLabel(run.status)}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      <RunMetric label="抓取" value={run.fetchedCount} />
                      <RunMetric label="新增" value={run.insertedCount} />
                      <RunMetric label="更新" value={run.updatedCount} />
                      <RunMetric label="质量" value={run.qualityScore ?? "—"} />
                    </div>
                    {run.errorSummary && <p className="mt-3 text-xs text-red-600">{run.errorSummary}</p>}
                  </article>
                )) : (
                  <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    暂无数据库同步记录。只读在线分析不会写入运行日志。
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-foreground/5 bg-card p-5 shadow-sm md:p-6">
              <SectionHeader
                icon={<Layers3 className="h-5 w-5" />}
                eyebrow="LATEST VERIFIED DRAWS"
                title="最近已验证开奖"
                description="展示当前活跃数据集中的最新记录，所有号码已通过范围、重复与日期校验。"
              />
              <div className="mt-5 divide-y divide-foreground/5">
                {data.latestDraws.map((draw) => (
                  <div key={draw.drawNumber} className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-bold">第 {draw.drawNumber} 期</p>
                      <p className="mt-1 text-xs text-muted-foreground">{draw.drawDate}</p>
                    </div>
                    <BallGroup
                      reds={[draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6]}
                      blue={draw.blue}
                      size="sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : null}

      {isFetching && !isLoading && (
        <div className="fixed bottom-5 right-5 flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-xs font-medium shadow-lg">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> 正在刷新数据状态
        </div>
      )}
    </PageLayout>
  );
}

function SectionHeader({
  icon,
  eyebrow,
  title,
  description,
  dark = false,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  dark?: boolean;
}) {
  return (
    <div>
      <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${dark ? "text-sky-300" : "text-sky-700"}`}>
        {icon}{eyebrow}
      </div>
      <h2 className="mt-2 text-xl font-bold md:text-2xl">{title}</h2>
      <p className={`mt-1 text-sm leading-6 ${dark ? "text-slate-400" : "text-muted-foreground"}`}>{description}</p>
    </div>
  );
}

function QualityItem({ label, value, ok }: { label: string; value: number; ok: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${ok ? "border-emerald-100 bg-emerald-50" : "border-amber-100 bg-amber-50"}`}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <CircleAlert className="h-4 w-4 text-amber-600" />}
      </div>
      <p className="mt-2 text-2xl font-black tabular-nums">{value}</p>
    </div>
  );
}

function SourceRow({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-white/5 px-4 py-3">
      <span className="text-xs text-slate-400">{label}</span>
      <span className="flex items-center gap-2 text-right text-xs font-semibold text-slate-100">
        <span className={`h-2 w-2 rounded-full ${active ? "bg-emerald-400" : "bg-amber-400"}`} />
        {value}
      </span>
    </div>
  );
}

function RunMetric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-background/80 px-2 py-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xs font-bold tabular-nums">{value}</p>
    </div>
  );
}
