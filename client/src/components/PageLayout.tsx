import NavBar from "./NavBar";

interface PageLayoutProps {
  children: React.ReactNode;
}

export default function PageLayout({ children }: PageLayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <NavBar />
      <main className="container py-8 md:py-12">{children}</main>
      <footer className="border-t border-foreground/5 py-6">
        <div className="container text-center text-xs text-muted-foreground">
          双色球数据分析系统 — 仅供数据参考，不构成投注建议
        </div>
      </footer>
    </div>
  );
}
