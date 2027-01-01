/**
 * Healthy Bites — Pure JS Mapping & Geo Provider Abstraction
 * Uses OpenStreetMap / Leaflet tiles and configurable geocoding/routing endpoints.
 *
 * IMPORTANT PRODUCTION POLICY NOTE:
 *   - Public Nominatim strictly enforces max 1 req/sec & forbids bulk autocomplete.
 *   - Public OSRM demo server has no SLA.
 *   - Override providers via VITE_TILE_URL, VITE_GEOCODER_URL, VITE_OSRM_URL in production.
 */

export const MAP_CONFIG = {
  // Centered on Hyderabad (configurable default view; NOT a serviceability claim)
  defaultCenter: { lat: 17.385044, lng: 78.486671 },
  defaultZoom: 12,
  tileUrl:
    import.meta.env.VITE_TILE_URL?.trim() ||
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    import.meta.env.VITE_TILE_ATTRIBUTION?.trim() ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  satelliteTileUrl:
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  satelliteAttribution: 'Tiles &copy; Esri',
  geocoderBaseUrl:
    import.meta.env.VITE_GEOCODER_URL?.trim() ||
    'https://nominatim.openstreetmap.org',
  osrmBaseUrl:
    import.meta.env.VITE_OSRM_URL?.trim() || '',
};

const geocodeCache = new Map();
let lastGeocodeAt = 0;

/**
 * Ray-casting point-in-polygon check supporting GeoJSON Polygon or ring array `[lng, lat][]`.
 */
