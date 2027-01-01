import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bike, KeyRound, MapPin, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageMeta } from '@/components/ui/PageMeta';
import { EmptyState } from '@/components/ui/EmptyState';
import { MapView } from '@/components/maps/MapView';
import { useToast } from '@/components/shared/ToastProvider';
import { supabase, isSupabaseConfigured, toUserFriendlyError } from '@/lib/supabase';
import { fetchDeliveryTracking, fetchMyDeliveryOtp } from '@/services/riderService';
import { DELIVERY_STATUS_META } from '@/utils/constants';
import { formatDisplayDate, formatTimestamp } from '@/utils/dates';

export function DeliveryTrackingPage() {
  const { id } = useParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [otpData, setOtpData] = useState(null);
  const [otpLoading, setOtpLoading] = useState(false);

  const { data: delivery, isLoading } = useQuery({
    queryKey: ['delivery-tracking', id],
    queryFn: () => fetchDeliveryTracking(id),
    enabled: Boolean(id),
  });

  // Realtime live updates for delivery status & rider location
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !id) return undefined;
    const channel = supabase
      .channel(`track-delivery-${id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rider_locations', filter: `delivery_id=eq.${id}` },
        () => queryClient.invalidateQueries({ queryKey: ['delivery-tracking', id] })
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'deliveries', filter: `id=eq.${id}` },
        () => queryClient.invalidateQueries({ queryKey: ['delivery-tracking', id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  const handleRevealOtp = async () => {
    setOtpLoading(true);
    try {
      const res = await fetchMyDeliveryOtp(id);
      setOtpData(res);
    } catch (err) {
      toast.error('Could not retrieve OTP', toUserFriendlyError(err));
    } finally {
      setOtpLoading(false);
    }
  };

  if (isLoading) {
    return <Card className="p-8 text-center text-sm text-ink-secondary">Loading delivery tracking...</Card>;
  }

  if (!delivery) {
    return (
      <EmptyState
        title="Delivery not found"
        description="You can only track deliveries belonging to your own account."
        action={<Link to="/app/deliveries"><Button>Back to deliveries</Button></Link>}
      />
    );
  }

  const sub = delivery.subscriptions;
  const addr = sub?.addresses;
  const activeAssignment = (delivery.delivery_assignments || []).find((a) => a.is_active);
  const riderLoc = Array.isArray(delivery.rider_locations)
    ? delivery.rider_locations[0]
    : delivery.rider_locations;
  const isStale =
    riderLoc?.updated_at && Date.now() - new Date(riderLoc.updated_at).getTime() > 2 * 60 * 1000;

  const markers = [];
  if (addr?.latitude != null && addr?.longitude != null) {
    markers.push({
      id: 'drop',
      lat: Number(addr.latitude),
      lng: Number(addr.longitude),
      color: '#FF4066',
      label: 'H',
      popup: 'Your delivery address',
    });
  }
  if (riderLoc?.latitude != null && riderLoc?.longitude != null) {
    markers.push({
      id: 'rider',
      lat: Number(riderLoc.latitude),
      lng: Number(riderLoc.longitude),
      color: '#00A859',
      label: 'R',
      popup: `Rider updated ${formatTimestamp(riderLoc.updated_at)}`,
    });
  }

  const center =
    riderLoc?.latitude != null
      ? { lat: Number(riderLoc.latitude), lng: Number(riderLoc.longitude) }
      : addr?.latitude != null
        ? { lat: Number(addr.latitude), lng: Number(addr.longitude) }
        : undefined;

  return (
    <div className="space-y-6">
      <PageMeta title="Track Delivery" />
      <Link to="/app/deliveries" className="clay-btn-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to deliveries
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">
            {sub?.subscription_items?.[0]?.product_name || 'Live Delivery'}
          </h1>
          <p className="text-sm text-ink-secondary">
            {formatDisplayDate(delivery.scheduled_date)} · {sub?.delivery_window || 'Scheduled window'}
          </p>
        </div>
        <Badge {...(DELIVERY_STATUS_META[delivery.status] || { label: delivery.status })} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-4 lg:col-span-7">
          <MapView heightClass="h-80" center={center} markers={markers} />
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#00A859]" />
              {riderLoc
                ? `Last updated: ${formatTimestamp(riderLoc.updated_at)}${isStale ? ' (signal may be paused)' : ''}`
                : 'Live rider location appears while the rider is actively sharing during delivery.'}
            </span>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          {/* Customer-Only Delivery OTP Card */}
          {!['DELIVERED', 'COMPLETED', 'CANCELLED'].includes(delivery.status) && (
            <Card className="space-y-3 p-6 ring-2 ring-[#FFC700]/60">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#FF551A]" />
                <h2 className="font-display text-lg font-bold text-ink">Your delivery OTP</h2>
              </div>
              <p className="text-xs text-ink-secondary">
                Share this single-use code with your rider only when handing over your meal.
              </p>
              {otpData?.available ? (
                <div className="rounded-2xl bg-[#EFF7F2] p-4 text-center dark:bg-[#0c2b1f]">
                  <p className="font-mono text-3xl font-extrabold tracking-[0.28em] text-[#062C1E] dark:text-[#FFC700]">
                    {otpData.otp_code}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    Expires {formatTimestamp(otpData.expires_at)}
                  </p>
                </div>
              ) : (
                <Button size="sm" loading={otpLoading} onClick={handleRevealOtp}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reveal delivery OTP
                </Button>
              )}
            </Card>
          )}

          {/* Assigned Rider Info */}
          <Card className="space-y-2 p-6 text-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <Bike className="h-5 w-5 text-[#00A859]" />
              Rider assignment
            </h2>
            {activeAssignment?.riders ? (
              <>
                <p className="font-bold text-ink">{activeAssignment.riders.full_name}</p>
                <p className="text-xs text-ink-secondary">
                  {activeAssignment.riders.vehicle_type}
                  {activeAssignment.riders.vehicle_number ? ` · ${activeAssignment.riders.vehicle_number}` : ''}
                </p>
              </>
            ) : (
              <p className="text-xs text-ink-secondary">Awaiting rider assignment.</p>
            )}
          </Card>

          {/* Status Timeline */}
          <Card className="space-y-3 p-6">
            <h2 className="font-display text-lg font-bold text-ink">Status timeline</h2>
            {(delivery.delivery_status_history || []).length === 0 ? (
              <p className="text-xs text-ink-secondary">No status transitions logged yet.</p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {delivery.delivery_status_history.map((h) => (
                  <li key={h.id} className="border-l-2 border-[#00A859] pl-3">
                    <p className="font-bold text-ink">{h.to_status.replace(/_/g, ' ')}</p>
                    <p className="text-ink-muted">{formatTimestamp(h.created_at)}{h.note ? ` · ${h.note}` : ''}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
