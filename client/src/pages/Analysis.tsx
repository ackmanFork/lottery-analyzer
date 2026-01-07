import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function Analysis() {
  const { data: redFreq, isLoading: redLoading } = trpc.lottery.redBallFrequency.useQuery();
  const { data: blueFreq, isLoading: blueLoading } = trpc.lottery.blueBallFrequency.useQuery();
  const { data: trendData, isLoading: trendLoading } = trpc.lottery.trend.useQuery({ limit: 30 });

  // 转换红球频率数据为图表格式
  const redChartData = useMemo(() => {
    if (!redFreq) return [];
    return Object.entries(redFreq)
      .map(([num, count]) => ({
        number: num,
        count: count,
      }))
      .sort((a, b) => Number(a.number) - Number(b.number));
  }, [redFreq]);

  // 转换蓝球频率数据为图表格式
  const blueChartData = useMemo(() => {
    if (!blueFreq) return [];
    return Object.entries(blueFreq)
      .map(([num, count]) => ({
        number: num,
        count: count,
      }))
      .sort((a, b) => Number(a.number) - Number(b.number));
  }, [blueFreq]);

  // 计算热门和冷门号码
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

  // 计算连续未出现期数
  const missingNumbers = useMemo(() => {
    if (!trendData || trendData.length === 0) return { red: [], blue: [] };
    
    const redMissing: Record<number, number> = {};
    const blueMissing: Record<number, number> = {};
    
    // 初始化所有号码
    for (let i = 1; i <= 33; i++) redMissing[i] = 0;
    for (let i = 1; i <= 16; i++) blueMissing[i] = 0;
    
    // 从最新一期开始往前统计
    for (const draw of trendData) {
      const reds = [draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6];
      
      // 更新红球
      for (let i = 1; i <= 33; i++) {
        if (reds.includes(i)) {
          redMissing[i] = 0; // 出现了，重置为0
        } else if (redMissing[i] !== undefined) {
          redMissing[i]!++;
        }
      }
      
      // 更新蓝球
      for (let i = 1; i <= 16; i++) {
        if (i === draw.blue) {
          blueMissing[i] = 0;
        } else if (blueMissing[i] !== undefined) {
          blueMissing[i]!++;
        }
      }
    }
    
    const redSorted = Object.entries(redMissing)
      .map(([num, count]) => ({ number: num, missing: count }))
      .sort((a, b) => b.missing - a.missing)
      .slice(0, 10);
    
    const blueSorted = Object.entries(blueMissing)
      .map(([num, count]) => ({ number: num, missing: count }))
      .sort((a, b) => b.missing - a.missing)
      .slice(0, 5);
    
    return { red: redSorted, blue: blueSorted };
  }, [trendData]);

  const isLoading = redLoading || blueLoading || trendLoading;

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航栏 */}
      <nav className="border-b border-foreground/10">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight">双色球数据分析系统</h1>
            <div className="flex gap-6">
              <Link href="/">
                <a className="text-sm font-medium hover:text-primary transition-colors">首页</a>
              </Link>
              <Link href="/entry">
                <a className="text-sm font-medium hover:text-primary transition-colors">数据录入</a>
              </Link>
              <Link href="/history">
                <a className="text-sm font-medium hover:text-primary transition-colors">历史记录</a>
              </Link>
              <Link href="/analysis">
                <a className="text-sm font-medium text-primary">数据分析</a>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="container py-16">
        {/* 页面标题 */}
        <div className="mb-12">
          <div className="w-12 h-12 bg-primary mb-6"></div>
          <h2 className="text-4xl font-bold mb-4">数据分析</h2>
          <p className="text-muted-foreground">基于历史数据的多维度分析</p>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">加载中...</div>
        ) : !trendData || trendData.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">暂无数据，无法进行分析</p>
            <Link href="/entry">
              <a className="text-primary font-medium">开始录入数据</a>
            </Link>
          </div>
        ) : (
          <div className="space-y-16">
            {/* 热门和冷门号码 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* 红球热门 */}
              <div className="border border-foreground/10 p-8">
                <h3 className="text-xl font-bold mb-6">红球热门号码</h3>
                <div className="space-y-3">
                  {redStats.hot.map((item, idx) => (
                    <div key={item.number} className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground w-6">#{idx + 1}</span>
                        <span className="inline-flex items-center justify-center w-10 h-10 border-2 border-primary font-bold">
                          {item.number}
                        </span>
                      </div>
                      <span className="text-sm font-medium">出现 {item.count} 次</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 红球冷门 */}
              <div className="border border-foreground/10 p-8">
                <h3 className="text-xl font-bold mb-6">红球冷门号码</h3>
                <div className="space-y-3">
                  {redStats.cold.map((item, idx) => (
                    <div key={item.number} className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground w-6">#{idx + 1}</span>
                        <span className="inline-flex items-center justify-center w-10 h-10 border border-foreground/30 font-bold text-muted-foreground">
                          {item.number}
                        </span>
                      </div>
                      <span className="text-sm font-medium">出现 {item.count} 次</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 蓝球热门 */}
              <div className="border border-foreground/10 p-8">
                <h3 className="text-xl font-bold mb-6">蓝球热门号码</h3>
                <div className="space-y-3">
                  {blueStats.hot.map((item, idx) => (
                    <div key={item.number} className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground w-6">#{idx + 1}</span>
                        <span className="inline-flex items-center justify-center w-10 h-10 bg-primary text-primary-foreground font-bold">
                          {item.number}
                        </span>
                      </div>
                      <span className="text-sm font-medium">出现 {item.count} 次</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 蓝球冷门 */}
              <div className="border border-foreground/10 p-8">
                <h3 className="text-xl font-bold mb-6">蓝球冷门号码</h3>
                <div className="space-y-3">
                  {blueStats.cold.map((item, idx) => (
                    <div key={item.number} className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground w-6">#{idx + 1}</span>
                        <span className="inline-flex items-center justify-center w-10 h-10 border border-foreground/30 font-bold text-muted-foreground">
                          {item.number}
                        </span>
                      </div>
                      <span className="text-sm font-medium">出现 {item.count} 次</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 连续未出现期数 */}
            <div className="border border-foreground/10 p-8">
              <h3 className="text-xl font-bold mb-6">连续未出现期数（前10）</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-sm font-bold mb-4 text-muted-foreground">红球</h4>
                  <div className="space-y-2">
                    {missingNumbers.red.map((item) => (
                      <div key={item.number} className="flex items-center justify-between py-2 border-b border-foreground/5">
                        <span className="inline-flex items-center justify-center w-8 h-8 border border-foreground/30 text-sm font-bold">
                          {item.number}
                        </span>
                        <span className="text-sm">已 {item.missing} 期未出</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-bold mb-4 text-muted-foreground">蓝球</h4>
                  <div className="space-y-2">
                    {missingNumbers.blue.map((item) => (
                      <div key={item.number} className="flex items-center justify-between py-2 border-b border-foreground/5">
                        <span className="inline-flex items-center justify-center w-8 h-8 border border-foreground/30 text-sm font-bold">
                          {item.number}
                        </span>
                        <span className="text-sm">已 {item.missing} 期未出</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 红球频率分布图 */}
            <div className="border border-foreground/10 p-8">
              <h3 className="text-xl font-bold mb-6">红球出现频率分布</h3>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={redChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
                    <XAxis 
                      dataKey="number" 
                      tick={{ fontSize: 12 }}
                      stroke="rgba(0,0,0,0.5)"
                    />
                    <YAxis 
                      tick={{ fontSize: 12 }}
                      stroke="rgba(0,0,0,0.5)"
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: '1px solid rgba(0,0,0,0.1)',
                        borderRadius: 0,
                      }}
                    />
                    <Bar dataKey="count" fill="oklch(55% 0.22 25)">
                      {redChartData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.count > (redStats.hot[5]?.count || 0) ? "oklch(55% 0.22 25)" : "oklch(85% 0 0)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 蓝球频率分布图 */}
            <div className="border border-foreground/10 p-8">
              <h3 className="text-xl font-bold mb-6">蓝球出现频率分布</h3>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={blueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
                    <XAxis 
                      dataKey="number" 
                      tick={{ fontSize: 12 }}
                      stroke="rgba(0,0,0,0.5)"
                    />
                    <YAxis 
                      tick={{ fontSize: 12 }}
                      stroke="rgba(0,0,0,0.5)"
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: '1px solid rgba(0,0,0,0.1)',
                        borderRadius: 0,
                      }}
                    />
                    <Bar dataKey="count" fill="oklch(55% 0.22 25)">
                      {blueChartData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.count > (blueStats.hot[2]?.count || 0) ? "oklch(55% 0.22 25)" : "oklch(85% 0 0)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
