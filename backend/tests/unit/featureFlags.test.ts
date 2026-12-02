import { EnvFeatureFlags } from '../../src/config/featureFlags';

describe('AUTO_CONFIRM feature flag', () => {
  it.each(['true', 'TRUE', 'on', '1', ' true '])('is ON for "%s"', (value) => {
    expect(new EnvFeatureFlags(() => value).isEnabled('AUTO_CONFIRM')).toBe(true);
  });

  it.each(['false', 'off', '0'])('is OFF for "%s"', (value) => {
    expect(new EnvFeatureFlags(() => value).isEnabled('AUTO_CONFIRM')).toBe(false);
  });

  it('falls back to the safe default (OFF) when the setting is missing', () => {
    expect(new EnvFeatureFlags(() => undefined).isEnabled('AUTO_CONFIRM')).toBe(false);
  });

  it('falls back to the safe default (OFF) when the setting is not a recognised value', () => {
    expect(new EnvFeatureFlags(() => 'maybe').isEnabled('AUTO_CONFIRM')).toBe(false);
  });

  it('falls back to the safe default (OFF) when the setting cannot be read', () => {
    const failingReader = () => {
      throw new Error('config store unavailable');
    };
    expect(new EnvFeatureFlags(failingReader).isEnabled('AUTO_CONFIRM')).toBe(false);
  });
});
