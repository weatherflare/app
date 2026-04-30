import { useState } from "react";
import { LocalStorageManager } from "@/lib/localStorage";
import {
  getConsent,
  setConsent,
  withdrawAllConsent,
  getConsentAuditLog,
} from "@/lib/consent";
import { useAnnouncer } from "@/contexts/AccessibilityAnnouncerContext";

/**
 * Data-rights panel — gives the user direct, accessible control over:
 *   - Access / portability (Art. 15, 20) via the Export button
 *   - Erasure (Art. 17) via the Delete button
 *   - Consent withdrawal (Art. 7) via toggles + "Withdraw all" button
 *   - Audit log access for transparency
 *
 * Drop this into Profile (or any page) with <DataRightsPanel />.
 */
export function DataRightsPanel() {
  const { announce } = useAnnouncer();
  const [consent, setLocalConsent] = useState(getConsent());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = () => setLocalConsent(getConsent());

  const onExport = async () => {
    try {
      setBusy(true);
      const json = LocalStorageManager.exportAllData();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `weatherflare-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      announce("Your data has been exported and is downloading now.", "polite");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      announce(
        "Are you sure? Press Delete again within 10 seconds to confirm.",
        "assertive"
      );
      window.setTimeout(() => setConfirmDelete(false), 10000);
      return;
    }
    setBusy(true);
    try {
      LocalStorageManager.clearAllData();
      withdrawAllConsent();
      announce("All of your data has been deleted from this device.", "assertive");
      // Nudge the user back to the first-run flow.
      window.setTimeout(() => window.location.reload(), 800);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const onToggle = (key: "analytics" | "research" | "crashReports", value: boolean) => {
    const next = setConsent({ [key]: value });
    setLocalConsent(next);
    announce(
      `${key} ${value ? "switched on" : "switched off"}.`,
      "polite"
    );
  };

  return (
    <section
      aria-labelledby="rights-heading"
      className="space-y-4 rounded-2xl border border-gray-200 p-4 bg-white text-[#05426a]"
    >
      <h2 id="rights-heading" className="text-lg font-semibold">
        Your data and privacy
      </h2>

      <fieldset className="space-y-3">
        <legend className="sr-only">Consent toggles</legend>

        <Toggle
          id="toggle-analytics"
          label="Share anonymous usage stats"
          description="Helps us see which features people use. No health data, no name, no location."
          checked={consent.analytics}
          onChange={(v) => onToggle("analytics", v)}
        />
        <Toggle
          id="toggle-research"
          label="Contribute to research"
          description="Sends only weekly summary numbers calculated on your phone. Your logs stay with you."
          checked={consent.research}
          onChange={(v) => onToggle("research", v)}
        />
        <Toggle
          id="toggle-crash"
          label="Share crash reports"
          description="Lets us fix bugs faster. Personal info is stripped before sending."
          checked={consent.crashReports}
          onChange={(v) => onToggle("crashReports", v)}
        />
      </fieldset>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        <button
          type="button"
          onClick={onExport}
          disabled={busy}
          className="w-full rounded-lg bg-[#05426a] text-white py-3 min-h-[44px] font-semibold disabled:opacity-50"
        >
          Download my data
        </button>
        <button
          type="button"
          onClick={() => {
            withdrawAllConsent();
            refresh();
            announce("All consents withdrawn.", "assertive");
          }}
          disabled={busy}
          className="w-full rounded-lg bg-white border-2 border-[#05426a] text-[#05426a] py-3 min-h-[44px] font-semibold disabled:opacity-50"
        >
          Withdraw all consent
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          aria-describedby="delete-help"
          className={`sm:col-span-2 w-full rounded-lg py-3 min-h-[44px] font-semibold ${
            confirmDelete
              ? "bg-[#d14343] text-white"
              : "bg-white border-2 border-[#d14343] text-[#d14343]"
          }`}
        >
          {confirmDelete ? "Press again to confirm — delete everything" : "Delete all my data"}
        </button>
        <p id="delete-help" className="sm:col-span-2 text-sm opacity-80">
          This permanently removes your logs, preferences, location history and consent
          record from this device. It cannot be undone.
        </p>
      </div>

      <details className="pt-2">
        <summary className="cursor-pointer text-sm underline">
          View my consent history
        </summary>
        <ol className="mt-2 text-xs space-y-1 max-h-48 overflow-auto">
          {getConsentAuditLog()
            .slice()
            .reverse()
            .map((entry, i) => (
              <li key={i}>
                <time dateTime={entry.ts}>{new Date(entry.ts).toLocaleString()}</time>
                {" — "}
                {entry.reason} — analytics:{String(entry.state.analytics)} · research:
                {String(entry.state.research)} · crash:{String(entry.state.crashReports)}
              </li>
            ))}
        </ol>
      </details>
    </section>
  );
}

function Toggle({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-6 w-6 accent-[#41b59e]"
      />
      <label htmlFor={id} className="flex-1">
        <span className="block font-medium">{label}</span>
        <span className="block text-sm opacity-80">{description}</span>
      </label>
    </div>
  );
}
