import { useState, useEffect, useMemo, useCallback } from "react";
import {
  LineChart, Line, BarChart, Bar, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, AreaChart, Area, Cell, PieChart, Pie,
} from "recharts";

// ── Types (mirrors shared/schema without import issues) ──
interface SimpleSymptomEntry {
  id: string;
  userId: string;
  calendarDate: string;
  mood?: "poor" | "fair" | "good";
  bodyParts?: { part: string; type: string; severity: "good" | "bearable" | "tricky" }[];
  conditionSymptoms?: { symptomId: string; severity: "good" | "bearable" | "tricky"; locations?: string[] }[];
  notes?: string;
  weatherPredictionAccurate?: boolean;
  locationName?: string;
  latitude?: number;
  longitude?: number;
  environment?: string;
  createdAt: string;
  updatedAt?: string;
}

interface SleepEntry {
  id: string;
  userId: string;
  calendarDate: string;
  bedtime: string;
  waketime: string;
  sleepQuality: number;
  notes?: string;
  wokeUpDuringNight?: boolean;
  nightWakeUps?: string[];
  weatherSummary?: {
    avgTemperature?: number;
    avgHumidity?: number;
    avgPressure?: number;
    totalPrecipitation?: number;
    minTemperature?: number;
    maxTemperature?: number;
  };
  createdAt: string;
}

interface UserProfile {
  id: string;
  displayName?: string;
  yearOfBirth: number;
  gender: string;
  email: string;
  location: string;
  skinTone: string;
  preferredUnits: string;
  createdAt: string;
  updatedAt: string;
}

interface UserCondition {
  id: string;
  userId: string;
  condition: string;
  symptoms: { symptomId: string; bodyAreas: string[] }[];
  medications: { medicationId: string; dosage?: string; frequency?: string }[];
  addedAt: string;
}

// ── Constants ──
const BRAND = "#2E6F8E";
const BRAND_LIGHT = "#3A8FB7";
const BRAND_DARK = "#1B4F66";
const SIDEBAR_BG = "#0F172A";
const ACCENT_GREEN = "#10B981";
const ACCENT_AMBER = "#F59E0B";
const ACCENT_RED = "#EF4444";
const ACCENT_PURPLE = "#8B5CF6";
const ACCENT_PINK = "#EC4899";

const SEVERITY_MAP: Record<string, number> = { good: 1, bearable: 2, tricky: 3 };
const MOOD_MAP: Record<string, number> = { poor: 1, fair: 2, good: 3 };
const MOOD_LABELS: Record<number, string> = { 1: "Poor", 2: "Fair", 3: "Good" };

const CONDITION_LABELS: Record<string, string> = {
  "ehlers-danlos": "Ehlers-Danlos Syndrome",
  "fibromyalgia": "Fibromyalgia",
  "asthma": "Asthma",
  "migraine": "Migraine",
  "sad": "Seasonal Affective Disorder",
  "pollen-allergy": "Pollen Allergy",
  "general": "General",
};

const NAV_SECTIONS = [
  { id: "overview", label: "Platform Overview" },
  { id: "user", label: "User Detail" },
  { id: "flareups", label: "Flare-Up Timeline" },
  { id: "health", label: "Health Trends" },
  { id: "sleep", label: "Sleep Analytics" },
  { id: "correlations", label: "Weather-Health" },
  { id: "growth", label: "Engagement Metrics" },
];

