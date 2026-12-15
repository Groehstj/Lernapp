import { describe, expect, it } from 'vitest';
import { getPersistenceStatus, isIos, isStandalone, requestPersistentStorage } from './platform';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Redmi Note 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
const MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

describe('NF-PLAT-03: platform detection', () => {
  it('detects iPhone, iPadOS and rejects Android and desktop Mac', () => {
    expect(isIos({ userAgent: IPHONE_UA })).toBe(true);
    expect(isIos({ userAgent: MAC_UA, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: MAC_UA, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: ANDROID_UA, platform: 'Linux armv8l' })).toBe(false);
  });

  it('detects standalone mode on iOS and via display-mode', () => {
    expect(isStandalone({ navigator: { standalone: true } })).toBe(true);
    expect(isStandalone({ navigator: {}, matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(isStandalone({ navigator: {}, matchMedia: () => ({ matches: false }) })).toBe(false);
    expect(isStandalone({ navigator: {} })).toBe(false);
  });
});

describe('persistent storage', () => {
  it('reports granted, denied and unsupported', async () => {
    expect(await requestPersistentStorage({ persist: () => Promise.resolve(true) })).toBe(
      'granted',
    );
    expect(await requestPersistentStorage({ persist: () => Promise.resolve(false) })).toBe(
      'denied',
    );
    expect(await requestPersistentStorage({})).toBe('unsupported');
    expect(await requestPersistentStorage(undefined)).toBe('unsupported');
    expect(await getPersistenceStatus({ persisted: () => Promise.resolve(true) })).toBe('granted');
    expect(await getPersistenceStatus({})).toBe('unsupported');
  });
});
