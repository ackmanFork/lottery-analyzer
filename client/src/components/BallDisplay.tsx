import { cn } from "@/lib/utils";

interface BallProps {
  number: number;
  type: "red" | "blue";
  size?: "sm" | "md" | "lg";
  className?: string;
  showAnimation?: boolean;
}

const sizeMap = {
  sm: "w-7 h-7 text-xs",
  md: "w-9 h-9 text-sm",
  lg: "w-11 h-11 text-base",
};

export function Ball({ number, type, size = "md", className, showAnimation }: BallProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-bold tabular-nums select-none transition-all",
        sizeMap[size],
        type === "red"
          ? "bg-gradient-to-br from-red-500 to-red-600 text-white shadow-sm shadow-red-200"
          : "bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-200",
        showAnimation && "animate-in zoom-in-50 duration-300",
        className
      )}
    >
      {String(number).padStart(2, "0")}
    </span>
  );
}

interface BallGroupProps {
  reds: number[];
  blue: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BallGroup({ reds, blue, size = "md", className }: BallGroupProps) {
  return (
    <div className={cn("flex items-center gap-1.5 flex-wrap", className)}>
      {reds.map((num, idx) => (
        <Ball key={`red-${idx}`} number={num} type="red" size={size} />
      ))}
      <span className="mx-0.5 text-muted-foreground/30">|</span>
      <Ball number={blue} type="blue" size={size} />
    </div>
  );
}

interface StatBallProps {
  number: number;
  type: "red" | "blue";
  label: string;
  value: string | number;
  highlight?: boolean;
}

export function StatBall({ number, type, label, value, highlight }: StatBallProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between py-2 px-3 rounded-lg transition-colors",
        highlight ? "bg-primary/5" : "hover:bg-muted/50"
      )}
    >
      <div className="flex items-center gap-3">
        <Ball number={number} type={type} size="sm" />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}
