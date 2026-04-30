# Weather Flare

## Overview

Weather Flare is an accessible, neurodivergent-friendly health tracking web application designed to correlate environmental factors (weather, air quality, daylight) with personal health conditions, symptoms, and mood patterns. It runs entirely in the browser with client-side data storage, prioritizing user privacy. Key capabilities include live weather and air quality monitoring, mood tracking, symptom logging, and analytics to identify environmental triggers. The application aims to evolve from using general medical thresholds to a personalized system that learns individual triggers from logged symptoms, tailoring health guidance to each user's unique sensitivities.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18 with TypeScript and Vite.
**UI Component Library**: Shadcn UI (New York style) built on Radix UI for accessibility.
**Styling**: Tailwind CSS with custom design tokens for consistent theming and high-contrast accessibility.
**State Management**: React Context API, TanStack Query, and React hooks.
**Routing**: Wouter with React.lazy() for code splitting - heavy pages (Tracking, Sleep, Dashboard, AirMap, Profile, History, Breathe) are lazy loaded for faster initial load.
**Key Design Decisions**:
- WCAG 2.1 AA compliant with high-contrast colors, large touch targets, ARIA labels, and keyboard navigation.
- Step-by-step workflow with one question per screen.
- Overall Health Score logic uses the worst severity of any factor to determine the main indicator.
- Push Notification System: Browser-based, client-side notifications for risky weather conditions, configurable by alert type, with smart throttling and quiet hours.
- Green-First Interactive Body Map: A redesigned body silhouette on the Track page with 31 clickable zones, defaulting to "good" (green) to track positive days. Features front/back view toggle, multi-symptom selection, tap-to-cycle severity, long-press for details, and colorblind accessibility patterns.
- KPI Dashboard: Quick Insights section with color-coded snapshot cards for Tricky Days, Success Streak, Comfort Zone, and What Works.
- Historical Symptom Prediction Generator: Creates predicted symptom data based on historical weather and research-backed thresholds, enabling immediate analytics.
- Simple Symptom Tracking System: Symptom card tracking with traffic light severity (good/bearable/tricky), WCAG 2.1 AA compliant.
- Weather-Symptom Correlation Display: Compares predicted weather risk with actual logged symptoms, providing real-time feedback and validation.
- GPS Location Detection System: App-wide automatic location detection, auto-refresh, reverse geocoding, with `isGpsResolved` flag to distinguish real GPS from fallback locations. Manual location override available in Profile settings via OpenStreetMap Nominatim search.
- Location History Tracking: Records places visited with weather conditions, detects >5km movement, stores temperature/humidity/pressure/health level, shown on Profile page.
- Indoor/Outdoor Environment Tracking: Symptom entries capture environment type (indoor/outdoor/mixed) for correlation analysis.
- Location-Based Analytics: "Best Environment" KPI card shows which environment type correlates with better/worse symptoms.
- Air Quality Map: Interactive Leaflet map with OpenStreetMap tiles, UK-wide OpenMeteo base layer (25% opacity), PurpleAir Voronoi polygon zones (40% opacity) for hyperlocal readings. Features "Safe Space" card showing nearest cleaner air location, smart caching (10-min TTL per tile), 25km sensor search radius, and color-coded AQI overlays.
- Auto-Save Tracking: Tracking page saves data automatically when mood is selected or body parts are tapped - no Save button needed. Shows "Last updated" timestamp.
- Bottom Navigation: 44px minimum touch targets for accessibility, 6 main sections (Home, Track, Sleep, Analytics, Air Map, Profile).

### Backend Architecture

**Server Framework**: Express.js with TypeScript on Node.js.
**API Design**: RESTful endpoints.
**Storage Interface**: Abstract `IStorage` with in-memory implementation (`MemStorage`) for browser localStorage.
**Key Design Decisions**: Minimal backend primarily serves as an API proxy and static file server; designed for future migration to a database.

### Data Storage Solutions

**Primary Storage**: Browser localStorage via `LocalStorageManager`.
**Data Models**: Defined with Zod for validation and TypeScript types.
**Database Schema**: Drizzle ORM with PostgreSQL configured for future server-side integration.
**Data Export**: Client-side CSV and JSON export.
**Key Design Decisions**: Client-side storage prioritizes privacy and offline accessibility. Service worker caches API responses (10-min TTL) for offline support.

### Analytics and Correlation Engine

**Implementation**: Pure client-side JavaScript.
**Features**: Pearson/Spearman correlation coefficients between environmental factors and symptoms, trend analysis, and identification of top symptom drivers.
**Key Design Decisions**: All calculations performed in-browser for privacy, on-demand.

### Health Score & Severity Threshold System

**Implementation**: Client-side calculations using scientifically accurate thresholds.
**Traffic Light System**: Green (Safe), Yellow (Moderate), Red (Problematic) with severity-based shapes for accessibility.
**Severity Thresholds**: Based on medical research and official standards (e.g., Dixon 2019, UK Defra DAQI, WHO UV Index).

## External Dependencies

### Third-Party APIs

**OpenMeteo Weather API (via Apify)**: Provides real-time weather, daylight, and air quality data.
**PurpleAir API** (optional): Provides hyperlocal air quality readings from community sensors. Add PURPLEAIR_API_KEY to enable.

### UI Component Libraries

**Radix UI**: Headless accessible component primitives.
**Shadcn UI**: Pre-styled Radix components with Tailwind CSS.

### Utility Libraries

**date-fns**: Date manipulation.
**class-variance-authority**: Component variant management.
**clsx & tailwind-merge**: Dynamic className composition.
**zod**: Runtime schema validation.
**nanoid**: Unique ID generation.
**cmdk**: Command palette.
**embla-carousel-react**: Carousel functionality.
**leaflet & react-leaflet**: Interactive maps for Air Quality Map feature.

### Development Tools

**Vite**: Build tool and dev server.
**Drizzle Kit**: Database migration tool.
**ESBuild**: Production bundling.

### Replit-Specific Integrations

**Replit Plugins**: `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`.
**Deployment**: Environment variables via Replit Secrets.

### Font Resources

**Google Fonts**: Architects Daughter, DM Sans, Fira Code, Geist Mono, Inter.