import React from "react";
import { CheckCircle2, AlertOctagon, Info, AlertTriangle, X } from "lucide-react";

const TOAST_STYLES = {
  success: {
    wrap: "border-emerald-500/40 bg-slate-900/95 text-emerald-100",
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
  },
  error: {
    wrap: "border-rose-500/50 bg-slate-900/95 text-rose-100",
    icon: <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0" />,
  },
  warning: {
    wrap: "border-amber-500/40 bg-slate-900/95 text-amber-100",
    icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />,
  },
  info: {
    wrap: "border-sky-500/40 bg-slate-900/95 text-sky-100",
    icon: <Info className="w-5 h-5 text-sky-400 shrink-0" />,
  },
};

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-xl backdrop-blur ${style.wrap}`}
          >
            {style.icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">{toast.title}</p>
              <p className="text-xs text-slate-300 mt-0.5 break-words">{toast.message}</p>
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
