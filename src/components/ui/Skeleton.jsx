import { cn } from '@/lib/cn';

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('hb-skeleton rounded-2xl', className)} />;
}

/**
 * Floating pill navbar skeleton matching PublicLayout's exact dimensions.
 */
function NavbarSkeleton() {
  return (
    <div aria-hidden="true" className="fixed top-4 right-0 left-0 z-50 px-4">
      <div className="mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-4 rounded-full bg-white/85 px-5 backdrop-blur-xl shadow-[10px_14px_28px_rgba(6,44,30,0.08),inset_2px_2px_5px_rgba(255,255,255,0.95)] dark:bg-[#0e2e21]/88">
        <Skeleton className="h-5 w-36 rounded-full" />
        <div className="hidden items-center gap-3 md:flex">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-10 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * Home hero skeleton mirroring the exact floating navbar + headline + CTAs +
 * 3-card desktop tilted clay spread / 2-column mobile bento collage.
 */
export function HeroSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Healthy Bites"
      className="clay-canvas min-h-dvh overflow-x-clip"
    >
      <span className="sr-only">Loading Healthy Bites...</span>
      <NavbarSkeleton />

      <div className="mx-auto flex min-h-dvh w-full max-w-[1260px] flex-col items-center justify-center px-4 pt-[124px] pb-8 sm:px-6 lg:px-8 lg:pt-[128px]">
        {/* Headline + Subcopy + CTA Pills */}
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center text-center">
          <Skeleton className="mb-3 h-11 w-[85%] max-w-[520px] rounded-full sm:h-14 md:mb-4" />
          <Skeleton className="mb-2 h-4 w-[78%] max-w-[440px] rounded-full" />
          <Skeleton className="mb-6 h-4 w-[52%] max-w-[290px] rounded-full md:mb-7" />
          <div className="mb-8 flex items-center justify-center gap-3 md:mb-7">
            <Skeleton className="h-[48px] w-40 rounded-full" />
            <Skeleton className="h-[48px] w-48 rounded-full" />
          </div>
        </div>

        {/* Desktop 3-Card Clay Bezel Collage Skeleton */}
        <div className="mx-auto hidden w-full max-w-[1220px] md:grid md:grid-cols-12 md:items-center md:gap-5 lg:gap-7">
          <div className="clay-card -rotate-[2.5deg] rounded-[32px] bg-white p-2.5 md:col-span-3 dark:bg-[#103828]">
            <Skeleton className="aspect-[4/4.2] w-full rounded-[24px]" />
          </div>
          <div className="clay-card z-10 rounded-[32px] bg-white p-2.5 md:col-span-6 dark:bg-[#103828]">
            <Skeleton className="aspect-[16/10] w-full rounded-[24px]" />
          </div>
          <div className="clay-card rotate-[2.5deg] rounded-[32px] bg-white p-2.5 md:col-span-3 dark:bg-[#103828]">
            <Skeleton className="aspect-[4/4.2] w-full rounded-[24px]" />
          </div>
        </div>

        {/* Mobile 2-Column Clay Bento Collage Skeleton */}
        <div className="grid w-full grid-cols-2 gap-4 gap-y-6 md:hidden">
          <div className="clay-card col-span-2 rounded-[24px] bg-white p-2 dark:bg-[#103828]">
            <Skeleton className="aspect-[16/9] w-full rounded-[18px]" />
          </div>
          <div className="clay-card col-span-1 -rotate-1 rounded-[20px] bg-white p-1.5 dark:bg-[#103828]">
            <Skeleton className="aspect-square w-full rounded-[15px]" />
          </div>
          <div className="clay-card col-span-1 rotate-1 rounded-[20px] bg-white p-1.5 dark:bg-[#103828]">
            <Skeleton className="aspect-square w-full rounded-[15px]" />
          </div>
        </div>

        {/* Bottom Ticker Pill Skeleton */}
        <Skeleton className="mt-8 hidden h-10 w-full max-w-[1220px] rounded-full lg:block" />
      </div>
    </div>
  );
}

/**
 * `/plans` menu skeleton matching the 2-column clay card grid.
 */
export function PlansSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading menu plans"
      className="clay-canvas min-h-dvh"
    >
      <span className="sr-only">Loading menu plans...</span>
      <NavbarSkeleton />
      <div className="mx-auto max-w-[1260px] px-4 pt-[116px] pb-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 pb-6 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-11 w-56 rounded-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-full" />
            ))}
          </div>
        </div>
        <div className="grid gap-7 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="clay-card overflow-hidden p-3 pb-6">
              <Skeleton className="aspect-[16/9.4] w-full rounded-[22px]" />
              <div className="px-3 pt-5 space-y-3">
                <Skeleton className="h-6 w-36 rounded-full" />
                <Skeleton className="h-7 w-48 rounded-full" />
                <Skeleton className="h-4 w-full rounded-full" />
                <Skeleton className="h-4 w-3/4 rounded-full" />
                <div className="flex items-center justify-between pt-4">
                  <Skeleton className="h-9 w-36 rounded-full" />
                  <Skeleton className="h-11 w-32 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * `/register` & `/login` zero-scroll split-screen skeleton.
 */
export function AuthSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading account screen"
      className="clay-canvas grid min-h-dvh grid-cols-1 gap-4 p-3 lg:h-screen lg:max-h-screen lg:grid-cols-12 lg:overflow-hidden lg:p-4"
    >
      <span className="sr-only">Loading account screen...</span>
      <div className="hidden h-full min-h-0 lg:col-span-6 lg:block">
        <Skeleton className="h-full w-full rounded-[32px]" />
      </div>
      <div className="relative flex min-h-dvh items-center justify-center lg:col-span-6 lg:h-full lg:min-h-0">
        <div className="clay-card w-full max-w-[430px] space-y-4 p-6">
          <div className="space-y-2">
            <Skeleton className="h-7 w-52 rounded-full" />
            <Skeleton className="h-4 w-64 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Skeleton className="h-9 rounded-full" />
            <Skeleton className="h-9 rounded-full" />
          </div>
          <Skeleton className="h-9 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-9 rounded-2xl" />
            <Skeleton className="h-9 rounded-2xl" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-9 rounded-2xl" />
            <Skeleton className="h-9 rounded-2xl" />
          </div>
          <Skeleton className="h-10 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * In-page clay card skeleton (used inside Customer/Admin/Detail views).
 */
export function ContentSkeleton({ label = 'Loading Healthy Bites...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-8 sm:px-6"
    >
      <span className="sr-only">{label}</span>
      <div className="space-y-2.5">
        <Skeleton className="h-5 w-28 rounded-full" />
        <Skeleton className="h-9 w-64 rounded-full" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="clay-card space-y-3 p-6">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-8 w-36 rounded-full" />
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-2/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Smart route-aware PageLoader matching the actual Healthy Bites UI structure.
 */
export function PageLoader({ label = 'Loading Healthy Bites...', variant }) {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  const resolved =
    variant ||
    (path === '/'
      ? 'hero'
      : path === '/plans'
        ? 'plans'
        : path === '/login' || path === '/register' || path === '/admin/login'
          ? 'auth'
          : 'content');

  if (resolved === 'hero') return <HeroSkeleton />;
  if (resolved === 'plans') return <PlansSkeleton />;
  if (resolved === 'auth') return <AuthSkeleton />;
  return <ContentSkeleton label={label} />;
}
