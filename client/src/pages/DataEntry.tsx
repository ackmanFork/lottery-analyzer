import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import PageLayout from "@/components/PageLayout";

export default function DataEntry() {
  const { isAuthenticated } = useAuth();
  const [drawNumber, setDrawNumber] = useState("");
  const [drawDate, setDrawDate] = useState("");
  const [reds, setReds] = useState<string[]>(["", "", "", "", "", ""]);
  const [blue, setBlue] = useState("");
  const [batchCount, setBatchCount] = useState("30");

  const utils = trpc.useUtils();

  const createMutation = trpc.lottery.create.useMutation({
    onSuccess: () => {
      toast.success("开奖数据录入成功");
      setDrawNumber("");
      setDrawDate("");
      setReds(["", "", "", "", "", ""]);
      setBlue("");
      utils.lottery.stats.invalidate();
    },
    onError: (error) => {
      toast.error(`录入失败: ${error.message}`);
    },
  });

  const fetchMutation = trpc.lottery.fetchLatest.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        toast.success(result.message);
        utils.lottery.stats.invalidate();
      } else {
        toast.error(result.message);
      }
    },
    onError: () => {
      toast.error("抓取失败，请稍后重试");
    },
  });

  const batchMutation = trpc.lottery.fetchBatch.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        toast.success(result.message);
        utils.lottery.stats.invalidate();
      } else {
        toast.error(result.message);
      }
    },
    onError: () => {
      toast.error("批量抓取失败，请稍后重试");
    },
  });

  const updateRed = (index: number, value: string) => {
    const newReds = [...reds];
    newReds[index] = value;
    setReds(newReds);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      toast.error("请先登录");
      return;
    }

    const redNums = reds.map(Number);
    const blueNum = Number(blue);

    // 范围校验
    if (redNums.some((n) => n < 1 || n > 33 || isNaN(n))) {
      toast.error("红球号码必须在 1-33 之间");
      return;
    }

    // 重复校验
    if (new Set(redNums).size !== 6) {
      toast.error("6个红球号码不能重复");
      return;
    }

    if (blueNum < 1 || blueNum > 16 || isNaN(blueNum)) {
      toast.error("蓝球号码必须在 1-16 之间");
      return;
    }

    // 期号格式校验
    if (!/^\d{5,7}$/.test(drawNumber)) {
      toast.error("期号应为 5-7 位数字");
      return;
    }

    // 日期格式校验
    if (!drawDate || isNaN(new Date(drawDate).getTime())) {
      toast.error("请选择有效的开奖日期");
      return;
    }

    createMutation.mutate({
      drawNumber,
      drawDate,
      red1: redNums[0],
      red2: redNums[1],
      red3: redNums[2],
      red4: redNums[3],
      red5: redNums[4],
      red6: redNums[5],
      blue: blueNum,
    });
  };

  const isProcessing = createMutation.isPending || fetchMutation.isPending || batchMutation.isPending;

  return (
    <PageLayout>
      <div className="max-w-4xl">
        {/* 页面标题 */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold mb-2">数据录入</h2>
          <p className="text-muted-foreground">手动输入开奖号码或自动抓取最新数据</p>
        </div>

        {/* 未登录提示 */}
        {!isAuthenticated && (
          <div className="rounded-xl border-2 border-primary/20 bg-primary/5 p-6 mb-8">
            <p className="font-medium mb-3">需要登录才能录入数据</p>
            <a href={getLoginUrl()}>
              <Button>立即登录</Button>
            </a>
          </div>
        )}

        {/* 自动抓取区域 */}
        <div className="rounded-xl border border-foreground/5 bg-card p-6 mb-6">
          <h3 className="text-lg font-bold mb-2">自动抓取</h3>
          <p className="text-sm text-muted-foreground mb-5">
            从中国福利彩票官网自动获取开奖数据，支持抓取最新一期或批量导入历史数据。
          </p>
          <div className="flex flex-wrap gap-3 items-end">
            <Button
              onClick={() => fetchMutation.mutate()}
              disabled={!isAuthenticated || isProcessing}
              variant="outline"
            >
              {fetchMutation.isPending ? "抓取中..." : "抓取最新一期"}
            </Button>
            <div className="flex items-end gap-2">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">批量期数</Label>
                <Input
                  type="number"
                  min="1"
                  max="100"
                  value={batchCount}
                  onChange={(e) => setBatchCount(e.target.value)}
                  className="w-20"
                  disabled={!isAuthenticated || isProcessing}
                />
              </div>
              <Button
                onClick={() => batchMutation.mutate({ count: Number(batchCount) || 30 })}
                disabled={!isAuthenticated || isProcessing}
              >
                {batchMutation.isPending ? "导入中..." : "批量导入"}
              </Button>
            </div>
          </div>
        </div>

        {/* 手动录入表单 */}
        <div className="rounded-xl border border-foreground/5 bg-card p-6">
          <h3 className="text-lg font-bold mb-5">手动录入</h3>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 期号和日期 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="drawNumber" className="text-xs font-medium mb-1.5 block">
                  期号（5-7位数字）
                </Label>
                <Input
                  id="drawNumber"
                  value={drawNumber}
                  onChange={(e) => setDrawNumber(e.target.value)}
                  placeholder="例如：2024001"
                  required
                  disabled={!isAuthenticated || isProcessing}
                />
              </div>
              <div>
                <Label htmlFor="drawDate" className="text-xs font-medium mb-1.5 block">
                  开奖日期
                </Label>
                <Input
                  id="drawDate"
                  type="date"
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  required
                  disabled={!isAuthenticated || isProcessing}
                />
              </div>
            </div>

            {/* 红球 */}
            <div>
              <Label className="text-xs font-medium mb-2 block">
                红球号码（1-33，6个不重复，系统自动排序）
              </Label>
              <div className="grid grid-cols-6 gap-2">
                {reds.map((val, idx) => (
                  <Input
                    key={idx}
                    value={val}
                    onChange={(e) => updateRed(idx, e.target.value)}
                    placeholder={`${idx + 1}`}
                    type="number"
                    min="1"
                    max="33"
                    required
                    disabled={!isAuthenticated || isProcessing}
                    className="text-center"
                  />
                ))}
              </div>
            </div>

            {/* 蓝球 */}
            <div>
              <Label htmlFor="blue" className="text-xs font-medium mb-1.5 block">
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
                disabled={!isAuthenticated || isProcessing}
                className="max-w-[120px]"
              />
            </div>

            {/* 提交按钮 */}
            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={!isAuthenticated || isProcessing}>
                {createMutation.isPending ? "提交中..." : "提交数据"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </PageLayout>
  );
}
