import { useEffect, useState, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  getConsent,
  setConsent,
  isAgeGatePassed,
  MIN_AGE,
  type ConsentState,
} from "@/lib/consent";

/**
 * First-run consent gate — blocks app access until the user:
 *   1. confirms they are 18+ (yearOfBirth)
 *   2. acknowledges the Privacy Notice + Medical Disclaimer
 *   3. makes explicit opt-in / opt-out choices on analytics + research
 *
 * Design rules:
 *   - One question per screen (Dave's UX principle, and a WCAG cognitive win)
 *   - All toggles default OFF (UK GDPR Art. 7 — no pre-ticked boxes)
 *   - No colour-only signalling
 *   - All controls keyboard-reachable with visible focus
 *   - Plain language throughout — no legalese beyond what the Privacy Notice needs
 */
export function ConsentGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [consent, setLocalConsent] = useState<ConsentState>(() => getConsent());
  const [step, setStep] = useState<"age" | "notice" | "analytics" | "research" | "done">(
    !consent.yearOfBirth ? "age" : !consent.acknowledged ? "notice" : "done"
  );
  const [yearInput, setYearInput] = useState<string>(
    consent.yearOfBirth ? String(consent.yearOfBirth) : ""
  );
  const [tooYoung, setTooYoung] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (consent.acknowledged && isAgeGatePassed(consent)) setStep("done");
  }, [consent]);

  /* Focus trap — keep Tab / Shift+Tab inside the dialog while it's open. */
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;

    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }, []);

  const save = (patch: Partial<ConsentState>) => {
    const next = setConsent(patch, consent.acknowledged ? "updated" : "initial");
    setLocalConsent(next);
    return next;
  };

  if (step === "done") return <>{children}</>;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-heading"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#05426a] text-white p-6"
      onKeyDown={handleKeyDown}
      ref={dialogRef}
    >
      <div className="w-full max-w-md space-y-6 bg-[#0a3a5f] rounded-2xl p-6 shadow-xl">
        {step === "age" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const y = parseInt(yearInput, 10);
              const thisYear = new Date().getFullYear();
              if (!y || y < 1900 || y > thisYear) return;
              const age = thisYear - y;
              if (age < MIN_AGE) {
                setTooYoung(true);
                return;
              }
              setTooYoung(false);
              save({ yearOfBirth: y });
              setStep("notice");
            }}
            className="space-y-4"
            noValidate
          >
            <h1 id="consent-heading" className="text-2xl font-semibold">
              {t("consent.age.title")}
            </h1>
            <p>
              {t("consent.age.body")}
            </p>
            <label htmlFor="yob" className="block">
              <span className="block mb-1">{t("consent.age.label")}</span>
              <input
                id="yob"
                name="yob"
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                min={1900}
                max={new Date().getFullYear()}
                value={yearInput}
                onChange={(e) => setYearInput(e.target.value)}
                className="w-full rounded-lg px-3 py-3 text-lg bg-white text-[#05426a]"
                aria-describedby={tooYoung ? "yob-error" : undefined}
                aria-invalid={tooYoung}
                autoFocus
              />
            </label>
            {tooYoung && (
              <p id="yob-error" role="alert" className="text-yellow-200">
                {t("consent.age.tooYoung")}
              </p>
            )}
            <button
              type="submit"
              className="w-full rounded-lg bg-[#41b59e] text-[#05426a] py-3 text-lg font-semibold min-h-[44px]"
            >
              {t("common.continue")}
            </button>
          </form>
        )}

        {step === "notice" && (
          <div className="space-y-4">
            <h1 id="consent-heading" className="text-2xl font-semibold">
              {t("consent.notice.title")}
            </h1>
            <p
              dangerouslySetInnerHTML={{ __html: t("consent.notice.body1") }}
            />
            <p
              dangerouslySetInnerHTML={{ __html: t("consent.notice.body2") }}
            />
            <p>
              You can read our{" "}
              <a
                href="/privacy"
                className="underline"
                target="_blank"
                rel="noreferrer"
              >
                Privacy Notice
              </a>{" "}
              and{" "}
              <a href="/terms" className="underline" target="_blank" rel="noreferrer">
                Terms
              </a>{" "}
              at any time.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  save({ acknowledged: true });
                  setStep("analytics");
                }}
                className="flex-1 rounded-lg bg-[#41b59e] text-[#05426a] py-3 text-lg font-semibold min-h-[44px]"
              >
                {t("consent.notice.accept")}
              </button>
            </div>
          </div>
        )}

        {step === "analytics" && (
          <div className="space-y-4">
            <h1 id="consent-heading" className="text-2xl font-semibold">
              {t("consent.analytics.title")}
            </h1>
            <p>
              {t("consent.analytics.body")}
            </p>
            <p className="text-sm opacity-80">
              {t("consent.analytics.note")}
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  save({ analytics: true });
                  setStep("research");
                }}
                className="w-full rounded-lg bg-[#41b59e] text-[#05426a] py-3 text-lg font-semibold min-h-[44px]"
              >
                {t("consent.analytics.optIn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  save({ analytics: false });
                  setStep("research");
                }}
                className="w-full rounded-lg bg-white/10 text-white py-3 text-lg font-semibold min-h-[44px] border border-white/40"
              >
                {t("consent.analytics.optOut")}
              </button>
            </div>
          </div>
        )}

        {step === "research" && (
          <div className="space-y-4">
            <h1 id="consent-heading" className="text-2xl font-semibold">
              {t("consent.research.title")}
            </h1>
            <p>
              {t("consent.research.body1")}
            </p>
            <p>
              {t("consent.research.body2")}
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  save({ research: true });
                  setStep("done");
                }}
                className="w-full rounded-lg bg-[#41b59e] text-[#05426a] py-3 text-lg font-semibold min-h-[44px]"
              >
                {t("consent.research.optIn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  save({ research: false });
                  setStep("done");
                }}
                className="w-full rounded-lg bg-white/10 text-white py-3 text-lg font-semibold min-h-[44px] border border-white/40"
              >
                {t("consent.research.optOut")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
