// Location and Geocoding Service for Saarthi
export interface LocationCoords {
  lat: number;
  lng: number;
}

export interface GeocodedLocation {
  lat: number;
  lng: number;
  formattedAddress: string;
  area: string;
  city: string;
  pincode: string;
  isAutoLocated: boolean;
}

export const DEFAULT_LOCATIONS: Record<string, GeocodedLocation> = {
  mumbai_dadar: {
    lat: 19.0178,
    lng: 72.8478,
    formattedAddress: 'Shivaji Park, Dadar West, Mumbai, Maharashtra 400028',
    area: 'Dadar West',
    city: 'Mumbai',
    pincode: '400028',
    isAutoLocated: false,
  },
  mumbai_bandra: {
    lat: 19.0596,
    lng: 72.8295,
    formattedAddress: 'Pali Hill, Bandra West, Mumbai, Maharashtra 400050',
    area: 'Bandra West',
    city: 'Mumbai',
    pincode: '400050',
    isAutoLocated: false,
  },
  mumbai_andheri: {
    lat: 19.1136,
    lng: 72.8697,
    formattedAddress: 'Chakala, Andheri East, Mumbai, Maharashtra 400093',
    area: 'Andheri East',
    city: 'Mumbai',
    pincode: '400093',
    isAutoLocated: false,
  },
  mumbai_powai: {
    lat: 19.1197,
    lng: 72.9051,
    formattedAddress: 'Hiranandani Gardens, Powai, Mumbai, Maharashtra 400076',
    area: 'Powai',
    city: 'Mumbai',
    pincode: '400076',
    isAutoLocated: false,
  },
  delhi_cp: {
    lat: 28.6315,
    lng: 77.2167,
    formattedAddress: 'Connaught Place, Central Delhi, New Delhi 110001',
    area: 'Connaught Place',
    city: 'New Delhi',
    pincode: '110001',
    isAutoLocated: false,
  },
  bengaluru_koramangala: {
    lat: 12.9352,
    lng: 77.6245,
    formattedAddress: '80 Feet Road, 4th Block, Koramangala, Bengaluru, Karnataka 560034',
    area: 'Koramangala 4th Block',
    city: 'Bengaluru',
    pincode: '560034',
    isAutoLocated: false,
  }
};

/**
 * Calculates distance between two coordinates in Kilometers (Haversine Formula)
 */
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return Math.round(d * 10) / 10;
}

/**
 * Real Geolocation auto-detection with high accuracy
 * Prioritizes exact device GPS coordinates and caches the last verified real location.
 */
export async function getLiveGPSLocation(): Promise<GeocodedLocation> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      // Check if user previously had an exact GPS saved
      const saved = getSavedRealLocation();
      if (saved) return resolve(saved);
      resolve({ ...DEFAULT_LOCATIONS.mumbai_dadar, isAutoLocated: false });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        try {
          const geocoded = await reverseGeocode(latitude, longitude);
          const exactLocation: GeocodedLocation = {
            ...geocoded,
            lat: latitude,
            lng: longitude,
            isAutoLocated: true
          };
          saveRealLocation(exactLocation);
          resolve(exactLocation);
        } catch {
          const fallbackExact: GeocodedLocation = {
            lat: latitude,
            lng: longitude,
            formattedAddress: `Exact GPS (${latitude.toFixed(5)}, ${longitude.toFixed(5)} • ±${Math.round(accuracy || 10)}m)`,
            area: `Exact GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
            city: 'Live Device GPS',
            pincode: '',
            isAutoLocated: true
          };
          saveRealLocation(fallbackExact);
          resolve(fallbackExact);
        }
      },
      (error) => {
        console.warn('GPS query returned error:', error.message);
        const saved = getSavedRealLocation();
        if (saved) {
          resolve(saved);
        } else {
          resolve({
            ...DEFAULT_LOCATIONS.mumbai_dadar,
            isAutoLocated: false
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0 // force fresh hardware GPS fix
      }
    );
  });
}

export function saveRealLocation(loc: GeocodedLocation) {
  try {
    localStorage.setItem('saarthi_exact_real_gps', JSON.stringify(loc));
  } catch {}
}

export function getSavedRealLocation(): GeocodedLocation | null {
  try {
    const raw = localStorage.getItem('saarthi_exact_real_gps');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        return parsed;
      }
    }
  } catch {}
  return null;
}

/**
 * Reverse geocodes coordinates to a clean address string
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodedLocation> {
  try {
    // Attempt using OpenStreetMap Nominatim reverse geocode (CORS-friendly public endpoint)
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
      headers: {
        'Accept-Language': 'en'
      }
    });
    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};
      const area = addr.suburb || addr.neighbourhood || addr.residential || addr.road || addr.village || 'Local Area';
      const city = addr.city || addr.town || addr.village || addr.state_district || addr.county || addr.state || 'Nearby Region';
      const pincode = addr.postcode || '';
      return {
        lat,
        lng,
        formattedAddress: data.display_name ? data.display_name.split(',').slice(0, 4).join(', ') : `${area}, ${city}`,
        area,
        city,
        pincode,
        isAutoLocated: false
      };
    }
  } catch (e) {
    console.warn('Reverse geocoding error:', e);
  }

  // Fallback heuristic based on coordinates
  const nearest = findNearestDefaultCity(lat, lng);
  return {
    lat,
    lng,
    formattedAddress: `${nearest.area}, ${nearest.city} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    area: nearest.area,
    city: nearest.city,
    pincode: nearest.pincode,
    isAutoLocated: false
  };
}

