import type { WeatherData, AirQualityData } from "@shared/schema";
import { HealthScoreCalculator, type FactorDetail } from "./healthScoreCalculator";

export interface NotificationSettings {
  enabled: boolean;
  alertOnRed: boolean;
  alertOnPressureChange: boolean;
  alertOnAirQuality: boolean;
  alertOnTemperatureExtreme: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:MM format
}

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: false,
  alertOnRed: true,
  alertOnPressureChange: true,
  alertOnAirQuality: true,
  alertOnTemperatureExtreme: true,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  dailyReminderEnabled: false,
  dailyReminderTime: "20:00",
};

const STORAGE_KEY = "weatherflare_notification_settings";
const LAST_ALERT_KEY = "weatherflare_last_alert";
const LAST_REMINDER_KEY = "weatherflare_last_reminder_date";

export class NotificationService {
  private static swRegistration: ServiceWorkerRegistration | null = null;

  // VAPID public key for Web Push (generated server-side)
  // To generate: npx web-push generate-vapid-keys
  // Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in .env
  private static readonly VAPID_PUBLIC_KEY = "BPVDkbtvoi1K8-kO-OMFNc0hrv8mfHrtjSsHxfcPy3hW7JrruYY123YmLOEiZJCR2y8DKFq2oDQhLP3C_Jf0P8E";

  static getSettings(): NotificationSettings {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : DEFAULT_SETTINGS;
  }

  static saveSettings(settings: NotificationSettings): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  static async requestPermission(): Promise<boolean> {
    if (!("Notification" in window)) {
      return false;
    }

    if (Notification.permission === "granted") {
      return true;
    }

    if (Notification.permission !== "denied") {
      const permission = await Notification.requestPermission();
      return permission === "granted";
    }

    return false;
  }

