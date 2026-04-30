import { useState } from "react";
import { Download, FileText, FileSpreadsheet, Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LocalStorageManager } from "@/lib/localStorage";
import { DEFAULT_SYMPTOMS } from "@shared/schema";
import { format } from "date-fns";

export function DataExport() {
  const [exported, setExported] = useState<string | null>(null);

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const buildCSVData = (): string => {
    const entries = LocalStorageManager.getSimpleSymptomEntries();
    const sleepEntries = LocalStorageManager.getSleepEntries();
    const profile = LocalStorageManager.getUserProfile();
    const conditions = LocalStorageManager.getUserConditions();
    const medications = LocalStorageManager.getUserMedications();

    // Build comprehensive CSV with all tracking data
    const headers = [
      "Date",
      "Mood",
      "Location",
      "Body Areas (Bearable)",
      "Body Areas (Tricky)",
      "Symptoms (Bearable)",
      "Symptoms (Tricky)",
      "Notes",
      "Latitude",
      "Longitude",
    ];

    const rows = entries.map((entry) => {
      const bearableBody = (entry.bodyParts || [])
        .filter((bp) => bp.severity === "bearable")
        .map((bp) => bp.part)
        .join("; ");
      const trickyBody = (entry.bodyParts || [])
        .filter((bp) => bp.severity === "tricky")
        .map((bp) => bp.part)
        .join("; ");

      const bearableSymptoms = (entry.conditionSymptoms || [])
        .filter((cs) => cs.severity === "bearable")
        .map((cs) => {
          const symptom = DEFAULT_SYMPTOMS.find((s) => s.id === cs.symptomId);
          return symptom?.name || cs.symptomId;
        })
        .join("; ");
      const trickySymptoms = (entry.conditionSymptoms || [])
        .filter((cs) => cs.severity === "tricky")
        .map((cs) => {
          const symptom = DEFAULT_SYMPTOMS.find((s) => s.id === cs.symptomId);
          return symptom?.name || cs.symptomId;
        })
        .join("; ");

      return [
        entry.calendarDate,
        entry.mood || "",
        entry.locationName || "",
        bearableBody,
        trickyBody,
        bearableSymptoms,
        trickySymptoms,
        (entry.notes || "").replace(/"/g, '""'),
        entry.latitude?.toString() || "",
        entry.longitude?.toString() || "",
      ]
        .map((cell) => `"${cell}"`)
        .join(",");
    });

    // Add profile info as a header section
    const profileSection = [
      `"WeatherFlare Health Tracking Export"`,
      `"Generated","${format(new Date(), "dd/MM/yyyy HH:mm")}"`,
      `"Name","${profile?.name || "Not set"}"`,
      `"Conditions","${conditions.map((c) => c.condition).join("; ")}"`,
      `"Medications","${medications.map((m) => m.name).join("; ")}"`,
      `""`,
    ];

    return [...profileSection, headers.join(","), ...rows].join("\n");
  };

  const buildDoctorReport = (): string => {
    const entries = LocalStorageManager.getSimpleSymptomEntries();
    const sleepEntries = LocalStorageManager.getSleepEntries();
    const profile = LocalStorageManager.getUserProfile();
    const conditions = LocalStorageManager.getUserConditions();
    const medications = LocalStorageManager.getUserMedications();

    // Sort entries by date (newest first)
    const sorted = [...entries].sort(
      (a, b) => b.calendarDate.localeCompare(a.calendarDate)
    );

    const lines: string[] = [];
    lines.push("═══════════════════════════════════════════════════");
    lines.push("           WEATHERFLARE HEALTH REPORT             ");
    lines.push("═══════════════════════════════════════════════════");
    lines.push("");
    lines.push(`Generated: ${format(new Date(), "dd MMMM yyyy, HH:mm")}`);
    lines.push(`Patient: ${profile?.name || "Not specified"}`);
    lines.push(`Reporting Period: ${sorted.length > 0 ? `${sorted[sorted.length - 1].calendarDate} to ${sorted[0].calendarDate}` : "No data"}`);
    lines.push(`Total entries: ${sorted.length} days tracked`);
    lines.push("");
    lines.push("───────────────────────────────────────────────────");
    lines.push("MEDICAL CONDITIONS");
    lines.push("───────────────────────────────────────────────────");
    if (conditions.length === 0) {
      lines.push("  None recorded");
    } else {
      conditions.forEach((c) => lines.push(`  • ${c.condition}`));
    }
    lines.push("");
    lines.push("───────────────────────────────────────────────────");
    lines.push("MEDICATIONS");
    lines.push("───────────────────────────────────────────────────");
    if (medications.length === 0) {
      lines.push("  None recorded");
    } else {
      medications.forEach((m) => {
        const photo = m.photosensitivity ? " ⚠️ PHOTOSENSITIVE" : "";
        lines.push(`  • ${m.name}${photo}`);
      });
    }

    // Symptom frequency analysis
    lines.push("");
    lines.push("───────────────────────────────────────────────────");
    lines.push("SYMPTOM FREQUENCY SUMMARY");
    lines.push("───────────────────────────────────────────────────");

    const symptomCounts: Record<string, { bearable: number; tricky: number }> = {};
    sorted.forEach((entry) => {
      (entry.conditionSymptoms || []).forEach((cs) => {
        if (!symptomCounts[cs.symptomId]) {
          symptomCounts[cs.symptomId] = { bearable: 0, tricky: 0 };
        }
        if (cs.severity === "bearable") symptomCounts[cs.symptomId].bearable++;
        if (cs.severity === "tricky") symptomCounts[cs.symptomId].tricky++;
      });
      (entry.bodyParts || []).forEach((bp) => {
        const key = `body:${bp.part}`;
        if (!symptomCounts[key]) {
          symptomCounts[key] = { bearable: 0, tricky: 0 };
        }
        if (bp.severity === "bearable") symptomCounts[key].bearable++;
        if (bp.severity === "tricky") symptomCounts[key].tricky++;
      });
    });

    const sortedSymptoms = Object.entries(symptomCounts)
      .map(([id, counts]) => ({
        id,
        name: id.startsWith("body:")
          ? `Pain: ${id.replace("body:", "")}`
          : DEFAULT_SYMPTOMS.find((s) => s.id === id)?.name || id,
        total: counts.bearable + counts.tricky,
        ...counts,
      }))
      .sort((a, b) => b.total - a.total);

    if (sortedSymptoms.length === 0) {
      lines.push("  No symptoms recorded");
    } else {
      lines.push(`  ${"Symptom".padEnd(30)} ${"Bearable".padEnd(10)} ${"Tricky".padEnd(10)} Total`);
      lines.push(`  ${"─".repeat(30)} ${"─".repeat(10)} ${"─".repeat(10)} ${"─".repeat(5)}`);
      sortedSymptoms.slice(0, 20).forEach((s) => {
        lines.push(
          `  ${s.name.padEnd(30)} ${s.bearable.toString().padEnd(10)} ${s.tricky.toString().padEnd(10)} ${s.total}`
        );
      });
    }

    // Mood distribution
    lines.push("");
    lines.push("───────────────────────────────────────────────────");
    lines.push("MOOD DISTRIBUTION");
    lines.push("───────────────────────────────────────────────────");
    const moodCounts: Record<string, number> = {};
    sorted.forEach((e) => {
      if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
    });
    if (Object.keys(moodCounts).length === 0) {
      lines.push("  No mood data recorded");
    } else {
      Object.entries(moodCounts)
        .sort((a, b) => b[1] - a[1])
        .forEach(([mood, count]) => {
          const pct = ((count / sorted.length) * 100).toFixed(0);
          lines.push(`  ${mood.padEnd(15)} ${count} days (${pct}%)`);
        });
    }

    // Daily log (last 30 days)
    lines.push("");
    lines.push("───────────────────────────────────────────────────");
    lines.push("DAILY LOG (Last 30 days)");
    lines.push("───────────────────────────────────────────────────");
    sorted.slice(0, 30).forEach((entry) => {
      lines.push("");
      lines.push(`  📅 ${entry.calendarDate}  |  Mood: ${entry.mood || "—"}  |  📍 ${entry.locationName || "—"}`);

      const bodyIssues = (entry.bodyParts || []).filter(
        (bp) => bp.severity !== "good"
      );
      if (bodyIssues.length > 0) {
        lines.push(
          `     Body: ${bodyIssues.map((bp) => `${bp.part} (${bp.severity})`).join(", ")}`
        );
      }

      const symptoms = entry.conditionSymptoms || [];
      if (symptoms.length > 0) {
        lines.push(
          `     Symptoms: ${symptoms.map((cs) => {
              const name =
                DEFAULT_SYMPTOMS.find((s) => s.id === cs.symptomId)?.name ||
                cs.symptomId;
              return `${name} (${cs.severity})`;
            }).join(", ")}`
        );
      }

      if (entry.notes) {
        lines.push(`     Notes: ${entry.notes}`);
      }
    });

    lines.push("");
    lines.push("═══════════════════════════════════════════════════");
    lines.push("  This report was generated by WeatherFlare.");
    lines.push("  WeatherFlare tracks how weather affects health.");
    lines.push("  https://weatherflare.com");
    lines.push("═══════════════════════════════════════════════════");

    return lines.join("\n");
  };

  const handleExportCSV = () => {
    const csv = buildCSVData();
    const date = format(new Date(), "yyyy-MM-dd");
    downloadFile(csv, `weatherflare-data-${date}.csv`, "text/csv");
    setExported("csv");
    setTimeout(() => setExported(null), 2000);
  };

  const handleExportReport = () => {
    const report = buildDoctorReport();
    const date = format(new Date(), "yyyy-MM-dd");
    downloadFile(report, `weatherflare-report-${date}.txt`, "text/plain");
    setExported("report");
    setTimeout(() => setExported(null), 2000);
  };

  const handleExportJSON = () => {
    const json = LocalStorageManager.exportAllData();
    const date = format(new Date(), "yyyy-MM-dd");
    downloadFile(json, `weatherflare-backup-${date}.json`, "application/json");
    setExported("json");
    setTimeout(() => setExported(null), 2000);
  };

  const entryCount = LocalStorageManager.getSimpleSymptomEntries().length;

  return (
    <Card className="bg-white border-2 border-[#42b59e] rounded-xl">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Download className="w-5 h-5 text-[#05426a]" />
          <h3 className="font-bold text-[#05426a] text-lg">Export Your Data</h3>
        </div>

        <p className="text-gray-600 text-sm mb-4">
          {entryCount} days of tracking data available. Export for your GP, specialist, or personal records.
        </p>

        <div className="space-y-3">
          {/* Doctor Report */}
          <Button
            onClick={handleExportReport}
            className="w-full bg-[#1d6a8d] hover:bg-[#05426a] text-white flex items-center justify-center gap-2"
          >
            {exported === "report" ? (
              <Check className="w-4 h-4" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            {exported === "report" ? "Downloaded!" : "Doctor Report (.txt)"}
          </Button>
          <p className="text-xs text-gray-500 -mt-1 ml-1">
            Formatted summary with symptom frequencies, mood patterns, and daily log. Ready to share with your GP.
          </p>

          {/* CSV Export */}
          <Button
            onClick={handleExportCSV}
            variant="outline"
            className="w-full border-[#1d6a8d] text-[#1d6a8d] flex items-center justify-center gap-2"
          >
            {exported === "csv" ? (
              <Check className="w-4 h-4" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            {exported === "csv" ? "Downloaded!" : "Spreadsheet (.csv)"}
          </Button>
          <p className="text-xs text-gray-500 -mt-1 ml-1">
            Opens in Excel, Google Sheets, or Numbers. All dates, symptoms, and severity levels.
          </p>

          {/* JSON Backup */}
          <Button
            onClick={handleExportJSON}
            variant="outline"
            className="w-full border-gray-300 text-gray-600 flex items-center justify-center gap-2"
          >
            {exported === "json" ? (
              <Check className="w-4 h-4" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {exported === "json" ? "Downloaded!" : "Full Backup (.json)"}
          </Button>
          <p className="text-xs text-gray-500 -mt-1 ml-1">
            Complete data backup — all settings, conditions, medications, and entries.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
