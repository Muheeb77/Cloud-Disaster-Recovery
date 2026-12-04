import React from "react";
import {
  Activity,
  Clock,
  Database,
  Archive,
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  Info,
} from "lucide-react";

export default function RecoveryMetricsPanel({ metrics }) {
  if (!metrics) return null;

  const { objectives_comparison: obj } = metrics;
  const missingDetails = metrics.missing_records_details || [];

  const cards = [
    {
      label: "Total Records",
      value: metrics.total_records,
      sub: "Pre-failure / Active",
      icon: Database,
      tone: "text-indigo-300 bg-indigo-500/15 border-indigo-500/30",
    },
    {
      label: "Records Backed Up",
      value: metrics.records_backed_up,
      sub: "In Backup S3 Snapshot",
      icon: Archive,
      tone: "text-sky-300 bg-sky-500/15 border-sky-500/30",
    },
    {
      label: "Created After Backup",
      value: metrics.records_created_after_last_backup,
      sub: "Unprotected RPO Gap",
      icon: FileWarning,
      tone:
        metrics.records_created_after_last_backup > 0
          ? "text-amber-300 bg-amber-500/15 border-amber-500/30"
          : "text-slate-300 bg-slate-800 border-slate-700",
    },
    {
      label: "Records Recovered",
      value: metrics.records_recovered,
      sub: "Restored to Primary S3",
      icon: CheckCircle2,
      tone: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
    },
    {
      label: "Missing Records",
      value: metrics.missing_records_count,
      sub: `${metrics.data_loss_percentage}% Data Loss (RPO)`,
      icon: AlertTriangle,
      tone:
        metrics.missing_records_count > 0
          ? "text-rose-300 bg-rose-500/15 border-rose-500/40"
          : "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
    },
    {
      label: "Recovery Time (RTO)",
      value:
        metrics.measured_rto_ms !== null
          ? `${metrics.measured_rto_ms} ms`
          : "—",
      sub:
        metrics.measured_rto_seconds !== null
          ? `${metrics.measured_rto_seconds}s measured`
          : "Run restore to measure",
      icon: Clock,
      tone: "text-teal-300 bg-teal-500/15 border-teal-500/30",
    },
  ];

  return (
    <div className="space-y-5">
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">{c.label}</span>
                <span className={`p-1.5 rounded-lg border ${c.tone}`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-2xl font-bold font-mono text-white">{c.value}</div>
              <div className="text-[11px] text-slate-400 mt-1">{c.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Measured RTO/RPO vs Configured Objectives Explanation */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-3">
          <Activity className="w-5 h-5 text-sky-400" />
          <h2 className="text-base font-semibold text-white">
            Measured Recovery vs. Configured Objectives (RTO &amp; RPO)
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-teal-300 uppercase tracking-wider">
                RTO — Recovery Time Objective
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-semibold ${
                  obj.rto_status === "WITHIN_TARGET"
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : obj.rto_status === "EXCEEDED_TARGET"
                    ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                    : "bg-slate-800 text-slate-300 border border-slate-700"
                }`}
              >
                {obj.rto_status.replace("_", " ")}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 py-1">
              <div>
                <span className="text-slate-400 block">Configured Target RTO</span>
                <span className="text-sm font-mono font-bold text-white">
                  &le; {obj.configured_rto_seconds} s
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Actual Measured RTO</span>
                <span className="text-sm font-mono font-bold text-teal-300">
                  {obj.measured_rto_seconds !== null
                    ? `${obj.measured_rto_seconds} s (${metrics.measured_rto_ms} ms)`
                    : "Not yet measured"}
                </span>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              {obj.rto_explanation}
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-amber-300 uppercase tracking-wider">
                RPO — Recovery Point Objective (Data Loss)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-semibold ${
                  obj.measured_rpo_missing_records === 0
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                }`}
              >
                {obj.measured_rpo_missing_records} Lost Records
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 py-1">
              <div>
                <span className="text-slate-400 block">Configured Target RPO</span>
                <span className="text-sm font-mono font-bold text-white">
                  {obj.configured_rpo_minutes} min
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Actual Data Loss</span>
                <span className="text-sm font-mono font-bold text-rose-300">
                  {metrics.missing_records_count} records ({metrics.data_loss_percentage}%)
                </span>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              {obj.rpo_explanation}
            </p>
          </div>
        </div>
      </div>

      {/* Missing Records Table (shown whenever missing records exist) */}
      {missingDetails.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/15 p-5 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              <h3 className="text-sm font-semibold text-rose-200">
                Missing Records / Data Loss Audit ({missingDetails.length} unrecoverable records)
              </h3>
            </div>
            <span className="text-xs text-rose-300">
              Created after last backup before failure
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-rose-500/30">
            <table className="w-full text-left text-xs">
              <thead className="bg-rose-950/50 text-rose-200 uppercase border-b border-rose-500/30">
                <tr>
                  <th className="py-2 px-3">Missing Record ID</th>
                  <th className="py-2 px-3">Customer</th>
                  <th className="py-2 px-3">Tier</th>
                  <th className="py-2 px-3">Amount</th>
                  <th className="py-2 px-3">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-500/20">
                {missingDetails.map((item) => (
                  <tr key={item.id} className="bg-slate-950/50">
                    <td className="py-2 px-3 font-mono text-rose-300">{item.id}</td>
                    <td className="py-2 px-3 text-slate-200">{item.customer_name}</td>
                    <td className="py-2 px-3 text-slate-300">{item.service_tier}</td>
                    <td className="py-2 px-3 font-mono text-rose-200">
                      ${item.transaction_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3 text-slate-400">
                      {new Date(item.created_at).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
