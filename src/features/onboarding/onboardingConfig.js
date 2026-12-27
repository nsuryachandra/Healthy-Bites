/**
 * Centralized Healthy Bites Onboarding & Feature Configuration.
 * Single source of truth consumed by Mobile App Onboarding (< 768px),
 * Desktop Split-Screen Auth Showcase, and Homepage Asymmetric Bento Grid.
 * Strictly preserves all existing CSS variables, tokens, and font families.
 */

export const MOTION_PHYSICS = {
  spring: { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 },
  ease: [0.22, 1, 0.36, 1],
  duration: {
    fast: 0.2,
    normal: 0.38,
    slow: 0.65,
    logoDraw: 0.8,
  },
};

export const ONBOARDING_CONFIG = {
  brand: {
    name: 'Healthy Bites',
    wordmark: 'HEALTHY BITES',
    publisher: 'AiRus Solutions',
    welcomeHeadline: 'Calm structure for everyday nourishment.',
    welcomeSubcopy:
      'Signature fruit boxes, fresh juice, and chicken bowls — organized in one refined space across Web and Android.',
    welcomeCta: 'Explore features',
    welcomeSecondary: 'I already have an account',
  },
  features: [
    {
      id: 'plans',
      index: '01',
      eyebrow: 'Curated Subscriptions',
      title: 'Four signature plans. Zero clutter.',
      description:
        'Pick Medium Fruit Box, Large Fruit Box, Fresh Juice, or Chicken Bowl with locked INR cycle pricing.',
      metricLabel: 'Starting from',
      metricValue: '₹1,999',
      accentToken: 'accent',
    },
    {
      id: 'calendar',
      index: '02',
      eyebrow: 'Interactive Calendar',
      title: 'Every active day, clearly mapped.',
      description:
        'Track your 26-day cycle window, confirmed delivery dates, and schedule changes in one crisp view.',
      metricLabel: 'Cycle length',
      metricValue: '26 Days',
      accentToken: 'secondary',
    },
    {
      id: 'checkout',
      index: '03',
      eyebrow: 'Protected Checkout',
      title: 'Verified billing with full clarity.',
      description:
        'Manage saved addresses, keep receipts inside a private encrypted vault, and follow confirmation status live.',
      metricLabel: 'Rate status',
      metricValue: 'Locked',
      accentToken: 'peach',
    },
    {
      id: 'sync',
      index: '04',
      eyebrow: 'Realtime Updates',
      title: 'Always in sync across Web & Android.',
      description:
        'Receive instant alerts whenever your subscription activates, a payment updates, or a delivery shifts.',
      metricLabel: 'Platforms',
      metricValue: '2 Synced',
      accentToken: 'accent',
    },
  ],
  auth: {
    loginTitle: 'Welcome back',
    loginSubtitle: 'Sign in to open your plans, calendar, and live updates.',
    registerTitle: 'Create your account',
    registerSubtitle: 'Start with a calm, organized workspace across Web and Android.',
    adminTitle: 'Admin Sign In',
    adminSubtitle: 'Authorized owner and administrator access only.',
  },
};
