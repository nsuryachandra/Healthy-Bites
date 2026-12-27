import { z } from 'zod';

const phoneRegex = /^[+]?[0-9\s-]{10,15}$/;
const utrRegex = /^[A-Za-z0-9\-_]{6,40}$/;

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(72, 'Password must be 72 characters or fewer.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Include at least one special character.');

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
    email: z.string().trim().email('Enter a valid email address.').max(160),
    phone: z
      .string()
      .trim()
      .regex(phoneRegex, 'Enter a valid 10–15 digit phone number.'),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptedTerms: z.literal(true, {
      errorMap: () => ({
        message: 'You must accept the Terms & Conditions and Privacy Policy to register.',
      }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  phone: z.string().trim().regex(phoneRegex, 'Enter a valid phone number.'),
});

export const addressSchema = z.object({
  label: z.string().trim().min(2, 'Label is required (e.g., Home, Office).').max(40),
  recipientName: z.string().trim().min(2, 'Recipient name is required.').max(120),
  phone: z.string().trim().regex(phoneRegex, 'Enter a valid phone number.'),
  line1: z.string().trim().min(5, 'Enter street address or building details.').max(200),
  line2: z.string().trim().max(200).optional().or(z.literal('')),
  landmark: z.string().trim().max(120).optional().or(z.literal('')),
  city: z.string().trim().min(2, 'City is required.').max(80),
  state: z.string().trim().min(2, 'State is required.').max(80),
  postalCode: z.string().trim().regex(/^[0-9]{6}$/, 'Enter a valid 6-digit PIN code.'),
  isDefault: z.boolean().optional(),
});

export const paymentSubmissionSchema = z.object({
  utrReference: z
    .string()
    .trim()
    .min(6, 'Enter the UPI transaction reference / UTR number (minimum 6 characters).')
    .max(40, 'UTR reference looks too long.')
    .regex(utrRegex, 'Use only letters, numbers, hyphens, or underscores.'),
  payerNote: z.string().trim().max(250).optional().or(z.literal('')),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().optional().or(z.literal('')),
  subject: z.string().trim().min(3, 'Enter a short subject.').max(120),
  message: z.string().trim().min(10, 'Please share a bit more detail (at least 10 characters).').max(2000),
});

export const cancellationRequestSchema = z.object({
  reason: z.string().trim().min(5, 'Please share a brief reason for your request.').max(500),
});

export const accountDeletionSchema = z.object({
  confirmEmail: z.string().trim().email('Enter your account email to confirm.'),
  reason: z.string().trim().max(500).optional().or(z.literal('')),
  acknowledged: z.literal(true, {
    errorMap: () => ({
      message: 'Please acknowledge the account deletion impact before submitting.',
    }),
  }),
});

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required.').max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only.'),
  category: z.string().trim().min(2, 'Category is required.').max(40),
  quantity_label: z.string().trim().min(1, 'Quantity label is required.').max(40),
  price_rupees: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid rupee price.'),
  short_description: z.string().trim().min(10, 'Provide a brief, factual description.').max(600),
  is_available: z.boolean(),
  display_order: z.coerce.number().int().min(0).max(999),
});

export const adminAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title is required.').max(120),
  body: z.string().trim().min(5, 'Message body is required.').max(1000),
  target: z.enum(['ALL_CUSTOMERS', 'ACTIVE_SUBSCRIBERS', 'SPECIFIC_USER']),
  targetUserId: z.string().optional().or(z.literal('')),
});

/**
 * Validates allowed payment evidence file upload (client-side UX check;
 * backend storage bucket rules enforce MIME and size limits too).
 */
export const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateEvidenceFile(file) {
  if (!file) return { valid: true };
  if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
    return { valid: false, error: 'Upload a JPG, PNG, WebP image, or PDF receipt.' };
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    return { valid: false, error: 'File must be smaller than 5 MB.' };
  }
  return { valid: true };
}
