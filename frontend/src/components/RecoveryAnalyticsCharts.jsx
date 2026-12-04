import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { BarChart3, Timer } from "lucide-react";

export default function RecoveryAnalyticsCharts({ metrics }) {
  const chartData = metrics?.chart_series || [];
  const configuredRtoMs = (metrics?.objectives_comparison?.configured_rto_seconds || 5) * 1000;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Record Recovery & Data Loss Comparison Chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-5 h-5 text-indigo-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Recovery Completeness &amp; Data Loss
            </h3>
            <p className="text-xs text-slate-400">
              Primary vs. Backed-Up/Recovered vs. Missing Records
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="primary_records" name="Total Records" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="backed_up_records" name="Backed Up / Recovered" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              <Bar dataKey="missing_records" name="Missing (Lost)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recovery Duration (RTO) Chart */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4">
          <Timer className="w-5 h-5 text-teal-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Measured Recovery Duration (ms)
            </h3>
            <p className="text-xs text-slate-400">
              Actual restore time vs. Configured RTO target ({configuredRtoMs} ms)
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -6, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <ReferenceLine
                y={configuredRtoMs}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{
                  value: `Target RTO (${configuredRtoMs} ms)`,
                  fill: "#fbbf24",
                  fontSize: 10,
                  position: "insideTopRight",
                }}
              />
              <Bar dataKey="recovery_ms" name="Measured RTO (ms)" fill="#14b8a6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
