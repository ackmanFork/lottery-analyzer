import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Home() {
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
                <a className="text-sm font-medium hover:text-primary transition-colors">数据分析</a>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* 主内容区 - 非对称网格布局 */}
      <main className="container py-16">
        <div className="grid grid-cols-12 gap-8">
          {/* 左侧主要内容 */}
          <div className="col-span-12 lg:col-span-7 space-y-12">
            <div>
              {/* 美观的$图标 */}
              <div className="w-16 h-16 bg-primary mb-6 flex items-center justify-center">
                <span className="text-2xl font-bold text-primary-foreground">$</span>
              </div>
              <h2 className="text-5xl font-bold mb-6 leading-tight">
                精准分析
                <br />
                数据驱动
              </h2>
              <p className="text-lg text-muted-foreground leading-relaxed max-w-lg">
                基于历史开奖数据的深度分析系统，提供号码频率统计、走势分析等多维度数据洞察。
              </p>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <Link href="/entry">
                <Button size="lg" className="w-full h-24 text-lg font-bold">
                  数据录入
                </Button>
              </Link>
              <Link href="/history">
                <Button size="lg" variant="outline" className="w-full h-24 text-lg font-bold border-2">
                  历史记录
                </Button>
              </Link>
            </div>
          </div>

          {/* 右侧信息卡片 */}
          <div className="col-span-12 lg:col-span-5 space-y-6">
            <div className="border border-foreground/10 p-8">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-8 h-8 bg-primary flex-shrink-0"></div>
                <div>
                  <h3 className="text-xl font-bold mb-2">号码频率统计</h3>
                  <p className="text-sm text-muted-foreground">
                    统计每个红球和蓝球的历史出现次数，识别热门号码和冷门号码。
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-foreground/10 p-8">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-8 h-8 bg-primary flex-shrink-0"></div>
                <div>
                  <h3 className="text-xl font-bold mb-2">走势分析</h3>
                  <p className="text-sm text-muted-foreground">
                    展示号码出现趋势，包括连续未出现期数、间隔期数等关键指标。
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-foreground/10 p-8">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-8 h-8 bg-primary flex-shrink-0"></div>
                <div>
                  <h3 className="text-xl font-bold mb-2">数据管理</h3>
                  <p className="text-sm text-muted-foreground">
                    支持手动录入和自动抓取开奖数据，可编辑和删除历史记录。
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 底部分割线装饰 */}
        <div className="mt-24 pt-12 border-t border-foreground/10">
          <div className="flex items-center gap-4">
            <div className="w-6 h-6 bg-primary"></div>
            <p className="text-sm text-muted-foreground">
              数据分析 · 精准洞察 · 科学决策
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
