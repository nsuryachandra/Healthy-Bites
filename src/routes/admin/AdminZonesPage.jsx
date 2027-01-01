import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageMeta } from '@/components/ui/PageMeta';
import { MapView } from '@/components/maps/MapView';
import { useToast } from '@/components/shared/ToastProvider';
import {
  deleteServiceZoneAdmin,
  fetchAllServiceZonesAdmin,
  upsertServiceZoneAdmin,
} from '@/services/zonesService';
import { MAP_CONFIG } from '@/services/geoService';
import { rupeesToPaise, paiseToRupeeInput, formatINR } from '@/utils/money';
import { toUserFriendlyError } from '@/lib/supabase';

const EMPTY_ZONE = {
  id: null,
  name: '',
  city: 'Hyderabad',
  zone_type: 'PINCODE',
  pincodesText: '',
  center_lat: String(MAP_CONFIG.defaultCenter.lat),
  center_lng: String(MAP_CONFIG.defaultCenter.lng),
  radius_km: '5',
  polygonText: '',
  delivery_fee_rupees: '0',
  is_active: true,
  priority: 0,
  notes: '',
};

export function AdminZonesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ZONE);

  const { data: zones = [] } = useQuery({
    queryKey: ['admin-service-zones'],
    queryFn: fetchAllServiceZonesAdmin,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      let polygonGeojson = null;
      if (form.zone_type === 'POLYGON' && form.polygonText.trim()) {
        polygonGeojson = JSON.parse(form.polygonText.trim());
      }
      const pincodes = form.pincodesText
        .split(',')
        .map((p) => p.trim())
        .filter((p) => /^[0-9]{6}$/.test(p));

      return upsertServiceZoneAdmin({
        id: form.id || undefined,
        name: form.name.trim(),
        city: form.city.trim() || 'Hyderabad',
        zone_type: form.zone_type,
        pincodes,
        center_lat: form.zone_type === 'RADIUS' ? Number(form.center_lat) : null,
        center_lng: form.zone_type === 'RADIUS' ? Number(form.center_lng) : null,
        radius_km: form.zone_type === 'RADIUS' ? Number(form.radius_km) : null,
        polygon_geojson: polygonGeojson,
        delivery_fee_paise: rupeesToPaise(form.delivery_fee_rupees || '0'),
        is_active: Boolean(form.is_active),
        priority: Number(form.priority) || 0,
        notes: form.notes.trim() || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-service-zones'] });
      setModalOpen(false);
      toast.success('Service zone saved');
    },
    onError: (err) => toast.error('Could not save zone', toUserFriendlyError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteServiceZoneAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-service-zones'] });
      toast.success('Service zone removed');
    },
    onError: (err) => toast.error('Delete failed', toUserFriendlyError(err)),
  });

  const circles = zones
    .filter((z) => z.is_active && z.zone_type === 'RADIUS' && z.center_lat && z.center_lng)
    .map((z) => ({
      id: z.id,
      lat: Number(z.center_lat),
      lng: Number(z.center_lng),
      radiusMeters: Number(z.radius_km || 1) * 1000,
      color: '#00A859',
    }));

  const polygons = zones
    .filter((z) => z.is_active && z.zone_type === 'POLYGON' && z.polygon_geojson)
    .map((z) => ({
      id: z.id,
      name: z.name,
      geojson: z.polygon_geojson,
      color: '#FF551A',
    }));

  const openEdit = (z) => {
    setForm({
      id: z.id,
      name: z.name,
      city: z.city || 'Hyderabad',
      zone_type: z.zone_type,
      pincodesText: (z.pincodes || []).join(', '),
      center_lat: z.center_lat != null ? String(z.center_lat) : String(MAP_CONFIG.defaultCenter.lat),
      center_lng: z.center_lng != null ? String(z.center_lng) : String(MAP_CONFIG.defaultCenter.lng),
      radius_km: z.radius_km != null ? String(z.radius_km) : '5',
      polygonText: z.polygon_geojson ? JSON.stringify(z.polygon_geojson, null, 2) : '',
      delivery_fee_rupees: paiseToRupeeInput(z.delivery_fee_paise || 0),
      is_active: Boolean(z.is_active),
      priority: z.priority || 0,
      notes: z.notes || '',
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Service Areas" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Delivery service areas</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Configure exact Hyderabad delivery coverage using PIN codes, radius, or GeoJSON polygons.
            Checkout is blocked for unserviceable locations when active zones exist.
          </p>
        </div>
        <Button onClick={() => { setForm(EMPTY_ZONE); setModalOpen(true); }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add service zone
        </Button>
      </div>

      <Card variant="clay" className="p-4">
        <MapView
          heightClass="h-80"
          circles={circles}
          polygons={polygons}
          markers={circles.map((c) => ({ id: c.id, lat: c.lat, lng: c.lng, color: '#00A859', label: 'Z' }))}
        />
        <p className="mt-2 text-[11px] text-ink-muted">
          Map powered by OpenStreetMap &amp; Leaflet. Configure dedicated tile/geocoding endpoints via env vars before high-volume traffic.
        </p>
      </Card>

      {zones.length === 0 ? (
        <Card variant="soft" className="p-8 text-center text-sm text-ink-secondary">
          <MapPin className="mx-auto h-8 w-8 text-ink-muted" />
          <p className="mt-2 font-semibold text-ink">No service zones configured yet</p>
          <p className="mt-1">Add your confirmed delivery PIN codes, radius, or polygon zones above.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {zones.map((z) => (
            <Card key={z.id} variant="clay" className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge label={z.is_active ? 'Active' : 'Disabled'} tone={z.is_active ? 'success' : 'neutral'} />
                    <span className="text-[11px] font-bold text-ink-muted uppercase">{z.zone_type}</span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold text-ink">{z.name}</h2>
                  <p className="text-xs text-ink-secondary">
                    {z.city} · Fee: {formatINR(z.delivery_fee_paise || 0)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Delete zone"
                  onClick={() => deleteMutation.mutate(z.id)}
                  className="rounded-full p-2 text-ink-muted hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {z.zone_type === 'PINCODE' && (
                <p className="text-xs text-ink-secondary">PINs: {(z.pincodes || []).join(', ') || 'None'}</p>
              )}
              {z.zone_type === 'RADIUS' && (
                <p className="text-xs text-ink-secondary">
                  Center: {z.center_lat}, {z.center_lng} · Radius: {z.radius_km} km
                </p>
              )}
              <Button size="sm" variant="outline" onClick={() => openEdit(z)}>Edit zone</Button>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit service zone' : 'Add service zone'} size="lg">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Zone name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Gachibowli / Madhapur" />
            <Select label="Coverage type" value={form.zone_type} onChange={(e) => setForm({ ...form, zone_type: e.target.value })}>
              <option value="PINCODE">PIN code list</option>
              <option value="RADIUS">Center + Radius (km)</option>
              <option value="POLYGON">GeoJSON Polygon</option>
            </Select>
          </div>

          {form.zone_type === 'PINCODE' && (
            <Textarea
              label="6-digit PIN codes (comma-separated)"
              rows={2}
              value={form.pincodesText}
              onChange={(e) => setForm({ ...form, pincodesText: e.target.value })}
              placeholder="500081, 500032, 500084"
            />
          )}

          {form.zone_type === 'RADIUS' && (
            <div className="space-y-3">
              <MapView
                heightClass="h-52"
                center={{ lat: Number(form.center_lat) || 17.385, lng: Number(form.center_lng) || 78.486 }}
                circles={[{ id: 'preview', lat: Number(form.center_lat), lng: Number(form.center_lng), radiusMeters: (Number(form.radius_km) || 1) * 1000 }]}
                markers={[{ id: 'pin', lat: Number(form.center_lat), lng: Number(form.center_lng), color: '#FF551A', label: 'C' }]}
                onPickLocation={({ lat, lng }) => setForm({ ...form, center_lat: String(lat), center_lng: String(lng) })}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <Input label="Center Lat" value={form.center_lat} onChange={(e) => setForm({ ...form, center_lat: e.target.value })} />
                <Input label="Center Lng" value={form.center_lng} onChange={(e) => setForm({ ...form, center_lng: e.target.value })} />
                <Input label="Radius (km)" type="number" step="0.5" min="0.5" value={form.radius_km} onChange={(e) => setForm({ ...form, radius_km: e.target.value })} />
              </div>
            </div>
          )}

          {form.zone_type === 'POLYGON' && (
            <Textarea
              label="GeoJSON Polygon"
              rows={4}
              value={form.polygonText}
              onChange={(e) => setForm({ ...form, polygonText: e.target.value })}
              placeholder='{"type":"Polygon","coordinates":[[[78.35,17.45],[78.42,17.45],[78.42,17.40],[78.35,17.40],[78.35,17.45]]]}'
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Delivery fee (INR ₹)" value={form.delivery_fee_rupees} onChange={(e) => setForm({ ...form, delivery_fee_rupees: e.target.value })} />
            <Input label="Priority" type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-[#00A859]" />
            Active for new subscription checkouts
          </label>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>Save zone</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
