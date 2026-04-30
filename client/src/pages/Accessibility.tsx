/**
 * Accessibility Statement — required for UK public sector apps (Public Sector
 * Bodies Accessibility Regs 2018) and strongly recommended for health/wellness
 * apps aligning with DTAC. Format follows GOV.UK's sample statement structure.
 */
export default function Accessibility() {
  return (
    <article className="p-4 max-w-2xl mx-auto space-y-4 prose prose-sm">
      <header>
        <h1 className="text-2xl font-semibold">Accessibility statement</h1>
        <p className="text-sm opacity-80">
          Last reviewed 15 April 2026.
        </p>
      </header>

      <section aria-labelledby="commit">
        <h2 id="commit" className="text-lg font-semibold">Our commitment</h2>
        <p>
          Weatherflare Limited is committed to making WeatherFlare accessible to
          everyone, including people with disabilities. We design against{" "}
          <strong>Web Content Accessibility Guidelines (WCAG) 2.2 Level AA</strong>{" "}
          and aim for Level AAA where practical.
        </p>
      </section>

      <section aria-labelledby="can">
        <h2 id="can" className="text-lg font-semibold">What you can do with WeatherFlare</h2>
        <ul>
          <li>Resize text up to 200% without loss of function.</li>
          <li>Navigate using a keyboard only — all controls are reachable and have visible focus.</li>
          <li>Use a screen reader (VoiceOver, TalkBack, NVDA, JAWS).</li>
          <li>
            Respect system-level reduced motion, high contrast and forced-colours
            preferences.
          </li>
          <li>Operate controls with a minimum 44×44 px touch target.</li>
          <li>Use the app offline for your on-device data.</li>
        </ul>
      </section>

      <section aria-labelledby="known">
        <h2 id="known" className="text-lg font-semibold">Known limitations</h2>
        <p>
          We are actively working on these items, which are not yet at full
          AA standard in this release:
        </p>
        <ul>
          <li>
            The air-quality map (Leaflet) is being extended with a keyboard-reachable
            list alternative and a plain-text summary.
          </li>
          <li>
            Some charts do not yet offer an accompanying data table for users who
            prefer to read the numbers directly.
          </li>
          <li>
            A few decorative SVG elements on the Tracking screens are being
            reviewed for correct role="img" / aria-hidden treatment.
          </li>
        </ul>
        <p>
          We plan to resolve these before the 1.0 public release.
        </p>
      </section>

      <section aria-labelledby="feedback">
        <h2 id="feedback" className="text-lg font-semibold">Feedback</h2>
        <p>
          If you find anything that doesn't work for you, or you need information
          in a different format, please email{" "}
          <a className="underline" href="mailto:accessibility@weatherflare.org">
            accessibility@weatherflare.org
          </a>.
          We aim to reply within 5 working days.
        </p>
      </section>

      <section aria-labelledby="enforce">
        <h2 id="enforce" className="text-lg font-semibold">Enforcement</h2>
        <p>
          If you contact us and are unhappy with our response, you can complain
          to the Equality and Human Rights Commission (EHRC) or, for public sector
          matters, the Equality Advisory and Support Service (EASS).
        </p>
      </section>

      <section aria-labelledby="prep">
        <h2 id="prep" className="text-lg font-semibold">How this statement was prepared</h2>
        <p>
          This statement was prepared by combining automated accessibility
          scanning (axe-core, Lighthouse), manual keyboard and screen-reader
          testing on iOS Safari + VoiceOver, Android Chrome + TalkBack, and
          macOS + VoiceOver. External audit by a third-party specialist is
          scheduled before 1.0 release.
        </p>
      </section>
    </article>
  );
}
