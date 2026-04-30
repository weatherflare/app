export interface LocationData {
  latitude: number;
  longitude: number;
  locationName?: string;
  timezone?: string;
}

export type LocationStatus = 'idle' | 'loading' | 'success' | 'denied' | 'error';

export interface LocationResult {
  status: LocationStatus;
  location: LocationData | null;
  error: string | null;
}

export class LocationService {
  private static readonly CACHE_KEY = 'weatherflare_gps_location_cache';
  private static readonly CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

  static async getCurrentPosition(): Promise<LocationResult> {
    if (!navigator.geolocation) {
      return {
        status: 'error',
        location: null,
        error: 'GPS not supported by your browser',
      };
    }

    try {
      const position = await this.getGeolocationPosition();
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      const locationData: LocationData = {
        latitude,
        longitude,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };

      try {
        const locationName = await this.reverseGeocode(latitude, longitude);
        locationData.locationName = locationName;
      } catch (error) {
        console.warn('Reverse geocoding failed:', error);
        locationData.locationName = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      }

      this.cacheLocation(locationData);

      return {
        status: 'success',
        location: locationData,
        error: null,
      };
    } catch (error) {
      if (error instanceof GeolocationPositionError) {
        if (error.code === error.PERMISSION_DENIED) {
          return {
            status: 'denied',
            location: null,
            error: 'Location permission denied. Please enable location access in your browser settings.',
          };
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          return {
            status: 'error',
            location: null,
            error: 'Location unavailable. Please check your device GPS settings.',
          };
        } else if (error.code === error.TIMEOUT) {
          return {
            status: 'error',
            location: null,
            error: 'Location request timed out. Please try again.',
          };
        }
      }

      return {
        status: 'error',
        location: null,
        error: error instanceof Error ? error.message : 'Failed to get location',
      };
    }
  }

  private static getGeolocationPosition(): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false, // Faster initial detection
        timeout: 5000, // 5 seconds max (was 10)
        maximumAge: 60000, // Accept 1 minute old position for speed
      });
    });
  }

  private static async reverseGeocode(latitude: number, longitude: number): Promise<string> {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
      {
        headers: {
          'User-Agent': 'WeatherFlare/1.0',
        },
      }
    );

    if (!response.ok) {
      throw new Error('Reverse geocoding failed');
    }

    const data = await response.json();
    
    if (data.address) {
      const parts = [];
      if (data.address.city) parts.push(data.address.city);
      else if (data.address.town) parts.push(data.address.town);
      else if (data.address.village) parts.push(data.address.village);
      
      if (data.address.country) parts.push(data.address.country);
      
      return parts.join(', ') || data.display_name.split(',').slice(0, 2).join(',');
    }

    return data.display_name.split(',').slice(0, 2).join(',');
  }

  static getCachedLocation(): LocationData | null {
    try {
      const cached = localStorage.getItem(this.CACHE_KEY);
      if (!cached) return null;

      const { location, timestamp } = JSON.parse(cached);
      const age = Date.now() - timestamp;

      if (age > this.CACHE_DURATION_MS) {
        localStorage.removeItem(this.CACHE_KEY);
        return null;
      }

      return location;
    } catch {
      return null;
    }
  }

  static cacheLocation(location: LocationData): void {
    try {
      localStorage.setItem(
        this.CACHE_KEY,
        JSON.stringify({
          location,
          timestamp: Date.now(),
        })
      );
    } catch (error) {
      console.warn('Failed to cache location:', error);
    }
  }

  static clearCache(): void {
    try {
      localStorage.removeItem(this.CACHE_KEY);
    } catch (error) {
      console.warn('Failed to clear location cache:', error);
    }
  }
}
