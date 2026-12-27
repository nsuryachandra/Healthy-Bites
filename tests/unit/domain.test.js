import { describe, expect, it } from 'vitest';
import {
  formatINR,
  paiseToRupeeInput,
  rupeesToPaise,
  sumPaise,
} from '@/utils/money';
import {
  calculatePeriodEndDate,
  calculateSubscriptionProgress,
  computeScheduledDates,
} from '@/utils/dates';
import {
  canAccessAdmin,
  canModifySensitiveSettings,
  canTransitionPayment,
  canTransitionSubscription,
  isEmailVerified,
} from '@/utils/permissions';

describe('INR integer-paise money utilities', () => {
  it('formats canonical 26-day plan prices in Indian numbering', () => {
    expect(formatINR(199900)).toBe('₹1,999');
    expect(formatINR(249900)).toBe('₹2,499');
    expect(formatINR(380000)).toBe('₹3,800');
    expect(formatINR(199950)).toBe('₹1,999.50');
  });

  it('converts rupee strings accurately without float drift', () => {
    expect(rupeesToPaise('1999')).toBe(199900);
    expect(rupeesToPaise('₹2,499.50')).toBe(249950);
    expect(rupeesToPaise('19.99')).toBe(1999);
    expect(paiseToRupeeInput(249900)).toBe('2499');
    expect(() => rupeesToPaise('-10')).toThrow();
  });

  it('sums integer paise cleanly', () => {
    expect(sumPaise([199900, 249900, 199900, 380000])).toBe(1029700);
  });
});

describe('26-day subscription date calculations', () => {
  it('calculates inclusive 26-day period end date', () => {
    expect(calculatePeriodEndDate('2026-01-01', 26)).toBe('2026-01-26');
    expect(calculatePeriodEndDate('2026-02-01', 26)).toBe('2026-02-26');
  });

  it('computes elapsed/remaining progress accurately', () => {
    const progress = calculateSubscriptionProgress(
      '2026-01-01',
      '2026-01-26',
      'Asia/Kolkata',
      new Date('2026-01-13T10:00:00Z')
    );
    expect(progress.totalDays).toBe(26);
    expect(progress.elapsedDays).toBe(13);
    expect(progress.remainingDays).toBe(13);
    expect(progress.percent).toBe(50);
  });

  it('NEVER fabricates delivery dates when frequency is PENDING_CONFIRMATION', () => {
    expect(
      computeScheduledDates({
        startDateStr: '2026-01-01',
        serviceDays: 26,
        deliveryFrequency: 'PENDING_CONFIRMATION',
      })
    ).toEqual([]);
  });

  it('generates exact number of scheduled dates when owner configures frequency', () => {
    const dates = computeScheduledDates({
      startDateStr: '2026-01-05', // Monday
      serviceDays: 5,
      deliveryFrequency: 'MON_FRI',
    });
    expect(dates).toEqual([
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
      '2026-01-08',
      '2026-01-09',
    ]);
  });
});

describe('Payment, subscription, and role state transitions', () => {
  it('enforces valid manual UPI payment transitions', () => {
    expect(canTransitionPayment('AWAITING_PAYMENT', 'SUBMITTED')).toBe(true);
    expect(canTransitionPayment('AWAITING_PAYMENT', 'APPROVED')).toBe(false);
    expect(canTransitionPayment('SUBMITTED', 'APPROVED')).toBe(true);
    expect(canTransitionPayment('SUBMITTED', 'REJECTED')).toBe(true);
    expect(canTransitionPayment('APPROVED', 'REJECTED')).toBe(false);
    expect(canTransitionPayment('REJECTED', 'SUBMITTED')).toBe(true);
  });

  it('enforces subscription activation only from pending verification', () => {
    expect(canTransitionSubscription('PENDING_PAYMENT', 'ACTIVE')).toBe(false);
    expect(canTransitionSubscription('PENDING_VERIFICATION', 'ACTIVE')).toBe(true);
    expect(canTransitionSubscription('COMPLETED', 'ACTIVE')).toBe(false);
  });

  it('checks roles and email verification accurately', () => {
    expect(canAccessAdmin(['customer'])).toBe(false);
    expect(canAccessAdmin(['admin'])).toBe(true);
    expect(canAccessAdmin(['owner'])).toBe(true);
    expect(canModifySensitiveSettings(['admin'])).toBe(false);
    expect(canModifySensitiveSettings(['owner'])).toBe(true);
    expect(isEmailVerified(null)).toBe(false);
    expect(isEmailVerified({ email: 'a@b.com' })).toBe(false);
    expect(isEmailVerified({ email_confirmed_at: '2026-01-01T00:00:00Z' })).toBe(true);
  });
});
