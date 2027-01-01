/**
 * Healthy Bites — Canonical Application Constants
 * Developed & published by AiRus Solutions.
 *
 * IMPORTANT: Never invent delivery frequency, service locations, ingredients,
 * calorie counts, testimonials, certifications, or health claims here.
 */

export const BRAND = {
  name: 'Healthy Bites',
  wordmark: 'HEALTHY BITES',
  publisher: 'AiRus Solutions',
  tagline: 'Thoughtful 26-day healthy food subscriptions.',
  servicePeriodDays: 26,
  currency: 'INR',
  defaultTimezone: 'Asia/Kolkata',
  appId: 'com.airussolutions.healthybites',
};

/**
 * Fixed initial 26-day subscription catalogue specified by the owner.
 * Stored in the PostgreSQL `products` table (integer paise).
 * Used as the canonical public display reference before Supabase is linked;
 * live database records always take precedence when Supabase is configured.
 */
export const CANONICAL_PRODUCTS = [
  {
    slug: 'medium-fruit-box',
    name: 'Medium Fruit Box',
    quantity_label: '390 g',
    price_paise: 199900,
    service_period_days: 26,
    category: 'Fruit Box',
    short_description:
      'Crisp, balanced 390 g seasonal fruit boxes—curated fresh across your 26-day cycle.',
    image_key: 'medium-fruit-box',
    is_available: true,
    display_order: 1,
  },
  {
    slug: 'large-fruit-box',
    name: 'Large Fruit Box',
    quantity_label: '550–600 g',
    price_paise: 249900,
    service_period_days: 26,
    category: 'Fruit Box',
    short_description:
      'Generous 550–600 g fruit boxes built for fuller mornings across your 26-day cycle.',
    image_key: 'large-fruit-box',
    is_available: true,
    display_order: 2,
  },
  {
    slug: 'fresh-juice',
    name: 'Fresh Juice',
    quantity_label: '350 ml',
    price_paise: 199900,
    service_period_days: 26,
    category: 'Beverage',
    short_description:
      'Cold-pressed morning juices rotated fresh across your 26-day cycle.',
    image_key: 'fresh-juice',
    is_available: true,
    display_order: 3,
  },
  {
    slug: 'chicken-bowl',
    name: 'Chicken Bowl',
    quantity_label: '200 g',
    price_paise: 380000,
    service_period_days: 26,
    category: 'Protein Bowl',
    short_description:
      'Chef-seasoned 200 g chicken bowls freshly prepped for 26 straight days.',
    image_key: 'chicken-bowl',
    is_available: true,
    display_order: 4,
  },
];

export const PAYMENT_STATUS = {
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

export const PAYMENT_STATUS_META = {
  AWAITING_PAYMENT: { label: 'Awaiting payment', tone: 'warning', icon: 'Clock' },
  SUBMITTED: { label: 'Pending verification', tone: 'info', icon: 'Hourglass' },
  UNDER_REVIEW: { label: 'Under review', tone: 'info', icon: 'SearchCheck' },
  APPROVED: { label: 'Approved', tone: 'success', icon: 'CheckCircle2' },
  REJECTED: { label: 'Rejected', tone: 'danger', icon: 'XCircle' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: 'Ban' },
};

export const ALLOWED_PAYMENT_TRANSITIONS = {
  AWAITING_PAYMENT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: [],
  REJECTED: ['SUBMITTED', 'CANCELLED'],
  CANCELLED: [],
};

export const SUBSCRIPTION_STATUS = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PENDING_VERIFICATION: 'PENDING_VERIFICATION',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  PAUSED: 'PAUSED',
};

export const SUBSCRIPTION_STATUS_META = {
  PENDING_PAYMENT: { label: 'Payment required', tone: 'warning', icon: 'Clock' },
  PENDING_VERIFICATION: { label: 'Awaiting owner approval', tone: 'info', icon: 'Hourglass' },
  ACTIVE: { label: 'Active', tone: 'success', icon: 'CheckCircle2' },
  COMPLETED: { label: 'Completed', tone: 'neutral', icon: 'Flag' },
  REJECTED: { label: 'Payment rejected', tone: 'danger', icon: 'XCircle' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: 'Ban' },
  PAUSED: { label: 'Paused', tone: 'warning', icon: 'PauseCircle' },
};

