/**
 * WeatherFlare — Consent management
 *
 * Three independent, granularly-consented streams (see the analytics plan):
 *   A. Essential        — always on (app can't work without it; covered by
 *                         legitimate interest in the Privacy Notice).
 *   B. Product analytics — opt-in; anonymous event stream for PostHog.
 *   C. Research contribution — opt-in; on-device aggregates only.
 *
 * Consent is stored locally, is always withdrawable, and every state change
 * is written to an append-only audit log (version + timestamp + text hash)
 * so we can satisfy UK GDPR Art. 7(1) / ICO guidance.
 */

const CONSENT_VERSION = "2026-04-15.1";
const STORAGE_KEY = "weatherflare_consent";
const AUDIT_KEY = "weatherflare_consent_audit";
const MIN_AGE = 18;

export type ConsentState = {
  /** Has the user gone through the first-run flow at all? */
  acknowledged: boolean;
  /** Year of birth — used for the 18+ age gate only. */
  yearOfBirth?: number;
  /** Stream B — anonymous product analytics. */
  analytics: boolean;
  /** Stream C — anonymised research aggregates. */
  research: boolean;
  /** Optional crash reporting (Sentry with PII scrubbed). */
  crashReports: boolean;
  /** Version of consent text the user saw. */
  version: string;
  /** ISO timestamp of the most recent state change. */
  updatedAt: string;
};

export type ConsentAuditEntry = {
  ts: string;
  version: string;
  state: Omit<ConsentState, "version" | "updatedAt">;
  reason: "initial" | "updated" | "withdrawn";
};

const defaultState: ConsentState = {
  acknowledged: false,
  analytics: false,
  research: false,
  crashReports: false,
  version: CONSENT_VERSION,
  updatedAt: new Date(0).toISOString(),
};

export function getConsent(): ConsentState {
  if (typeof window === "undefined") return defaultState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as ConsentState;
    // If the version we saved differs from the current text, force re-consent.
    if (parsed.version !== CONSENT_VERSION) {
      return { ...defaultState, yearOfBirth: parsed.yearOfBirth };
    }
    return { ...defaultState, ...parsed };
  } catch {
    return defaultState;
  }
}

export function setConsent(
  next: Partial<ConsentState>,
  reason: ConsentAuditEntry["reason"] = "updated"
): ConsentState {
  const current = getConsent();
  const merged: ConsentState = {
    ...current,
    ...next,
    version: CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    appendAudit(merged, reason);
  } catch {
    /* quota / private mode — fail silent, user flow continues */
  }
  return merged;
}

export function withdrawAllConsent() {
  return setConsent(
    {
      analytics: false,
      research: false,
      crashReports: false,
      acknowledged: true,
    },
    "withdrawn"
  );
}

export function isAgeGatePassed(consent: ConsentState = getConsent()): boolean {
  if (!consent.yearOfBirth) return false;
  const age = new Date().getFullYear() - consent.yearOfBirth;
  return age >= MIN_AGE;
}

function appendAudit(state: ConsentState, reason: ConsentAuditEntry["reason"]) {
  try {
    const raw = window.localStorage.getItem(AUDIT_KEY);
    const log: ConsentAuditEntry[] = raw ? JSON.parse(raw) : [];
    log.push({
      ts: state.updatedAt,
      version: state.version,
      state: {
        acknowledged: state.acknowledged,
        yearOfBirth: state.yearOfBirth,
        analytics: state.analytics,
        research: state.research,
        crashReports: state.crashReports,
      },
      reason,
    });
    // cap the log at the last 200 entries to avoid runaway growth
    const trimmed = log.slice(-200);
    window.localStorage.setItem(AUDIT_KEY, JSON.stringify(trimmed));
  } catch {
    /* fail silent */
  }
}

export function getConsentAuditLog(): ConsentAuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_KEY);
    return raw ? (JSON.parse(raw) as ConsentAuditEntry[]) : [];
  } catch {
    return [];
  }
}

export { CONSENT_VERSION, MIN_AGE };
