import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigation } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageMeta } from '@/components/ui/PageMeta';
import { MapView } from '@/components/maps/MapView';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { fetchActiveRiderLocationsAdmin } from '@/services/riderService';
import { formatTimestamp } from '@/utils/dates';

export function AdminLiveMapPage() {
  const queryClient = useQueryClient();

  const { data: locations = [] } = useQuery({
    queryKey: ['admin-live-rider-locations'],
    queryFn: fetchActiveRiderLocationsAdmin,
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    const channel = supabase
      .channel('admin-live-locations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rider_locations' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-live-rider-locations'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const markers = locations.map((loc) => ({
    id: loc.delivery_id,
    lat: Number(loc.latitude),
    lng: Number(loc.longitude),
    color: '#00A859',
    label: 'R',
    popup: `${loc.riders?.full_name || 'Rider'} — ${loc.deliveries?.profiles?.full_name || 'Customer'} (${formatTimestamp(loc.updated_at)})`,
  }));

  return (
    <div className="space-y-6">
      <PageMeta title="Live Delivery Map" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Live delivery map</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Shows only riders actively sharing foreground GPS during a pickup or delivery.
        </p>
      </div>

      <Card className="p-4">
        <MapView heightClass="h-[460px]" markers={markers} />
      </Card>

      {locations.length === 0 ? (
        <Card className="p-6 text-center text-sm text-ink-secondary">
          <Navigation className="mx-auto h-7 w-7 text-ink-muted" />
          <p className="mt-2 font-semibold text-ink">No active rider location signals right now</p>
          <p className="mt-1">Markers appear automatically once riders start delivery and grant foreground GPS permission.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {locations.map((loc) => (
            <Card key={loc.delivery_id} className="space-y-1.5 p-5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display font-bold text-ink">{loc.riders?.full_name}</p>
                <Badge label={loc.deliveries?.status || 'ACTIVE'} tone="info" />
              </div>
              <p className="text-xs text-ink-secondary">
                Customer: {loc.deliveries?.profiles?.full_name || '—'} ·{' '}
                {loc.deliveries?.subscriptions?.subscription_items?.[0]?.product_name || 'Meal'}
              </p>
              <p className="text-[11px] text-ink-muted">
                Last update: {formatTimestamp(loc.updated_at)}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