// ── Helpers ──
function formatDate(d: string) {
  const date = new Date(d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatMonth(d: string) {
  const date = new Date(d);
  return date.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
}

function getSleepDuration(bedtime: string, waketime: string): number {
  const bed = new Date(bedtime).getTime();
  const wake = new Date(waketime).getTime();
  let diff = wake - bed;
  if (diff < 0) diff += 24 * 60 * 60 * 1000;
  return diff / (1000 * 60 * 60);
}

function pearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  if (n < 3) return 0;
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  let num = 0, denX = 0, denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

function rollingAverage(data: { date: string; value: number }[], window: number) {
  return data.map((d, i) => {
    const start = Math.max(0, i - window + 1);
    const slice = data.slice(start, i + 1);
    const avg = slice.reduce((s, v) => s + v.value, 0) / slice.length;
    return { date: d.date, value: Math.round(avg * 100) / 100, raw: d.value };
  });
}

// ── Stat Card ──
function StatCard({ label, value, sub, icon, color }: { label: string; value: string | number; sub?: string; icon: string; color: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-start gap-4 hover:shadow-md transition-shadow">
      <div className="w-12 h-12 rounded-lg flex items-center justify-center text-2xl" style={{ backgroundColor: color + "15", color }}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
      </div>
    </div>
  );
}

// ── Section Wrapper ──
function Section({ id, title, subtitle, children }: { id: string; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-12 scroll-mt-20">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

// ── Chart Card ──
function ChartCard({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-100 p-6 ${className}`}>
      <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">{title}</h3>
      {children}
    </div>
  );
}

// ── No Data Screen ──
function NoDataScreen() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center max-w-md mx-auto p-8">
        <div className="w-20 h-20 rounded-full mx-auto mb-6 flex items-center justify-center text-4xl" style={{ backgroundColor: BRAND + "15", color: BRAND }}>
          &#9729;
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">WeatherFlare Admin Portal</h1>
        <p className="text-gray-500 mb-6">No tracking data found in localStorage. Open the main WeatherFlare app first and ensure there is data loaded, then return to this portal.</p>
        <a href="/" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-white font-medium" style={{ backgroundColor: BRAND }}>
          Open WeatherFlare App
        </a>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════
// ── MAIN PORTAL COMPONENT ──
// ══════════════════════════════════════════

export function Portal() {
  const [entries, setEntries] = useState<SimpleSymptomEntry[]>([]);
  const [sleepEntries, setSleepEntries] = useState<SleepEntry[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [conditions, setConditions] = useState<UserCondition[]>([]);
  const [activeSection, setActiveSection] = useState("overview");

  // Load data from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("weatherflare_simple_symptom_entries");
      if (raw) setEntries(JSON.parse(raw));
      const rawSleep = localStorage.getItem("weatherflare_sleep_entries");
      if (rawSleep) setSleepEntries(JSON.parse(rawSleep));
      const rawProfile = localStorage.getItem("weatherflare_user_profile");
      if (rawProfile) setProfile(JSON.parse(rawProfile));
      const rawConds = localStorage.getItem("weatherflare_user_conditions");
      if (rawConds) setConditions(JSON.parse(rawConds));
    } catch (e) {
      console.error("Portal: Failed to load data from localStorage", e);
    }
  }, []);

  // Scroll spy
  useEffect(() => {
    const observer = new IntersectionObserver(
      (ents) => {
        for (const e of ents) {
          if (e.isIntersecting) {
            setActiveSection(e.target.id);
          }
        }
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    NAV_SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [entries]);

  // ── Sorted entries ──
  const sortedEntries = useMemo(() =>
    [...entries].sort((a, b) => a.calendarDate.localeCompare(b.calendarDate)),
    [entries]
  );
  const sortedSleep = useMemo(() =>
    [...sleepEntries].sort((a, b) => a.calendarDate.localeCompare(b.calendarDate)),
    [sleepEntries]
  );

  // ── DERIVED DATA ──

  // Date range
  const dateRange = useMemo(() => {
    if (sortedEntries.length === 0) return { start: "", end: "" };
    return { start: sortedEntries[0].calendarDate, end: sortedEntries[sortedEntries.length - 1].calendarDate };
  }, [sortedEntries]);

  // Days covered
  const daysCovered = useMemo(() => {
    if (!dateRange.start) return 0;
    const ms = new Date(dateRange.end).getTime() - new Date(dateRange.start).getTime();
    return Math.round(ms / (1000 * 60 * 60 * 24)) + 1;
  }, [dateRange]);

  // Entries per month
  const entriesPerMonth = useMemo(() => {
    if (entries.length === 0 || daysCovered === 0) return 0;
    const months = daysCovered / 30.44;
    return Math.round((entries.length / months) * 10) / 10;
  }, [entries.length, daysCovered]);

  // Last 30 days engagement
  const last30Engagement = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const recent = entries.filter(e => new Date(e.calendarDate) >= cutoff);
    return Math.round((recent.length / 30) * 100);
  }, [entries]);

  // ── Mood over time (30-day rolling) ──
  const moodTimeline = useMemo(() => {
    const raw = sortedEntries
      .filter(e => e.mood)
      .map(e => ({ date: e.calendarDate, value: MOOD_MAP[e.mood!] || 2 }));
    return rollingAverage(raw, 30);
  }, [sortedEntries]);

  // ── Mood distribution ──
  const moodDistribution = useMemo(() => {
    const counts = { good: 0, fair: 0, poor: 0 };
    entries.forEach(e => { if (e.mood) counts[e.mood]++; });
    return [
      { name: "Good", value: counts.good, fill: ACCENT_GREEN },
      { name: "Fair", value: counts.fair, fill: ACCENT_AMBER },
      { name: "Poor", value: counts.poor, fill: ACCENT_RED },
    ];
  }, [entries]);

  // ── Symptom severity by month (heatmap data) ──
  const symptomByMonth = useMemo(() => {
    const map: Record<string, { month: string; count: number; totalSev: number }> = {};
    sortedEntries.forEach(e => {
      const m = e.calendarDate.substring(0, 7);
      if (!map[m]) map[m] = { month: m, count: 0, totalSev: 0 };
      (e.conditionSymptoms || []).forEach(cs => {
        map[m].count++;
        map[m].totalSev += SEVERITY_MAP[cs.severity] || 0;
      });
      (e.bodyParts || []).forEach(bp => {
        map[m].count++;
        map[m].totalSev += SEVERITY_MAP[bp.severity] || 0;
      });
    });
    return Object.values(map)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map(d => ({
        month: formatMonth(d.month + "-01"),
        avgSeverity: d.count > 0 ? Math.round((d.totalSev / d.count) * 100) / 100 : 0,
        totalReports: d.count,
      }));
  }, [sortedEntries]);

  // ── Top symptoms by frequency ──
  const topSymptoms = useMemo(() => {
    const counts: Record<string, number> = {};
    entries.forEach(e => {
      (e.conditionSymptoms || []).forEach(cs => {
        counts[cs.symptomId] = (counts[cs.symptomId] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([id, count]) => ({
        name: id.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
        count,
      }));
  }, [entries]);

  // ── Flare-Up Timeline (tricky days with exact timestamps) ──
  const flareUps = useMemo(() => {
    return sortedEntries
      .filter(e => {
        const hasTrickySymptoms = (e.conditionSymptoms || []).some(cs => cs.severity === "tricky");
        const hasTrickyBody = (e.bodyParts || []).some(bp => bp.severity === "tricky");
        const poorMood = e.mood === "poor";
        return hasTrickySymptoms || hasTrickyBody || poorMood;
      })
      .map(e => {
        const trickySymptoms = (e.conditionSymptoms || [])
          .filter(cs => cs.severity === "tricky")
          .map(cs => cs.symptomId.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()));
        const trickyParts = (e.bodyParts || [])
          .filter(bp => bp.severity === "tricky")
          .map(bp => bp.part.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()));
        const logged = new Date(e.createdAt);
        const timeStr = logged.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
        return {
          date: e.calendarDate,
          createdAt: e.createdAt,
          timeLogged: timeStr,
          mood: e.mood || "N/A",
          symptoms: trickySymptoms,
          bodyParts: trickyParts,
          notes: e.notes,
          location: e.locationName,
        };
      })
      .reverse()
      .slice(0, 50); // Most recent 50
  }, [sortedEntries]);

  // ── Body parts distribution ──
  const bodyPartDist = useMemo(() => {
    const counts: Record<string, number> = {};
    entries.forEach(e => {
      (e.bodyParts || []).forEach(bp => {
        const name = bp.part.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        counts[name] = (counts[name] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }));
  }, [entries]);

  // ── Sleep quality over time ──
  const sleepQualityTimeline = useMemo(() => {
    const raw = sortedSleep.map(e => ({ date: e.calendarDate, value: e.sleepQuality }));
    return rollingAverage(raw, 14);
  }, [sortedSleep]);

  // ── Sleep duration by month ──
  const sleepDurationByMonth = useMemo(() => {
    const map: Record<string, { total: number; count: number }> = {};
    sortedSleep.forEach(e => {
      const m = e.calendarDate.substring(0, 7);
      if (!map[m]) map[m] = { total: 0, count: 0 };
      const dur = getSleepDuration(e.bedtime, e.waketime);
      if (dur > 0 && dur < 20) {
        map[m].total += dur;
        map[m].count++;
      }
    });
    return Object.entries(map)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([m, d]) => ({
        month: formatMonth(m + "-01"),
        hours: Math.round((d.total / d.count) * 10) / 10,
      }));
  }, [sortedSleep]);

  // ── Sleep vs pressure scatter ──
  const sleepVsPressure = useMemo(() => {
    return sortedSleep
      .filter(e => e.weatherSummary?.avgPressure)
      .map(e => ({
        pressure: Math.round(e.weatherSummary!.avgPressure!),
        quality: e.sleepQuality,
      }));
  }, [sortedSleep]);

  // ── Weather-Health correlation data ──
  // Build a joined dataset: for each entry with weather data in sleep, match with symptom entry
  const weatherHealthData = useMemo(() => {
    const sleepMap: Record<string, SleepEntry> = {};
    sleepEntries.forEach(e => { sleepMap[e.calendarDate] = e; });

    return sortedEntries.map(e => {
      const sleep = sleepMap[e.calendarDate];
      const weather = sleep?.weatherSummary;
      const moodScore = e.mood ? MOOD_MAP[e.mood] : null;

      // Average severity from body parts and condition symptoms
      let totalSev = 0, sevCount = 0;
      (e.bodyParts || []).forEach(bp => { totalSev += SEVERITY_MAP[bp.severity] || 0; sevCount++; });
      (e.conditionSymptoms || []).forEach(cs => { totalSev += SEVERITY_MAP[cs.severity] || 0; sevCount++; });
      const avgSev = sevCount > 0 ? totalSev / sevCount : null;

      return {
        date: e.calendarDate,
        mood: moodScore,
        severity: avgSev,
        temperature: weather?.avgTemperature ?? null,
        humidity: weather?.avgHumidity ?? null,
        pressure: weather?.avgPressure ?? null,
      };
    }).filter(d => d.temperature !== null || d.pressure !== null);
  }, [sortedEntries, sleepEntries]);

  // Scatter data
  const tempVsMood = useMemo(() =>
    weatherHealthData.filter(d => d.temperature !== null && d.mood !== null)
      .map(d => ({ temperature: Math.round(d.temperature!), mood: d.mood! })),
    [weatherHealthData]
  );

  const pressureVsPain = useMemo(() =>
    weatherHealthData.filter(d => d.pressure !== null && d.severity !== null)
      .map(d => ({ pressure: Math.round(d.pressure!), severity: Math.round(d.severity! * 100) / 100 })),
    [weatherHealthData]
  );

  const humidityVsMood = useMemo(() =>
    weatherHealthData.filter(d => d.humidity !== null && d.mood !== null)
      .map(d => ({ humidity: Math.round(d.humidity!), mood: d.mood! })),
    [weatherHealthData]
  );

  // Correlation table
  const correlationTable = useMemo(() => {
    const results: { factor: string; metric: string; correlation: number; strength: string; n: number }[] = [];

    const calc = (name: string, metric: string, xKey: string, yKey: string) => {
      const valid = weatherHealthData.filter(d => (d as any)[xKey] !== null && (d as any)[yKey] !== null);
      if (valid.length < 10) return;
      const x = valid.map(d => (d as any)[xKey] as number);
      const y = valid.map(d => (d as any)[yKey] as number);
      const r = pearsonCorrelation(x, y);
      const absR = Math.abs(r);
      const strength = absR >= 0.5 ? "Strong" : absR >= 0.3 ? "Moderate" : absR >= 0.15 ? "Weak" : "Negligible";
      results.push({ factor: name, metric, correlation: Math.round(r * 1000) / 1000, strength, n: valid.length });
    };

    calc("Temperature", "Mood", "temperature", "mood");
    calc("Temperature", "Symptom Severity", "temperature", "severity");
    calc("Pressure", "Mood", "pressure", "mood");
    calc("Pressure", "Symptom Severity", "pressure", "severity");
    calc("Humidity", "Mood", "humidity", "mood");
    calc("Humidity", "Symptom Severity", "humidity", "severity");

    return results.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
  }, [weatherHealthData]);

  const dauData = useMemo(() => {
    // Last 30 days
    const data: { day: string; dau: number }[] = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split("T")[0];
      const hasEntry = entries.some(e => e.calendarDate === ds) || sleepEntries.some(e => e.calendarDate === ds);
      data.push({
        day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        dau: hasEntry ? 1 : 0,
      });
    }
    return data;
  }, [entries, sleepEntries]);

  // ── Streak calculation ──
  const streakInfo = useMemo(() => {
    const dates = new Set(entries.map(e => e.calendarDate));
    let current = 0;
    let longest = 0;
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < daysCovered; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split("T")[0];
      if (dates.has(ds)) {
        streak++;
        if (i === 0 || current > 0) current = streak;
        longest = Math.max(longest, streak);
      } else {
        if (i === 0) current = 0;
        streak = 0;
      }
    }
    return { current, longest };
  }, [entries, daysCovered]);

  // ── RENDER ──

  if (entries.length === 0 && sleepEntries.length === 0) {
    return <NoDataScreen />;
  }

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ── Sidebar ── */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 text-white flex flex-col z-50" style={{ backgroundColor: SIDEBAR_BG }}>
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center text-xl font-bold" style={{ backgroundColor: BRAND }}>
              W
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">WeatherFlare</h1>
              <p className="text-xs text-gray-400">Admin Portal</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 py-4 px-3 overflow-y-auto">
          {NAV_SECTIONS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium mb-1 transition-all ${
                activeSection === id
                  ? "bg-white/10 text-white"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-400 to-blue-500 flex items-center justify-center text-xs font-bold">
              DR
            </div>
            <div className="text-xs">
              <p className="font-medium text-gray-300">Research Admin</p>
              <p className="text-gray-500">v1.0.0</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="ml-64 flex-1 min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 bg-white/80 backdrop-blur-md border-b border-gray-200 z-40 px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900">WeatherFlare Admin Portal</h1>
            <p className="text-xs text-gray-500">Health-Weather Research Platform &middot; Live Data Dashboard</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-green-50 text-green-700">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              Live
            </span>
            <span className="text-xs text-gray-400">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
          </div>
        </header>

        <div className="p-8 max-w-[1400px] mx-auto">

          {/* ════════════════════════════════════════ */}
          {/* 1. PLATFORM OVERVIEW */}
          {/* ════════════════════════════════════════ */}
          <Section id="overview" title="Platform Overview" subtitle="Key metrics across the WeatherFlare research platform">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <StatCard icon="&#128100;" label="Registered Users" value="1" sub="Active research participant" color={BRAND} />
              <StatCard icon="&#128203;" label="Tracking Entries" value={entries.length.toLocaleString()} sub={`${entriesPerMonth} avg/month`} color={ACCENT_GREEN} />
              <StatCard icon="&#128164;" label="Sleep Logs" value={sleepEntries.length.toLocaleString()} sub={`${sortedSleep.length > 0 ? Math.round((sortedSleep.filter(s => s.sleepQuality >= 3).length / sortedSleep.length) * 100) : 0}% good quality nights`} color={ACCENT_PURPLE} />
              <StatCard icon="&#128197;" label="Data Coverage" value={`${daysCovered} days`} sub={dateRange.start ? `${formatDate(dateRange.start)} - ${formatDate(dateRange.end)}` : "N/A"} color={ACCENT_AMBER} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard icon="&#127777;" label="Weather Data Points" value={weatherHealthData.length.toLocaleString()} sub="Entries with weather snapshots" color={BRAND_LIGHT} />
              <StatCard icon="&#128200;" label="Correlations Computed" value={correlationTable.length} sub={correlationTable.filter(c => Math.abs(c.correlation) >= 0.15).length + " with signal"} color={ACCENT_PINK} />
              <StatCard icon="&#9989;" label="30-Day Engagement" value={`${last30Engagement}%`} sub="Days tracked in last 30 days" color={ACCENT_GREEN} />
            </div>
          </Section>

          {/* ════════════════════════════════════════ */}
          {/* 2. USER DETAIL */}
          {/* ════════════════════════════════════════ */}
          <Section id="user" title="User Detail" subtitle="Individual participant profile and engagement">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
              <div className="flex items-start gap-6">
                <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-bold text-white" style={{ background: `linear-gradient(135deg, ${BRAND}, ${BRAND_LIGHT})` }}>
                  {profile?.email?.charAt(0)?.toUpperCase() || "D"}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900">{profile?.displayName || "Dave"}</h3>
                  <p className="text-sm text-gray-500 mt-1">{profile?.email || "Research Participant"}</p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-6">
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Location</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">{profile?.location || "UK"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Conditions</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {conditions.length > 0 ? conditions.map(c => (
                          <span key={c.id} className="inline-block px-2 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: BRAND + "15", color: BRAND }}>
                            {CONDITION_LABELS[c.condition] || c.condition}
                          </span>
                        )) : (
                          <span className="text-sm text-gray-500">Not specified</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Signup Date</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">{profile?.createdAt ? formatDate(profile.createdAt) : dateRange.start ? formatDate(dateRange.start) : "N/A"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Days Active</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">{entries.length}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-6">
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Current Streak</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">{streakInfo.current} days</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Longest Streak</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">{streakInfo.longest} days</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">30-Day Engagement</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">{last30Engagement}%</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-400 uppercase">Gender</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1 capitalize">{profile?.gender || "N/A"}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Section>

          {/* ════════════════════════════════════════ */}
          {/* 2b. FLARE-UP TIMELINE */}
          {/* ════════════════════════════════════════ */}
          <Section id="flareups" title="Flare-Up Timeline" subtitle="Exact date and time-stamped record of symptom flare-ups — showing when users report tricky days">
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Date</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Time Logged</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Mood</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Tricky Symptoms</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Affected Areas</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Location</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flareUps.map((f, i) => (
                      <tr key={i} className={`border-b border-gray-100 ${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"} hover:bg-blue-50/30 transition-colors`}>
                        <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">{formatDate(f.date)}</td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap font-mono text-xs">{f.timeLogged}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            f.mood === "poor" ? "bg-red-100 text-red-800" :
                            f.mood === "fair" ? "bg-amber-100 text-amber-800" :
                            "bg-green-100 text-green-800"
                          }`}>
                            {f.mood === "poor" ? "Poor" : f.mood === "fair" ? "Fair" : f.mood === "good" ? "Good" : f.mood}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-700 max-w-xs">
                          {f.symptoms.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {f.symptoms.map((s, j) => (
                                <span key={j} className="inline-block bg-red-50 text-red-700 text-xs px-2 py-0.5 rounded">{s}</span>
                              ))}
                            </div>
                          ) : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-4 py-3 text-gray-700 max-w-xs">
                          {f.bodyParts.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {f.bodyParts.map((bp, j) => (
                                <span key={j} className="inline-block bg-orange-50 text-orange-700 text-xs px-2 py-0.5 rounded">{bp}</span>
                              ))}
                            </div>
                          ) : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-4 py-3 text-gray-600 text-xs whitespace-nowrap">{f.location || "—"}</td>
                        <td className="px-4 py-3 text-gray-600 text-xs max-w-[200px] truncate">{f.notes || "—"}</td>
                      </tr>
                    ))}
                    {flareUps.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-gray-400">No flare-up days recorded</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
                Showing {flareUps.length} most recent flare-up entries (days with "tricky" severity symptoms or "poor" mood)
              </div>
            </div>
          </Section>

          {/* ════════════════════════════════════════ */}
          {/* 3. HEALTH TRENDS */}
          {/* ════════════════════════════════════════ */}
          <Section id="health" title="Health Trends" subtitle="Longitudinal tracking data and symptom patterns">
            {/* Mood over time */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              <ChartCard title="Mood Trend (30-Day Rolling Average)" className="lg:col-span-2">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={moodTimeline}>
                      <defs>
                        <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={BRAND} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={BRAND} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={Math.floor(moodTimeline.length / 8)} />
                      <YAxis domain={[0.5, 3.5]} ticks={[1, 2, 3]} tickFormatter={(v: number) => MOOD_LABELS[v] || ""} tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(v: number) => [v.toFixed(2), "Mood Score"]}
                        labelFormatter={(l: string) => `Date: ${l}`}
                        contentStyle={{ borderRadius: 8, fontSize: 12 }}
                      />
                      <Area type="monotone" dataKey="value" stroke={BRAND} strokeWidth={2} fill="url(#moodGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <ChartCard title="Mood Distribution">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={moodDistribution}
                        cx="50%" cy="50%"
                        outerRadius={90}
                        innerRadius={50}
                        dataKey="value"
                        label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {moodDistribution.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>

            {/* Symptom severity by month */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <ChartCard title="Average Symptom Severity by Month">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={symptomByMonth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 3]} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="avgSeverity" name="Avg Severity" fill={ACCENT_AMBER} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <ChartCard title="Monthly Symptom Reports">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={symptomByMonth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="totalReports" name="Total Reports" fill={BRAND} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>

            {/* Top symptoms + body parts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard title="Top Symptoms by Frequency">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topSymptoms} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10 }} />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="count" name="Occurrences" fill={ACCENT_RED} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <ChartCard title="Body Pain Distribution">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bodyPartDist} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10 }} />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="count" name="Reports" fill={ACCENT_PURPLE} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>
          </Section>

          {/* ════════════════════════════════════════ */}
          {/* 4. SLEEP ANALYTICS */}
          {/* ════════════════════════════════════════ */}
          <Section id="sleep" title="Sleep Analytics" subtitle="Sleep quality patterns and environmental correlations">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <ChartCard title="Sleep Quality Over Time (14-Day Rolling Avg)" className="lg:col-span-2">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sleepQualityTimeline}>
                      <defs>
                        <linearGradient id="sleepGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={ACCENT_PURPLE} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={ACCENT_PURPLE} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={Math.floor(sleepQualityTimeline.length / 8)} />
                      <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(v: number) => [v.toFixed(2), "Sleep Quality"]}
                        contentStyle={{ borderRadius: 8, fontSize: 12 }}
                      />
                      <Area type="monotone" dataKey="value" stroke={ACCENT_PURPLE} strokeWidth={2} fill="url(#sleepGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard title="Average Sleep Duration by Month">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sleepDurationByMonth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} label={{ value: "Hours", angle: -90, position: "insideLeft", style: { fontSize: 11 } }} />
                      <Tooltip formatter={(v: number) => [`${v}h`, "Avg Duration"]} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="hours" name="Hours" fill={BRAND_LIGHT} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <ChartCard title="Sleep Quality vs Barometric Pressure">
                <div className="h-64">
                  {sleepVsPressure.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="pressure" name="Pressure (hPa)" tick={{ fontSize: 10 }} label={{ value: "Pressure (hPa)", position: "insideBottom", offset: -5, style: { fontSize: 10 } }} />
                        <YAxis dataKey="quality" name="Sleep Quality" domain={[0, 5]} tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                        <Scatter data={sleepVsPressure} fill={ACCENT_PURPLE} fillOpacity={0.6} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-gray-400">No weather data available for sleep entries</div>
                  )}
                </div>
              </ChartCard>
            </div>
          </Section>

          {/* ════════════════════════════════════════ */}
          {/* 5. WEATHER-HEALTH CORRELATIONS */}
          {/* ════════════════════════════════════════ */}
          <Section id="correlations" title="Weather-Health Correlations" subtitle="The core research value -- discovering how weather affects health outcomes">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <ChartCard title="Temperature vs Mood">
                <div className="h-64">
                  {tempVsMood.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="temperature" name="Temp" unit="\u00B0C" tick={{ fontSize: 10 }} />
                        <YAxis dataKey="mood" name="Mood" domain={[0.5, 3.5]} ticks={[1, 2, 3]} tickFormatter={(v: number) => MOOD_LABELS[v] || ""} tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                        <Scatter data={tempVsMood} fill={ACCENT_AMBER} fillOpacity={0.5} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-gray-400">Insufficient data</div>
                  )}
                </div>
              </ChartCard>

              <ChartCard title="Pressure vs Symptom Severity">
                <div className="h-64">
                  {pressureVsPain.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="pressure" name="Pressure" unit=" hPa" tick={{ fontSize: 10 }} />
                        <YAxis dataKey="severity" name="Severity" domain={[0, 3.5]} tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                        <Scatter data={pressureVsPain} fill={ACCENT_RED} fillOpacity={0.5} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-gray-400">Insufficient data</div>
                  )}
                </div>
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <ChartCard title="Humidity vs Mood">
                <div className="h-64">
                  {humidityVsMood.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="humidity" name="Humidity" unit="%" tick={{ fontSize: 10 }} />
                        <YAxis dataKey="mood" name="Mood" domain={[0.5, 3.5]} ticks={[1, 2, 3]} tickFormatter={(v: number) => MOOD_LABELS[v] || ""} tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                        <Scatter data={humidityVsMood} fill={BRAND} fillOpacity={0.5} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-gray-400">Insufficient data</div>
                  )}
                </div>
              </ChartCard>

              {/* Correlation Table */}
              <ChartCard title="Strongest Correlations Found">
                <div className="overflow-auto max-h-64">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="text-left py-2 px-2 text-gray-500 font-medium text-xs uppercase">Factor</th>
                        <th className="text-left py-2 px-2 text-gray-500 font-medium text-xs uppercase">Metric</th>
                        <th className="text-right py-2 px-2 text-gray-500 font-medium text-xs uppercase">r</th>
                        <th className="text-left py-2 px-2 text-gray-500 font-medium text-xs uppercase">Strength</th>
                        <th className="text-right py-2 px-2 text-gray-500 font-medium text-xs uppercase">n</th>
                      </tr>
                    </thead>
                    <tbody>
                      {correlationTable.map((row, i) => (
                        <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="py-2 px-2 font-medium text-gray-900">{row.factor}</td>
                          <td className="py-2 px-2 text-gray-600">{row.metric}</td>
                          <td className="py-2 px-2 text-right font-mono">
                            <span className={`font-semibold ${row.correlation > 0 ? "text-green-600" : "text-red-600"}`}>
                              {row.correlation > 0 ? "+" : ""}{row.correlation.toFixed(3)}
                            </span>
                          </td>
                          <td className="py-2 px-2">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                              row.strength === "Strong" ? "bg-red-50 text-red-700" :
                              row.strength === "Moderate" ? "bg-amber-50 text-amber-700" :
                              row.strength === "Weak" ? "bg-blue-50 text-blue-700" :
                              "bg-gray-50 text-gray-500"
                            }`}>
                              {row.strength}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right text-gray-400">{row.n}</td>
                        </tr>
                      ))}
                      {correlationTable.length === 0 && (
                        <tr><td colSpan={5} className="py-8 text-center text-gray-400">Insufficient paired data for correlation analysis</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </ChartCard>
            </div>
          </Section>

          {/* ════════════════════════════════════════ */}
          {/* 6. GROWTH METRICS */}
          {/* ════════════════════════════════════════ */}
          <Section id="growth" title="Engagement Metrics" subtitle="Real usage data — 1 registered user (pilot phase)">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <StatCard icon="&#128100;" label="Total Users" value="1" sub="Pilot participant" color={BRAND} />
              <StatCard icon="&#128170;" label="Retention Rate" value={`${Math.min(100, last30Engagement)}%`} sub="30-day retention" color={ACCENT_GREEN} />
              <StatCard icon="&#128197;" label="Days Tracked" value={`${daysCovered}`} sub="Total days with entries" color={ACCENT_AMBER} />
              <StatCard icon="&#128293;" label="Current Streak" value={`${streakInfo.current}d`} sub={`Best: ${streakInfo.longest}d`} color={ACCENT_PURPLE} />
            </div>

            <div className="grid grid-cols-1 gap-6 mb-6">
              <ChartCard title="Daily Active Users (Last 30 Days)">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dauData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="day" tick={{ fontSize: 9 }} interval={4} />
                      <YAxis domain={[0, 2]} ticks={[0, 1]} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="dau" name="DAU" fill={BRAND} radius={[2, 2, 0, 0]}>
                        {dauData.map((entry, i) => (
                          <Cell key={i} fill={entry.dau > 0 ? BRAND : "#e5e7eb"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>

            {/* Retention cohort card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Retention Cohort Analysis</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                {[
                  { label: "Week 1", pct: 100 },
                  { label: "Month 1", pct: Math.min(100, Math.round(entries.length / Math.max(1, Math.min(30, daysCovered)) * 100)) },
                  { label: "Month 3", pct: daysCovered >= 90 ? Math.min(100, Math.round(entries.filter(e => { const d = new Date(e.calendarDate); const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - 3); return d >= cutoff; }).length / 90 * 100)) : 0 },
                  { label: "Month 6", pct: daysCovered >= 180 ? Math.min(100, Math.round(entries.filter(e => { const d = new Date(e.calendarDate); const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - 6); return d >= cutoff; }).length / 180 * 100)) : 0 },
                  { label: "Month 12", pct: daysCovered >= 365 ? Math.min(100, Math.round(entries.length / 365 * 100)) : 0 },
                ].map((cohort, i) => (
                  <div key={i} className="text-center">
                    <div className="relative w-16 h-16 mx-auto mb-2">
                      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                        <path
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none" stroke="#e5e7eb" strokeWidth="3"
                        />
                        <path
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none" stroke={cohort.pct >= 80 ? ACCENT_GREEN : cohort.pct >= 50 ? ACCENT_AMBER : ACCENT_RED}
                          strokeWidth="3" strokeDasharray={`${cohort.pct}, 100`}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-900">{cohort.pct}%</span>
                    </div>
                    <p className="text-xs font-medium text-gray-500">{cohort.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </Section>

          {/* Footer */}
          <footer className="mt-16 pb-8 text-center">
            <p className="text-xs text-gray-400">WeatherFlare Admin Portal &middot; Health-Weather Research Platform &middot; Data is stored locally and never leaves this device</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default Portal;
