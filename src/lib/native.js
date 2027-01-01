/**
 * Capacitor Android native bridge helpers.
 * Safe no-ops on desktop and mobile web browsers.
 */

export function isNativePlatform() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.Capacitor?.isNativePlatform?.())
  );
}

export async function syncNativeStatusBar(theme) {
  if (!isNativePlatform()) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({
      color: theme === 'dark' ? '#071E15' : '#F4FAF6',
    });
  } catch {
    // Ignore when plugin is unavailable
  }
}

export async function initNativeApp({ onDeepLink, onBackButton } = {}) {
  if (!isNativePlatform()) return () => {};

  const cleanups = [];

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide().catch(() => {});
  } catch {
    // noop
  }

  try {
    const { App } = await import('@capacitor/app');

    if (onBackButton) {
      const handle = await App.addListener('backButton', ({ canGoBack }) => {
        onBackButton(canGoBack);
      });
      cleanups.push(() => handle.remove());
    }

    if (onDeepLink) {
      const handle = await App.addListener('appUrlOpen', (event) => {
        if (event?.url) onDeepLink(event.url);
      });
      cleanups.push(() => handle.remove());
    }
  } catch {
    // noop
  }

  return () => {
    cleanups.forEach((fn) => {
      try {
        fn();
      } catch {
        // noop
      }
    });
  };
}

/**
 * Registers device for push notifications ONLY after explicit user opt-in.
 */
export async function registerPushNotifications({ onToken, onNotification } = {}) {
  if (!isNativePlatform()) {
    return { supported: false, granted: false, reason: 'Push notifications require the Android app.' };
  }

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    let perm = await PushNotifications.checkPermissions();

    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }

    if (perm.receive !== 'granted') {
      return { supported: true, granted: false, reason: 'Notification permission was denied.' };
    }

    await PushNotifications.addListener('registration', (token) => {
      if (token?.value && onToken) onToken(token.value);
    });

    await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      if (onNotification) onNotification(notification);
    });

    await PushNotifications.register();
    return { supported: true, granted: true };
  } catch (err) {
    return { supported: false, granted: false, reason: err?.message || 'Push setup failed.' };
  }
}

/**
 * Builds a standards-compliant UPI deep link for launching external UPI apps on mobile.
 */
export function buildUpiIntentUrl({ upiId, payeeName, amountPaise, note, ref }) {
  if (!upiId) return null;
  const amountRupees = (Number(amountPaise) / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName || 'Healthy Bites',
    am: amountRupees,
    cu: 'INR',
    tn: note || 'Healthy Bites 26-day subscription',
  });
  if (ref) params.set('tr', ref);
  return `upi://pay?${params.toString()}`;
}
