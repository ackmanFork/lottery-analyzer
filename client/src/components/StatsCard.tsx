import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: React.ReactNode;
  className?: string;
  trend?: "up" | "down" | "neutral";
}

export default function StatsCard({ title, value, description, icon, className, trend }: StatsCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-foreground/5 bg-card p-5 transition-shadow hover:shadow-md",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-bold tabular-nums">{value}</p>
          {description && (
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              {trend === "up" && <span className="text-green-500">+</span>}
              {trend === "down" && <span className="text-red-500">-</span>}
              {description}
            </p>
          )}
        </div>
        {icon && <div className="text-muted-foreground/50">{icon}</div>}
      </div>
    </div>
  );
}
