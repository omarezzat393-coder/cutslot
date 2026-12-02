export type FlagName = 'AUTO_CONFIRM';

export interface FeatureFlags {
  isEnabled(flag: FlagName): boolean;
}

/** What each flag falls back to when its setting is missing, misspelled or cannot be read. */
const SAFE_DEFAULTS: Record<FlagName, boolean> = {
  AUTO_CONFIRM: false,
};

const ON_VALUES = ['true', 'on', '1'];
const OFF_VALUES = ['false', 'off', '0'];

type FlagReader = (flag: FlagName) => string | undefined;

const readFromEnvironment: FlagReader = (flag) => process.env[`FEATURE_${flag}`];

/**
 * Feature flags read from environment variables (FEATURE_AUTO_CONFIRM=true).
 * The value is read on every call, so the flag can be flipped without changing code.
 * A flag only changes behaviour; it never decides who is allowed to do something.
 */
export class EnvFeatureFlags implements FeatureFlags {
  constructor(private readonly read: FlagReader = readFromEnvironment) {}

  isEnabled(flag: FlagName): boolean {
    try {
      const value = this.read(flag)?.trim().toLowerCase();
      if (value !== undefined && ON_VALUES.includes(value)) return true;
      if (value !== undefined && OFF_VALUES.includes(value)) return false;
      return SAFE_DEFAULTS[flag];
    } catch {
      return SAFE_DEFAULTS[flag];
    }
  }
}
