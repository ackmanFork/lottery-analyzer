import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";
import PageLayout from "@/components/PageLayout";
import { Ball } from "@/components/BallDisplay";
import StatsCard from "@/components/StatsCard";
import { Button } from "@/components/ui/button";

type TabId = "frequency" | "missing" | "trend";

export default function Analysis() {
  const [activeTab, setActiveTab] = useState<TabId>("frequency");
  const [trendLimit, setTrendLimit] = useState(50);

  const { data: analysis, isLoading, error } = trpc.lottery.analysis.useQuery({ trendLimit });
  const redFreqData = analysis?.redFrequency;
  const blueFreqData = analysis?.blueFrequency;
  const trendData = analysis?.trend;
  const missingData = analysis?.missingAnalysis;
  const stats = analysis?.stats;

  // 红球频率图表数据
  const redChartData = useMemo(() => {
    if (!redFreqData?.frequency) return [];
    return Object.entries(redFreqData.frequency)
      .map(([num, count]) => ({ number: Number(num), count: count as number }))
      .sort((a, b) => a.number - b.number);
  }, [redFreqData]);

  // 蓝球频率图表数据
  const blueChartData = useMemo(() => {
    if (!blueFreqData?.frequency) return [];
    return Object.entries(blueFreqData.frequency)
      .map(([num, count]) => ({ number: Number(num), count: count as number }))
      .sort((a, b) => a.number - b.number);
  }, [blueFreqData]);

  // 热门/冷门号码
  const redStats = useMemo(() => {
    if (!redChartData.length) return { hot: [], cold: [] };
    const sorted = [...redChartData].sort((a, b) => b.count - a.count);
    return {
      hot: sorted.slice(0, 6),
      cold: sorted.slice(-6).reverse(),
    };
  }, [redChartData]);

  const blueStats = useMemo(() => {
    if (!blueChartData.length) return { hot: [], cold: [] };
    const sorted = [...blueChartData].sort((a, b) => b.count - a.count);
    return {
      hot: sorted.slice(0, 3),
      cold: sorted.slice(-3).reverse(),
    };
  }, [blueChartData]);

  // 红球遗漏排行
  const redMissingSorted = useMemo(() => {
    if (!missingData?.red) return [];
    return Object.entries(missingData.red)
      .map(([num, missing]) => ({ number: Number(num), missing: missing as number }))
      .sort((a, b) => b.missing - a.missing);
  }, [missingData]);

  // 蓝球遗漏排行
  const blueMissingSorted = useMemo(() => {
    if (!missingData?.blue) return [];
    return Object.entries(missingData.blue)
      .map(([num, missing]) => ({ number: Number(num), missing: missing as number }))
      .sort((a, b) => b.missing - a.missing);
  }, [missingData]);

  // 走势图数据（最近 N 期的红球出现热力）
  const trendChartData = useMemo(() => {
    if (!trendData || trendData.length === 0) return [];
    // 反转为时间正序
    const reversed = [...trendData].reverse();
    return reversed.map((draw) => {
      const redSum = draw.red1 + draw.red2 + draw.red3 + draw.red4 + draw.red5 + draw.red6;
      return {
        期号: draw.drawNumber,
        红球和值: redSum,
        蓝球: draw.blue,
        红球个数_大号: [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6].filter((n) => n > 16).length,
        红球个数_奇数: [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6].filter((n) => n % 2 === 1).length,
      };
    });
  }, [trendData]);

  // 红球频率中位数用于高亮
  const redMedian = useMemo(() => {
    if (!redChartData.length) return 0;
    const sorted = [...redChartData].map((d) => d.count).sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }, [redChartData]);

  const blueMedian = useMemo(() => {
    if (!blueChartData.length) return 0;
    const sorted = [...blueChartData].map((d) => d.count).sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }, [blueChartData]);

  const tabs: { id: TabId; label: string }[] = [
    { id: "frequency", label: "频率统计" },
    { id: "missing", label: "遗漏分析" },
    { id: "trend", label: "走势图表" },
  ];

  return (
    <PageLayout>
      {/* 页面标题 */}
      <div className="mb-8">
        <h2 className="text-3xl font-bold mb-2">数据分析</h2>
        <p className="text-muted-foreground">
          基于{stats?.totalDraws ? ` ${stats.totalDraws} 期` : ""}历史数据的多维度分析
        </p>
        {analysis ? <p className="mt-2 text-xs text-muted-foreground">当前数据来源：{analysis.dataset.sourceLabel}</p> : null}
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">正在读取历史数据并计算统计结果...</div>
      ) : error ? (
        <div className="text-center py-16">
          <p className="font-medium">数据分析暂时不可用</p>
          <p className="mt-2 text-sm text-muted-foreground">历史数据源暂时无法读取，请稍后重试或在数据中心查看当前数据状态。</p>
          <Button asChild className="mt-4"><Link href="/data-center">前往历史数据中心</Link></Button>
        </div>
      ) : !trendData || trendData.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-muted-foreground mb-4">当前历史数据不足，无法进行分析</p>
          <Button asChild><Link href="/data-center">查看历史数据中心</Link></Button>
        </div>
      ) : (
        <>
          {/* Tab 切换 */}
          <div className="flex gap-1 mb-8 p-1 bg-muted/50 rounded-lg w-fit">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                  activeTab === tab.id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ========== 频率统计 Tab ========== */}
          {activeTab === "frequency" && (
            <div className="space-y-8">
              {/* 概览卡片 */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatsCard title="最热红球" value={redStats.hot[0]?.number ?? "-"} description={`出现 ${redStats.hot[0]?.count ?? 0} 次`} />
                <StatsCard title="最冷红球" value={redStats.cold[0]?.number ?? "-"} description={`出现 ${redStats.cold[0]?.count ?? 0} 次`} />
                <StatsCard title="最热蓝球" value={blueStats.hot[0]?.number ?? "-"} description={`出现 ${blueStats.hot[0]?.count ?? 0} 次`} />
                <StatsCard title="最冷蓝球" value={blueStats.cold[0]?.number ?? "-"} description={`出现 ${blueStats.cold[0]?.count ?? 0} 次`} />
              </div>

              {/* 热门/冷门号码 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 红球热门 */}
                <div className="rounded-xl border border-foreground/5 bg-card p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    红球热门 TOP 6
                  </h3>
                  <div className="space-y-2">
                    {redStats.hot.map((item, idx) => (
                      <div key={item.number} className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-5 tabular-nums">#{idx + 1}</span>
                          <Ball number={item.number} type="red" size="sm" />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-red-500 rounded-full"
                              style={{ width: `${(item.count / (redStats.hot[0]?.count || 1)) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium tabular-nums w-12 text-right">{item.count} 次</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 红球冷门 */}
                <div className="rounded-xl border border-foreground/5 bg-card p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-gray-400" />
                    红球冷门 TOP 6
                  </h3>
                  <div className="space-y-2">
                    {redStats.cold.map((item, idx) => (
                      <div key={item.number} className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-5 tabular-nums">#{idx + 1}</span>
                          <Ball number={item.number} type="red" size="sm" className="opacity-50" />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gray-400 rounded-full"
                              style={{ width: `${(item.count / (redStats.hot[0]?.count || 1)) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium tabular-nums w-12 text-right">{item.count} 次</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 蓝球热门 */}
                <div className="rounded-xl border border-foreground/5 bg-card p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    蓝球热门 TOP 3
                  </h3>
                  <div className="space-y-2">
                    {blueStats.hot.map((item, idx) => (
                      <div key={item.number} className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-5 tabular-nums">#{idx + 1}</span>
                          <Ball number={item.number} type="blue" size="sm" />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500 rounded-full"
                              style={{ width: `${(item.count / (blueStats.hot[0]?.count || 1)) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium tabular-nums w-12 text-right">{item.count} 次</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 蓝球冷门 */}
                <div className="rounded-xl border border-foreground/5 bg-card p-5">
                  <h3 className="font-bold mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-gray-400" />
                    蓝球冷门 TOP 3
                  </h3>
                  <div className="space-y-2">
                    {blueStats.cold.map((item, idx) => (
                      <div key={item.number} className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-5 tabular-nums">#{idx + 1}</span>
                          <Ball number={item.number} type="blue" size="sm" className="opacity-50" />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gray-400 rounded-full"
                              style={{ width: `${(item.count / (blueStats.hot[0]?.count || 1)) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium tabular-nums w-12 text-right">{item.count} 次</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 红球频率分布图 */}
              <div className="rounded-xl border border-foreground/5 bg-card p-5">
                <h3 className="font-bold mb-1">红球出现频率分布</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  基于全部 {redFreqData?.totalDraws ?? 0} 期数据统计，高于中位数（{redMedian} 次）的号码以红色高亮
                </p>
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={redChartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                      <XAxis dataKey="number" tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" />
                      <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid rgba(0,0,0,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                        formatter={(value: number) => [`${value} 次`, "出现次数"]}
                        labelFormatter={(label) => `号码 ${label}`}
                      />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                        {redChartData.map((entry) => (
                          <Cell
                            key={`red-${entry.number}`}
                            fill={entry.count > redMedian ? "#ef4444" : "#e5e7eb"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 蓝球频率分布图 */}
              <div className="rounded-xl border border-foreground/5 bg-card p-5">
                <h3 className="font-bold mb-1">蓝球出现频率分布</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  基于全部 {blueFreqData?.totalDraws ?? 0} 期数据统计，高于中位数（{blueMedian} 次）的号码以蓝色高亮
                </p>
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={blueChartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                      <XAxis dataKey="number" tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" />
                      <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid rgba(0,0,0,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                        formatter={(value: number) => [`${value} 次`, "出现次数"]}
                        labelFormatter={(label) => `号码 ${label}`}
                      />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                        {blueChartData.map((entry) => (
                          <Cell
                            key={`blue-${entry.number}`}
                            fill={entry.count > blueMedian ? "#3b82f6" : "#e5e7eb"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* ========== 遗漏分析 Tab ========== */}
          {activeTab === "missing" && (
            <div className="space-y-8">
              <div className="rounded-xl border border-foreground/5 bg-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold">号码遗漏排行</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      基于最近 {missingData?.drawCount ?? trendLimit} 期数据，统计每个号码从最新一期开始的连续未出现期数
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* 红球遗漏 */}
                  <div>
                    <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      红球遗漏（全部 33 个号码）
                    </h4>
                    <div className="space-y-1">
                      {redMissingSorted.map((item) => (
                        <div
                          key={item.number}
                          className={`flex items-center justify-between py-1.5 px-2 rounded-md ${
                            item.missing > 10 ? "bg-red-50" : ""
                          }`}
                        >
                          <Ball number={item.number} type="red" size="sm" className={item.missing === 0 ? "opacity-30" : ""} />
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-red-400 rounded-full transition-all"
                                style={{
                                  width: `${Math.min((item.missing / (redMissingSorted[0]?.missing || 1)) * 100, 100)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs tabular-nums w-10 text-right font-medium">
                              {item.missing === 0 ? "刚出" : `${item.missing} 期`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 蓝球遗漏 */}
                  <div>
                    <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                      蓝球遗漏（全部 16 个号码）
                    </h4>
                    <div className="space-y-1">
                      {blueMissingSorted.map((item) => (
                        <div
                          key={item.number}
                          className={`flex items-center justify-between py-1.5 px-2 rounded-md ${
                            item.missing > 10 ? "bg-blue-50" : ""
                          }`}
                        >
                          <Ball number={item.number} type="blue" size="sm" className={item.missing === 0 ? "opacity-30" : ""} />
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-400 rounded-full transition-all"
                                style={{
                                  width: `${Math.min((item.missing / (blueMissingSorted[0]?.missing || 1)) * 100, 100)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs tabular-nums w-10 text-right font-medium">
                              {item.missing === 0 ? "刚出" : `${item.missing} 期`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========== 走势图表 Tab ========== */}
          {activeTab === "trend" && (
            <div className="space-y-8">
              {/* 期数选择 */}
              <div className="flex gap-2">
                {[30, 50, 100].map((n) => (
                  <Button
                    key={n}
                    variant={trendLimit === n ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTrendLimit(n)}
                  >
                    最近 {n} 期
                  </Button>
                ))}
              </div>

              {/* 红球和值走势 */}
              <div className="rounded-xl border border-foreground/5 bg-card p-5">
                <h3 className="font-bold mb-1">红球和值走势</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  6个红球号码之和的变化趋势（理论均值约 102）
                </p>
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendChartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                      <XAxis dataKey="期号" tick={{ fontSize: 9 }} stroke="rgba(0,0,0,0.3)" interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid rgba(0,0,0,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Line type="monotone" dataKey="红球和值" stroke="#ef4444" strokeWidth={1.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 蓝球走势 */}
              <div className="rounded-xl border border-foreground/5 bg-card p-5">
                <h3 className="font-bold mb-1">蓝球号码走势</h3>
                <p className="text-xs text-muted-foreground mb-4">蓝球号码的变化轨迹</p>
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendChartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                      <XAxis dataKey="期号" tick={{ fontSize: 9 }} stroke="rgba(0,0,0,0.3)" interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" domain={[1, 16]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid rgba(0,0,0,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Line type="monotone" dataKey="蓝球" stroke="#3b82f6" strokeWidth={1.5} dot={{ r: 2 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 奇偶/大小比走势 */}
              <div className="rounded-xl border border-foreground/5 bg-card p-5">
                <h3 className="font-bold mb-1">红球奇偶与大小分布走势</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  每期 6 个红球中奇数个数和大号（17-33）个数的变化
                </p>
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendChartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                      <XAxis dataKey="期号" tick={{ fontSize: 9 }} stroke="rgba(0,0,0,0.3)" interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.3)" domain={[0, 6]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid rgba(0,0,0,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="红球个数_奇数" name="奇数个数" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
                      <Line type="monotone" dataKey="红球个数_大号" name="大号个数" stroke="#8b5cf6" strokeWidth={1.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
