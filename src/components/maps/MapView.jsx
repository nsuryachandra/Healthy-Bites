import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CONFIG } from '@/services/geoService';
import { cn } from '@/lib/cn';

function makeColoredDotIcon(color = '#FF551A', label = '') {
  return L.divIcon({
    className: 'hb-map-dot-icon',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 6px 14px rgba(6,44,30,0.28);color:#FFFFFF;font-family:Inter,sans-serif;font-size:11px;font-weight:800;">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/**
 * Reusable pure-JS OpenStreetMap / Leaflet wrapper (zero React 19 peer conflicts).
 * Supports:
 *   - Interactive pin picker (`onPickLocation`)
 *   - Multiple custom markers (`markers`: [{ id, lat, lng, color, label, popup }])
 *   - Radius circles (`circles`: [{ id, lat, lng, radiusMeters, color }])
 *   - Polygon overlays (`polygons`: [{ id, geojson, color, name }])
 */
export function MapView({
  center = MAP_CONFIG.defaultCenter,
  zoom = MAP_CONFIG.defaultZoom,
  heightClass = 'h-72',
  markers = [],
  circles = [],
  polygons = [],
  onPickLocation,
  className,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const pickHandlerRef = useRef(onPickLocation);
  pickHandlerRef.current = onPickLocation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer(MAP_CONFIG.tileUrl, {
      attribution: MAP_CONFIG.tileAttribution,
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (e) => {
      if (pickHandlerRef.current) {
        pickHandlerRef.current({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    });

    // Ensure proper layout inside modals or animated containers
    const timer = window.setTimeout(() => map.invalidateSize(), 200);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && center?.lat != null && center?.lng != null) {
      mapRef.current.setView([center.lat, center.lng], mapRef.current.getZoom());
    }
  }, [center?.lat, center?.lng]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    polygons.forEach((poly) => {
      if (!poly?.geojson) return;
      try {
        const layer = L.geoJSON(poly.geojson, {
          style: {
            color: poly.color || '#00A859',
            weight: 2,
            fillColor: poly.color || '#00A859',
            fillOpacity: 0.16,
          },
        });
        if (poly.name) layer.bindPopup(poly.name);
        layer.addTo(group);
      } catch {
        // Ignore malformed GeoJSON
      }
    });

    circles.forEach((c) => {
      if (c?.lat == null || c?.lng == null || !c?.radiusMeters) return;
      L.circle([c.lat, c.lng], {
        radius: c.radiusMeters,
        color: c.color || '#00A859',
        weight: 2,
        fillColor: c.color || '#00A859',
        fillOpacity: 0.14,
      }).addTo(group);
    });

    markers.forEach((m) => {
      if (m?.lat == null || m?.lng == null) return;
      const marker = L.marker([m.lat, m.lng], {
        icon: makeColoredDotIcon(m.color || '#FF551A', m.label || ''),
      });
      if (m.popup) {
        marker.bindPopup(String(m.popup));
      }
      marker.addTo(group);
    });
  }, [markers, circles, polygons]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative z-0 w-full overflow-hidden rounded-2xl border border-border bg-[#EFF7F2]',
        heightClass,
        className
      )}
    />
  );
}
