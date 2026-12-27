import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, Upload, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import {
  fetchAdminBusinessSettings,
  updateBusinessSettings,
  uploadUpiQrImage,
} from '@/services/settingsService';
import { createAdminInvitation, fetchAdminInvitations } from '@/services/adminService';
import { DEFAULT_BUSINESS_SETTINGS, DELIVERY_FREQUENCY_OPTIONS } from '@/utils/constants';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminSettingsPage() {
  const { isOwner } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: saved } = useQuery({
    queryKey: ['admin-business-settings'],
    queryFn: fetchAdminBusinessSettings,
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ['admin-invitations'],
    queryFn: fetchAdminInvitations,
    enabled: isOwner,
  });

  const [form, setForm] = useState(DEFAULT_BUSINESS_SETTINGS);
  const [inviteEmail, setInviteEmail] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);

  useEffect(() => {
    if (saved) setForm((prev) => ({ ...prev, ...saved }));
  }, [saved]);

  const saveMutation = useMutation({
    mutationFn: () => updateBusinessSettings(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-business-settings'] });
      queryClient.invalidateQueries({ queryKey: ['public-business-settings'] });
      toast.success('Business settings updated');
    },
    onError: (err) => toast.error('Could not save settings', toUserFriendlyError(err)),
  });

  const inviteMutation = useMutation({
    mutationFn: () => createAdminInvitation({ email: inviteEmail, role: 'admin' }),
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ['admin-invitations'] });
      setInviteEmail('');
      toast.success('Invitation created', `Share token securely with ${inv.email}.`);
    },
    onError: (err) => toast.error('Could not create invitation', toUserFriendlyError(err)),
  });

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    try {
      const { publicUrl } = await uploadUpiQrImage(file);
      setForm((prev) => ({ ...prev, upi_qr_url: publicUrl }));
      toast.success('UPI QR uploaded', 'Remember to click Save Settings.');
    } catch (err) {
      toast.error('Upload failed', toUserFriendlyError(err));
    } finally {
      setUploadingQr(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Business Settings" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Business settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Configure UPI payment instructions, delivery frequency, contact details, and announcements.
        </p>
      </div>

      {!isOwner && (
        <div className="flex items-start gap-3 rounded-2xl border border-border-strong bg-[var(--status-warning-bg)] p-4 text-sm text-[var(--status-warning-ink)]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Sensitive financial and security settings (UPI ID, QR code, delivery rules, admin
            invitations) are restricted to the <strong>Owner</strong> role by database RLS.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card variant="clay" className="p-6 space-y-5 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-ink">UPI &amp; operational configuration</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Owner UPI ID"
              disabled={!isOwner}
              value={form.upi_id}
              onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              placeholder="name@upi"
            />
            <Input
              label="UPI Payee Display Name"
              disabled={!isOwner}
              value={form.upi_display_name}
              onChange={(e) => setForm({ ...form, upi_display_name: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className={`inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface-tint px-4 py-2 text-xs font-semibold text-ink ${isOwner ? 'cursor-pointer' : 'opacity-50 pointer-events-none'}`}>
              <Upload className="h-4 w-4" />
              {uploadingQr ? 'Uploading QR...' : 'Upload UPI QR image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handleQrUpload} disabled={!isOwner} />
            </label>
            {form.upi_qr_url && (
              <img src={form.upi_qr_url} alt="Current UPI QR preview" className="h-14 w-14 rounded-xl border border-border bg-white object-contain p-1" />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Support email"
              type="email"
              disabled={!isOwner}
              value={form.support_email}
              onChange={(e) => setForm({ ...form, support_email: e.target.value })}
              placeholder="support@yourdomain.com"
            />
            <Input
              label="Support phone"
              disabled={!isOwner}
              value={form.support_phone}
              onChange={(e) => setForm({ ...form, support_phone: e.target.value })}
            />
          </div>

          <Input
            label="Service locations"
            disabled={!isOwner}
            value={form.service_locations}
            onChange={(e) => setForm({ ...form, service_locations: e.target.value })}
            placeholder="List confirmed delivery areas"
          />

          <Select
            label="Confirmed delivery frequency"
            disabled={!isOwner}
            value={form.delivery_frequency}
            onChange={(e) => setForm({ ...form, delivery_frequency: e.target.value })}
            hint="Leave as 'Awaiting owner confirmation' until finalized to avoid generating premature delivery dates."
          >
            {DELIVERY_FREQUENCY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </Select>

          <Textarea
            label="Public site announcement (optional)"
            rows={2}
            disabled={!isOwner}
            value={form.announcement_text}
            onChange={(e) => setForm({ ...form, announcement_text: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={Boolean(form.announcement_active)}
              onChange={(e) => setForm({ ...form, announcement_active: e.target.checked })}
              className="accent-[#234B37]"
            />
            Show announcement banner at top of public website
          </label>

          <Button disabled={!isOwner} loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            Save business settings
          </Button>
        </Card>

        {isOwner && (
          <Card variant="soft" className="h-fit p-6 space-y-4 lg:col-span-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <UserPlus className="h-5 w-5 text-forest dark:text-accent" />
              Invite admin (owner only)
            </h2>
            <p className="text-xs text-ink-secondary">
              Public registration never grants admin privileges. Create an expiring invitation here.
            </p>
            <Input
              label="Administrator email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@yourdomain.com"
            />
            <Button
              size="sm"
              loading={inviteMutation.isPending}
              disabled={!inviteEmail.includes('@')}
              onClick={() => inviteMutation.mutate()}
            >
              Generate invitation
            </Button>

            {invitations.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-xs font-bold text-ink-muted uppercase">Invitations</p>
                {invitations.map((inv) => (
                  <div key={inv.id} className="rounded-xl bg-surface p-3 text-xs">
                    <p className="font-semibold text-ink">{inv.email} ({inv.role})</p>
                    <p className="mt-1 text-ink-muted">
                      {inv.accepted_at ? 'Accepted' : `Pending · token: ${inv.invite_token.slice(0, 12)}…`}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
