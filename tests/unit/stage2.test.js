import { describe, expect, it } from 'vitest';
import {
  evaluateServiceZonesLocal,
  haversineKm,
  pointInPolygon,
} from '@/services/geoService';
import { canAccessRider, isRiderRole } from '@/utils/permissions';
import { DELIVERY_STATUS, DELIVERY_STATUS_META, DELIVERY_WINDOWS } from '@/utils/constants';
import { pruneRateBuckets, validateSupportPayload } from '../../server/index.js';

describe('geoService — pointInPolygon & haversineKm', () => {
  const squarePolygon = {
    type: 'Polygon',
    coordinates: [
      [
        [78.40, 17.35],
        [78.50, 17.35],
        [78.50, 17.45],
        [78.40, 17.45],
        [78.40, 17.35],
      ],
    ],
  };

  it('detects point inside and outside GeoJSON polygon', () => {
    expect(pointInPolygon(17.40, 78.45, squarePolygon)).toBe(true);
    expect(pointInPolygon(17.60, 78.45, squarePolygon)).toBe(false);
    expect(pointInPolygon(null, 78.45, squarePolygon)).toBe(false);
  });

  it('computes haversine distance accurately', () => {
    expect(haversineKm(17.385, 78.4867, 17.385, 78.4867)).toBeCloseTo(0, 5);
    const dist = haversineKm(17.385, 78.4867, 17.4399, 78.4983);
    expect(dist).toBeGreaterThan(5);
    expect(dist).toBeLessThan(8);
  });
});

describe('geoService — evaluateServiceZonesLocal', () => {
  it('returns not configured when no active zones exist', () => {
    const res = evaluateServiceZonesLocal({ lat: 17.4, lng: 78.45, postalCode: '500034', zones: [] });
    expect(res.serviceable).toBe(false);
    expect(res.zonesConfigured).toBe(false);
  });

  it('matches PINCODE, RADIUS, and POLYGON zones by priority', () => {
    const zones = [
      {
        id: 'z-pin',
        name: 'Test Pin Zone',
        zone_type: 'PINCODE',
        pincodes: ['500034'],
        is_active: true,
        priority: 10,
        delivery_fee_paise: 0,
      },
      {
        id: 'z-rad',
        name: 'Test Radius Zone',
        zone_type: 'RADIUS',
        center_lat: 17.42,
        center_lng: 78.45,
        radius_km: 5,
        is_active: true,
        priority: 20,
        delivery_fee_paise: 5000,
      },
      {
        id: 'z-poly',
        name: 'Test Poly Zone',
        zone_type: 'POLYGON',
        polygon_geojson: {
          type: 'Polygon',
          coordinates: [
            [
              [78.30, 17.30],
              [78.39, 17.30],
              [78.39, 17.39],
              [78.30, 17.39],
              [78.30, 17.30],
            ],
          ],
        },
        is_active: true,
        priority: 5,
        delivery_fee_paise: 0,
      },
    ];

    // Higher-priority radius matches before pincode
    const r1 = evaluateServiceZonesLocal({ lat: 17.42, lng: 78.45, postalCode: '500034', zones });
    expect(r1.serviceable).toBe(true);
    expect(r1.zoneId).toBe('z-rad');

    // Pin matches when coordinates absent
    const r2 = evaluateServiceZonesLocal({ postalCode: '500034', zones });
    expect(r2.serviceable).toBe(true);
    expect(r2.zoneId).toBe('z-pin');

    // Polygon matches inside its box
    const r3 = evaluateServiceZonesLocal({ lat: 17.35, lng: 78.35, zones });
    expect(r3.serviceable).toBe(true);
    expect(r3.zoneId).toBe('z-poly');

    // Outside all zones
    const r4 = evaluateServiceZonesLocal({ lat: 18.0, lng: 79.0, postalCode: '999999', zones });
    expect(r4.serviceable).toBe(false);
    expect(r4.zonesConfigured).toBe(true);
  });
});

describe('server helpers — pruneRateBuckets & validateSupportPayload', () => {
  it('prunes expired rate limit buckets while preserving active ones', () => {
    const map = new Map([
      ['old-ip', { count: 10, resetAt: 1000 }],
      ['active-ip', { count: 3, resetAt: 9000 }],
    ]);
    const remaining = pruneRateBuckets(5000, map);
    expect(remaining).toBe(1);
    expect(map.has('old-ip')).toBe(false);
    expect(map.has('active-ip')).toBe(true);
  });

  it('validates support messages strictly', () => {
    const ok = validateSupportPayload({
      name: 'Surya',
      email: 'surya@example.com',
      phone: '9876543210',
      subject: 'Plan question',
      message: 'Could you confirm morning delivery windows?',
    });
    expect(ok.ok).toBe(true);

    expect(
      validateSupportPayload({
        name: 'A',
        email: 'not-an-email',
        subject: 'Hi',
        message: 'short',
      }).ok
    ).toBe(false);

    expect(
      validateSupportPayload({
        name: 'Valid Name',
        email: 'user@example.com',
        phone: 'bad',
        subject: 'Valid Subject',
        message: 'This message has enough length to pass.',
      }).ok
    ).toBe(false);
  });
});

describe('Stage 2 roles & delivery lifecycle constants', () => {
  it('grants rider access to rider/admin/owner only', () => {
    expect(isRiderRole('rider')).toBe(true);
    expect(isRiderRole('customer')).toBe(false);
    expect(canAccessRider(['rider'])).toBe(true);
    expect(canAccessRider(['admin'])).toBe(true);
    expect(canAccessRider(['owner'])).toBe(true);
    expect(canAccessRider(['customer'])).toBe(false);
  });

  it('defines metadata for every delivery status and 3 delivery windows', () => {
    for (const status of Object.keys(DELIVERY_STATUS)) {
      expect(DELIVERY_STATUS_META[status]).toBeTruthy();
      expect(DELIVERY_STATUS_META[status].label).toBeTruthy();
    }
    expect(DELIVERY_WINDOWS.map((w) => w.value)).toEqual(['MORNING', 'AFTERNOON', 'EVENING']);
  });
});
