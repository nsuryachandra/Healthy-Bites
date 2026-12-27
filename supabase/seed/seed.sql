-- ============================================================
-- Healthy Bites — seed.sql
-- Seeds ONLY the 4 fixed initial 26-day products and empty
-- configurable business settings.
-- ZERO fake customers, ZERO fake orders, ZERO hardcoded admins.
-- ============================================================

INSERT INTO public.products (
  slug, name, category, quantity_label, price_paise, service_period_days,
  short_description, image_key, is_available, display_order
)
VALUES
  (
    'medium-fruit-box',
    'Medium Fruit Box',
    'Fruit Box',
    '390 g',
    199900,
    26,
    'Crisp, balanced 390 g seasonal fruit boxes—curated fresh across your 26-day cycle.',
    'medium-fruit-box',
    TRUE,
    1
  ),
  (
    'large-fruit-box',
    'Large Fruit Box',
    'Fruit Box',
    '550–600 g',
    249900,
    26,
    'Generous 550–600 g fruit boxes built for fuller mornings across your 26-day cycle.',
    'large-fruit-box',
    TRUE,
    2
  ),
  (
    'fresh-juice',
    'Fresh Juice',
    'Beverage',
    '350 ml',
    199900,
    26,
    'Cold-pressed morning juices rotated fresh across your 26-day cycle.',
    'fresh-juice',
    TRUE,
    3
  ),
  (
    'chicken-bowl',
    'Chicken Bowl',
    'Protein Bowl',
    '200 g',
    380000,
    26,
    'Chef-seasoned 200 g chicken bowls freshly prepped for 26 straight days.',
    'chicken-bowl',
    TRUE,
    4
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.business_settings (
  singleton_key,
  business_name,
  publisher_name,
  delivery_frequency,
  timezone
)
VALUES (
  'default',
  'Healthy Bites',
  'AiRus Solutions',
  'PENDING_CONFIRMATION',
  'Asia/Kolkata'
)
ON CONFLICT (singleton_key) DO NOTHING;

-- Provision the INITIAL OWNER securely via SQL Editor AFTER creating their Auth account:
-- INSERT INTO public.user_roles (user_id, role)
-- SELECT id, 'owner' FROM auth.users WHERE email = 'OWNER_EMAIL_HERE'
-- ON CONFLICT (user_id, role) DO NOTHING;
