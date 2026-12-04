import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../services/api";

export function useDisasterRecovery() {
  const [metrics, setMetrics] = useState(null);
  const [records, setRecords] = useState([]);
  const [backups, setBackups] = useState({ has_backup: false, latest_backup: null, history: [] });
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [actionLoading, setActionLoading] = useState({
    createRecord: false,
    synthetic: false,
    backup: false,
    simulateFailure: false,
    restore: false,
    reset: false,
  });
  const [toasts, setToasts] = useState([]);
  const [lastRecoveryBanner, setLastRecoveryBanner] = useState(null);
  const [overwriteDialog, setOverwriteDialog] = useState({ open: false, label: null });

  const addToast = useCallback((type, title, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [metricsData, backupData] = await Promise.all([
        api.getMetrics(),
        api.getBackups(),
      ]);
      setMetrics(metricsData);
      setBackups(backupData);

      if (metricsData?.primary_storage?.available) {
        try {
          const recData = await api.getRecords();
          setRecords(recData.records || []);
        } catch (err) {
          if (err instanceof ApiError && err.status === 503) {
            setRecords([]);
          }
        }
      } else {
        setRecords([]);
      }
    } catch (err) {
      addToast("error", "Backend Connection Error", err.message || "Unable to fetch dashboard metrics.");
    } finally {
      setLoadingInitial(false);
    }
  }, [addToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const setBusy = (key, value) => {
    setActionLoading((prev) => ({ ...prev, [key]: value }));
  };

  const handleCreateRecord = async (payload) => {
    setBusy("createRecord", true);
    try {
      const created = await api.createRecord(payload);
      addToast("success", "Record Stored in Primary S3", `Created ${created.id} for ${created.customer_name}.`);
      await refreshAll();
      return true;
    } catch (err) {
      addToast(
        "error",
        err.status === 503 ? "Write Rejected (Primary Failed)" : "Create Record Failed",
        err.message
      );
      return false;
    } finally {
      setBusy("createRecord", false);
    }
  };

  const handleGenerateSynthetic = async (count = 5) => {
    setBusy("synthetic", true);
    try {
      const res = await api.generateSynthetic(count);
      addToast(
        "success",
        "Synthetic Records Generated",
        `Added ${res.total_count} synthetic business records to Primary S3.`
      );
      await refreshAll();
    } catch (err) {
      addToast(
        "error",
        err.status === 503 ? "Write Rejected (Primary Failed)" : "Generation Failed",
        err.message
      );
    } finally {
      setBusy("synthetic", false);
    }
  };

  const handleTakeBackup = async ({ confirmOverwrite = false, label = null } = {}) => {
    setBusy("backup", true);
    try {
      const entry = await api.takeBackup({ confirmOverwrite, label });
      setOverwriteDialog({ open: false, label: null });
      addToast(
        "info",
        "Backup Completed",
        `Copied ${entry.record_count} records to ${entry.bucket_name} (${entry.duration_ms} ms).`
      );
      await refreshAll();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setOverwriteDialog({ open: true, label });
      } else {
        addToast("error", "Backup Failed", err.message);
      }
    } finally {
      setBusy("backup", false);
    }
  };

  const handleSimulateFailure = async () => {
    setBusy("simulateFailure", true);
    try {
      const res = await api.simulateFailure();
      setLastRecoveryBanner(null);
      addToast(
        "error",
        "Primary Storage Failure Simulated",
        `${res.pre_failure_record_count} records impacted. Primary S3 reads/writes are now blocked.`
      );
      await refreshAll();
    } catch (err) {
      addToast("error", "Simulation Error", err.message);
    } finally {
      setBusy("simulateFailure", false);
    }
  };

  const handleRestoreFromBackup = async () => {
    setBusy("restore", true);
    try {
      const res = await api.restoreFromBackup();
      setLastRecoveryBanner(res);
      addToast(
        res.missing_records_count > 0 ? "warning" : "success",
        "Disaster Recovery Complete",
        `Restored ${res.records_recovered} records in ${res.recovery_duration_ms} ms (${res.missing_records_count} missing).`
      );
      await refreshAll();
    } catch (err) {
      addToast("error", "Recovery Failed", err.message);
    } finally {
      setBusy("restore", false);
    }
  };

  const handleReset = async () => {
    setBusy("reset", true);
    try {
      await api.resetEnvironment();
      setLastRecoveryBanner(null);
      addToast("info", "Environment Reset", "Primary and Backup S3 buckets cleared for a fresh simulation.");
      await refreshAll();
    } catch (err) {
      addToast("error", "Reset Failed", err.message);
    } finally {
      setBusy("reset", false);
    }
  };

  return {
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
  };
}
