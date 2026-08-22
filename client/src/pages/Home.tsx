import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import PageLayout from "@/components/PageLayout";
import { BallGroup } from "@/components/BallDisplay";
import StatsCard from "@/components/StatsCard";

export default function Home() {
  const { data: analysis, isLoading } = trpc.lottery.analysis.useQuery({ trendLimit: 50 });
  const stats = analysis?.stats;

  return (
    <PageLayout>
      {/* Hero Section */}
      <section className="py-8 md:py-16">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            数据驱动的彩票分析工具
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-tight mb-6">
            双色球
            <br />
            <span className="text-primary">数据分析系统</span>
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed mb-8 max-w-xl">
            基于历史开奖数据的多维度分析平台，提供号码频率统计、走势分析、遗漏追踪等专业数据洞察，帮助您更理性地了解开奖规律。
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/analysis">
              <Button size="lg" className="font-medium">
                开始分析
              </Button>
            </Link>
            <Link href="/entry">
              <Button size="lg" variant="outline" className="font-medium">
                录入数据
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Overview */}
      {!isLoading && stats && (
        <section className="py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatsCard
              title="总期数"
              value={stats.totalDraws}
              description="已录入的开奖记录"
              icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              }
            />
            {stats.latestDraw && (
              <StatsCard
                title="最新一期"
                value={`第 ${stats.latestDraw.drawNumber} 期`}
                description={
                  typeof stats.latestDraw.drawDate === "string"
                    ? stats.latestDraw.drawDate
                    : new Date(stats.latestDraw.drawDate).toLocaleDateString("zh-CN")
                }
                icon={
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
              />
            )}
            {stats.dateRange && (
              <StatsCard
                title="数据范围"
                value={`${typeof stats.dateRange.from === "string" ? stats.dateRange.from : new Date(stats.dateRange.from).toLocaleDateString("zh-CN")}`}
                description={`至 ${typeof stats.dateRange.to === "string" ? stats.dateRange.to : new Date(stats.dateRange.to).toLocaleDateString("zh-CN")}`}
                icon={
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                  </svg>
                }
              />
            )}
          </div>
        </section>
      )}

      {/* Latest Draw */}
      {!isLoading && stats?.latestDraw && (
        <section className="py-8">
          <div className="rounded-xl border border-foreground/5 bg-card p-6 md:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold">最新开奖</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  第 {stats.latestDraw.drawNumber} 期 ·{" "}
                  {typeof stats.latestDraw.drawDate === "string"
                    ? stats.latestDraw.drawDate
                    : new Date(stats.latestDraw.drawDate).toLocaleDateString("zh-CN")}
                </p>
              </div>
              <Link href="/history">
                <Button variant="ghost" size="sm" className="text-xs">
                  查看全部
                </Button>
              </Link>
            </div>
            <BallGroup
              reds={[
                stats.latestDraw.red1,
                stats.latestDraw.red2,
                stats.latestDraw.red3,
                stats.latestDraw.red4,
                stats.latestDraw.red5,
                stats.latestDraw.red6,
              ]}
              blue={stats.latestDraw.blue}
              size="lg"
            />
          </div>
        </section>
      )}

      {/* Feature Cards */}
      <section className="py-8">
        <h2 className="text-xl font-bold mb-6">功能导航</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: "历史数据中心",
              desc: "全量历史覆盖、质量体检、来源追踪与增量同步",
              href: "/data-center",
              color: "from-sky-500/10 to-indigo-500/10",
              icon: (
                <svg className="w-6 h-6 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.5 6.75C4.5 4.679 7.858 3 12 3s7.5 1.679 7.5 3.75S16.142 10.5 12 10.5 4.5 8.821 4.5 6.75zm0 0v5.25c0 2.071 3.358 3.75 7.5 3.75s7.5-1.679 7.5-3.75V6.75m-15 5.25v5.25C4.5 19.321 7.858 21 12 21s7.5-1.679 7.5-3.75V12" />
                </svg>
              ),
            },
            {
              title: "数据录入",
              desc: "手动录入或自动抓取最新开奖数据",
              href: "/entry",
              color: "from-red-500/10 to-orange-500/10",
              icon: (
                <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              ),
            },
            {
              title: "历史记录",
              desc: "浏览、搜索、编辑所有历史开奖记录",
              href: "/history",
              color: "from-blue-500/10 to-cyan-500/10",
              icon: (
                <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
                </svg>
              ),
            },
            {
              title: "频率统计",
              desc: "查看红球和蓝球的出现频率分布",
              href: "/analysis",
              color: "from-green-500/10 to-emerald-500/10",
              icon: (
                <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                </svg>
              ),
            },
            {
              title: "走势分析",
              desc: "号码遗漏追踪与趋势可视化",
              href: "/analysis",
              color: "from-purple-500/10 to-pink-500/10",
              icon: (
                <svg className="w-6 h-6 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
                </svg>
              ),
            },
            {
              title: "预测实验室",
              desc: "统计模型、随机基线、滚动回测与实验组合",
              href: "/prediction-lab",
              color: "from-rose-500/10 to-amber-500/10",
              icon: (
                <svg className="w-6 h-6 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5m4.75-11.396c.251-.061.511-.104.78-.104h2.94c.269 0 .529.043.78.104m-4.5 0A3.375 3.375 0 006.375 6.48v2.345c0 .597-.237 1.169-.659 1.591L3.64 12.493A3.375 3.375 0 006.026 18.25h11.948a3.375 3.375 0 002.386-5.757l-2.076-2.076a2.25 2.25 0 01-.659-1.591V6.48a3.375 3.375 0 00-3.375-3.376m-4.5 0h4.5" />
                </svg>
              ),
            },
          ].map((item) => (
            <Link
              key={item.href + item.title}
              href={item.href}
              className="block rounded-xl border border-foreground/5 p-5 transition-all hover:shadow-md hover:-translate-y-0.5 group"
            >
              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${item.color} flex items-center justify-center mb-4`}>
                {item.icon}
              </div>
              <h3 className="font-bold mb-1 group-hover:text-primary transition-colors">{item.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </PageLayout>
  );
}
