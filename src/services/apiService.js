/**
 * Healthy Bites — Optional Backend API Client (Render Web Service)
 * Uses VITE_API_URL when deployed as separate Render services, or falls back
 * to same-origin `/api` when SERVE_STATIC=true single-service mode is enabled.
 * NEVER sends or stores a service-role key on the client.
 */

import { supabase } from '@/lib/supabase';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');

export function getApiUrl(endpoint) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE}${path}`;
}

export async function checkApiHealth() {
  const res = await fetch(getApiUrl('/api/health'), { method: 'GET' });
  if (!res.ok) {
    throw new Error('Backend health check failed.');
  }
  return res.json();
}

/**
 * Dispatches a transactional email via the Render backend using the signed-in
 * admin/owner's Supabase Auth JWT. Backend re-verifies role server-side.
 */
export async function sendTransactionalEmail(payload) {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }
  const { data } = await supabase.auth.getSession();
  const accessToken = data?.session?.access_token;
  if (!accessToken) {
    throw new Error('Please sign in as an admin or owner to send emails.');
  }

  const res = await fetch(getApiUrl('/api/email/send'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || 'Could not dispatch email.');
  }
  return body;
}
