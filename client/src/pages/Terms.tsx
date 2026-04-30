/**
 * Terms of Use — skeleton. Dave: final wording belongs in the legal pack.
 */
export default function Terms() {
  return (
    <article className="p-4 max-w-2xl mx-auto space-y-4 prose prose-sm">
      <header>
        <h1 className="text-2xl font-semibold">Terms of use</h1>
        <p className="text-sm opacity-80">
          Version 2026-04-15.1 · Last updated 15 April 2026
        </p>
      </header>

      <section aria-labelledby="agree">
        <h2 id="agree" className="text-lg font-semibold">Agreement</h2>
        <p>
          By using WeatherFlare you agree to these terms. If you don't, please
          delete the app.
        </p>
      </section>

      <section aria-labelledby="what">
        <h2 id="what" className="text-lg font-semibold">What WeatherFlare is — and isn't</h2>
        <p>
          WeatherFlare is a <strong>wellness app</strong>. It shows you weather
          and air-quality information alongside symptoms you choose to log, to
          help you notice patterns in how you feel. It is{" "}
          <strong>not a medical device</strong>, it does not diagnose, treat,
          cure or prevent any condition, and it must not be used as a substitute
          for professional medical advice.
        </p>
        <p>
          If you are worried about your health, call 111 (UK), visit your GP,
          or in an emergency call 999.
        </p>
      </section>

      <section aria-labelledby="use">
        <h2 id="use" className="text-lg font-semibold">Who can use it</h2>
        <p>
          You must be 18 or over. You must use the app only for personal,
          non-commercial purposes. You must not reverse engineer, scrape,
          or abuse the service.
        </p>
      </section>

      <section aria-labelledby="ip">
        <h2 id="ip" className="text-lg font-semibold">Intellectual property</h2>
        <p>
          WeatherFlare, its branding, code and design are owned by Weatherflare
          Limited. Weather and air-quality data is provided by Open-Meteo,
          PurpleAir and OpenStreetMap contributors under their respective
          licences.
        </p>
      </section>

      <section aria-labelledby="liability">
        <h2 id="liability" className="text-lg font-semibold">Liability</h2>
        <p>
          To the extent permitted by law, Weatherflare Limited excludes liability
          for decisions you make based on information shown in the app. We do
          not exclude liability for death or personal injury caused by our
          negligence, for fraud, or any other liability that cannot be excluded
          under UK law.
        </p>
      </section>

      <section aria-labelledby="changes">
        <h2 id="changes" className="text-lg font-semibold">Changes</h2>
        <p>
          We may update these terms from time to time. Material changes will be
          flagged in-app.
        </p>
      </section>

      <section aria-labelledby="law">
        <h2 id="law" className="text-lg font-semibold">Governing law</h2>
        <p>
          These terms are governed by the laws of England &amp; Wales and
          disputes will be heard in the courts of England &amp; Wales.
        </p>
      </section>

      <section aria-labelledby="contact">
        <h2 id="contact" className="text-lg font-semibold">Contact</h2>
        <p>
          Weatherflare Limited, Brighton, United Kingdom —{" "}
          <a className="underline" href="mailto:hello@weatherflare.org">
            hello@weatherflare.org
          </a>.
        </p>
      </section>
    </article>
  );
}
