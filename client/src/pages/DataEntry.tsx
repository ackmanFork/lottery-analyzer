import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import PageLayout from "@/components/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { Database, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const EMPTY_REDS = ["", "", "", "", "", ""];

export default function DataEntry() {
  const { user, isAuthenticated } = useAuth();
  const isAdmin = user?.role === "admin";
  const [drawNumber, setDrawNumber] = useState("");
  const [drawDate, setDrawDate] = useState("");
  const [reds, setReds] = useState<string[]>(EMPTY_REDS);
  const [blue, setBlue] = useState("");
  const utils = trpc.useUtils();

  const createMutation = trpc.lottery.create.useMutation({
    onSuccess: () => {
      toast.success("开奖数据录入成功");
      setDrawNumber("");
      setDrawDate("");
      setReds(EMPTY_REDS);
      setBlue("");
      void Promise.all([
        utils.lottery.analysis.invalidate(),
        utils.lottery.list.invalidate(),
        utils.dataPlatform.overview.invalidate(),
      ]);
    },
    onError: (error) => toast.error(`录入失败：${error.message}`),
  });

  const updateRed = (index: number, value: string) => {
    setReds((current) => current.map((red, redIndex) => (redIndex === index ? value : red)));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdmin) {
      toast.error("仅管理员可维护开奖数据");
      return;
    }

    const redNums = reds.map(Number);
    const blueNum = Number(blue);
    if (redNums.some((number) => !Number.isInteger(number) || number < 1 || number > 33)) {
      toast.error("红球号码必须是 1—33 的整数");
      return;
    }
    if (new Set(redNums).size !== 6) {
      toast.error("6 个红球号码不能重复");
      return;
    }
    if (!Number.isInteger(blueNum) || blueNum < 1 || blueNum > 16) {
      toast.error("蓝球号码必须是 1—16 的整数");
      return;
    }
    if (!/^\d{5,7}$/.test(drawNumber)) {
      toast.error("期号应为 5—7 位数字");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(drawDate)) {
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

  return (
    <PageLayout>
      <div className="max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">数据录入</h1>
          <p className="mt-2 text-muted-foreground">管理员可修正单条历史开奖；全量与增量抓取统一在历史数据中心执行并保留审计记录。</p>
        </div>

        {!isAuthenticated ? (
          <div className="mb-6 rounded-xl border-2 border-primary/20 bg-primary/5 p-6">
            <p className="font-medium">需要管理员身份才能维护开奖数据</p>
            <p className="mt-1 text-sm text-muted-foreground">登录后会根据账号角色开放数据维护权限。</p>
            <Button asChild className="mt-4"><a href={getLoginUrl()}>立即登录</a></Button>
          </div>
        ) : !isAdmin ? (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
            <div className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5" />当前账号没有数据维护权限</div>
            <p className="mt-2 text-sm leading-6">历史数据可正常查看和分析；新增、编辑、删除和同步只对管理员开放，以保护统一样本和回测口径。</p>
          </div>
        ) : null}

        <section className="mb-6 rounded-xl border border-sky-100 bg-sky-50/70 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 font-bold"><Database className="h-5 w-5 text-sky-700" />集中数据同步</div>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">全量校准和增量同步已迁移至历史数据中心，避免绕过批量幂等写入、质量检查与同步审计。</p>
            </div>
            <Button asChild variant="outline" className="bg-white"><Link href="/data-center">前往数据中心</Link></Button>
          </div>
        </section>

        <section className="rounded-xl border border-foreground/5 bg-card p-6">
          <h2 className="text-lg font-bold">手动录入</h2>
          <p className="mt-1 text-sm text-muted-foreground">用于人工修正已核验的单条开奖记录；系统会校验日期、号码范围、红球重复和期号冲突。</p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="drawNumber" className="mb-1.5 block text-xs font-medium">期号（5—7 位数字）</Label>
                <Input id="drawNumber" value={drawNumber} onChange={(event) => setDrawNumber(event.target.value)} placeholder="例如：2024001" required disabled={!isAdmin || createMutation.isPending} />
              </div>
              <div>
                <Label htmlFor="drawDate" className="mb-1.5 block text-xs font-medium">开奖日期</Label>
                <Input id="drawDate" type="date" value={drawDate} onChange={(event) => setDrawDate(event.target.value)} required disabled={!isAdmin || createMutation.isPending} />
              </div>
            </div>

            <div>
              <Label className="mb-2 block text-xs font-medium">红球号码（1—33，6 个不重复，系统自动排序）</Label>
              <div className="grid grid-cols-6 gap-2">
                {reds.map((value, index) => (
                  <Input key={index} value={value} onChange={(event) => updateRed(index, event.target.value)} placeholder={`${index + 1}`} type="number" min="1" max="33" required disabled={!isAdmin || createMutation.isPending} className="text-center" />
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="blue" className="mb-1.5 block text-xs font-medium">蓝球号码（1—16）</Label>
              <Input id="blue" value={blue} onChange={(event) => setBlue(event.target.value)} placeholder="蓝球" type="number" min="1" max="16" required disabled={!isAdmin || createMutation.isPending} className="max-w-[120px]" />
            </div>

            <Button type="submit" disabled={!isAdmin || createMutation.isPending}>{createMutation.isPending ? "提交中…" : "提交数据"}</Button>
          </form>
        </section>
      </div>
    </PageLayout>
  );
}
