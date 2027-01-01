import { supabase, isSupabaseConfigured } from '@/lib/supabase';

/**
 * Fetches live database-backed admin analytics via RPC (zero fabricated counts).
 */
export async function fetchAdminOverviewMetrics() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('get_admin_overview_metrics');
  if (error) throw error;
  return data;
}

export async function fetchAdminCustomers(search = '') {
  if (!isSupabaseConfigured || !supabase) return [];
  let query = supabase
    .from('profiles')
    .select(
      `
      *,
      user_roles (role),
      subscriptions (id, status, total_amount_paise),
      addresses (id, label, city, postal_code)
    `
    )
    .order('created_at', { ascending: false });

  if (search.trim()) {
    const q = search.trim();
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function toggleCustomerSuspension(userId, isSuspended) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('admin_set_user_suspension', {
    p_user_id: userId,
    p_is_suspended: isSuspended,
  });
  if (error) throw error;
  return data;
}

export async function fetchAdminSubscriptions(status = '') {
  if (!isSupabaseConfigured || !supabase) return [];
  let query = supabase
    .from('subscriptions')
    .select(
      `
      *,
      profiles:user_id (id, full_name, email, phone),
      subscription_items (product_name, quantity_label, unit_price_paise),
      payment_records (id, status, utr_reference, amount_paise, submitted_at),
      addresses (label, city, postal_code)
    `
    )
    .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchAdminPayments(status = '') {
  if (!isSupabaseConfigured || !supabase) return [];
  let query = supabase
    .from('payment_records')
    .select(
      `
      *,
      profiles:user_id (id, full_name, email, phone),
      subscriptions (
        id, status, start_date, end_date,
        subscription_items (product_name, quantity_label)
      ),
      payment_evidence (id, storage_path, mime_type, file_size_bytes, uploaded_at)
    `
    )
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchAdminCancellationRequests() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('cancellation_requests')
    .select(
      `
      *,
      profiles:user_id (full_name, email),
      subscriptions (id, status, subscription_items (product_name))
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function resolveCancellationRequest({ requestId, status, adminNote }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('resolve_cancellation_request', {
    p_request_id: requestId,
    p_status: status,
    p_admin_note: adminNote?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function sendAdminAnnouncement({ title, body, target, targetUserId }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('admin_send_notification', {
    p_title: title.trim(),
    p_body: body.trim(),
    p_target: target,
    p_target_user_id: target === 'SPECIFIC_USER' && targetUserId ? targetUserId : null,
  });
  if (error) throw error;
  return data;
}

export async function fetchAuditLogs(limit = 100) {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*, actor:actor_id (full_name, email)')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function fetchAdminInvitations() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('admin_invitations')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createAdminInvitation({ email, role = 'admin' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('create_admin_invitation', {
    p_email: email.trim().toLowerCase(),
    p_role: role,
  });
  if (error) throw error;
  return data;
}

export async function fetchSupportMessages() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('support_messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

export async function resolveSupportMessage(messageId, status = 'RESOLVED') {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('support_messages')
    .update({ status })
    .eq('id', messageId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function regenerateSubscriptionDeliveries(subscriptionId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('regenerate_subscription_deliveries', {
    p_subscription_id: subscriptionId,
  });
  if (error) throw error;
  return data;
}

/**
 * Exports permitted records to CSV safely (neutralizing spreadsheet formula injection).
 */
export function exportRecordsToCsv(filename, headers, rows) {
  const sanitize = (value) => {
    const str = String(value ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.map(sanitize).join(','),
    ...rows.map((row) => row.map(sanitize).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
