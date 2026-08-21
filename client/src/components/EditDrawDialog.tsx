import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

interface DrawData {
  id: number;
  drawNumber: string;
  drawDate: string | Date;
  red1: number;
  red2: number;
  red3: number;
  red4: number;
  red5: number;
  red6: number;
  blue: number;
}

interface EditDrawDialogProps {
  draw: DrawData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function EditDrawDialog({ draw, open, onOpenChange, onSuccess }: EditDrawDialogProps) {
  const [drawNumber, setDrawNumber] = useState("");
  const [drawDate, setDrawDate] = useState("");
  const [reds, setReds] = useState<string[]>(["", "", "", "", "", ""]);
  const [blue, setBlue] = useState("");

  useEffect(() => {
    if (draw) {
      setDrawNumber(draw.drawNumber);
      const dateStr =
        typeof draw.drawDate === "string"
          ? draw.drawDate.split("T")[0]
          : draw.drawDate.toISOString().split("T")[0];
      setDrawDate(dateStr);
      setReds([
        String(draw.red1),
        String(draw.red2),
        String(draw.red3),
        String(draw.red4),
        String(draw.red5),
        String(draw.red6),
      ]);
      setBlue(String(draw.blue));
    }
  }, [draw]);

  const updateMutation = trpc.lottery.update.useMutation({
    onSuccess: () => {
      toast.success("更新成功");
      onSuccess();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(`更新失败: ${error.message}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draw) return;

    const redNums = reds.map(Number);
    const blueNum = Number(blue);

    if (redNums.some((n) => n < 1 || n > 33 || isNaN(n))) {
      toast.error("红球号码必须在 1-33 之间");
      return;
    }

    if (new Set(redNums).size !== 6) {
      toast.error("6个红球号码不能重复");
      return;
    }

    if (blueNum < 1 || blueNum > 16 || isNaN(blueNum)) {
      toast.error("蓝球号码必须在 1-16 之间");
      return;
    }

    updateMutation.mutate({
      id: draw.id,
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

  const updateRed = (index: number, value: string) => {
    const newReds = [...reds];
    newReds[index] = value;
    setReds(newReds);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>编辑开奖记录</DialogTitle>
          <DialogDescription>修改第 {draw?.drawNumber} 期开奖数据</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="edit-drawNumber" className="text-xs font-medium mb-1.5 block">
                期号
              </Label>
              <Input
                id="edit-drawNumber"
                value={drawNumber}
                onChange={(e) => setDrawNumber(e.target.value)}
                placeholder="2024001"
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-drawDate" className="text-xs font-medium mb-1.5 block">
                开奖日期
              </Label>
              <Input
                id="edit-drawDate"
                type="date"
                value={drawDate}
                onChange={(e) => setDrawDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-medium mb-2 block">红球号码（1-33）</Label>
            <div className="grid grid-cols-6 gap-2">
              {reds.map((val, idx) => (
                <Input
                  key={idx}
                  value={val}
                  onChange={(e) => updateRed(idx, e.target.value)}
                  type="number"
                  min="1"
                  max="33"
                  required
                  className="text-center"
                  placeholder={`${idx + 1}`}
                />
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="edit-blue" className="text-xs font-medium mb-1.5 block">
              蓝球号码（1-16）
            </Label>
            <Input
              id="edit-blue"
              value={blue}
              onChange={(e) => setBlue(e.target.value)}
              type="number"
              min="1"
              max="16"
              required
              className="max-w-[120px]"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "保存中..." : "保存修改"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
