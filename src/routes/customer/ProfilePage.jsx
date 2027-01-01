import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Crosshair,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { PageMeta } from '@/components/ui/PageMeta';
import { MapView } from '@/components/maps/MapView';
import { useToast } from '@/components/shared/ToastProvider';
import { useTheme } from '@/components/shared/ThemeProvider';
import { useAuth } from '@/features/auth/AuthContext';
import {
  deleteAddress,
  fetchMyAddresses,
  saveAddress,
  submitAccountDeletionRequest,
  updateProfile,
} from '@/services/profileService';
import {
  MAP_CONFIG,
  requestCurrentBrowserPosition,
  reverseGeocode,
  searchPlaces,
} from '@/services/geoService';
import { checkServiceability, fetchActiveServiceZones } from '@/services/zonesService';
import { accountDeletionSchema, addressSchema, profileSchema } from '@/utils/validation';
import { toUserFriendlyError } from '@/lib/supabase';

const DEFAULT_ADDR_FORM = {
  label: 'Home',
  recipientName: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  state: '',
  postalCode: '',
  isDefault: true,
};

export function ProfilePage() {
  const { user, profile, refreshProfile, updatePassword } = useAuth();
  const { preference, setTheme } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [pinCoords, setPinCoords] = useState(null);
  const [pinAccuracy, setPinAccuracy] = useState(null);
  const [geoPreview, setGeoPreview] = useState('');
  const [locating, setLocating] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [zoneCheck, setZoneCheck] = useState(null);
  const [checkingZone, setCheckingZone] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newPass, setNewPass] = useState('');

  const { data: addresses = [] } = useQuery({
    queryKey: ['my-addresses', user?.id],
    queryFn: () => fetchMyAddresses(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: activeZones = [] } = useQuery({
    queryKey: ['active-service-zones'],
    queryFn: fetchActiveServiceZones,
  });

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: '', phone: '' },
  });

  useEffect(() => {
    if (profile) {
      profileForm.reset({
        fullName: profile.full_name || '',
        phone: profile.phone || '',
      });
    }
  }, [profile, profileForm]);

  const addressForm = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: DEFAULT_ADDR_FORM,
  });

  const watchedPostalCode = addressForm.watch('postalCode');

  const deletionForm = useForm({
    resolver: zodResolver(accountDeletionSchema),
    defaultValues: { confirmEmail: '', reason: '', acknowledged: false },
  });

  useEffect(() => {
    if (!addrModalOpen || placeQuery.trim().length < 3) {
      setPlaceResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearchingPlaces(true);
    const timer = window.setTimeout(async () => {
      const results = await searchPlaces(placeQuery, pinCoords || MAP_CONFIG.defaultCenter);
      if (!cancelled) {
        setPlaceResults(results);
        setSearchingPlaces(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addrModalOpen, placeQuery]);

  useEffect(() => {
    if (!addrModalOpen) return undefined;
    const hasCoords = pinCoords?.lat != null && pinCoords?.lng != null;
    const hasPin = /^[0-9]{6}$/.test(String(watchedPostalCode || '').trim());
    if (!hasCoords && !hasPin) {
      setZoneCheck(null);
      return undefined;
    }

    let cancelled = false;
    setCheckingZone(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkServiceability({
          lat: hasCoords ? pinCoords.lat : null,
          lng: hasCoords ? pinCoords.lng : null,
          postalCode: watchedPostalCode,
        });
        if (!cancelled) setZoneCheck(res);
      } catch {
        if (!cancelled) setZoneCheck(null);
      } finally {
        if (!cancelled) setCheckingZone(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [addrModalOpen, pinCoords, watchedPostalCode]);

  const zonePolygons = useMemo(
    () =>
      activeZones
        .filter((z) => z.zone_type === 'POLYGON' && z.polygon_geojson)
        .map((z) => ({ id: z.id, geojson: z.polygon_geojson, name: z.name, color: '#00A859' })),
    [activeZones]
  );

  const zoneCircles = useMemo(
    () =>
      activeZones
        .filter((z) => z.zone_type === 'RADIUS' && z.center_lat != null && z.center_lng != null)
        .map((z) => ({
          id: z.id,
          lat: Number(z.center_lat),
          lng: Number(z.center_lng),
          radiusMeters: Number(z.radius_km || 0) * 1000,
          color: '#00A859',
        })),
    [activeZones]
  );

  const profileMutation = useMutation({
    mutationFn: (values) => updateProfile(user.id, values),
    onSuccess: async () => {
      await refreshProfile();
      toast.success('Profile updated');
    },
    onError: (err) => toast.error('Update failed', toUserFriendlyError(err)),
  });

  const addressMutation = useMutation({
    mutationFn: (values) =>
      saveAddress(
        user.id,
        {
          ...values,
          latitude: pinCoords?.lat ?? null,
          longitude: pinCoords?.lng ?? null,
          zoneId: zoneCheck?.zone_id || zoneCheck?.zoneId || null,
          isServiceable:
            typeof zoneCheck?.serviceable === 'boolean' ? zoneCheck.serviceable : null,
        },
        editingAddressId
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses', user?.id] });
      setAddrModalOpen(false);
      setEditingAddressId(null);
      setPinCoords(null);
      setZoneCheck(null);
      addressForm.reset(DEFAULT_ADDR_FORM);
      toast.success(editingAddressId ? 'Address updated' : 'Address saved');
    },
    onError: (err) => toast.error('Could not save address', toUserFriendlyError(err)),
  });

  const deleteAddrMutation = useMutation({
    mutationFn: deleteAddress,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses', user?.id] });
      toast.success('Address removed');
    },
  });

  const deletionMutation = useMutation({
    mutationFn: (values) => {
      if (values.confirmEmail.trim().toLowerCase() !== (user?.email || '').toLowerCase()) {
        throw new Error('Email does not match your signed-in account.');
      }
      return submitAccountDeletionRequest({ reason: values.reason });
    },
    onSuccess: () => {
      setDeleteOpen(false);
      toast.success('Deletion request submitted', 'Our team will verify identity and process your request.');
    },
    onError: (err) => toast.error('Request failed', toUserFriendlyError(err)),
  });

  const openNewAddress = () => {
    setEditingAddressId(null);
    setPinCoords(null);
    setPinAccuracy(null);
    setGeoPreview('');
    setPlaceQuery('');
    setPlaceResults([]);
    setZoneCheck(null);
    addressForm.reset({
      ...DEFAULT_ADDR_FORM,
      recipientName: profile?.full_name || '',
      phone: profile?.phone || '',
    });
    setAddrModalOpen(true);
  };

  const openEditAddress = (addr) => {
    setEditingAddressId(addr.id);
    setPinAccuracy(null);
    setGeoPreview('');
    setPinCoords(
      addr.latitude != null && addr.longitude != null
        ? { lat: Number(addr.latitude), lng: Number(addr.longitude) }
        : null
    );
    addressForm.reset({
      label: addr.label || 'Home',
      recipientName: addr.recipient_name || '',
      phone: addr.phone || '',
      line1: addr.line1 || '',
      line2: addr.line2 || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      postalCode: addr.postal_code || '',
      isDefault: Boolean(addr.is_default),
    });
    setAddrModalOpen(true);
  };

  const handlePickLocation = async (coords) => {
    setPinCoords(coords);
    if (coords.accuracy != null) {
      setPinAccuracy(Math.round(coords.accuracy));
    } else {
      setPinAccuracy(null);
    }
    const geo = await reverseGeocode(coords.lat, coords.lng);
    if (geo) {
      setGeoPreview(geo.displayName || '');
      if (geo.line1) addressForm.setValue('line1', geo.line1);
      if (geo.line2) addressForm.setValue('line2', geo.line2);
      if (geo.city) addressForm.setValue('city', geo.city);
      if (geo.state) addressForm.setValue('state', geo.state);
      if (/^[0-9]{6}$/.test(geo.postalCode || '')) {
        addressForm.setValue('postalCode', geo.postalCode);
      }
    }
  };

  const handleSelectPlace = (place) => {
    setPlaceQuery(place.building || place.line1 || '');
    setPlaceResults([]);
    setPinCoords({ lat: place.lat, lng: place.lng });
    setPinAccuracy(null);
    setGeoPreview(place.displayName || '');
    if (place.line1) addressForm.setValue('line1', place.line1);
    if (place.line2) addressForm.setValue('line2', place.line2);
    if (place.city) addressForm.setValue('city', place.city);
    if (place.state) addressForm.setValue('state', place.state);
    if (/^[0-9]{6}$/.test(place.postalCode || '')) {
      addressForm.setValue('postalCode', place.postalCode);
    }
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    try {
      const coords = await requestCurrentBrowserPosition();
      await handlePickLocation(coords);
      toast.success(
        'Location detected',
        coords.accuracy
          ? `Pin accuracy ~±${Math.round(coords.accuracy)} m. Drag the pin onto your exact building/gate in Satellite view if needed.`
          : 'Drag the pin onto your exact building/gate if needed.'
      );
    } catch (err) {
      toast.info('Manual address available', err.message);
    } finally {
      setLocating(false);
    }
  };

  const handlePasswordChange = async () => {
    if (newPass.length < 8) {
      toast.error('Password too short', 'Use at least 8 characters.');
      return;
    }
    try {
      await updatePassword(newPass);
      setNewPass('');
      toast.success('Password updated');
    } catch (err) {
      toast.error('Could not change password', toUserFriendlyError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Profile & Preferences" />
      <h1 className="font-display text-3xl font-extrabold text-ink">Profile &amp; settings</h1>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Basic Profile */}
        <Card variant="clay" className="p-6 lg:col-span-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <User className="h-5 w-5 text-forest dark:text-accent" />
            Account details
          </h2>
          <form onSubmit={profileForm.handleSubmit((v) => profileMutation.mutate(v))} className="mt-4 space-y-4">
            <Input label="Email address" value={user?.email || ''} disabled hint="Managed by verified auth." />
            <Input
              label="Full name"
              required
              error={profileForm.formState.errors.fullName?.message}
              {...profileForm.register('fullName')}
            />
            <Input
              label="Phone number"
              required
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
            <Button type="submit" loading={profileMutation.isPending}>
              Save profile
            </Button>
          </form>
        </Card>

        {/* Theme & Password */}
        <div className="space-y-6 lg:col-span-6">
          <Card variant="soft" className="p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-ink">Appearance</h2>
            <p className="text-xs text-ink-secondary">Light theme is default. Your preference persists across visits.</p>
            <div className="flex gap-2">
              {['light', 'dark', 'system'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    preference === mode
                      ? 'bg-brand text-brand-ink'
                      : 'border border-border-strong bg-surface text-ink-secondary hover:bg-surface-tint'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </Card>

          <Card variant="soft" className="p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-ink">Change password</h2>
            <Input
              label="New password"
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Minimum 8 characters"
            />
            <Button variant="outline" size="sm" onClick={handlePasswordChange}>
              Update password
            </Button>
          </Card>
        </div>
      </div>

      {/* Saved Addresses */}
      <Card variant="clay" className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <MapPin className="h-5 w-5 text-forest dark:text-accent" />
            Saved delivery addresses
          </h2>
          <Button size="sm" onClick={openNewAddress}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add address
          </Button>
        </div>

        {addresses.length === 0 ? (
          <p className="text-sm text-ink-secondary">No delivery addresses saved yet.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {addresses.map((addr) => (
              <div key={addr.id} className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface p-4 text-sm">
                <div className="space-y-1">
                  <p className="font-bold text-ink">
                    {addr.label}{' '}
                    {addr.is_default && (
                      <span className="ml-1 text-[11px] text-forest dark:text-accent">(Default)</span>
                    )}
                  </p>
                  <p className="text-ink-secondary">{addr.recipient_name} · {addr.phone}</p>
                  <p className="text-xs text-ink-secondary">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} — {addr.postal_code}
                  </p>
                  {addr.latitude != null && addr.longitude != null && (
                    <p className="text-[11px] font-mono text-ink-muted">
                      Pin: {Number(addr.latitude).toFixed(4)}, {Number(addr.longitude).toFixed(4)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="Edit address"
                    onClick={() => openEditAddress(addr)}
                    className="rounded-full p-2 text-ink-muted hover:bg-surface-tint hover:text-ink cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete address"
                    onClick={() => deleteAddrMutation.mutate(addr.id)}
                    className="rounded-full p-2 text-ink-muted hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Account Deletion */}
      <Card variant="flat" className="border-red-400/30 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Account deletion</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Submit a verified request to anonymize or delete your personal data. Legally required
              financial transaction records are retained as required by law.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            Request deletion
          </Button>
        </div>
      </Card>

      <Modal
        open={addrModalOpen}
        onClose={() => setAddrModalOpen(false)}
        title={editingAddressId ? 'Edit delivery address' : 'Add delivery address'}
        size="lg"
      >
        <form onSubmit={addressForm.handleSubmit((v) => addressMutation.mutate(v))} className="space-y-3">
          {/* Swiggy/Zomato-style Search + Satellite Pin Picker */}
          <div className="space-y-2.5 rounded-2xl border border-border bg-surface-tint/60 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                type="text"
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                placeholder="Search building, apartment, colony or landmark..."
                aria-label="Search building or area"
                className="clay-input h-10 w-full pr-3 pl-9 text-xs"
              />
              {searchingPlaces && (
                <span className="absolute top-1/2 right-3 -translate-y-1/2 text-[10px] text-ink-muted">
                  Searching…
                </span>
              )}
              {placeResults.length > 0 && (
                <ul className="absolute top-11 right-0 left-0 z-[1100] max-h-48 overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 shadow-xl">
                  {placeResults.map((place) => (
                    <li key={place.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectPlace(place)}
                        className="w-full cursor-pointer rounded-xl px-3 py-2 text-left text-xs hover:bg-surface-tint"
                      >
                        <p className="font-bold text-ink">{place.building || place.line1}</p>
                        <p className="truncate text-[11px] text-ink-muted">{place.displayName}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">
                Drag pin to your exact building / gate
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={locating}
                onClick={handleUseCurrentLocation}
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                Use my location
              </Button>
            </div>
            <MapView
              center={pinCoords || MAP_CONFIG.defaultCenter}
              zoom={pinCoords ? 18 : 12}
              heightClass="h-56"
              polygons={zonePolygons}
              circles={zoneCircles}
              allowLayerToggle
              markers={
                pinCoords
                  ? [{ id: 'pin', lat: pinCoords.lat, lng: pinCoords.lng, color: '#FF551A', label: 'P', draggable: true }]
                  : []
              }
              onPickLocation={handlePickLocation}
            />
            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-ink-muted">
                  {pinCoords
                    ? `Pin: ${pinCoords.lat.toFixed(5)}, ${pinCoords.lng.toFixed(5)}${pinAccuracy ? ` (±${pinAccuracy} m)` : ''}`
                    : 'Switch to Satellite & drag the pin right onto your building/plot.'}
                </span>
                {checkingZone ? (
                  <span className="text-ink-muted">Checking serviceability...</span>
                ) : zoneCheck ? (
                  zoneCheck.serviceable ? (
                    <Badge
                      tone="success"
                      icon={CheckCircle2}
                      label={`Serviceable${zoneCheck.zone_name || zoneCheck.zoneName ? ` · ${zoneCheck.zone_name || zoneCheck.zoneName}` : ''}`}
                    />
                  ) : (
                    <p
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
                        zoneCheck.zonesConfigured === false || zoneCheck.zones_configured === false
                          ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                          : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                      }`}
                    >
                      {zoneCheck.reason || 'Outside active delivery zone'}
                    </p>
                  )
                ) : null}
              </div>
              {geoPreview && (
                <p className="rounded-xl bg-white/80 px-2.5 py-1.5 text-[11px] leading-snug text-ink-secondary dark:bg-[#0c2d20]">
                  {geoPreview}
                </p>
              )}
              <p className="text-[11px] text-ink-muted">
                Tip: Maps detect the road/building block. Add your exact flat, plot, or gate number below for pinpoint doorstep delivery.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Label" required {...addressForm.register('label')} error={addressForm.formState.errors.label?.message} />
            <Input label="Recipient name" required {...addressForm.register('recipientName')} error={addressForm.formState.errors.recipientName?.message} />
          </div>
          <Input label="Phone" required {...addressForm.register('phone')} error={addressForm.formState.errors.phone?.message} />
          <Input
            label="Flat / Plot / Building No. & Street"
            required
            placeholder="e.g., Flat 302, Plot 45, Sri Sai Residency, Road No. 12"
            {...addressForm.register('line1')}
            error={addressForm.formState.errors.line1?.message}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Area / Colony (optional)" {...addressForm.register('line2')} />
            <Input label="Landmark / Gate (optional)" {...addressForm.register('landmark')} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="City" required {...addressForm.register('city')} error={addressForm.formState.errors.city?.message} />
            <Input label="State" required {...addressForm.register('state')} error={addressForm.formState.errors.state?.message} />
            <Input label="PIN Code" required {...addressForm.register('postalCode')} error={addressForm.formState.errors.postalCode?.message} />
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-secondary">
            <input type="checkbox" className="accent-[#234B37]" {...addressForm.register('isDefault')} />
            Set as default delivery address
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddrModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={addressMutation.isPending}>
              {editingAddressId ? 'Update address' : 'Save address'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Confirm account deletion request">
        <form onSubmit={deletionForm.handleSubmit((v) => deletionMutation.mutate(v))} className="space-y-4">
          <Input
            label={`Type your email (${user?.email || ''}) to confirm`}
            type="email"
            required
            {...deletionForm.register('confirmEmail')}
            error={deletionForm.formState.errors.confirmEmail?.message}
          />
          <Textarea label="Reason (optional)" {...deletionForm.register('reason')} />
          <label className="flex items-start gap-2 text-xs text-ink-secondary">
            <input type="checkbox" className="mt-0.5 accent-[#234B37]" {...deletionForm.register('acknowledged')} />
            <span>I understand my sessions and device tokens will be revoked and personal data removed after identity verification.</span>
          </label>
          {deletionForm.formState.errors.acknowledged && (
            <p className="text-xs text-red-700 dark:text-red-300">
              {deletionForm.formState.errors.acknowledged.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={deletionMutation.isPending}>
              Submit deletion request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
