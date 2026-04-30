import { Card } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import type { KpiStatus } from "@/lib/kpiAnalytics";

export interface KpiSnapshotCardProps {
  title: string;
  icon: LucideIcon;
  primaryValue: string | number;
  primaryLabel?: string;
  secondaryText?: string;
  status: KpiStatus;
  testId: string;
  trend?: "up" | "down" | "stable";
  trendLabel?: string;
}

const STATUS_STYLES: Record<KpiStatus, { bg: string; border: string; iconBg: string; text: string }> = {
  good: {
    bg: "bg-[#acd7bf]",
    border: "border-[#22c55e]",
    iconBg: "bg-[#22c55e]",
    text: "text-[#05426a]",
  },
  warning: {
    bg: "bg-[#ffd762]",
    border: "border-[#facc15]",
    iconBg: "bg-[#facc15]",
    text: "text-[#05426a]",
  },
  alert: {
    bg: "bg-[#fca5a5]",
    border: "border-[#ef4444]",
    iconBg: "bg-[#ef4444]",
    text: "text-[#05426a]",
  },
  neutral: {
    bg: "bg-[#cce4f0]",
    border: "border-[#2d9abe]",
    iconBg: "bg-[#2d9abe]",
    text: "text-[#05426a]",
  },
};

export function KpiSnapshotCard({
  title,
  icon: Icon,
  primaryValue,
  primaryLabel,
  secondaryText,
  status,
  testId,
  trend,
  trendLabel,
}: KpiSnapshotCardProps) {
  const styles = STATUS_STYLES[status];

  const getTrendIcon = () => {
    if (!trend) return null;
    switch (trend) {
      case "up":
        return "↑";
      case "down":
        return "↓";
      case "stable":
        return "→";
    }
  };

  return (
    <Card
      className={`${styles.bg} ${styles.border} border-2 p-4 rounded-xl shadow-md`}
      data-testid={testId}
    >
      <div className="flex items-start gap-3">
        <div className={`${styles.iconBg} p-2 rounded-lg flex-shrink-0`}>
          <Icon className="w-6 h-6 text-white" strokeWidth={2.5} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className={`font-bold text-sm ${styles.text} mb-1`}>{title}</h3>
          <div className="flex items-baseline gap-2">
            <span className={`text-2xl font-bold ${styles.text}`}>{primaryValue}</span>
            {primaryLabel && (
              <span className={`text-sm font-medium ${styles.text} opacity-75`}>{primaryLabel}</span>
            )}
          </div>
          {secondaryText && (
            <p className={`text-xs font-medium ${styles.text} opacity-75 mt-1`}>{secondaryText}</p>
          )}
          {trend && trendLabel && (
            <div className={`flex items-center gap-1 mt-2 text-xs font-bold ${styles.text}`}>
              <span className={trend === "up" ? "text-green-600" : trend === "down" ? "text-red-600" : "text-gray-600"} aria-hidden="true">
                {getTrendIcon()}
              </span>
              <span className="sr-only">{trend === "up" ? "Improving" : trend === "down" ? "Worsening" : "Stable"}:</span>
              <span>{trendLabel}</span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
