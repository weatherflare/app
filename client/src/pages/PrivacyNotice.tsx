/**
 * Privacy Notice — skeleton content mapped to UK GDPR Art. 13/14.
 * This page is linked from the ConsentGate. Dave: replace the "PLACEHOLDER"
 * text with final legal-pack wording before public launch.
 */
export default function PrivacyNotice() {
  return (
    <article className="p-4 max-w-2xl mx-auto space-y-4 prose prose-sm">
      <header>
        <h1 className="text-2xl font-semibold">Privacy Notice</h1>
        <p className="text-sm opacity-80">
          Version 2026-04-21.1 · Last updated 21 April 2026
        </p>
      </header>

      <section aria-labelledby="who">
        <h2 id="who" className="text-lg font-semibold">Who we are</h2>
        <p>
          WeatherFlare is operated by <strong>Weatherflare Limited</strong>,
          a company registered in England &amp; Wales (company no. 12063368).
          Registered address: The Offices, 57 Newtown Rd, Brighton and
          Hove, Brighton BN3 7BA. We are the data controller for any
          personal data processed through this app.
        </p>
        <p>
          For questions about your data, email{" "}
          <a className="underline" href="mailto:privacy@weatherflare.org">
            privacy@weatherflare.org
          </a>.
        </p>
      </section>

      <section aria-labelledby="what">
        <h2 id="what" className="text-lg font-semibold">What we collect</h2>
        <p>
          WeatherFlare is designed to keep your data <strong>on your device</strong>.
          We do not run a user account system. Specifically:
        </p>
        <ul>
          <li>
            <strong>Symptom logs, mood ratings, body-map pain locations, sleep
            logs, settings, and location preferences</strong> — stored in your
            browser's local storage on this device only. Never sent to us.
          </li>
          <li>
            <strong>Profile information</strong> — age range, gender, skin tone
            (Fitzpatrick type for UV sensitivity), and named medical conditions
            you choose to add. Stored locally.
          </li>
          <li>
            <strong>Your approximate location</strong> — used only to fetch weather
            and air-quality data for your area. Sent to our server as coordinates
            rounded to ~1 km and immediately forwarded to Open-Meteo / PurpleAir.
            Not logged.
          </li>
          <li>
            <strong>Year of birth</strong> — collected once, on first run, solely
            to confirm you are 18+. Stored locally.
          </li>
          <li>
            <strong>Anonymous usage events</strong> (only if you opt in) — which
            screens you open, which buttons you tap. No health data, no name,
            no precise location, no IP address kept.
          </li>
          <li>
            <strong>Research aggregates</strong> (only if you opt in) — weekly
            summary numbers calculated on your phone, e.g. "pressure correlated
            with symptoms 64% of the time." Raw logs never leave your phone.
          </li>
          <li>
            <strong>Crash reports</strong> (only if you opt in) — stack traces
            with personal data scrubbed.
          </li>
        </ul>
      </section>

      <section aria-labelledby="legal">
        <h2 id="legal" className="text-lg font-semibold">Our legal basis</h2>
        <p>
          Under UK GDPR we rely on:
        </p>
        <ul>
          <li>
            <strong>Art. 6(1)(a) Consent</strong> — for analytics, research
            contribution, and crash reporting. You can withdraw consent at any
            time in Profile → Privacy Controls.
          </li>
          <li>
            <strong>Art. 6(1)(b) Contract</strong> — for the essential functions
            you need to use the app (fetching weather, storing your logs locally).
          </li>
          <li>
            <strong>Art. 9(2)(a) Explicit consent</strong> — covers any special-category
            health data you type into the app, which stays on your device.
          </li>
        </ul>
      </section>

      <section aria-labelledby="share">
        <h2 id="share" className="text-lg font-semibold">Who we share data with</h2>
        <ul>
          <li>
            <strong>Open-Meteo</strong> (Germany) — weather &amp; air-quality API.
            Receives coordinates only.
          </li>
          <li>
            <strong>PurpleAir</strong> (USA) — citizen-science air-quality sensors.
            Receives coordinates only.
          </li>
          <li>
            <strong>Nominatim / OpenStreetMap</strong> (Germany) — reverse geocoding.
            Receives coordinates only.
          </li>
          <li>
            <strong>Fly.io</strong> (UK region, London) — hosts our proxy server.
          </li>
          <li>
            <strong>UKHSA Fingertips</strong> (UK) — public health surveillance
            data (flu rates). Receives no user data; we fetch published statistics
            only.
          </li>
          <li>
            <strong>Sensor.Community</strong> (Germany) — citizen-science air
            quality sensors. Receives no user data.
          </li>
          <li>
            <strong>DEFRA UK-AIR</strong> (UK) — government air quality
            monitoring. Receives no user data.
          </li>
          <li>
            <strong>PostHog EU</strong> (only if you opt in to analytics).
          </li>
        </ul>
        <p>
          We do not sell data. We do not share data with advertisers.
        </p>
      </section>

      <section aria-labelledby="transfers">
        <h2 id="transfers" className="text-lg font-semibold">International transfers</h2>
        <p>
          When you use the app, your approximate coordinates are sent to
          PurpleAir (based in the United States) to fetch nearby air-quality
          sensor readings. This transfer is necessary to provide the service
          you requested (Art. 49(1)(b) UK GDPR). PurpleAir receives only
          rounded latitude/longitude and no identifying information. All other
          third-party services listed above are based in the UK or EU/EEA.
        </p>
      </section>

      <section aria-labelledby="decisions">
        <h2 id="decisions" className="text-lg font-semibold">
          Automated decision-making
        </h2>
        <p>
          WeatherFlare calculates a "health score" and weather-symptom
          correlations automatically from your logged data. These are
          informational insights only — they are not used to make decisions
          that have a legal or similarly significant effect on you, and they do
          not constitute medical advice. No profiling is performed beyond your
          own device.
        </p>
      </section>

      <section aria-labelledby="obligatory">
        <h2 id="obligatory" className="text-lg font-semibold">
          Is providing data obligatory?
        </h2>
        <p>
          Providing your approximate location is necessary for WeatherFlare to
          fetch weather and air-quality data for your area — without it, core
          features cannot function. All other personal data (symptom logs,
          profile details, sleep records) is entirely voluntary. You are never
          required to provide it, and there is no contractual obligation to do
          so. Analytics, research contribution, and crash reporting are fully
          optional and you can opt out at any time.
        </p>
      </section>

      <section aria-labelledby="rights">
        <h2 id="rights" className="text-lg font-semibold">Your rights</h2>
        <p>You have the right to:</p>
        <ul>
          <li><strong>Access</strong> your data — use "Download my data" in Privacy Controls.</li>
          <li><strong>Delete</strong> your data — use "Delete all my data" in Privacy Controls.</li>
          <li><strong>Portability</strong> — your export is a standard JSON file.</li>
          <li><strong>Withdraw consent</strong> — use "Withdraw all consent" in Privacy Controls.</li>
          <li><strong>Object</strong> or <strong>restrict</strong> — email us.</li>
          <li>
            <strong>Complain</strong> to the Information Commissioner's Office
            (ICO) — <a className="underline" href="https://ico.org.uk">ico.org.uk</a>.
          </li>
        </ul>
      </section>

      <section aria-labelledby="retain">
        <h2 id="retain" className="text-lg font-semibold">How long we keep things</h2>
        <p>
          Your on-device data stays until you delete it. Anonymous analytics are
          kept for 26 months (PostHog default). Research aggregates are kept
          indefinitely in de-identified form for scientific reproducibility.
        </p>
      </section>

      <section aria-labelledby="kids">
        <h2 id="kids" className="text-lg font-semibold">Children</h2>
        <p>
          WeatherFlare is for adults 18 and over. We age-gate at first run and
          do not knowingly process children's data.
        </p>
      </section>

      <p className="text-sm opacity-80">
        This is the current version of the notice. If we make material changes
        we will ask you to re-consent when you next open the app.
      </p>
    </article>
  );
}
