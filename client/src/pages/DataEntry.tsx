import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";

export default function DataEntry() {
  const { user, isAuthenticated } = useAuth();
  const [drawNumber, setDrawNumber] = useState("");
  const [drawDate, setDrawDate] = useState("");
  const [red1, setRed1] = useState("");
  const [red2, setRed2] = useState("");
  const [red3, setRed3] = useState("");
  const [red4, setRed4] = useState("");
  const [red5, setRed5] = useState("");
  const [red6, setRed6] = useState("");
  const [blue, setBlue] = useState("");

  const createMutation = trpc.lottery.create.useMutation({
    onSuccess: () => {
      toast.success("开奖数据录入成功");
      // 清空表单
      setDrawNumber("");
      setDrawDate("");
      setRed1("");
      setRed2("");
      setRed3("");
      setRed4("");
      setRed5("");
      setRed6("");
      setBlue("");
    },
    onError: (error) => {
      toast.error(`录入失败: ${error.message}`);
    },
  });

  const fetchMutation = trpc.lottery.fetchLatest.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    },
    onError: () => {
      toast.error("抓取失败");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isAuthenticated) {
      toast.error("请先登录");
      return;
    }

    // 验证输入
    const reds = [red1, red2, red3, red4, red5, red6].map(Number);
    const blueNum = Number(blue);

    if (reds.some(n => n < 1 || n > 33 || isNaN(n))) {
      toast.error("红球号码必须在1-33之间");
      return;
    }

    if (blueNum < 1 || blueNum > 16 || isNaN(blueNum)) {
      toast.error("蓝球号码必须在1-16之间");
      return;
    }

    createMutation.mutate({
      drawNumber,
      drawDate,
      red1: reds[0]!,
      red2: reds[1]!,
      red3: reds[2]!,
      red4: reds[3]!,
      red5: reds[4]!,
      red6: reds[5]!,
      blue: blueNum,
    });
  };

  const handleFetch = () => {
    if (!isAuthenticated) {
      toast.error("请先登录");
      return;
    }
    fetchMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航栏 */}
      <nav className="border-b border-foreground/10">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight">双色球数据分析系统</h1>
            <div className="flex gap-6 items-center">
              <Link href="/">
                <a className="text-sm font-medium hover:text-primary transition-colors">首页</a>
              </Link>
              <Link href="/entry">
                <a className="text-sm font-medium text-primary">数据录入</a>
              </Link>
              <Link href="/history">
                <a className="text-sm font-medium hover:text-primary transition-colors">历史记录</a>
              </Link>
              <Link href="/analysis">
                <a className="text-sm font-medium hover:text-primary transition-colors">数据分析</a>
              </Link>
              {!isAuthenticated && (
                <a href={getLoginUrl()} className="text-sm font-medium text-primary">
                  登录
                </a>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main className="container py-16">
        <div className="max-w-4xl">
          {/* 页面标题 */}
          <div className="mb-12">
            <div className="w-12 h-12 bg-primary mb-6"></div>
            <h2 className="text-4xl font-bold mb-4">数据录入</h2>
            <p className="text-muted-foreground">手动输入开奖号码或自动抓取最新数据</p>
          </div>

          {!isAuthenticated && (
            <div className="border-2 border-primary p-8 mb-8">
              <p className="text-lg font-medium mb-4">需要登录才能录入数据</p>
              <a href={getLoginUrl()}>
                <Button size="lg">立即登录</Button>
              </a>
            </div>
          )}

          {/* 自动抓取 */}
          <div className="border border-foreground/10 p-8 mb-12">
            <h3 className="text-xl font-bold mb-4">自动抓取</h3>
            <p className="text-sm text-muted-foreground mb-6">
              从官方网站自动获取最新开奖数据（功能开发中）
            </p>
            <Button 
              onClick={handleFetch} 
              disabled={!isAuthenticated || fetchMutation.isPending}
              variant="outline"
              className="border-2"
            >
              {fetchMutation.isPending ? "抓取中..." : "抓取最新数据"}
            </Button>
          </div>

          {/* 手动录入表单 */}
          <div className="border border-foreground/10 p-8">
            <h3 className="text-xl font-bold mb-6">手动录入</h3>
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* 期号和日期 */}
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="drawNumber" className="text-sm font-bold mb-2 block">
                    期号
                  </Label>
                  <Input
                    id="drawNumber"
                    value={drawNumber}
                    onChange={(e) => setDrawNumber(e.target.value)}
                    placeholder="例如：2024001"
                    required
                    disabled={!isAuthenticated}
                  />
                </div>
                <div>
                  <Label htmlFor="drawDate" className="text-sm font-bold mb-2 block">
                    开奖日期
                  </Label>
                  <Input
                    id="drawDate"
                    type="date"
                    value={drawDate}
                    onChange={(e) => setDrawDate(e.target.value)}
                    required
                    disabled={!isAuthenticated}
                  />
                </div>
              </div>

              {/* 红球 */}
              <div>
                <Label className="text-sm font-bold mb-4 block">红球号码（1-33）</Label>
                <div className="grid grid-cols-6 gap-4">
                  {[
                    [red1, setRed1],
                    [red2, setRed2],
                    [red3, setRed3],
                    [red4, setRed4],
                    [red5, setRed5],
                    [red6, setRed6],
                  ].map(([value, setValue], index) => (
                    <Input
                      key={index}
                      value={value as string}
                      onChange={(e) => (setValue as (v: string) => void)(e.target.value)}
                      placeholder={`${index + 1}`}
                      type="number"
                      min="1"
                      max="33"
                      required
                      disabled={!isAuthenticated}
                      className="text-center"
                    />
                  ))}
                </div>
              </div>

              {/* 蓝球 */}
              <div>
                <Label htmlFor="blue" className="text-sm font-bold mb-2 block">
                  蓝球号码（1-16）
                </Label>
                <Input
                  id="blue"
                  value={blue}
                  onChange={(e) => setBlue(e.target.value)}
                  placeholder="蓝球"
                  type="number"
                  min="1"
                  max="16"
                  required
                  disabled={!isAuthenticated}
                  className="max-w-xs"
                />
              </div>

              {/* 提交按钮 */}
              <div className="flex gap-4 pt-4">
                <Button 
                  type="submit" 
                  size="lg"
                  disabled={!isAuthenticated || createMutation.isPending}
                >
                  {createMutation.isPending ? "提交中..." : "提交数据"}
                </Button>
                <Link href="/history">
                  <Button type="button" size="lg" variant="outline" className="border-2">
                    查看历史记录
                  </Button>
                </Link>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