const PAN_INDIA_FALLBACK_HUBS: GeocodedLocation[] = [
  ...Object.values(DEFAULT_LOCATIONS),
  { lat: 17.4065, lng: 78.4772, formattedAddress: 'Banjara Hills, Hyderabad, Telangana 500034', area: 'Banjara Hills', city: 'Hyderabad', pincode: '500034', isAutoLocated: false },
  { lat: 13.0827, lng: 80.2707, formattedAddress: 'T. Nagar, Chennai, Tamil Nadu 600017', area: 'T. Nagar', city: 'Chennai', pincode: '600017', isAutoLocated: false },
  { lat: 22.5726, lng: 88.3639, formattedAddress: 'Park Street, Kolkata, West Bengal 700016', area: 'Park Street', city: 'Kolkata', pincode: '700016', isAutoLocated: false },
  { lat: 18.5204, lng: 73.8567, formattedAddress: 'Koregaon Park, Pune, Maharashtra 411001', area: 'Koregaon Park', city: 'Pune', pincode: '411001', isAutoLocated: false },
  { lat: 23.0225, lng: 72.5714, formattedAddress: 'Navrangpura, Ahmedabad, Gujarat 380009', area: 'Navrangpura', city: 'Ahmedabad', pincode: '380009', isAutoLocated: false },
  { lat: 26.9124, lng: 75.7873, formattedAddress: 'MI Road, Jaipur, Rajasthan 302001', area: 'MI Road', city: 'Jaipur', pincode: '302001', isAutoLocated: false },
  { lat: 26.8467, lng: 80.9462, formattedAddress: 'Hazratganj, Lucknow, Uttar Pradesh 226001', area: 'Hazratganj', city: 'Lucknow', pincode: '226001', isAutoLocated: false },
  { lat: 22.7196, lng: 75.8577, formattedAddress: 'Vijay Nagar, Indore, Madhya Pradesh 452010', area: 'Vijay Nagar', city: 'Indore', pincode: '452010', isAutoLocated: false },
  { lat: 30.7333, lng: 76.7794, formattedAddress: 'Sector 17, Chandigarh 160017', area: 'Sector 17', city: 'Chandigarh', pincode: '160017', isAutoLocated: false },
  { lat: 9.9312, lng: 76.2673, formattedAddress: 'MG Road, Ernakulam, Kochi, Kerala 682016', area: 'MG Road', city: 'Kochi', pincode: '682016', isAutoLocated: false },
  { lat: 21.1702, lng: 72.8311, formattedAddress: 'Adajan, Surat, Gujarat 395009', area: 'Adajan', city: 'Surat', pincode: '395009', isAutoLocated: false },
  { lat: 25.5941, lng: 85.1376, formattedAddress: 'Boring Road, Patna, Bihar 800001', area: 'Boring Road', city: 'Patna', pincode: '800001', isAutoLocated: false },
  { lat: 23.2599, lng: 77.4126, formattedAddress: 'Arera Colony, Bhopal, Madhya Pradesh 462016', area: 'Arera Colony', city: 'Bhopal', pincode: '462016', isAutoLocated: false }
];

function findNearestDefaultCity(lat: number, lng: number): GeocodedLocation {
  let closest = PAN_INDIA_FALLBACK_HUBS[0];
  let minDistance = Infinity;

  PAN_INDIA_FALLBACK_HUBS.forEach((loc) => {
    const dist = calculateDistanceKm(lat, lng, loc.lat, loc.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closest = loc;
    }
  });

  if (minDistance > 60) {
    return {
      lat,
      lng,
      formattedAddress: `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      area: 'Current GPS Area',
      city: 'Nearby Region',
      pincode: '',
      isAutoLocated: true
    };
  }

  return closest;
}
