import React, { useState } from "react";
import {
  Archive,
  Flame,
  RotateCcw,
  Trash2,
  ShieldAlert,
  Clock,
  CheckCircle,
} from "lucide-react";

export default function ControlsPanel({
  metrics,
  backups,
  actionLoading,
  onTakeBackup,
  onOpenFailureConfirm,
  onRestore,
  onOpenResetConfirm,
}) {
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const primaryAvailable = metrics?.primary_storage?.available ?? true;
  const hasBackup = backups?.has_backup;
  const latestBackup = backups?.latest_backup;

  const submitBackup = (e) => {
    e.preventDefault();
    onTakeBackup({
      confirmOverwrite: false,
      label: snapshotLabel.trim() || null,
    });
    setSnapshotLabel("");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Backup Management Card */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Backup Management</h2>
                <p className="text-xs text-slate-400">
                  Copy Primary S3 objects to isolated Backup S3 bucket
                </p>
              </div>
            </div>
            {hasBackup && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-500/30 px-2.5 py-1 rounded-full">
                <CheckCircle className="w-3.5 h-3.5" />
                Snapshot Available
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 my-4 text-xs">
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
              <span className="text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Backup Timestamp
              </span>
              <span className="text-sm font-medium text-slate-100 mt-1 block">
                {latestBackup
                  ? new Date(latestBackup.timestamp).toLocaleString()
                  : "None created"}
              </span>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
              <span className="text-slate-400 block">Records Backed Up</span>
              <span className="text-lg font-bold font-mono text-sky-300 mt-0.5 block">
                {latestBackup ? latestBackup.record_count : 0}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={submitBackup} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="Optional backup label (e.g., Pre-Maintenance)"
              disabled={!primaryAvailable || actionLoading.backup}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!primaryAvailable || actionLoading.backup}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Archive className="w-4 h-4" />
              {actionLoading.backup ? "Backing Up..." : "Take Backup"}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Overwrite protection active: replacing an existing restore point requires explicit confirmation.
          </p>
        </form>
      </div>

      {/* Disaster Simulation & Recovery Controls Card */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-lg ${
                  primaryAvailable
                    ? "bg-rose-500/15 text-rose-400"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Disaster Simulation &amp; Recovery
                </h2>
                <p className="text-xs text-slate-400">
                  Test storage outage resilience and measure real-time RTO / RPO
                </p>
              </div>
            </div>
          </div>

          <div
            className={`rounded-lg border p-3 my-4 text-xs leading-relaxed ${
              primaryAvailable
                ? "border-slate-800 bg-slate-950/70 text-slate-300"
                : "border-rose-500/40 bg-rose-950/30 text-rose-200"
            }`}
          >
            {primaryAvailable ? (
              <span>
                Primary S3 storage is <strong>healthy</strong>. Any records created after the last
                backup ({metrics?.records_created_after_last_backup ?? 0} currently unprotected) will
                be lost if a failure occurs before the next backup.
              </span>
            ) : (
              <span>
                <strong>OUTAGE ACTIVE:</strong> Primary S3 storage is unavailable. Normal reads and
                writes are blocked. Click <strong>Restore from Backup</strong> to recover from{" "}
                <span className="font-mono">{backups?.backup_bucket || "dr-backup-storage"}</span>.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenFailureConfirm}
            disabled={!primaryAvailable || actionLoading.simulateFailure}
            className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Flame className="w-4 h-4" />
            {actionLoading.simulateFailure ? "Simulating..." : "Simulate Primary Failure"}
          </button>

          <button
            type="button"
            onClick={onRestore}
            disabled={!hasBackup || actionLoading.restore}
            className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className={`w-4 h-4 ${actionLoading.restore ? "animate-spin" : ""}`} />
            {actionLoading.restore ? "Restoring..." : "Restore from Backup"}
          </button>

          <button
            type="button"
            onClick={onOpenResetConfirm}
            disabled={actionLoading.reset}
            title="Reset Primary & Backup S3 buckets"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
