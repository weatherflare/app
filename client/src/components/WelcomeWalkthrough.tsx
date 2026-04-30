import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity, Moon, BarChart3, Map, Navigation, Heart,
  ChevronRight, ChevronLeft, X,
} from "lucide-react";
import { useTranslation } from "react-i18next";

const WALKTHROUGH_KEY = "weatherflare_walkthrough_completed";

interface WalkthroughStep {
  icon: React.ReactNode;
  title: string;
  body: string;
  detail: string;
}

const STEPS: WalkthroughStep[] = [
  {
    icon: <Heart className="w-12 h-12" />,
    title: "walkthrough.steps.welcome.title",
    body: "walkthrough.steps.welcome.body",
    detail: "walkthrough.steps.welcome.detail",
  },
  {
    icon: <Activity className="w-12 h-12" />,
    title: "walkthrough.steps.tracking.title",
    body: "walkthrough.steps.tracking.body",
    detail: "walkthrough.steps.tracking.detail",
  },
  {
    icon: <Moon className="w-12 h-12" />,
    title: "walkthrough.steps.sleep.title",
    body: "walkthrough.steps.sleep.body",
    detail: "walkthrough.steps.sleep.detail",
  },
  {
    icon: <BarChart3 className="w-12 h-12" />,
    title: "walkthrough.steps.analytics.title",
    body: "walkthrough.steps.analytics.body",
    detail: "walkthrough.steps.analytics.detail",
  },
  {
    icon: <Map className="w-12 h-12" />,
    title: "walkthrough.steps.healthMap.title",
    body: "walkthrough.steps.healthMap.body",
    detail: "walkthrough.steps.healthMap.detail",
  },
  {
    icon: <Navigation className="w-12 h-12" />,
    title: "walkthrough.steps.journey.title",
    body: "walkthrough.steps.journey.body",
    detail: "walkthrough.steps.journey.detail",
  },
];

const variants = {
  enter: (direction: number) => ({ x: direction > 0 ? 200 : -200, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction > 0 ? -200 : 200, opacity: 0 }),
};

export function WelcomeWalkthrough({ onComplete }: { onComplete: () => void }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState(1);
  const step = STEPS[current];

  const next = useCallback(() => {
    if (current === STEPS.length - 1) {
      localStorage.setItem(WALKTHROUGH_KEY, "true");
      onComplete();
    } else {
      setDirection(1);
      setCurrent((c) => c + 1);
    }
  }, [current, onComplete]);

  const prev = useCallback(() => {
    if (current > 0) {
      setDirection(-1);
      setCurrent((c) => c - 1);
    }
  }, [current]);

  const skip = useCallback(() => {
    localStorage.setItem(WALKTHROUGH_KEY, "true");
    onComplete();
  }, [onComplete]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, prev, skip]);

  const isLast = current === STEPS.length - 1;
  const prefersReduced = typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome walkthrough"
      className="fixed inset-0 z-[999] flex items-center justify-center bg-[#05426a] text-white p-4"
    >
      <div className="w-full max-w-md flex flex-col items-center">

        {/* Skip button */}
        <div className="w-full flex justify-end mb-4">
          <button
            onClick={skip}
            className="flex items-center gap-1 text-sm text-white/60 hover:text-white/90 transition-colors min-h-[44px] min-w-[44px] px-3"
            aria-label={t("walkthrough.skipLabel")}
          >
            <span>{t("common.skip")}</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step content */}
        <div className="w-full bg-[#0a3a5f] rounded-2xl p-8 shadow-xl min-h-[380px] flex flex-col items-center justify-center relative overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={current}
              custom={direction}
              variants={prefersReduced ? undefined : variants}
              initial={prefersReduced ? undefined : "enter"}
              animate={prefersReduced ? undefined : "center"}
              exit={prefersReduced ? undefined : "exit"}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="flex flex-col items-center text-center space-y-5 w-full"
            >
              {/* Icon */}
              <div className="w-20 h-20 rounded-full bg-[#41b59e]/20 flex items-center justify-center text-[#41b59e]">
                {step.icon}
              </div>

              {/* Title */}
              <h2 className="text-2xl font-bold" id="walkthrough-title">
                {t(step.title)}
              </h2>

              {/* Body */}
              <p className="text-base text-white/90 leading-relaxed">
                {t(step.body)}
              </p>

              {/* Detail */}
              <p className="text-sm text-white/60 leading-relaxed">
                {t(step.detail)}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Live region for screen readers */}
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {t("walkthrough.stepOf", { current: current + 1, total: STEPS.length })}: {t(step.title)}. {t(step.body)}
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex gap-2 mt-6" role="tablist" aria-label="Walkthrough progress">
          {STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => { setDirection(i > current ? 1 : -1); setCurrent(i); }}
              role="tab"
              aria-selected={i === current}
              aria-label={`Step ${i + 1} of ${STEPS.length}`}
              className={`w-3 h-3 rounded-full transition-all min-w-[44px] min-h-[44px] flex items-center justify-center ${
                i === current ? "" : ""
              }`}
            >
              <span className={`block w-3 h-3 rounded-full transition-all ${
                i === current ? "bg-[#41b59e] scale-125" : "bg-white/30"
              }`} />
            </button>
          ))}
        </div>

        {/* Navigation buttons */}
        <div className="flex gap-3 mt-6 w-full">
          {current > 0 && (
            <button
              onClick={prev}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-white/10 text-white py-3 text-lg font-semibold min-h-[44px] border border-white/20"
              aria-label={t("walkthrough.prevLabel")}
            >
              <ChevronLeft className="w-5 h-5" />
              {t("common.back")}
            </button>
          )}
          <button
            onClick={next}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg bg-[#41b59e] text-[#05426a] py-3 text-lg font-semibold min-h-[44px] ${
              current === 0 ? "w-full" : ""
            }`}
            aria-label={isLast ? t("walkthrough.finishLabel") : t("walkthrough.nextLabel")}
          >
            {isLast ? t("common.letsGo") : t("common.next")}
            {!isLast && <ChevronRight className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Check if the walkthrough has been completed. */
export function isWalkthroughComplete(): boolean {
  return localStorage.getItem(WALKTHROUGH_KEY) === "true";
}

/** Reset the walkthrough so it shows again. */
export function resetWalkthrough(): void {
  localStorage.removeItem(WALKTHROUGH_KEY);
}
