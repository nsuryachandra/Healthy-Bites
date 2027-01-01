import {
  ALLOWED_PAYMENT_TRANSITIONS,
  ALLOWED_SUBSCRIPTION_TRANSITIONS,
  ROLES,
} from './constants.js';

/**
 * UI-level permission and state transition helpers.
 * SECURITY NOTE: Frontend checks NEVER replace Supabase Row Level Security
 * or PostgreSQL server-side authorization.
 */

export function isAdminRole(role) {
  return role === ROLES.ADMIN || role === ROLES.OWNER;
}

export function isOwnerRole(role) {
  return role === ROLES.OWNER;
}

export function isRiderRole(role) {
  return role === ROLES.RIDER;
}

export function canAccessAdmin(roles = []) {
  return roles.some((r) => isAdminRole(r));
}

export function canAccessRider(roles = []) {
  return roles.some((r) => isRiderRole(r) || isAdminRole(r));
}

export function canModifySensitiveSettings(roles = []) {
  return roles.some((r) => isOwnerRole(r));
}

export function canTransitionPayment(fromStatus, toStatus) {
  const allowed = ALLOWED_PAYMENT_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function canTransitionSubscription(fromStatus, toStatus) {
  const allowed = ALLOWED_SUBSCRIPTION_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

/**
 * Validates that a customer cannot purchase without a verified email address.
 */
export function isEmailVerified(user) {
  if (!user) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}
