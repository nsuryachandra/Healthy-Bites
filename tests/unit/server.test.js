import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  getCorsHeaders,
  isAllowedOrigin,
  isSafeStaticPath,
  renderEmailTemplate,
  resolveMimeType,
  validateEmailPayload,
} from '../../server/index.js';

describe('Render backend helpers', () => {
  it('escapes HTML safely in email templates', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
    const html = renderEmailTemplate({
      heading: 'Welcome <b>User</b>',
      bodyLines: ['Line <one>'],
      ctaLabel: 'Open',
      ctaUrl: 'https://example.com',
    });
    expect(html).not.toContain('<b>User</b>');
    expect(html).toContain('&lt;b&gt;User&lt;/b&gt;');
  });

  it('validates email payloads strictly', () => {
    expect(validateEmailPayload(null).ok).toBe(false);
    expect(validateEmailPayload({ toEmail: 'bad', subject: 'Hi', heading: 'Hi' }).ok).toBe(false);
    expect(
      validateEmailPayload({
        toEmail: 'customer@example.com',
        subject: 'Welcome',
        heading: 'Welcome',
        ctaUrl: 'javascript:alert(1)',
      }).ok
    ).toBe(false);

    const ok = validateEmailPayload({
      toEmail: 'customer@example.com',
      subject: 'Welcome',
      heading: 'Welcome to Healthy Bites',
      bodyLines: ['Thanks for joining.'],
      ctaLabel: 'Open App',
      ctaUrl: 'https://healthybites.example/app',
    });
    expect(ok.ok).toBe(true);
  });

  it('blocks path traversal attempts in static serving', () => {
    expect(isSafeStaticPath('/../../etc/passwd', '/app/dist')).toBeNull();
    expect(isSafeStaticPath('/%00secret', '/app/dist')).toBeNull();
    expect(isSafeStaticPath('/index.html', '/app/dist')).toContain('index.html');
  });

  it('resolves MIME types correctly', () => {
    expect(resolveMimeType('index.html')).toContain('text/html');
    expect(resolveMimeType('bundle.js')).toContain('javascript');
    expect(resolveMimeType('styles.css')).toContain('text/css');
    expect(resolveMimeType('photo.jpg')).toBe('image/jpeg');
  });

  it('enforces CORS origin allowlist', () => {
    const allowed = ['https://healthy-bites-web.onrender.com'];
    expect(isAllowedOrigin('https://healthy-bites-web.onrender.com', allowed)).toBe(true);
    expect(isAllowedOrigin('https://evil.example', allowed)).toBe(false);
    const evilHeaders = getCorsHeaders('https://evil.example', allowed);
    expect(evilHeaders['Access-Control-Allow-Origin']).toBeUndefined();
    const okHeaders = getCorsHeaders('https://healthy-bites-web.onrender.com', allowed);
    expect(okHeaders['Access-Control-Allow-Origin']).toBe('https://healthy-bites-web.onrender.com');
  });
});
