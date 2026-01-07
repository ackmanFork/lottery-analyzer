import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function History() {
  const { isAuthenticated } = useAuth();
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'date' | 'number'>('date');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const { data: draws, isLoading, refetch } = trpc.lottery.list.useQuery({ sortBy, order });

  const deleteMutation = trpc.lottery.delete.useMutation({
    onSuccess: () => {
      toast.success("删除成功");
      refetch();
      setDeleteId(null);
    },
    onError: () => {
      toast.error("删除失败");
    },
  });

  const handleDelete = (id: number) => {
    setDeleteId(id);
  };

  const confirmDelete = () => {
    if (deleteId) {
      deleteMutation.mutate({ id: deleteId });
    }
  };

  const toggleSort = (field: 'date' | 'number') => {
    if (sortBy === field) {
      setOrder(order === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setOrder('desc');
    }
  };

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
                <a className="text-sm font-medium text-primary">历史记录</a>
              </Link>
              <Link href="/analysis">
                <a className="text-sm font-medium hover:text-primary transition-colors">数据分析</a>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="container py-16">
        {/* 页面标题 */}
        <div className="mb-12">
          <div className="w-12 h-12 bg-primary mb-6"></div>
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-4xl font-bold mb-4">历史记录</h2>
              <p className="text-muted-foreground">查看所有历史开奖数据</p>
            </div>
            <div className="flex gap-4">
              <Button
                variant={sortBy === 'date' ? 'default' : 'outline'}
                onClick={() => toggleSort('date')}
                className={sortBy !== 'date' ? 'border-2' : ''}
              >
                按日期排序 {sortBy === 'date' && (order === 'desc' ? '↓' : '↑')}
              </Button>
              <Button
                variant={sortBy === 'number' ? 'default' : 'outline'}
                onClick={() => toggleSort('number')}
                className={sortBy !== 'number' ? 'border-2' : ''}
              >
                按期号排序 {sortBy === 'number' && (order === 'desc' ? '↓' : '↑')}
              </Button>
            </div>
          </div>
        </div>

        {/* 数据表格 */}
        <div className="border border-foreground/10">
          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground">加载中...</div>
          ) : !draws || draws.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground mb-4">暂无数据</p>
              <Link href="/entry">
                <Button>开始录入数据</Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b border-foreground/10">
                  <TableHead className="font-bold">期号</TableHead>
                  <TableHead className="font-bold">开奖日期</TableHead>
                  <TableHead className="font-bold">红球</TableHead>
                  <TableHead className="font-bold">蓝球</TableHead>
                  {isAuthenticated && <TableHead className="font-bold text-right">操作</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {draws.map((draw) => (
                  <TableRow key={draw.id} className="border-b border-foreground/10">
                    <TableCell className="font-medium">{draw.drawNumber}</TableCell>
                    <TableCell>
                      {new Date(draw.drawDate).toLocaleDateString('zh-CN')}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {[draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6].map(
                          (num, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center justify-center w-8 h-8 border border-primary text-sm font-bold"
                            >
                              {num}
                            </span>
                          )
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center justify-center w-8 h-8 bg-primary text-primary-foreground text-sm font-bold">
                        {draw.blue}
                      </span>
                    </TableCell>
                    {isAuthenticated && (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(draw.id)}
                          className="border-2"
                        >
                          删除
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </main>

      {/* 删除确认对话框 */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除这条开奖记录吗？此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>确认删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
