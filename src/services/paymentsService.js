import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { validateEvidenceFile } from '@/utils/validation';

/**
 * Payment provider adapter interface for future automated gateway support
 * (e.g., Razorpay / Business UPI AutoPay) without refactoring checkout flows.
 */
export const ManualUpiPaymentProvider = {
  mode: 'MANUAL_UPI_OWNER_APPROVAL',
  requiresOwnerVerification: true,
  async submitEvidence({ paymentRecordId, userId, file }) {
    if (!file) return null;
    const validation = validateEvidenceFile(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeName = `${paymentRecordId}-${Date.now()}.${ext}`;
    const storagePath = `${userId}/${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from('payment-evidence')
      .upload(storagePath, file, {
        contentType: file.type,
        cacheControl: '0',
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data, error: metaError } = await supabase
      .from('payment_evidence')
      .insert({
        payment_record_id: paymentRecordId,
        storage_path: storagePath,
        mime_type: file.type,
        file_size_bytes: file.size,
      })
      .select()
      .single();

    if (metaError) throw metaError;
    return data;
  },
};

export async function fetchMyPayments(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];

  const { data, error } = await supabase
    .from('payment_records')
    .select(
      `
      *,
      subscriptions (
        id, status, start_date, end_date, subscription_items (product_name, quantity_label)
      ),
      payment_evidence (id, storage_path, mime_type, file_size_bytes, uploaded_at)
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Submits a customer's manual UPI transaction reference / UTR via trusted RPC.
 * Never activates the subscription! Sets status strictly to SUBMITTED.
 */
export async function submitManualPayment({ paymentRecordId, utrReference, payerNote, file, userId }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.rpc('submit_manual_payment', {
    p_payment_record_id: paymentRecordId,
    p_utr_reference: utrReference.trim(),
    p_payer_note: payerNote?.trim() || null,
  });

  if (error) throw error;

  let evidence = null;
  let evidenceError = null;
  if (file && userId) {
    try {
      evidence = await ManualUpiPaymentProvider.submitEvidence({
        paymentRecordId,
        userId,
        file,
      });
    } catch (err) {
      evidenceError = err;
    }
  }

  return { payment: data, evidence, evidenceError };
}

export async function attachPaymentEvidenceRetry({ paymentRecordId, userId, file }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  return ManualUpiPaymentProvider.submitEvidence({ paymentRecordId, userId, file });
}

export async function createMultiSubscriptionBatch({ items, addressId }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('create_multi_subscription_batch', {
    p_items: items.map((item) => ({
      product_id: item.productId,
      delivery_window: item.deliveryWindow || 'MORNING',
      delivery_window_label: item.deliveryWindowLabel || null,
      preferred_start_date: item.preferredStartDate || null,
    })),
    p_address_id: addressId,
  });
  if (error) throw error;
  return data;
}

export async function submitBatchPayment({ batchId, utrReference, payerNote, file, userId, firstPaymentId }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('submit_batch_payment', {
    p_batch_id: batchId,
    p_utr_reference: utrReference.trim(),
    p_payer_note: payerNote?.trim() || null,
  });
  if (error) throw error;

  let evidence = null;
  let evidenceError = null;
  if (file && userId && firstPaymentId) {
    try {
      evidence = await ManualUpiPaymentProvider.submitEvidence({
        paymentRecordId: firstPaymentId,
        userId,
        file,
      });
    } catch (err) {
      evidenceError = err;
    }
  }
  return { batch: data, evidence, evidenceError };
}

export async function approveBatchPaymentAdmin({ batchId, reviewNote = '' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('approve_batch_and_activate', {
    p_batch_id: batchId,
    p_review_note: reviewNote?.trim() || null,
  });
  if (error) throw error;
  return data;
}

/**
 * Creates a short-lived signed URL for viewing private payment evidence.
 * Storage RLS ensures only the uploading customer or authorized admin can read it.
 */
export async function getEvidenceSignedUrl(storagePath, expiresInSeconds = 180) {
  if (!supabase || !storagePath) return null;
  const { data, error } = await supabase.storage
    .from('payment-evidence')
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error) throw error;
  return data?.signedUrl || null;
}

/**
 * Admin-only transactional + idempotent payment approval RPC.
 * Approves payment, activates subscription, calculates 26-day dates, generates confirmed
 * schedule (only if delivery frequency is configured), creates customer notification,
 * and records admin audit log — all inside a single PostgreSQL transaction.
 */
export async function approvePaymentAdmin({ paymentRecordId, reviewNote = '', startDate = null }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('approve_payment_and_activate_subscription', {
    p_payment_record_id: paymentRecordId,
    p_review_note: reviewNote?.trim() || null,
    p_start_date: startDate || null,
  });
  if (error) throw error;
  return data;
}

export async function rejectPaymentAdmin({ paymentRecordId, reviewNote }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('reject_payment', {
    p_payment_record_id: paymentRecordId,
    p_review_note: reviewNote.trim(),
  });
  if (error) throw error;
  return data;
}
