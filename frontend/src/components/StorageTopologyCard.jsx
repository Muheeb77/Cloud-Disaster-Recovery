import React from "react";
import { Database, HardDrive, ArrowRight, Server, ShieldCheck, AlertOctagon } from "lucide-react";
import StatusBadge from "./StatusBadge";

export default function StorageTopologyCard({ metrics, restoring }) {
  const primary = metrics?.primary_storage;
  const backup = metrics?.backup_storage;
  const isFailed = primary?.status === "FAILED";

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            S3 Storage Architecture & Live Health
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Dual-bucket replication via Boto3 &amp; Floci S3 Emulator ({primary?.endpoint_url || "http://localhost:4566"})
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono ${
              metrics?.floci_connected
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            Floci {metrics?.floci_version ? `v${metrics.floci_version}` : "S3"}:{" "}
            {metrics?.floci_connected ? "CONNECTED" : "OFFLINE"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-center">
        {/* Primary S3 Bucket */}
        <div
          className={`lg:col-span-5 rounded-xl border p-4 transition-colors ${
            isFailed
              ? "border-rose-500/50 bg-rose-950/20"
              : restoring
              ? "border-amber-500/50 bg-amber-950/20"
              : "border-emerald-500/30 bg-slate-950/60"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-lg ${
                  isFailed
                    ? "bg-rose-500/20 text-rose-400"
                    : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Primary S3 Bucket</h3>
                <p className="text-xs font-mono text-slate-400">
                  s3://{primary?.bucket_name || "dr-primary-storage"}
                </p>
              </div>
            </div>
            <StatusBadge
              status={restoring ? "RECOVERING" : primary?.status || "UNREACHABLE"}
              label={restoring ? "RECOVERING" : primary?.status}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
              <span className="text-slate-400 block">Stored Objects</span>
              <span className="text-lg font-bold text-white font-mono">
                {primary?.object_count ?? 0}
              </span>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
              <span className="text-slate-400 block">Read/Write I/O</span>
              <span
                className={`text-sm font-semibold mt-1 block ${
                  isFailed ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {isFailed ? "BLOCKED (503)" : "OPERATIONAL"}
              </span>
            </div>
          </div>
        </div>

        {/* Replication / Recovery Link */}
        <div className="lg:col-span-1 flex lg:flex-col items-center justify-center gap-1 py-1">
          {isFailed ? (
            <>
              <AlertOctagon className="w-5 h-5 text-rose-400" />
              <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider text-center">
                Outage
              </span>
            </>
          ) : restoring ? (
            <>
              <ArrowRight className="w-5 h-5 text-amber-400 rotate-180 animate-pulse" />
              <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider text-center">
                Restoring
              </span>
            </>
          ) : (
            <>
              <ArrowRight className="w-5 h-5 text-sky-400" />
              <span className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider text-center">
                S3 Sync
              </span>
            </>
          )}
        </div>

        {/* Backup S3 Bucket */}
        <div className="lg:col-span-5 rounded-xl border border-sky-500/30 bg-slate-950/60 p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Backup S3 Bucket</h3>
                <p className="text-xs font-mono text-slate-400">
                  s3://{backup?.bucket_name || "dr-backup-storage"}
                </p>
              </div>
            </div>
            <StatusBadge
              status={
                metrics?.last_backup_timestamp && backup?.available
                  ? "COMPLETED"
                  : backup?.status || "UNREACHABLE"
              }
              label={
                metrics?.last_backup_timestamp && backup?.available
                  ? "BACKUP READY"
                  : backup?.status
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
              <span className="text-slate-400 block">Backed-Up Objects</span>
              <span className="text-lg font-bold text-white font-mono">
                {backup?.object_count ?? 0}
              </span>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
              <span className="text-slate-400 block">Last Snapshot</span>
              <span className="text-xs font-medium text-sky-300 mt-1 block truncate">
                {metrics?.last_backup_timestamp
                  ? new Date(metrics.last_backup_timestamp).toLocaleTimeString()
                  : "No backup yet"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {metrics?.last_recovery_timestamp && !isFailed && (
        <div className="mt-4 flex items-center gap-2 text-xs text-teal-300 bg-teal-500/10 border border-teal-500/30 rounded-lg px-3 py-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Last recovery completed at{" "}
            <strong>{new Date(metrics.last_recovery_timestamp).toLocaleString()}</strong> —{" "}
            {metrics.records_recovered} records restored in{" "}
            <strong>{metrics.measured_rto_ms} ms</strong> ({metrics.missing_records_count} missing).
          </span>
        </div>
      )}
    </div>
  );
}
