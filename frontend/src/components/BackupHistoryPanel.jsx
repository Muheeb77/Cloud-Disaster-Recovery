import React from "react";
import { History, Terminal } from "lucide-react";
import StatusBadge from "./StatusBadge";

export default function BackupHistoryPanel({ backups, operationLog }) {
  const history = backups?.history || [];
  const logs = operationLog || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Backup Snapshot History */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-5 h-5 text-sky-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">Backup Snapshot History</h3>
            <p className="text-xs text-slate-400">
              Snapshots archived in {backups?.backup_bucket || "dr-backup-storage"}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 max-h-72">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase border-b border-slate-800 sticky top-0">
              <tr>
                <th className="py-2 px-3">Snapshot ID</th>
                <th className="py-2 px-3">Label</th>
                <th className="py-2 px-3">Records</th>
                <th className="py-2 px-3">Duration</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No backup snapshots created yet.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.backup_id} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-mono text-sky-300">
                      {item.backup_id}
                      <div className="text-[10px] text-slate-500">
                        {new Date(item.timestamp).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-slate-200">{item.label}</td>
                    <td className="py-2 px-3 font-mono text-white font-semibold">
                      {item.record_count}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-300">
                      {item.duration_ms} ms
                    </td>
                    <td className="py-2 px-3">
                      <StatusBadge status={item.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Operation Audit Log */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4">
          <Terminal className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">Live Cloud Operation Log</h3>
            <p className="text-xs text-slate-400">
              Real-time audit trail of Boto3 S3 writes, backups, failures &amp; recoveries
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-3 max-h-72 overflow-y-auto space-y-2 font-mono text-xs">
          {logs.length === 0 ? (
            <p className="text-slate-500 text-center py-6 font-sans">
              No operations logged yet.
            </p>
          ) : (
            logs.map((entry, idx) => {
              const badgeColor =
                entry.status === "SUCCESS"
                  ? "text-emerald-400"
                  : entry.status === "ALERT" || entry.status === "FAILED"
                  ? "text-rose-400"
                  : "text-amber-400";
              return (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className="border-b border-slate-800/70 pb-2 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`font-semibold ${badgeColor}`}>
                      [{entry.action}] {entry.status}
                    </span>
                    <span className="text-slate-500">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-slate-300 mt-0.5 font-sans">{entry.details}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
