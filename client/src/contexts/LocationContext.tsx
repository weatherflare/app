import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { LocationService, LocationData, LocationStatus, LocationResult } from '@/lib/locationService';
import { LocalStorageManager } from '@/lib/localStorage';
import { DEFAULT_LOCATIONS, type LocationHistoryEntry } from '@shared/schema';
import { nanoid } from 'nanoid';

const SIGNIFICANT_DISTANCE_KM = 5;

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

interface WeatherSummary {
  temperature?: number;
  humidity?: number;
  pressure?: number;
  healthLevel?: "safe" | "moderate" | "problematic";
}

interface LocationContextValue {
  status: LocationStatus;
  currentLocation: LocationData | null;
  profileLocation: LocationData | null;
  error: string | null;
  isGpsResolved: boolean;
  requestLocation: () => Promise<void>;
  useProfileLocation: () => void;
  updateProfileLocation: (location: LocationData) => void;
  updateCurrentWeather: (weather: WeatherSummary) => void;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [currentLocation, setCurrentLocation] = useState<LocationData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGpsResolved, setIsGpsResolved] = useState<boolean>(false);

  const loadProfileLocation = (): LocationData | null => {
    const profile = LocalStorageManager.getUserProfile();
    if (!profile?.location) return null;

    const locations = [...DEFAULT_LOCATIONS, ...LocalStorageManager.getCustomLocations()];
    const location = locations.find((l) => l.id === profile.location);
    
    if (location) {
      return {
        latitude: location.latitude,
        longitude: location.longitude,
        locationName: location.name,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }
    
    return null;
  };

  const [profileLocation, setProfileLocation] = useState<LocationData | null>(loadProfileLocation());

  // Default UK location (Hove) for immediate app load
  const DEFAULT_FALLBACK_LOCATION: LocationData = {
    latitude: 50.8284,
    longitude: -0.1687,
    locationName: 'Hove, UK',
    timezone: 'Europe/London',
  };

  useEffect(() => {
    const cached = LocationService.getCachedLocation();
    if (cached) {
      setCurrentLocation(cached);
      setStatus('success');
      setIsGpsResolved(true);
    } else {
      const profile = loadProfileLocation();
      if (profile && profile.locationName !== 'Hove, UK') {
        setCurrentLocation(profile);
        setStatus('success');
        setIsGpsResolved(true);
      } else {
        setCurrentLocation(DEFAULT_FALLBACK_LOCATION);
        setStatus('success');
      }
    }

    const gpsTimer = setTimeout(() => {
      requestLocation();
    }, 500);

    const interval = setInterval(() => {
      requestLocation();
    }, 10 * 60 * 1000);

    return () => {
      clearTimeout(gpsTimer);
      clearInterval(interval);
    };
  }, []);

  const recordLocationChange = (location: LocationData, healthLevel?: "safe" | "moderate" | "problematic") => {
    const lastEntry = LocalStorageManager.getLastLocationEntry();
    
    if (lastEntry) {
      const distance = calculateDistance(
        lastEntry.latitude,
        lastEntry.longitude,
        location.latitude,
        location.longitude
      );
      
      if (distance < SIGNIFICANT_DISTANCE_KM) {
        return;
      }
      
      LocalStorageManager.updateLastLocationEntry({
        leftAt: new Date().toISOString(),
      });
    }
    
    const newEntry: LocationHistoryEntry = {
      id: nanoid(),
      locationName: location.locationName || `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`,
      latitude: location.latitude,
      longitude: location.longitude,
      arrivedAt: new Date().toISOString(),
      weatherSummary: healthLevel ? { healthLevel } : undefined,
    };
    
    LocalStorageManager.addLocationHistoryEntry(newEntry);
  };

  const requestLocation = async () => {
    setStatus('loading');
    setError(null);

    const result: LocationResult = await LocationService.getCurrentPosition();

    setStatus(result.status);
    setError(result.error);

    if (result.location) {
      setCurrentLocation(result.location);
      updateProfileLocation(result.location);
      recordLocationChange(result.location);
      setIsGpsResolved(true);
    }
  };

  const useProfileLocation = () => {
    const profile = loadProfileLocation();
    if (profile) {
      setCurrentLocation(profile);
      setStatus('success');
      setError(null);
    } else {
      setError('No location set in profile');
      setStatus('error');
    }
  };

  const updateProfileLocation = (location: LocationData) => {
    // First, create or update a custom location in the location manager
    const customLocations = LocalStorageManager.getCustomLocations();
    const existingIndex = customLocations.findIndex(l => l.id === 'gps-location');
    
    const locationRecord = {
      id: 'gps-location',
      name: location.locationName || `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`,
      latitude: location.latitude,
      longitude: location.longitude,
      isPreset: false,
    };

    if (existingIndex >= 0) {
      // Update existing location
      customLocations[existingIndex] = locationRecord;
      LocalStorageManager.setCustomLocations(customLocations);
    } else {
      // Add new location
      LocalStorageManager.addCustomLocation(locationRecord);
    }

    // Update the user profile to use this location
    const profile = LocalStorageManager.getUserProfile();
    if (profile) {
      LocalStorageManager.setUserProfile({
        ...profile,
        location: 'gps-location',
      });
    }

    // Update context state
    setProfileLocation(location);
    setCurrentLocation(location);
    setStatus('success');
    setError(null);
  };

  const updateCurrentWeather = (weather: WeatherSummary) => {
    const lastEntry = LocalStorageManager.getLastLocationEntry();
    if (lastEntry && !lastEntry.weatherSummary?.temperature) {
      LocalStorageManager.updateLastLocationEntry({
        weatherSummary: weather,
      });
    }
  };

  return (
    <LocationContext.Provider
      value={{
        status,
        currentLocation,
        profileLocation,
        error,
        isGpsResolved,
        requestLocation,
        useProfileLocation,
        updateProfileLocation,
        updateCurrentWeather,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
}
