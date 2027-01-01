import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CONFIG } from '@/services/geoService';
import { cn } from '@/lib/cn';

function makeColoredDotIcon(color = '#FF551A', label = '') {
  return L.divIcon({
    className: 'hb-map-dot-icon',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 8px 18px rgba(6,44,30,0.34);color:#FFFFFF;font-family:Inter,sans-serif;font-size:11px;font-weight:800;">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

/**
 * Reusable pure-JS OpenStreetMap / Leaflet wrapper (zero React 19 peer conflicts).
 * Supports:
 *   - Interactive pin picker (`onPickLocation`) with draggable marker
 *   - Street / Satellite toggle (`allowLayerToggle`) for exact building/plot roof pinning
 *   - Multiple custom markers, radius circles, and GeoJSON polygon overlays
 */
export function MapView({
  center = MAP_CONFIG.defaultCenter,
  zoom = MAP_CONFIG.defaultZoom,
  heightClass = 'h-72',
  markers = [],
  circles = [],
  polygons = [],
  onPickLocation,
  allowLayerToggle = Boolean(onPickLocation),
  className,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layerGroupRef = useRef(null);
  const pickHandlerRef = useRef(onPickLocation);
  pickHandlerRef.current = onPickLocation;

  const [mapStyle, setMapStyle] = useState('street');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      maxZoom: 20,
      scrollWheelZoom: false,
    });

    const baseTile = L.tileLayer(MAP_CONFIG.tileUrl, {
      attribution: MAP_CONFIG.tileAttribution,
      maxZoom: 20,
      maxNativeZoom: 19,
    }).addTo(map);
    tileRef.current = baseTile;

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

    const timer = window.setTimeout(() => map.invalidateSize(), 200);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between Street (OSM) and Satellite (Esri World Imagery)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const url = mapStyle === 'satellite' ? MAP_CONFIG.satelliteTileUrl : MAP_CONFIG.tileUrl;
    const attr =
      mapStyle === 'satellite' ? MAP_CONFIG.satelliteAttribution : MAP_CONFIG.tileAttribution;
    tileRef.current = L.tileLayer(url, {
      attribution: attr,
      maxZoom: 20,
      maxNativeZoom: mapStyle === 'satellite' ? 18 : 19,
    }).addTo(map);
  }, [mapStyle]);

  useEffect(() => {
    if (mapRef.current && center?.lat != null && center?.lng != null) {
      const targetZoom = Math.max(mapRef.current.getZoom(), zoom);
      mapRef.current.setView([center.lat, center.lng], targetZoom);
    }
  }, [center?.lat, center?.lng, zoom]);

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
      const isDraggable = Boolean(m.draggable && pickHandlerRef.current);
      const marker = L.marker([m.lat, m.lng], {
        icon: makeColoredDotIcon(m.color || '#FF551A', m.label || ''),
        draggable: isDraggable,
      });
      if (isDraggable) {
        marker.on('dragend', () => {
          const p = marker.getLatLng();
          if (pickHandlerRef.current) {
            pickHandlerRef.current({
              lat: Number(p.lat.toFixed(6)),
              lng: Number(p.lng.toFixed(6)),
            });
          }
        });
      }
      if (m.popup) {
        marker.bindPopup(String(m.popup));
      }
      marker.addTo(group);
    });
  }, [markers, circles, polygons]);

  return (
    <div
      className={cn(
        'relative z-0 w-full overflow-hidden rounded-2xl border border-border bg-[#EFF7F2]',
        heightClass,
        className
      )}
    >
      <div ref={containerRef} className="h-full w-full" />
      {allowLayerToggle && (
        <div className="pointer-events-auto absolute top-2.5 right-2.5 z-[500] flex overflow-hidden rounded-full bg-white/95 p-0.5 text-[10.5px] font-bold shadow-md backdrop-blur-sm">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMapStyle('street');
            }}
            className={cn(
              'cursor-pointer rounded-full px-2.5 py-1 transition-colors',
              mapStyle === 'street' ? 'bg-[#062C1E] text-white' : 'text-[#3F5C50]'
            )}
          >
            Map
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMapStyle('satellite');
            }}
            className={cn(
              'cursor-pointer rounded-full px-2.5 py-1 transition-colors',
              mapStyle === 'satellite' ? 'bg-[#062C1E] text-white' : 'text-[#3F5C50]'
            )}
          >
            Satellite
          </button>
        </div>
      )}
    </div>
  );
}
