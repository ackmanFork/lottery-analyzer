import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "首页" },
  { href: "/data-center", label: "数据中心" },
  { href: "/entry", label: "数据录入" },
  { href: "/history", label: "历史记录" },
  { href: "/analysis", label: "数据分析" },
  { href: "/prediction-lab", label: "预测实验室" },
] as const;

export default function NavBar() {
  const [location] = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 border-b border-foreground/10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container py-3">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/">
            <a className="flex items-center gap-2 group">
              <div className="w-8 h-8 bg-primary flex items-center justify-center transition-transform group-hover:rotate-12">
                <span className="text-primary-foreground text-xs font-black">SSQ</span>
              </div>
              <span className="text-lg font-bold tracking-tight hidden sm:inline">双色球分析</span>
            </a>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <a
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {item.label}
                  </a>
                </Link>
              );
            })}
          </div>

          {/* Auth & Mobile Toggle */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <div className="hidden md:flex items-center gap-3">
                <span className="text-xs text-muted-foreground">{user?.name || user?.email || "用户"}</span>
                <Button variant="ghost" size="sm" onClick={logout} className="text-xs">
                  退出
                </Button>
              </div>
            ) : (
              <a href={getLoginUrl()} className="hidden md:inline-flex">
                <Button variant="outline" size="sm" className="text-xs border-primary/30 text-primary hover:bg-primary/5">
                  登录
                </Button>
              </a>
            )}

            {/* Mobile Menu Button */}
            <button
              className="md:hidden p-2 rounded-md hover:bg-muted"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileOpen && (
          <div className="md:hidden mt-3 pb-3 border-t border-foreground/5 pt-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <a
                    className={`block px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
                    }`}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </a>
                </Link>
              );
            })}
            <div className="pt-2 border-t border-foreground/5">
              {isAuthenticated ? (
                <button
                  onClick={() => { logout(); setMobileOpen(false); }}
                  className="block w-full text-left px-3 py-2 text-sm text-muted-foreground hover:bg-muted rounded-md"
                >
                  退出登录
                </button>
              ) : (
                <a href={getLoginUrl()} className="block px-3 py-2 text-sm text-primary font-medium">
                  登录
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
