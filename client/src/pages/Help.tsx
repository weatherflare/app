import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import {
  Heart, Activity, Moon, BarChart3, Map, Navigation, RefreshCw,
  HelpCircle, BookOpen, Thermometer, Wind, Droplets, Sun,
  ChevronDown, ChevronUp, Shield, Mail, ExternalLink,
} from "lucide-react";
import { resetWalkthrough } from "@/components/WelcomeWalkthrough";

/* ------------------------------------------------------------------ */
/*  Accordion primitive (no extra deps)                                */
/* ------------------------------------------------------------------ */
function AccordionItem({ question, children }: { question: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-white/10 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex items-center justify-between py-4 text-left text-base font-semibold text-white/90 hover:text-white transition-colors min-h-[44px]"
      >
        <span className="pr-4">{question}</span>
        {open
          ? <ChevronUp className="w-5 h-5 flex-shrink-0 text-[#41b59e]" />
          : <ChevronDown className="w-5 h-5 flex-shrink-0 text-white/50" />}
      </button>
      {open && (
        <div className="pb-4 text-sm text-white/70 leading-relaxed space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Feature card for the "Getting started" section                     */
/* ------------------------------------------------------------------ */
function FeatureCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex gap-4 items-start p-4 rounded-xl bg-[#0a3a5f]/60">
      <div className="w-10 h-10 rounded-full bg-[#41b59e]/20 flex items-center justify-center text-[#41b59e] flex-shrink-0">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold text-white text-sm">{title}</h3>
        <p className="text-white/70 text-sm mt-1 leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Help page                                                          */
/* ------------------------------------------------------------------ */
export default function Help() {
  const { t } = useTranslation();
  const [walkthroughReset, setWalkthroughReset] = useState(false);

  const handleReplayWalkthrough = () => {
    resetWalkthrough();
    setWalkthroughReset(true);
    // Force reload so WalkthroughGate picks up the reset state
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-[#05426a] text-white pb-24">
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-10">

        {/* Header */}
        <header className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#41b59e]/20 flex items-center justify-center">
            <HelpCircle className="w-8 h-8 text-[#41b59e]" />
          </div>
          <h1 className="text-3xl font-bold">{t("help.title")}</h1>
          <p className="text-white/70 text-base">
            {t("help.subtitle")}
          </p>
        </header>

        {/* ---- Getting started ---- */}
        <section aria-labelledby="getting-started">
          <h2 id="getting-started" className="text-xl font-bold mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#41b59e]" />
            {t("help.gettingStarted")}
          </h2>

          <div className="space-y-3">
            <FeatureCard
              icon={<Activity className="w-5 h-5" />}
              title={t("help.features.track.title")}
              body={t("help.features.track.body")}
            />
            <FeatureCard
              icon={<Moon className="w-5 h-5" />}
              title={t("help.features.sleep.title")}
              body={t("help.features.sleep.body")}
            />
            <FeatureCard
              icon={<BarChart3 className="w-5 h-5" />}
              title={t("help.features.analytics.title")}
              body={t("help.features.analytics.body")}
            />
            <FeatureCard
              icon={<Map className="w-5 h-5" />}
              title={t("help.features.healthMap.title")}
              body={t("help.features.healthMap.body")}
            />
            <FeatureCard
              icon={<Navigation className="w-5 h-5" />}
              title={t("help.features.journey.title")}
              body={t("help.features.journey.body")}
            />
          </div>

          <button
            onClick={handleReplayWalkthrough}
            className="mt-5 flex items-center gap-2 text-[#41b59e] hover:text-white transition-colors font-semibold text-sm min-h-[44px] min-w-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            {t("help.replayWalkthrough")}
          </button>
        </section>

        {/* ---- Understanding your data ---- */}
        <section aria-labelledby="understanding-data">
          <h2 id="understanding-data" className="text-xl font-bold mb-4 flex items-center gap-2">
            <Thermometer className="w-5 h-5 text-[#41b59e]" />
            {t("help.understandingData")}
          </h2>

          <div className="space-y-4 text-sm text-white/80 leading-relaxed">
            <p>
              {t("help.dataPrivacy")}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[#0a3a5f]/60">
                <div className="flex items-center gap-2 mb-1 text-white font-semibold">
                  <Wind className="w-4 h-4 text-[#41b59e]" /> {t("help.pressureWind")}
                </div>
                <p>{t("help.pressureWindDesc")}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0a3a5f]/60">
                <div className="flex items-center gap-2 mb-1 text-white font-semibold">
                  <Droplets className="w-4 h-4 text-[#41b59e]" /> {t("help.humidityTitle")}
                </div>
                <p>{t("help.humidityDesc")}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0a3a5f]/60">
                <div className="flex items-center gap-2 mb-1 text-white font-semibold">
                  <Thermometer className="w-4 h-4 text-[#41b59e]" /> {t("help.temperatureTitle")}
                </div>
                <p>{t("help.temperatureDesc")}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0a3a5f]/60">
                <div className="flex items-center gap-2 mb-1 text-white font-semibold">
                  <Sun className="w-4 h-4 text-[#41b59e]" /> {t("help.uvPollenTitle")}
                </div>
                <p>{t("help.uvPollenDesc")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* ---- FAQ ---- */}
        <section aria-labelledby="faq">
          <h2 id="faq" className="text-xl font-bold mb-4 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#41b59e]" />
            {t("help.faq")}
          </h2>

          <div className="rounded-xl bg-[#0a3a5f]/60 px-4">
            <AccordionItem question={t("help.faqItems.account.q")}>
              <p>{t("help.faqItems.account.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.abroad.q")}>
              <p>{t("help.faqItems.abroad.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.howManyDays.q")}>
              <p>{t("help.faqItems.howManyDays.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.clearData.q")}>
              <p>{t("help.faqItems.clearData.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.dataSent.q")}>
              <p>{t("help.faqItems.dataSent.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.generateHistory.q")}>
              <p>{t("help.faqItems.generateHistory.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.healthScore.q")}>
              <p>{t("help.faqItems.healthScore.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.conditions.q")}>
              <p>{t("help.faqItems.conditions.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.faqItems.multiDevice.q")}>
              <p>{t("help.faqItems.multiDevice.a")}</p>
            </AccordionItem>
          </div>
        </section>

        {/* ---- Glossary ---- */}
        <section aria-labelledby="glossary">
          <h2 id="glossary" className="text-xl font-bold mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#41b59e]" />
            {t("help.glossary")}
          </h2>

          <div className="rounded-xl bg-[#0a3a5f]/60 px-4 py-3 space-y-3 text-sm">
            <div>
              <dt className="font-semibold text-white">{t("help.glossaryItems.barometric.term")}</dt>
              <dd className="text-white/70 mt-0.5">{t("help.glossaryItems.barometric.def")}</dd>
            </div>
            <div>
              <dt className="font-semibold text-white">{t("help.glossaryItems.aqi.term")}</dt>
              <dd className="text-white/70 mt-0.5">{t("help.glossaryItems.aqi.def")}</dd>
            </div>
            <div>
              <dt className="font-semibold text-white">{t("help.glossaryItems.uv.term")}</dt>
              <dd className="text-white/70 mt-0.5">{t("help.glossaryItems.uv.def")}</dd>
            </div>
            <div>
              <dt className="font-semibold text-white">{t("help.glossaryItems.feelsLike.term")}</dt>
              <dd className="text-white/70 mt-0.5">{t("help.glossaryItems.feelsLike.def")}</dd>
            </div>
            <div>
              <dt className="font-semibold text-white">{t("help.glossaryItems.pm25.term")}</dt>
              <dd className="text-white/70 mt-0.5">{t("help.glossaryItems.pm25.def")}</dd>
            </div>
          </div>
        </section>

        {/* ---- Troubleshooting ---- */}
        <section aria-labelledby="troubleshooting">
          <h2 id="troubleshooting" className="text-xl font-bold mb-4 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#41b59e]" />
            {t("help.troubleshooting")}
          </h2>

          <div className="rounded-xl bg-[#0a3a5f]/60 px-4">
            <AccordionItem question={t("help.troubleshootItems.location.q")}>
              <p>{t("help.troubleshootItems.location.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.troubleshootItems.weather.q")}>
              <p>{t("help.troubleshootItems.weather.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.troubleshootItems.noInsights.q")}>
              <p>{t("help.troubleshootItems.noInsights.a")}</p>
            </AccordionItem>

            <AccordionItem question={t("help.troubleshootItems.blankMap.q")}>
              <p>{t("help.troubleshootItems.blankMap.a")}</p>
            </AccordionItem>
          </div>
        </section>

        {/* ---- Privacy & contact ---- */}
        <section aria-labelledby="privacy-contact">
          <h2 id="privacy-contact" className="text-xl font-bold mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#41b59e]" />
            {t("help.privacyContact")}
          </h2>

          <div className="space-y-3 text-sm text-white/80 leading-relaxed">
            <p>
              {t("help.privacyIntro")}{" "}
              <Link href="/privacy-controls" className="text-[#41b59e] underline">
                {t("help.privacyControls")}
              </Link>.
            </p>

            <div className="flex flex-col gap-2">
              <Link
                href="/privacy"
                className="flex items-center gap-2 text-[#41b59e] hover:text-white transition-colors font-semibold min-h-[44px]"
              >
                <ExternalLink className="w-4 h-4" />
                {t("help.readPrivacy")}
              </Link>
              <Link
                href="/terms"
                className="flex items-center gap-2 text-[#41b59e] hover:text-white transition-colors font-semibold min-h-[44px]"
              >
                <ExternalLink className="w-4 h-4" />
                {t("help.readTerms")}
              </Link>
              <Link
                href="/accessibility"
                className="flex items-center gap-2 text-[#41b59e] hover:text-white transition-colors font-semibold min-h-[44px]"
              >
                <ExternalLink className="w-4 h-4" />
                {t("help.readAccessibility")}
              </Link>
            </div>

            <div className="mt-4 p-4 rounded-xl bg-[#0a3a5f]/60">
              <h3 className="font-semibold text-white flex items-center gap-2 mb-2">
                <Mail className="w-4 h-4 text-[#41b59e]" />
                {t("help.contactTitle")}
              </h3>
              <p>
                {t("help.contactBody")}{" "}
                <a href="mailto:support@weatherflare.org" className="text-[#41b59e] underline">
                  support@weatherflare.org
                </a>.
              </p>
              <p className="mt-2">
                {t("help.contactPrivacy")}{" "}
                <a href="mailto:privacy@weatherflare.org" className="text-[#41b59e] underline">
                  privacy@weatherflare.org
                </a>.
              </p>
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
