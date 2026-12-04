import React, { useState } from "react";
import {
  Plus,
  Sparkles,
  Database,
  AlertOctagon,
  Search,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";

export default function RecordManagement({
  records,
  primaryAvailable,
  actionLoading,
  onCreateRecord,
  onGenerateSynthetic,
}) {
  const [customerName, setCustomerName] = useState("");
  const [serviceTier, setServiceTier] = useState("Enterprise");
  const [amount, setAmount] = useState("1850.00");
  const [region, setRegion] = useState("us-east-1");
  const [status, setStatus] = useState("ACTIVE");
  const [searchQuery, setSearchQuery] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerName.trim()) return;
    const numericAmount = parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) return;

    const ok = await onCreateRecord({
      customer_name: customerName.trim(),
      service_tier: serviceTier,
      transaction_amount: numericAmount,
      region,
      status,
    });
    if (ok) {
      setCustomerName("");
    }
  };

  const filtered = records.filter((rec) => {
    const q = searchQuery.toLowerCase();
    if (!q) return true;
    return (
      rec.id.toLowerCase().includes(q) ||
      rec.customer_name.toLowerCase().includes(q) ||
      rec.service_tier.toLowerCase().includes(q) ||
      rec.region.toLowerCase().includes(q)
    );
  });

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              Record Management (Primary S3)
            </h2>
            <p className="text-xs text-slate-400">
              Create synthetic business records stored as JSON objects in Primary S3
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs">
            <span className="text-slate-400">Total Records: </span>
            <span className="font-bold font-mono text-white">{records.length}</span>
          </div>
          <button
            type="button"
            onClick={() => onGenerateSynthetic(5)}
            disabled={actionLoading.synthetic}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {actionLoading.synthetic ? "Generating..." : "Generate 5 Synthetic"}
          </button>
        </div>
      </div>

      {/* Create Record Form (intentionally stays enabled so user can test write rejection during failure!) */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800"
      >
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Customer / Organization
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g., Horizon Cloud Systems"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Service Tier
          </label>
          <select
            value={serviceTier}
            onChange={(e) => setServiceTier(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="Enterprise">Enterprise</option>
            <option value="Business">Business</option>
            <option value="Standard">Standard</option>
            <option value="Starter">Starter</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Amount ($)
          </label>
          <input
            type="number"
            step="0.01"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Region &amp; State
          </label>
          <div className="flex gap-1.5">
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-1/2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="us-east-1">us-east-1</option>
              <option value="us-west-2">us-west-2</option>
              <option value="eu-west-1">eu-west-1</option>
              <option value="ap-south-1">ap-south-1</option>
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-1/2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="PENDING">PENDING</option>
            </select>
          </div>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={actionLoading.createRecord}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {actionLoading.createRecord ? "Saving..." : "Create Record"}
          </button>
        </div>
      </form>

      {/* Outage Banner or Records Table */}
      {!primaryAvailable ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 p-6 text-center space-y-2">
          <AlertOctagon className="w-9 h-9 text-rose-400 mx-auto" />
          <h3 className="text-base font-semibold text-rose-200">
            Primary S3 Storage Unavailable (HTTP 503)
          </h3>
          <p className="text-xs text-rose-300/90 max-w-xl mx-auto">
            Normal read and write operations are blocked while Primary S3 is in a failed state.
            Attempting to create records now will be rejected by the backend. Trigger{" "}
            <strong>Restore from Backup</strong> to bring primary storage back online.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by ID, customer, tier..."
                className="w-full rounded-lg border border-slate-800 bg-slate-950 pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <span className="text-xs text-slate-400">
              Showing {filtered.length} of {records.length} records
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Record ID</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Tier</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Region</th>
                  <th className="py-2.5 px-3">Backup Sync</th>
                  <th className="py-2.5 px-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-slate-900/40">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No records in Primary S3 yet. Create a record or click{" "}
                      <strong className="text-slate-200">Generate 5 Synthetic</strong>.
                    </td>
                  </tr>
                ) : (
                  filtered.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-indigo-300 font-medium">
                        {rec.id}
                      </td>
                      <td className="py-2.5 px-3 text-slate-100 font-medium">
                        {rec.customer_name}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {rec.service_tier}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-emerald-300">
                        ${rec.transaction_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-400">{rec.region}</td>
                      <td className="py-2.5 px-3">
                        {rec.backed_up ? (
                          <span className="inline-flex items-center gap-1 text-sky-300 bg-sky-500/10 border border-sky-500/30 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3" /> Backed Up
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
                            <ShieldAlert className="w-3 h-3" /> Unprotected
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">
                        {new Date(rec.created_at).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
