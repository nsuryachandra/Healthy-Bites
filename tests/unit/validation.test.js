import { describe, expect, it } from 'vitest';
import {
  addressSchema,
  paymentSubmissionSchema,
  registerSchema,
  validateEvidenceFile,
} from '@/utils/validation';
import { CANONICAL_PRODUCTS } from '@/utils/constants';
import { buildUpiIntentUrl } from '@/lib/native';

describe('Zod validation schemas', () => {
  it('validates registration form including strong password & terms acceptance', () => {
    const valid = registerSchema.safeParse({
      fullName: 'Aarav Rao',
      email: 'aarav@example.com',
      phone: '9876543210',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      acceptedTerms: true,
    });
    expect(valid.success).toBe(true);

    const weak = registerSchema.safeParse({
      fullName: 'Aarav Rao',
      email: 'aarav@example.com',
      phone: '9876543210',
      password: 'weak',
      confirmPassword: 'weak',
      acceptedTerms: false,
    });
    expect(weak.success).toBe(false);
  });

  it('validates UTR reference format', () => {
    expect(paymentSubmissionSchema.safeParse({ utrReference: '423189456012' }).success).toBe(true);
    expect(paymentSubmissionSchema.safeParse({ utrReference: '123' }).success).toBe(false);
    expect(paymentSubmissionSchema.safeParse({ utrReference: 'bad utr!@#' }).success).toBe(false);
  });

  it('validates Indian 6-digit PIN code in addresses', () => {
    expect(
      addressSchema.safeParse({
        label: 'Home',
        recipientName: 'Aarav Rao',
        phone: '9876543210',
        line1: '12 Green Avenue',
        city: 'Hyderabad',
        state: 'Telangana',
        postalCode: '500001',
      }).success
    ).toBe(true);
    expect(
      addressSchema.safeParse({
        label: 'Home',
        recipientName: 'Aarav Rao',
        phone: '9876543210',
        line1: '12 Green Avenue',
        city: 'Hyderabad',
        state: 'Telangana',
        postalCode: '5000',
      }).success
    ).toBe(false);
  });

  it('rejects unsafe evidence MIME types and oversized files', () => {
    expect(validateEvidenceFile({ type: 'image/png', size: 1024 }).valid).toBe(true);
    expect(validateEvidenceFile({ type: 'application/x-msdownload', size: 1024 }).valid).toBe(false);
    expect(validateEvidenceFile({ type: 'image/jpeg', size: 10 * 1024 * 1024 }).valid).toBe(false);
  });
});

describe('Canonical catalog & UPI deep link', () => {
  it('matches owner-specified fixed 26-day catalog prices exactly', () => {
    expect(CANONICAL_PRODUCTS).toHaveLength(4);
    expect(CANONICAL_PRODUCTS.map((p) => [p.name, p.quantity_label, p.price_paise])).toEqual([
      ['Medium Fruit Box', '390 g', 199900],
      ['Large Fruit Box', '550–600 g', 249900],
      ['Fresh Juice', '350 ml', 199900],
      ['Chicken Bowl', '200 g', 380000],
    ]);
  });

  it('builds standards-compliant UPI intent URL', () => {
    const url = buildUpiIntentUrl({
      upiId: 'owner@upi',
      payeeName: 'Healthy Bites',
      amountPaise: 199900,
      note: 'Medium Fruit Box 26-day',
      ref: 'HB123',
    });
    expect(url).toContain('upi://pay?');
    expect(url).toContain('pa=owner%40upi');
    expect(url).toContain('am=1999.00');
    expect(url).toContain('cu=INR');
  });
});