export function pointInPolygon(lat, lng, polygonGeoJson) {
  if (lat == null || lng == null || !polygonGeoJson) return false;
  const ring =
    polygonGeoJson.type === 'Polygon'
      ? polygonGeoJson.coordinates?.[0]
      : Array.isArray(polygonGeoJson)
        ? polygonGeoJson
        : null;

  if (!Array.isArray(ring) || ring.length < 3) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = Number(ring[i][0]);
    const yi = Number(ring[i][1]);
    const xj = Number(ring[j][0]);
    const yj = Number(ring[j][1]);

    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Haversine great-circle distance in kilometers.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/**
 * Client-side mirror of PostgreSQL `check_delivery_serviceability` for instant UI previews
 * and unit testing. Server RPC ALWAYS remains authoritative during checkout!
 */
export function evaluateServiceZonesLocal({ lat = null, lng = null, postalCode = '', zones = [] }) {
  const active = zones.filter((z) => z.is_active);
  if (active.length === 0) {
    return {
      serviceable: false,
      zonesConfigured: false,
      reason: 'Delivery zones are awaiting owner configuration.',
    };
  }

  const ordered = [...active].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const pin = String(postalCode || '').trim();

  for (const zone of ordered) {
    if (zone.zone_type === 'PINCODE' && pin && (zone.pincodes || []).includes(pin)) {
      return {
        serviceable: true,
        zonesConfigured: true,
        zoneId: zone.id,
        zoneName: zone.name,
        deliveryFeePaise: zone.delivery_fee_paise || 0,
      };
    }

    if (
      zone.zone_type === 'RADIUS' &&
      lat != null &&
      lng != null &&
      zone.center_lat != null &&
      zone.center_lng != null &&
      zone.radius_km != null &&
      haversineKm(Number(lat), Number(lng), Number(zone.center_lat), Number(zone.center_lng)) <=
        Number(zone.radius_km)
    ) {
      return {
        serviceable: true,
        zonesConfigured: true,
        zoneId: zone.id,
        zoneName: zone.name,
        deliveryFeePaise: zone.delivery_fee_paise || 0,
      };
    }

    if (
      zone.zone_type === 'POLYGON' &&
      lat != null &&
      lng != null &&
      pointInPolygon(Number(lat), Number(lng), zone.polygon_geojson)
    ) {
      return {
        serviceable: true,
        zonesConfigured: true,
        zoneId: zone.id,
        zoneName: zone.name,
        deliveryFeePaise: zone.delivery_fee_paise || 0,
      };
    }
  }

  return {
    serviceable: false,
    zonesConfigured: true,
    reason: 'This location is outside our currently active delivery zones.',
  };
}

const PHOTON_BASE = 'https://photon.komoot.io';

function extractPhotonAddress(feature) {
  const props = feature?.properties || {};
  const coords = feature?.geometry?.coordinates || [];
  const buildingParts = [props.housenumber, props.name].filter(Boolean);
  const road = props.street || '';
  const uniqueBuilding = buildingParts.filter(
    (part, idx, arr) =>
      String(part).toLowerCase() !== String(road).toLowerCase() &&
      arr.findIndex((x) => String(x).toLowerCase() === String(part).toLowerCase()) === idx
  );
  const line1 = [...uniqueBuilding, road].filter(Boolean).join(', ');
  const line2 = props.district || props.locality || props.suburb || '';
  const city = props.city || props.county || props.state_district || '';
  const state = props.state || '';
  const postalCode = String(props.postcode || '').replace(/\D/g, '').slice(0, 6);
  const displayName = [line1, line2, city, state, postalCode, props.country]
    .filter(Boolean)
    .join(', ');

  return {
    displayName,
    building: uniqueBuilding.join(', '),
    line1: line1 || line2 || city,
    line2,
    city,
    state,
    postalCode,
    lat: coords.length >= 2 ? Number(Number(coords[1]).toFixed(6)) : null,
    lng: coords.length >= 2 ? Number(Number(coords[0]).toFixed(6)) : null,
  };
}

/**
 * Swiggy/Zomato-style free open-source place & building search (Photon / OpenStreetMap).
 * Zero API key required. Biased gently to the active map center (default Hyderabad).
 */
export async function searchPlaces(query, bias = MAP_CONFIG.defaultCenter) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];

  try {
    const url =
      `${PHOTON_BASE}/api/?q=${encodeURIComponent(q)}&limit=6&lang=en` +
      `&lat=${encodeURIComponent(bias?.lat ?? MAP_CONFIG.defaultCenter.lat)}` +
      `&lon=${encodeURIComponent(bias?.lng ?? MAP_CONFIG.defaultCenter.lng)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.features || [])
      .map((f, idx) => ({ id: `${f?.properties?.osm_id || idx}-${idx}`, ...extractPhotonAddress(f) }))
      .filter((item) => item.lat != null && item.lng != null);
  } catch {
    return [];
  }
}

/**
 * Multi-provider reverse geocoder:
 * 1) Nominatim (zoom=19, namedetails=1 for exact building/plot/apartment)
 * 2) Automatic fallback to Photon reverse if Nominatim rate-limits or fails.
 */
export async function reverseGeocode(lat, lng) {
  const key = `${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}`;
  if (geocodeCache.has(key)) return geocodeCache.get(key);

  const now = Date.now();
  const canHitNominatim = now - lastGeocodeAt >= 1100;
  if (canHitNominatim) {
    lastGeocodeAt = now;
    try {
      const url = `${MAP_CONFIG.geocoderBaseUrl}/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=19&addressdetails=1&namedetails=1`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address || {};
        const buildingParts = [
          addr.house_number,
          addr.house_name ||
            addr.building ||
            addr.apartment ||
            addr.residential ||
            addr.commercial ||
            addr.amenity ||
            addr.shop ||
            addr.office ||
            data?.name,
          addr.block,
        ]
          .map((s) => (s ? String(s).trim() : ''))
          .filter(Boolean);

        const road = String(addr.road || addr.pedestrian || addr.footway || '').trim();
        const uniqueBuilding = buildingParts.filter(
          (part, idx, arr) =>
            part.toLowerCase() !== road.toLowerCase() &&
            arr.findIndex((x) => x.toLowerCase() === part.toLowerCase()) === idx
        );

        const locality = addr.neighbourhood || addr.quarter || addr.suburb || addr.city_district || '';
        const result = {
          displayName: data?.display_name || '',
          building: uniqueBuilding.join(', '),
          line1: [...uniqueBuilding, road].filter(Boolean).join(', ') || locality || '',
          line2: locality,
          city: addr.city || addr.town || addr.village || addr.state_district || '',
          state: addr.state || '',
          postalCode: String(addr.postcode || '').replace(/\D/g, '').slice(0, 6),
        };
        geocodeCache.set(key, result);
        return result;
      }
    } catch {
      // Fall through to Photon reverse geocoder
    }
  }

  try {
    const pRes = await fetch(
      `${PHOTON_BASE}/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&lang=en`,
      { headers: { Accept: 'application/json' } }
    );
    if (!pRes.ok) return null;
    const pData = await pRes.json();
    const feat = pData?.features?.[0];
    if (!feat) return null;
    const result = extractPhotonAddress(feat);
    geocodeCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

function getBrowserPositionOnce(options) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: pos.coords.accuracy,
        }),
      reject,
      options
    );
  });
}

/**
 * Production Android + Web location engine:
 * - On Capacitor Android APK: uses native `@capacitor/geolocation` with runtime permission dialog.
 * - Uses 2-stage indoor-safe lock: sharp GPS first, then automatic Wi-Fi/cell fused fallback
 *   so users indoors never hit "Could not determine current location right now."
 */
export async function requestCurrentBrowserPosition() {
  const isCapacitor =
    typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());

  if (isCapacitor) {
    try {
      const { Geolocation } = await import('@capacitor/geolocation');
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        const req = await Geolocation.requestPermissions();
        if (req.location !== 'granted' && req.coarseLocation !== 'granted') {
          throw new Error('Location permission denied. Enable it in Settings or search your area above.');
        }
      }

      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 9000,
          maximumAge: 0,
        });
        return {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: pos.coords.accuracy,
        };
      } catch {
        // Indoor fallback: balanced Wi-Fi / cell fused location
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
        return {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: pos.coords.accuracy,
        };
      }
    } catch (err) {
      const msg = String(err?.message || '');
      if (/denied/i.test(msg)) throw err;
      throw new Error('Turn ON device Location (GPS) and tap Use my location again, or search your area above.');
    }
  }

  // Web browser 2-stage GPS -> Wi-Fi/cell fallback
  try {
    return await getBrowserPositionOnce({
      enableHighAccuracy: true,
      timeout: 9000,
      maximumAge: 0,
    });
  } catch (err) {
    if (err?.code === 1) {
      throw new Error('Location permission denied. Search your building/area above or pin on the map.');
    }
    try {
      return await getBrowserPositionOnce({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      });
    } catch {
      throw new Error('Turn ON device Location (GPS), or search your building/area above.');
    }
  }
}

/**
 * Optional routing helper (used only when VITE_OSRM_URL is explicitly configured;
 * never hits demo servers unexpectedly in production).
 */
export async function fetchRouteLine({ fromLat, fromLng, toLat, toLng }) {
  if (!MAP_CONFIG.osrmBaseUrl) return null;
  try {
    const url = `${MAP_CONFIG.osrmBaseUrl}/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) return null;
    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distanceMeters: route.distance,
      durationSeconds: route.duration,
    };
  } catch {
    return null;
  }
}