  static getPermissionStatus(): NotificationPermission | "unsupported" {
    if (!("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  }

  static async registerServiceWorker(): Promise<boolean> {
    if (!("serviceWorker" in navigator)) {
      return false;
    }

    try {
      this.swRegistration = await navigator.serviceWorker.register("/sw.js");
      return true;
    } catch (error) {
      console.error("Service Worker registration failed:", error);
      return false;
    }
  }

  /**
   * Subscribe for background push notifications via Web Push API.
   * Requires VAPID keys to be configured. Falls back gracefully if not available.
   * When configured, notifications will arrive even when the app tab is closed.
   */
  static async subscribeToPush(): Promise<boolean> {
    if (!this.swRegistration || !this.VAPID_PUBLIC_KEY) {
      return false;
    }

    try {
      // Check existing subscription
      let subscription = await this.swRegistration.pushManager.getSubscription();

      if (!subscription) {
        // Convert VAPID key to Uint8Array
        const applicationServerKey = this.urlBase64ToUint8Array(this.VAPID_PUBLIC_KEY);
        subscription = await this.swRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      // Send subscription to server for storage
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });

      return true;
    } catch (error) {
      console.error("Push subscription failed:", error);
      return false;
    }
  }

  private static urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  static isInQuietHours(): boolean {
    const settings = this.getSettings();
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const [startHour, startMin] = settings.quietHoursStart.split(":").map(Number);
    const [endHour, endMin] = settings.quietHoursEnd.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;

    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    } else {
      return currentMinutes >= startMinutes || currentMinutes < endMinutes;
    }
  }

  static getLastAlertTime(): number {
    const data = localStorage.getItem(LAST_ALERT_KEY);
    return data ? parseInt(data, 10) : 0;
  }

  static setLastAlertTime(): void {
    localStorage.setItem(LAST_ALERT_KEY, Date.now().toString());
  }

  static shouldThrottle(): boolean {
    const lastAlert = this.getLastAlertTime();
    const thirtyMinutes = 30 * 60 * 1000;
    return Date.now() - lastAlert < thirtyMinutes;
  }

  static async sendNotification(
    title: string,
    body: string,
    icon?: string,
    tag?: string
  ): Promise<void> {
    const settings = this.getSettings();

    if (!settings.enabled) return;
    if (this.isInQuietHours()) return;
    if (this.shouldThrottle()) return;
    if (Notification.permission !== "granted") return;

    this.setLastAlertTime();

    const options: NotificationOptions = {
      body,
      icon: icon || "/favicon.ico",
      badge: "/favicon.ico",
      tag: tag || "weather-flare-alert",
      requireInteraction: false,
    };

    if (this.swRegistration) {
      await this.swRegistration.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
  }

  static checkWeatherAndAlert(
    weatherData: WeatherData,
    airQuality: AirQualityData | null
  ): void {
    const settings = this.getSettings();
    if (!settings.enabled) return;

    const healthScore = HealthScoreCalculator.calculateOverallScore(
      weatherData,
      airQuality
    );

    const alerts: string[] = [];

    if (settings.alertOnRed && healthScore.level === "problematic") {
      const concerns = healthScore.mainConcerns.slice(0, 2).join(" and ");
      alerts.push(`Health risk is high due to ${concerns || "multiple factors"}`);
    }

    if (settings.alertOnAirQuality && airQuality) {
      const aqiFactor = healthScore.factorDetails.find((f: FactorDetail) => f.name === "aqi");
      if (aqiFactor?.severity === "problematic") {
        alerts.push("Poor air quality detected");
      }
    }

    if (settings.alertOnTemperatureExtreme) {
      const tempFactor = healthScore.factorDetails.find((f: FactorDetail) => f.name === "temperature");
      if (tempFactor?.severity === "problematic") {
        const temp = tempFactor.value;
        if (temp !== undefined) {
          alerts.push(`Extreme temperature: ${Math.round(temp)}°C`);
        }
      }
    }

    if (settings.alertOnPressureChange) {
      const pressureFactor = healthScore.factorDetails.find((f: FactorDetail) => f.name === "pressure");
      if (pressureFactor?.severity === "problematic") {
        alerts.push("Significant pressure change detected");
      }
    }

    if (alerts.length > 0) {
      const title = healthScore.level === "problematic" 
        ? "⚠️ Weather Health Alert" 
        : "Weather Update";
      
      this.sendNotification(title, alerts[0]);
    }
  }

  // ── Daily Reminder System ──
  // Checks every 60 seconds if it's time to show a daily tracking reminder.
  // Only fires once per calendar day. Works while the app tab is open.

  private static reminderInterval: ReturnType<typeof setInterval> | null = null;

  static startDailyReminderCheck(): void {
    // Clear any existing interval
    if (this.reminderInterval) {
      clearInterval(this.reminderInterval);
    }

    // Check immediately, then every 60 seconds
    this.checkAndFireDailyReminder();
    this.reminderInterval = setInterval(() => {
      this.checkAndFireDailyReminder();
    }, 60 * 1000);
  }

  static stopDailyReminderCheck(): void {
    if (this.reminderInterval) {
      clearInterval(this.reminderInterval);
      this.reminderInterval = null;
    }
  }

  private static checkAndFireDailyReminder(): void {
    const settings = this.getSettings();
    if (!settings.enabled || !settings.dailyReminderEnabled) return;
    if (Notification.permission !== "granted") return;

    const now = new Date();
    const today = now.toISOString().slice(0, 10); // YYYY-MM-DD

    // Check if already sent today
    const lastReminderDate = localStorage.getItem(LAST_REMINDER_KEY);
    if (lastReminderDate === today) return;

    // Check if it's past the configured reminder time
    const [reminderHour, reminderMin] = settings.dailyReminderTime.split(":").map(Number);
    const reminderMinutes = reminderHour * 60 + reminderMin;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    if (currentMinutes >= reminderMinutes) {
      // Fire the reminder
      localStorage.setItem(LAST_REMINDER_KEY, today);

      // Check if user already logged today
      const entries = JSON.parse(localStorage.getItem("weatherflare_simple_symptom_entries") || "[]");
      const loggedToday = entries.some((e: any) => e.calendarDate === today);

      if (loggedToday) {
        // Already logged — skip or send a gentle "update" nudge
        return;
      }

      const messages = [
        "How are you feeling today? Take 30 seconds to log your symptoms.",
        "Time to check in! A quick log helps you spot weather patterns.",
        "Don't forget to track today — it helps build your health picture.",
        "Quick reminder: tap to log how you're feeling right now.",
      ];
      const message = messages[Math.floor(Math.random() * messages.length)];

      // Bypass throttle for daily reminders — they're user-requested
      const options: NotificationOptions = {
        body: message,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: "daily-reminder",
        requireInteraction: false,
      };

      if (this.swRegistration) {
        this.swRegistration.showNotification("📋 WeatherFlare Check-In", options);
      } else if (Notification.permission === "granted") {
        new Notification("📋 WeatherFlare Check-In", options);
      }
    }
  }

  static async initialize(): Promise<void> {
    await this.registerServiceWorker();
    this.startDailyReminderCheck();

    // Auto-subscribe to push if notifications are enabled
    const settings = this.getSettings();
    if (settings.enabled && Notification.permission === "granted") {
      await this.subscribeToPush();
    }
  }
}
