import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { RiderLayout } from '@/components/layout/RiderLayout';
import { PageLoader } from '@/components/ui/Skeleton';
import { RequireAdmin, RequireAuth, RequireRider, RequireVerifiedEmail } from '@/features/auth/RouteGuards';
import { initNativeApp } from '@/lib/native';

// Route-level code splitting for fast mobile LCP
const HomePage = lazy(() => import('@/routes/public/HomePage').then((m) => ({ default: m.HomePage })));
const PlansPage = lazy(() => import('@/routes/public/PlansPage').then((m) => ({ default: m.PlansPage })));
const ProductDetailPage = lazy(() =>
  import('@/routes/public/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const QrPosterPage = lazy(() =>
  import('@/routes/public/QrPosterPage').then((m) => ({ default: m.QrPosterPage }))
);
const AboutPage = lazy(() => import('@/routes/public/AboutPage').then((m) => ({ default: m.AboutPage })));
const HowItWorksPage = lazy(() =>
  import('@/routes/public/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
);
const FaqPage = lazy(() => import('@/routes/public/FaqPage').then((m) => ({ default: m.FaqPage })));
const ContactPage = lazy(() => import('@/routes/public/ContactPage').then((m) => ({ default: m.ContactPage })));
const PrivacyPolicyPage = lazy(() =>
  import('@/routes/public/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('@/routes/public/LegalPages').then((m) => ({ default: m.TermsPage }))
);
const AccountDeletionPage = lazy(() =>
  import('@/routes/public/LegalPages').then((m) => ({ default: m.AccountDeletionPage }))
);
const NotFoundPage = lazy(() =>
  import('@/routes/public/LegalPages').then((m) => ({ default: m.NotFoundPage }))
);

const LoginPage = lazy(() => import('@/routes/auth/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/routes/auth/AuthPages').then((m) => ({ default: m.RegisterPage })));
const VerifyEmailPage = lazy(() =>
  import('@/routes/auth/AuthPages').then((m) => ({ default: m.VerifyEmailPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/routes/auth/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/routes/auth/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
);
const WelcomeOnboardingPage = lazy(() =>
  import('@/routes/auth/AuthPages').then((m) => ({ default: m.WelcomeOnboardingPage }))
);
const AcceptInvitePage = lazy(() =>
  import('@/routes/auth/AcceptInvitePage').then((m) => ({ default: m.AcceptInvitePage }))
);

const CustomerHomePage = lazy(() =>
  import('@/routes/customer/CustomerHomePage').then((m) => ({ default: m.CustomerHomePage }))
);
const SubscriptionsPage = lazy(() =>
  import('@/routes/customer/SubscriptionsPage').then((m) => ({ default: m.SubscriptionsPage }))
);
const CheckoutPage = lazy(() =>
  import('@/routes/customer/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const SubscriptionPaymentPage = lazy(() =>
  import('@/routes/customer/CheckoutPage').then((m) => ({ default: m.SubscriptionPaymentPage }))
);
const CalendarPage = lazy(() =>
  import('@/routes/customer/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const DeliveriesPage = lazy(() =>
  import('@/routes/customer/DeliveriesPage').then((m) => ({ default: m.DeliveriesPage }))
);
const PaymentsPage = lazy(() =>
  import('@/routes/customer/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const NotificationsPage = lazy(() =>
  import('@/routes/customer/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ProfilePage = lazy(() =>
  import('@/routes/customer/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const CartCheckoutPage = lazy(() =>
  import('@/routes/customer/CartCheckoutPage').then((m) => ({ default: m.CartCheckoutPage }))
);
const DeliveryTrackingPage = lazy(() =>
  import('@/routes/customer/DeliveryTrackingPage').then((m) => ({ default: m.DeliveryTrackingPage }))
);

const AdminOverviewPage = lazy(() =>
  import('@/routes/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminPaymentsPage = lazy(() =>
  import('@/routes/admin/AdminPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage }))
);
const AdminSubscriptionsPage = lazy(() =>
  import('@/routes/admin/AdminSubscriptionsPage').then((m) => ({ default: m.AdminSubscriptionsPage }))
);
const AdminDeliveriesPage = lazy(() =>
  import('@/routes/admin/AdminDeliveriesPage').then((m) => ({ default: m.AdminDeliveriesPage }))
);
const AdminCustomersPage = lazy(() =>
  import('@/routes/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminProductsPage = lazy(() =>
  import('@/routes/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('@/routes/admin/AdminNotificationsPage').then((m) => ({ default: m.AdminNotificationsPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import('@/routes/admin/AdminAuditLogsPage').then((m) => ({ default: m.AdminAuditLogsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/routes/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminZonesPage = lazy(() =>
  import('@/routes/admin/AdminZonesPage').then((m) => ({ default: m.AdminZonesPage }))
);
const AdminRidersPage = lazy(() =>
  import('@/routes/admin/AdminRidersPage').then((m) => ({ default: m.AdminRidersPage }))
);
const AdminLiveMapPage = lazy(() =>
  import('@/routes/admin/AdminLiveMapPage').then((m) => ({ default: m.AdminLiveMapPage }))
);

const RiderDashboardPage = lazy(() =>
  import('@/routes/rider/RiderPages').then((m) => ({ default: m.RiderDashboardPage }))
);
const RiderDeliveryDetailPage = lazy(() =>
  import('@/routes/rider/RiderPages').then((m) => ({ default: m.RiderDeliveryDetailPage }))
);
const RiderHistoryPage = lazy(() =>
  import('@/routes/rider/RiderPages').then((m) => ({ default: m.RiderHistoryPage }))
);
const RiderProfilePage = lazy(() =>
  import('@/routes/rider/RiderPages').then((m) => ({ default: m.RiderProfilePage }))
);

function NativeBridge() {
  const navigate = useNavigate();

  useEffect(() => {
    let dispose = () => {};
    initNativeApp({
      onBackButton: (canGoBack) => {
        if (canGoBack) navigate(-1);
        else navigate('/');
      },
      onDeepLink: (url) => {
        if (url.includes('reset-password')) navigate('/reset-password');
        else if (url.includes('verify-email') || url.includes('auth/callback')) {
          navigate('/verify-email');
        }
      },
    }).then((fn) => {
      dispose = fn;
    });
    return () => dispose();
  }, [navigate]);

  return null;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <NativeBridge />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public marketing & legal website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/plans" element={<PlansPage />} />
            <Route path="/plans/:slug" element={<ProductDetailPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/account-deletion" element={<AccountDeletionPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Temporary downloadable QR poster route */}
          <Route path="/qr" element={<QrPosterPage />} />

          {/* Auth & Mobile Onboarding screens */}
          <Route path="/welcome" element={<WelcomeOnboardingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/admin/login" element={<LoginPage adminMode initialRole="admin" />} />
          <Route path="/rider/login" element={<LoginPage initialRole="rider" />} />

          {/* Customer portal */}
          <Route
            path="/app"
            element={
              <RequireAuth>
                <CustomerLayout />
              </RequireAuth>
            }
          >
            <Route index element={<CustomerHomePage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route
              path="checkout/:planSlug"
              element={
                <RequireVerifiedEmail>
                  <CheckoutPage />
                </RequireVerifiedEmail>
              }
            />
            <Route
              path="subscriptions/:id/pay"
              element={
                <RequireVerifiedEmail>
                  <SubscriptionPaymentPage />
                </RequireVerifiedEmail>
              }
            />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="cart" element={<CartCheckoutPage />} />
            <Route path="deliveries" element={<DeliveriesPage />} />
            <Route path="deliveries/:id/track" element={<DeliveryTrackingPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Admin control centre */}
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
            <Route path="deliveries" element={<AdminDeliveriesPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="zones" element={<AdminZonesPage />} />
            <Route path="riders" element={<AdminRidersPage />} />
            <Route path="live-map" element={<AdminLiveMapPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          {/* Rider portal (isolated from Admin) */}
          <Route
            path="/rider"
            element={
              <RequireRider>
                <RiderLayout />
              </RequireRider>
            }
          >
            <Route index element={<RiderDashboardPage />} />
            <Route path="deliveries/:id" element={<RiderDeliveryDetailPage />} />
            <Route path="history" element={<RiderHistoryPage />} />
            <Route path="profile" element={<RiderProfilePage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