export const ALLOWED_SUBSCRIPTION_TRANSITIONS = {
  PENDING_PAYMENT: ['PENDING_VERIFICATION', 'CANCELLED'],
  PENDING_VERIFICATION: ['ACTIVE', 'REJECTED', 'CANCELLED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['ACTIVE', 'CANCELLED'],
  COMPLETED: [],
  REJECTED: ['PENDING_VERIFICATION', 'CANCELLED'],
  CANCELLED: [],
};

export const DELIVERY_STATUS = {
  SCHEDULED: 'SCHEDULED',
  PREPARING: 'PREPARING',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  AVAILABLE_FOR_ASSIGNMENT: 'AVAILABLE_FOR_ASSIGNMENT',
  ASSIGNED: 'ASSIGNED',
  ACCEPTED: 'ACCEPTED',
  PICKED_UP: 'PICKED_UP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  RESCHEDULED: 'RESCHEDULED',
  CANCELLED: 'CANCELLED',
};

export const DELIVERY_STATUS_META = {
  SCHEDULED: { label: 'Scheduled', tone: 'info', icon: 'CalendarCheck' },
  PREPARING: { label: 'Preparing', tone: 'info', icon: 'Clock' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', tone: 'warning', icon: 'Clock' },
  AVAILABLE_FOR_ASSIGNMENT: { label: 'Needs rider', tone: 'warning', icon: 'AlertTriangle' },
  ASSIGNED: { label: 'Rider assigned', tone: 'info', icon: 'CalendarCheck' },
  ACCEPTED: { label: 'Rider accepted', tone: 'info', icon: 'CheckCircle2' },
  PICKED_UP: { label: 'Picked up', tone: 'info', icon: 'CheckCircle2' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', tone: 'warning', icon: 'CalendarClock' },
  DELIVERED: { label: 'Delivered', tone: 'success', icon: 'CheckCircle2' },
  PENDING: { label: 'Pending', tone: 'warning', icon: 'Clock' },
  COMPLETED: { label: 'Delivered', tone: 'success', icon: 'CheckCircle2' },
  FAILED: { label: 'Missed / Failed', tone: 'danger', icon: 'AlertTriangle' },
  RESCHEDULED: { label: 'Rescheduled', tone: 'warning', icon: 'CalendarClock' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: 'Ban' },
};

export const DELIVERY_WINDOWS = [
  { value: 'MORNING', label: 'Morning', hint: 'Configurable in Business Settings' },
  { value: 'AFTERNOON', label: 'Afternoon', hint: 'Configurable in Business Settings' },
  { value: 'EVENING', label: 'Evening', hint: 'Configurable in Business Settings' },
];

export const ROLES = {
  CUSTOMER: 'customer',
  RIDER: 'rider',
  ADMIN: 'admin',
  OWNER: 'owner',
};

/**
 * Default placeholder business settings until configured by the owner in Admin Settings.
 * Notice zero fabricated contact details, UPI IDs, or service locations.
 */
export const DEFAULT_BUSINESS_SETTINGS = {
  business_name: 'Healthy Bites',
  publisher_name: 'AiRus Solutions',
  upi_id: '',
  upi_display_name: 'Healthy Bites',
  upi_qr_url: '',
  support_email: '',
  support_phone: '',
  service_locations: '',
  delivery_frequency: 'PENDING_CONFIRMATION',
  delivery_days: [],
  service_start_rule: 'NEXT_DAY_AFTER_APPROVAL',
  pause_skip_enabled: false,
  announcement_text: '',
  announcement_active: false,
  timezone: 'Asia/Kolkata',
};

export const DELIVERY_FREQUENCY_OPTIONS = [
  {
    value: 'PENDING_CONFIRMATION',
    label: 'Awaiting owner confirmation (do not auto-generate dates)',
  },
  { value: 'DAILY', label: 'Daily (all 7 days)' },
  { value: 'MON_SAT', label: 'Monday – Saturday (excludes Sundays)' },
  { value: 'MON_FRI', label: 'Monday – Friday (weekdays only)' },
  { value: 'CUSTOM', label: 'Custom selected days' },
];
