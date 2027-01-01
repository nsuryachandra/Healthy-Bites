import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { EmptyState } from '@/components/ui/EmptyState';
import { MapView } from '@/components/maps/MapView';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { supabase, isSupabaseConfigured, toUserFriendlyError } from '@/lib/supabase';
import {
  fetchMyRiderAssignments,
  fetchMyRiderProfile,
  pushRiderLocation,
  respondToAssignment,
  updateRiderAvailability,
  updateRiderDeliveryStage,
  verifyDeliveryOtp,
} from '@/services/riderService';
import { DELIVERY_STATUS_META } from '@/utils/constants';
import { formatDisplayDate } from '@/utils/dates';

export function RiderDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: rider } = useQuery({
    queryKey: ['my-rider-profile', user?.id],
    queryFn: () => fetchMyRiderProfile(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['my-rider-assignments', rider?.id],
    queryFn: () => fetchMyRiderAssignments(rider?.id),
    enabled: Boolean(rider?.id),
  });

  // Realtime listener for instant incoming delivery offers
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !rider?.id) return undefined;
    const channel = supabase
      .channel(`rider-assignments-${rider.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_assignments', filter: `rider_id=eq.${rider.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['my-rider-assignments', rider.id] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [rider?.id, queryClient]);

  const availMutation = useMutation({
    mutationFn: (next) => updateRiderAvailability(rider.id, next),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['my-rider-profile', user?.id] });
      toast.success(updated.is_available ? 'You are now available' : 'Marked offline');
    },
    onError: (err) => toast.error('Could not update availability', toUserFriendlyError(err)),
  });

  const respondMutation = useMutation({
    mutationFn: respondToAssignment,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['my-rider-assignments', rider?.id] });
      toast.success(vars.accept ? 'Delivery accepted' : 'Delivery declined');
    },
    onError: (err) => toast.error('Action failed', toUserFriendlyError(err)),
  });

  if (!rider) {
    return (
      <EmptyState
        icon={Bike}
        title="Rider profile not initialized yet"
        description="Ask your Healthy Bites admin to invite or activate your rider profile."
      />
    );
  }

  const offers = assignments.filter((a) => a.is_active && a.status === 'OFFERED');
  const active = assignments.filter(
    (a) => a.is_active && ['ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(a.status)
  );
  const completedCount = assignments.filter((a) => a.status === 'DELIVERED').length;

  return (
    <div className="space-y-6">
      <PageMeta title="Rider Dashboard" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[#00A859] uppercase">
            Rider Portal
          </p>
          <h1 className="font-display text-3xl font-extrabold text-ink">
            Hello, {rider.full_name}
          </h1>
          <p className="text-sm text-ink-secondary">
            {rider.vehicle_type}{rider.vehicle_number ? ` · ${rider.vehicle_number}` : ''}
          </p>
        </div>

        <Button
          variant={rider.is_available ? 'emerald' : 'secondary'}
          loading={availMutation.isPending}
          onClick={() => availMutation.mutate(!rider.is_available)}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full ${rider.is_available ? 'bg-[#00E07A]' : 'bg-ink-muted'}`}
          />
          {rider.is_available ? 'Available for dispatch' : 'Currently offline'}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold text-ink-muted">Incoming offers</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#FF551A]">{offers.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-ink-muted">Active deliveries</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">{active.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-ink-muted">Completed</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#00A859]">{completedCount}</p>
        </Card>
      </div>

      {/* Incoming Offers */}
      {offers.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-lg font-extrabold text-ink">Incoming delivery requests</h2>
          {offers.map((item) => {
            const del = item.deliveries;
            const sub = del?.subscriptions;
            const addr = sub?.addresses;
            return (
              <Card key={item.id} className="space-y-4 p-5 ring-2 ring-[#FF551A]/40">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Badge label="New Offer" tone="warning" icon="Clock" />
                    <h3 className="mt-2 font-display text-lg font-bold text-ink">
                      {sub?.subscription_items?.[0]?.product_name || 'Healthy Bites Delivery'}
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {formatDisplayDate(del?.scheduled_date)} · {sub?.delivery_window || 'Scheduled'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-ink-muted">
                    {addr?.city} · {addr?.postal_code}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    size="sm"
                    loading={respondMutation.isPending}
                    onClick={() => respondMutation.mutate({ assignmentId: item.id, accept: true })}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Accept delivery
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      respondMutation.mutate({
                        assignmentId: item.id,
                        accept: false,
                        reason: 'Declined by rider',
                      })
                    }
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Decline
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Active Deliveries */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-ink">Active deliveries</h2>
        {active.length === 0 ? (
          <Card className="p-6 text-sm text-ink-secondary">
            No active deliveries assigned right now. Stay online to receive new dispatch offers.
          </Card>
        ) : (
          active.map((item) => {
            const del = item.deliveries;
            const sub = del?.subscriptions;
            const addr = sub?.addresses;
            return (
              <Card key={item.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div>
                  <Badge {...(DELIVERY_STATUS_META[del?.status] || { label: del?.status })} />
                  <h3 className="mt-2 font-display text-lg font-bold text-ink">
                    {sub?.subscription_items?.[0]?.product_name} ({sub?.subscription_items?.[0]?.quantity_label})
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    <MapPin className="mr-1 inline h-3.5 w-3.5" />
                    {addr?.line1}, {addr?.city} — {addr?.postal_code}
                  </p>
                </div>
                <Link to={`/rider/deliveries/${del.id}`}>
                  <Button size="sm">Open delivery</Button>
                </Link>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

export function RiderDeliveryDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [otpInput, setOtpInput] = useState('');
  const [failNote, setFailNote] = useState('');
  const [sharingGps, setSharingGps] = useState(false);
  const [lastPos, setLastPos] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const watchIdRef = useRef(null);

  const { data: rider } = useQuery({
    queryKey: ['my-rider-profile', user?.id],
    queryFn: () => fetchMyRiderProfile(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['my-rider-assignments', rider?.id],
    queryFn: () => fetchMyRiderAssignments(rider?.id),
    enabled: Boolean(rider?.id),
  });

  const assignment = assignments.find((a) => a.deliveries?.id === id);
  const delivery = assignment?.deliveries;
  const sub = delivery?.subscriptions;
  const addr = sub?.addresses;
  const canShareLocation = ['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(delivery?.status);

  const stopSharing = () => {
    if (watchIdRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingGps(false);
  };

  useEffect(() => () => stopSharing(), []);

  const startSharing = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is unavailable in this browser.');
      return;
    }
    setGpsError('');
    setSharingGps(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLastPos({ lat, lng, at: new Date().toLocaleTimeString() });
        try {
          await pushRiderLocation({
            deliveryId: id,
            lat,
            lng,
            accuracyM: pos.coords.accuracy,
            heading: pos.coords.heading,
          });
        } catch (err) {
          setGpsError(toUserFriendlyError(err));
        }
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? 'Location permission denied. Keep tab open and allow location to share live position.'
            : 'Temporary GPS signal issue.'
        );
        stopSharing();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
    );
  };

  const stageMutation = useMutation({
    mutationFn: ({ status, note }) => updateRiderDeliveryStage({ deliveryId: id, status, note }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['my-rider-assignments', rider?.id] });
      toast.success('Status updated', `Delivery marked ${vars.status.replace(/_/g, ' ')}.`);
      if (vars.status === 'FAILED') stopSharing();
    },
    onError: (err) => toast.error('Update failed', toUserFriendlyError(err)),
  });

  const otpMutation = useMutation({
    mutationFn: () => verifyDeliveryOtp({ deliveryId: id, code: otpInput }),
    onSuccess: (res) => {
      if (res?.verified) {
        stopSharing();
        toast.success('OTP verified — delivery completed!');
        queryClient.invalidateQueries({ queryKey: ['my-rider-assignments', rider?.id] });
      } else {
        toast.error(
          res?.error || 'Incorrect OTP',
          `${res?.attempts_remaining ?? 0} attempt(s) remaining.`
        );
      }
    },
    onError: (err) => toast.error('OTP verification failed', toUserFriendlyError(err)),
  });

  if (!delivery) {
    return (
      <EmptyState
        title="Delivery not found"
        description="You can only view deliveries assigned to your rider account."
        action={<Link to="/rider"><Button>Back to dashboard</Button></Link>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageMeta title="Active Delivery" />
      <Link to="/rider" className="clay-btn-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to dashboard
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">
            {sub?.subscription_items?.[0]?.product_name}
          </h1>
          <p className="text-sm text-ink-secondary">
            {sub?.subscription_items?.[0]?.quantity_label} · {formatDisplayDate(delivery.scheduled_date)}
          </p>
        </div>
        <Badge {...(DELIVERY_STATUS_META[delivery.status] || { label: delivery.status })} />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="space-y-4 p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-ink">Drop-off details</h2>
          <div className="space-y-1 text-sm">
            <p className="font-bold text-ink">{addr?.recipient_name} ({addr?.label})</p>
            <p className="text-ink-secondary">
              {addr?.line1}{addr?.line2 ? `, ${addr.line2}` : ''}
              {addr?.landmark ? ` · Near ${addr.landmark}` : ''}
            </p>
            <p className="text-ink-secondary">{addr?.city} — {addr?.postal_code}</p>
            {addr?.phone && (
              <a href={`tel:${addr.phone}`} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#00A859]">
                <Phone className="h-4 w-4" />
                {addr.phone}
              </a>
            )}
          </div>

          {addr?.latitude != null && addr?.longitude != null && (
            <MapView
              heightClass="h-48"
              center={{ lat: Number(addr.latitude), lng: Number(addr.longitude) }}
              markers={[
                { id: 'cust', lat: Number(addr.latitude), lng: Number(addr.longitude), color: '#FF4066', label: 'C', popup: 'Customer drop-off' },
                ...(lastPos ? [{ id: 'rider', lat: lastPos.lat, lng: lastPos.lng, color: '#00A859', label: 'R', popup: 'Your current location' }] : []),
              ]}
            />
          )}

          {/* Foreground Live GPS Sharing Control */}
          {canShareLocation && (
            <div className="rounded-2xl bg-[#EFF7F2] p-4 space-y-2 dark:bg-[#0c2b1f]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-ink">Foreground Live Location</p>
                  <p className="text-[11px] text-ink-muted">
                    Browser tracking works while this page stays open. Stops automatically on completion.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={sharingGps ? 'danger' : 'emerald'}
                  onClick={sharingGps ? stopSharing : startSharing}
                >
                  <Navigation className="h-3.5 w-3.5" />
                  {sharingGps ? 'Stop' : 'Share GPS'}
                </Button>
              </div>
              {lastPos && (
                <p className="text-[11px] font-semibold text-[#00A859]">
                  Last sent: {lastPos.lat}, {lastPos.lng} at {lastPos.at}
                </p>
              )}
              {gpsError && (
                <p className="text-[11px] font-medium text-[#C81E49]">{gpsError}</p>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-5 lg:col-span-6">
          {/* Status progression */}
          {assignment?.is_active && (
            <Card className="space-y-3 p-6">
              <h2 className="font-display text-lg font-bold text-ink">Delivery actions</h2>
              <div className="flex flex-wrap gap-2.5">
                {delivery.status === 'ACCEPTED' && (
                  <Button
                    loading={stageMutation.isPending}
                    onClick={() => stageMutation.mutate({ status: 'PICKED_UP' })}
                  >
                    Confirm pickup
                  </Button>
                )}
                {delivery.status === 'PICKED_UP' && (
                  <Button
                    loading={stageMutation.isPending}
                    onClick={() => stageMutation.mutate({ status: 'OUT_FOR_DELIVERY' })}
                  >
                    Start delivery (Out for delivery)
                  </Button>
                )}
              </div>
            </Card>
          )}

          {/* OTP Verification (REQUIRED to mark Delivered) */}
          {delivery.status === 'OUT_FOR_DELIVERY' && (
            <Card className="space-y-4 p-6 ring-2 ring-[#00A859]/30">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#00A859]" />
                <h2 className="font-display text-lg font-bold text-ink">Verify Delivery OTP</h2>
              </div>
              <p className="text-xs text-ink-secondary">
                Ask the customer for their 6-digit delivery OTP shown in their portal. Delivery completes only after server verification.
              </p>
              <Input
                label="6-digit OTP"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter customer OTP"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button
                className="w-full"
                loading={otpMutation.isPending}
                disabled={otpInput.length !== 6}
                onClick={() => otpMutation.mutate()}
              >
                Verify OTP &amp; Complete Delivery
              </Button>
            </Card>
          )}

          {/* Mark Failed */}
          {assignment?.is_active && ['ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(delivery.status) && (
            <Card className="space-y-3 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-ink-muted uppercase">
                <ShieldAlert className="h-4 w-4 text-[#FF4066]" />
                Report issue
              </div>
              <Input
                placeholder="Reason (e.g., customer unreachable)"
                value={failNote}
                onChange={(e) => setFailNote(e.target.value)}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={failNote.trim().length < 4}
                onClick={() => stageMutation.mutate({ status: 'FAILED', note: failNote })}
              >
                Mark delivery failed
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export function RiderHistoryPage() {
  const { user } = useAuth();
  const { data: rider } = useQuery({
    queryKey: ['my-rider-profile', user?.id],
    queryFn: () => fetchMyRiderProfile(user?.id),
    enabled: Boolean(user?.id),
  });
  const { data: assignments = [] } = useQuery({
    queryKey: ['my-rider-assignments', rider?.id],
    queryFn: () => fetchMyRiderAssignments(rider?.id),
    enabled: Boolean(rider?.id),
  });

  const history = assignments.filter((a) => !a.is_active || a.status === 'DELIVERED');

  return (
    <div className="space-y-5">
      <PageMeta title="Rider Delivery History" />
      <h1 className="font-display text-3xl font-extrabold text-ink">Delivery history</h1>
      {history.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">
          No completed or closed deliveries yet.
        </Card>
      ) : (
        <div className="space-y-3">
          {history.map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="font-display font-bold text-ink">
                  {a.deliveries?.subscriptions?.subscription_items?.[0]?.product_name || 'Delivery'}
                </p>
                <p className="text-xs text-ink-secondary">
                  {formatDisplayDate(a.deliveries?.scheduled_date)}
                </p>
              </div>
              <Badge label={a.status} tone={a.status === 'DELIVERED' ? 'success' : 'neutral'} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function RiderProfilePage() {
  const { user, profile } = useAuth();
  const { data: rider } = useQuery({
    queryKey: ['my-rider-profile', user?.id],
    queryFn: () => fetchMyRiderProfile(user?.id),
    enabled: Boolean(user?.id),
  });

  return (
    <div className="space-y-5">
      <PageMeta title="Rider Profile" />
      <h1 className="font-display text-3xl font-extrabold text-ink">Rider profile</h1>
      <Card className="space-y-3 p-6 text-sm">
        <p><strong>Name:</strong> {rider?.full_name || profile?.full_name || '—'}</p>
        <p><strong>Email:</strong> {user?.email || '—'}</p>
        <p><strong>Phone:</strong> {rider?.phone || profile?.phone || '—'}</p>
        <p><strong>Vehicle:</strong> {rider?.vehicle_type || '—'} {rider?.vehicle_number || ''}</p>
        <p><strong>Assigned zone:</strong> {rider?.active_zone?.name || 'All configured zones'}</p>
        <p><strong>Account status:</strong> {rider?.is_active ? 'Active' : 'Inactive / pending setup'}</p>
      </Card>
    </div>
  );
}
