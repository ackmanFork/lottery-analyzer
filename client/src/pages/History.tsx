import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { BallGroup } from "@/components/BallDisplay";
import PageLayout from "@/components/PageLayout";
import EditDrawDialog from "@/components/EditDrawDialog";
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
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editDraw, setEditDraw] = useState<any | null>(null);
  const [sortBy, setSortBy] = useState<"date" | "number">("date");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading, error, refetch } = trpc.lottery.list.useQuery({
    sortBy,
    order,
    page,
    pageSize,
  });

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

  const confirmDelete = () => {
    if (deleteId) {
      deleteMutation.mutate({ id: deleteId });
    }
  };

  const toggleSort = (field: "date" | "number") => {
    if (sortBy === field) {
      setOrder(order === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setOrder("desc");
    }
    setPage(1);
  };

  const draws = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <PageLayout>
      {/* 页面标题 */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold mb-2">历史记录</h2>
            <p className="text-muted-foreground">
              查看所有历史开奖数据
              {pagination && <span className="ml-2 text-xs">（共 {pagination.total} 条）</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant={sortBy === "date" ? "default" : "outline"}
              size="sm"
              onClick={() => toggleSort("date")}
            >
              按日期 {sortBy === "date" && (order === "desc" ? "↓" : "↑")}
            </Button>
            <Button
              variant={sortBy === "number" ? "default" : "outline"}
              size="sm"
              onClick={() => toggleSort("number")}
            >
              按期号 {sortBy === "number" && (order === "desc" ? "↓" : "↑")}
            </Button>
          </div>
        </div>
      </div>

      {/* 数据表格 */}
      <div className="rounded-xl border border-foreground/5 bg-card overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">加载中...</div>
        ) : error ? (
          <div className="p-12 text-center">
            <p className="font-medium">历史记录暂时不可用</p>
            <p className="mt-2 text-sm text-muted-foreground">当前环境未连接历史数据库；你仍可在数据中心查看已验证的全量在线档案。</p>
            <Link href="/data-center" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">前往历史数据中心</Link>
          </div>
        ) : draws.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-muted-foreground mb-4">暂无数据</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-foreground/5">
                    <TableHead className="font-bold text-xs">期号</TableHead>
                    <TableHead className="font-bold text-xs">开奖日期</TableHead>
                    <TableHead className="font-bold text-xs">开奖号码</TableHead>
                    {isAdmin && (
                      <TableHead className="font-bold text-xs text-right">操作</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {draws.map((draw) => (
                    <TableRow key={draw.id} className="border-b border-foreground/5 hover:bg-muted/30">
                      <TableCell className="font-medium text-sm tabular-nums">
                        {draw.drawNumber}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {typeof draw.drawDate === "string"
                          ? draw.drawDate
                          : new Date(draw.drawDate).toLocaleDateString("zh-CN")}
                      </TableCell>
                      <TableCell>
                        <BallGroup
                          reds={[draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6]}
                          blue={draw.blue}
                          size="sm"
                        />
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-xs h-7"
                              onClick={() => setEditDraw(draw)}
                            >
                              编辑
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-xs h-7 text-destructive hover:text-destructive"
                              onClick={() => setDeleteId(draw.id)}
                            >
                              删除
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-foreground/5">
              {draws.map((draw) => (
                <div key={draw.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-sm">{draw.drawNumber}</span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {typeof draw.drawDate === "string"
                          ? draw.drawDate
                          : new Date(draw.drawDate).toLocaleDateString("zh-CN")}
                      </span>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setEditDraw(draw)}>
                          编辑
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs h-7 text-destructive"
                          onClick={() => setDeleteId(draw.id)}
                        >
                          删除
                        </Button>
                      </div>
                    )}
                  </div>
                  <BallGroup
                    reds={[draw.red1, draw.red2, draw.red3, draw.red4, draw.red5, draw.red6]}
                    blue={draw.blue}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 分页 */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <p className="text-xs text-muted-foreground">
            第 {pagination.page} / {pagination.totalPages} 页
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}

      {/* 编辑对话框 */}
      <EditDrawDialog
        draw={editDraw}
        open={editDraw !== null}
        onOpenChange={(open) => !open && setEditDraw(null)}
        onSuccess={() => refetch()}
      />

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
    </PageLayout>
  );
}
