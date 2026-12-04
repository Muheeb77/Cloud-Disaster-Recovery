import React, { useState } from "react";
import {
  Cloud,
  RefreshCw,
  AlertOctagon,
  CheckCircle2,
  Shield,
  Database,
  BarChart2,
  LayoutDashboard,
} from "lucide-react";
import { useDisasterRecovery } from "../hooks/useDisasterRecovery";
import StorageTopologyCard from "../components/StorageTopologyCard";
import ControlsPanel from "../components/ControlsPanel";
import RecordManagement from "../components/RecordManagement";
import RecoveryMetricsPanel from "../components/RecoveryMetricsPanel";
import RecoveryAnalyticsCharts from "../components/RecoveryAnalyticsCharts";
import BackupHistoryPanel from "../components/BackupHistoryPanel";
import ConfirmModal from "../components/ConfirmModal";
import ToastContainer from "../components/ToastContainer";

const TABS = [
  { id: "overview", label: "Overview & Controls", icon: LayoutDashboard },
  { id: "records", label: "Records & Backups", icon: Database },
  { id: "analytics", label: "Recovery Analytics", icon: BarChart2 },
];

export default function DashboardPage() {
  const {
    metrics,
    records,
    backups,
    loadingInitial,
    actionLoading,
    toasts,
    dismissToast,
    lastRecoveryBanner,
    overwriteDialog,
    setOverwriteDialog,
    refreshAll,
    handleCreateRecord,
    handleGenerateSynthetic,
    handleTakeBackup,
    handleSimulateFailure,
    handleRestoreFromBackup,
    handleReset,
  } = useDisasterRecovery();

  const [activeTab, setActiveTab] = useState("overview");
  const [failureModalOpen, setFailureModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const primaryAvailable = metrics?.primary_storage?.available ?? true;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top AWS-Style Console Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/20">
              <Cloud className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  CloudGuard DR Console
                </h1>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                  Case #10
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Disaster Recovery Prototype &bull; Floci S3 Primary / Backup Failover
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-400">Target RTO:</span>
              <span className="font-mono font-semibold text-white">
                {metrics?.objectives_comparison?.configured_rto_seconds ?? 5}s
              </span>
              <span className="text-slate-700">|</span>
              <span className="text-slate-400">Target RPO:</span>
              <span className="font-mono font-semibold text-white">
                {metrics?.objectives_comparison?.configured_rpo_minutes ?? 15}m
              </span>
            </div>

            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 border-t border-slate-900">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  active
                    ? "border-sky-400 text-sky-300 bg-slate-900/50"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Global Failure Notification Banner */}
        {!primaryAvailable && (
          <div className="rounded-xl border border-rose-500/60 bg-rose-950/40 p-4 flex flex-wrap items-center justify-between gap-4 shadow-lg shadow-rose-950/30">
            <div className="flex items-start gap-3">
              <AlertOctagon className="w-6 h-6 text-rose-400 shrink-0 mt-0.5 animate-pulse" />
              <div>
                <h2 className="text-sm font-bold text-rose-200">
                  PRIMARY STORAGE FAILURE DETECTED — SERVICE DEGRADED
                </h2>
                <p className="text-xs text-rose-300 mt-0.5">
                  Bucket <span className="font-mono">{metrics?.primary_storage?.bucket_name}</span> is
                  marked unavailable. Normal record reads and writes are rejected with HTTP 503.
                  Restore from backup to resume operations.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRestoreFromBackup}
              disabled={!backups?.has_backup || actionLoading.restore}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
            >
              {actionLoading.restore ? "Restoring..." : "Restore Now"}
            </button>
          </div>
        )}

        {/* Recent Recovery Completion Banner */}
        {lastRecoveryBanner && primaryAvailable && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-950/25 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold text-teal-200 text-sm block">
                  Recovery Completed Successfully ({lastRecoveryBanner.backup_id_used})
                </span>
                <span className="text-teal-300/90">
                  Recovered {lastRecoveryBanner.records_recovered} of{" "}
                  {lastRecoveryBanner.total_before_failure} records in{" "}
                  <strong>{lastRecoveryBanner.recovery_duration_ms} ms</strong> (
                  {lastRecoveryBanner.recovery_duration_seconds}s).{" "}
                  {lastRecoveryBanner.missing_records_count > 0
                    ? `${lastRecoveryBanner.missing_records_count} record(s) created after the last backup could not be recovered.`
                    : "Zero data loss (all records were backed up prior to failure)."}
                </span>
              </div>
            </div>
          </div>
        )}

        {loadingInitial ? (
          <div className="py-20 text-center text-slate-400 text-sm">
            Connecting to FastAPI backend and Floci S3 storage...
          </div>
        ) : (
          <>
            {/* Always show Storage Architecture & Controls on Overview, or tab-focused */}
            {activeTab === "overview" && (
              <>
                <StorageTopologyCard
                  metrics={metrics}
                  restoring={actionLoading.restore}
                />
                <ControlsPanel
                  metrics={metrics}
                  backups={backups}
                  actionLoading={actionLoading}
                  onTakeBackup={handleTakeBackup}
                  onOpenFailureConfirm={() => setFailureModalOpen(true)}
                  onRestore={handleRestoreFromBackup}
                  onOpenResetConfirm={() => setResetModalOpen(true)}
                />
                <RecoveryMetricsPanel metrics={metrics} />
                <RecordManagement
                  records={records}
                  primaryAvailable={primaryAvailable}
                  actionLoading={actionLoading}
                  onCreateRecord={handleCreateRecord}
                  onGenerateSynthetic={handleGenerateSynthetic}
                />
                <RecoveryAnalyticsCharts metrics={metrics} />
                <BackupHistoryPanel
                  backups={backups}
                  operationLog={metrics?.operation_log}
                />
              </>
            )}

            {activeTab === "records" && (
              <>
                <ControlsPanel
                  metrics={metrics}
                  backups={backups}
                  actionLoading={actionLoading}
                  onTakeBackup={handleTakeBackup}
                  onOpenFailureConfirm={() => setFailureModalOpen(true)}
                  onRestore={handleRestoreFromBackup}
                  onOpenResetConfirm={() => setResetModalOpen(true)}
                />
                <RecordManagement
                  records={records}
                  primaryAvailable={primaryAvailable}
                  actionLoading={actionLoading}
                  onCreateRecord={handleCreateRecord}
                  onGenerateSynthetic={handleGenerateSynthetic}
                />
                <BackupHistoryPanel
                  backups={backups}
                  operationLog={metrics?.operation_log}
                />
              </>
            )}

            {activeTab === "analytics" && (
              <>
                <StorageTopologyCard
                  metrics={metrics}
                  restoring={actionLoading.restore}
                />
                <RecoveryMetricsPanel metrics={metrics} />
                <RecoveryAnalyticsCharts metrics={metrics} />
                <BackupHistoryPanel
                  backups={backups}
                  operationLog={metrics?.operation_log}
                />
              </>
            )}
          </>
        )}
      </main>

      {/* Confirmation Dialogs */}
      <ConfirmModal
        open={overwriteDialog.open}
        title="Confirm Backup Snapshot Overwrite"
        description={
          <>
            An active restore point already exists in{" "}
            <span className="font-mono text-sky-300">
              {backups?.backup_bucket || "dr-backup-storage"}
            </span>{" "}
            ({backups?.latest_backup?.record_count ?? 0} records). Overwriting updates the active
            restore point to match current Primary S3 records (previous snapshots remain archived in
            backup history).
          </>
        }
        confirmLabel="Confirm & Overwrite Active Backup"
        confirmVariant="warning"
        loading={actionLoading.backup}
        onConfirm={() =>
          handleTakeBackup({
            confirmOverwrite: true,
            label: overwriteDialog.label,
          })
        }
        onCancel={() => setOverwriteDialog({ open: false, label: null })}
      />

      <ConfirmModal
        open={failureModalOpen}
        title="Simulate Primary S3 Storage Failure?"
        description={
          <>
            This will mark{" "}
            <span className="font-mono text-rose-300">
              {metrics?.primary_storage?.bucket_name || "dr-primary-storage"}
            </span>{" "}
            as unavailable and block all normal read/write operations. Any records created after the
            last backup ({metrics?.records_created_after_last_backup ?? 0} record(s)) will become
            missing until recovered. Host files are never touched.
          </>
        }
        confirmLabel="Simulate Primary Failure"
        confirmVariant="danger"
        loading={actionLoading.simulateFailure}
        onConfirm={async () => {
          setFailureModalOpen(false);
          await handleSimulateFailure();
        }}
        onCancel={() => setFailureModalOpen(false)}
      />

      <ConfirmModal
        open={resetModalOpen}
        title="Reset S3 Buckets & Simulation State?"
        description="This will clear all synthetic records and backup snapshots in the Floci S3 buckets so you can start a clean demonstration."
        confirmLabel="Reset Environment"
        confirmVariant="danger"
        loading={actionLoading.reset}
        onConfirm={async () => {
          setResetModalOpen(false);
          await handleReset();
        }}
        onCancel={() => setResetModalOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
