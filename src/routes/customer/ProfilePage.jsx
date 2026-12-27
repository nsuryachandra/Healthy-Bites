import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin, Plus, Trash2, User } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageMeta } from '@/components/ui/PageMeta';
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
import { accountDeletionSchema, addressSchema, profileSchema } from '@/utils/validation';
import { toUserFriendlyError } from '@/lib/supabase';

export function ProfilePage() {
  const { user, profile, refreshProfile, updatePassword } = useAuth();
  const { preference, setTheme } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newPass, setNewPass] = useState('');

  const { data: addresses = [] } = useQuery({
    queryKey: ['my-addresses', user?.id],
    queryFn: () => fetchMyAddresses(user?.id),
    enabled: Boolean(user?.id),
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
    defaultValues: {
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
    },
  });

  const deletionForm = useForm({
    resolver: zodResolver(accountDeletionSchema),
    defaultValues: { confirmEmail: '', reason: '', acknowledged: false },
  });

  const profileMutation = useMutation({
    mutationFn: (values) => updateProfile(user.id, values),
    onSuccess: async () => {
      await refreshProfile();
      toast.success('Profile updated');
    },
    onError: (err) => toast.error('Update failed', toUserFriendlyError(err)),
  });

  const addressMutation = useMutation({
    mutationFn: (values) => saveAddress(user.id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-addresses', user?.id] });
      setAddrModalOpen(false);
      addressForm.reset();
      toast.success('Address saved');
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
          <Button size="sm" onClick={() => setAddrModalOpen(true)}>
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
                <div>
                  <p className="font-bold text-ink">
                    {addr.label} {addr.is_default && <span className="ml-1 text-[11px] text-forest dark:text-accent">(Default)</span>}
                  </p>
                  <p className="text-ink-secondary">{addr.recipient_name} · {addr.phone}</p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} — {addr.postal_code}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Delete address"
                  onClick={() => deleteAddrMutation.mutate(addr.id)}
                  className="rounded-full p-2 text-ink-muted hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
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

      <Modal open={addrModalOpen} onClose={() => setAddrModalOpen(false)} title="Add delivery address">
        <form onSubmit={addressForm.handleSubmit((v) => addressMutation.mutate(v))} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Label" required {...addressForm.register('label')} error={addressForm.formState.errors.label?.message} />
            <Input label="Recipient name" required {...addressForm.register('recipientName')} error={addressForm.formState.errors.recipientName?.message} />
          </div>
          <Input label="Phone" required {...addressForm.register('phone')} error={addressForm.formState.errors.phone?.message} />
          <Input label="Address line 1" required {...addressForm.register('line1')} error={addressForm.formState.errors.line1?.message} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Address line 2 (optional)" {...addressForm.register('line2')} />
            <Input label="Landmark (optional)" {...addressForm.register('landmark')} />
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
            <Button type="submit" loading={addressMutation.isPending}>Save address</Button>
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
