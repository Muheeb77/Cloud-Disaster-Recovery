import React from "react";
import {
  CheckCircle2,
  AlertOctagon,
  RefreshCw,
  Archive,
  WifiOff,
} from "lucide-react";

const STYLES = {
  HEALTHY: {
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    dot: "bg-emerald-400",
    icon: CheckCircle2,
  },
  COMPLETED: {
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/40",
    dot: "bg-sky-400",
    icon: Archive,
  },
  FAILED: {
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    dot: "bg-rose-500 animate-pulse",
    icon: AlertOctagon,
  },
  RECOVERING: {
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    dot: "bg-amber-400 animate-ping",
    icon: RefreshCw,
  },
  RECOVERED: {
    badge: "bg-teal-500/15 text-teal-300 border-teal-500/40",
    dot: "bg-teal-400",
    icon: CheckCircle2,
  },
  UNREACHABLE: {
    badge: "bg-slate-700/60 text-slate-300 border-slate-600",
    dot: "bg-slate-400",
    icon: WifiOff,
  },
};

export default function StatusBadge({ status, label }) {
  const cfg = STYLES[status] || STYLES.UNREACHABLE;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      <Icon className={`w-3.5 h-3.5 ${status === "RECOVERING" ? "animate-spin" : ""}`} />
      {label || status}
    </span>
  );
}
