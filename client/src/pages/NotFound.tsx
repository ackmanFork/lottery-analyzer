import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import PageLayout from "@/components/PageLayout";

export default function NotFound() {
  return (
    <PageLayout>
      <div className="flex flex-col items-center justify-center py-24">
        <h1 className="text-6xl font-black text-muted-foreground/20 mb-4">404</h1>
        <p className="text-lg text-muted-foreground mb-6">页面不存在</p>
        <Link href="/">
          <Button>返回首页</Button>
        </Link>
      </div>
    </PageLayout>
  );
}
