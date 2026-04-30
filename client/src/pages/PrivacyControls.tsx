import { DataRightsPanel } from "@/components/DataRightsPanel";

export default function PrivacyControls() {
  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">Privacy controls</h1>
        <p className="opacity-80">
          Change your consent settings, download a copy of your data, or delete everything.
        </p>
      </header>
      <DataRightsPanel />
    </div>
  );
}
