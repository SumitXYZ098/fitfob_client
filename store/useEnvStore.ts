import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type AppEnvironment = 'development' | 'test' | 'production';

export interface EnvironmentMeta {
  key: AppEnvironment;
  label: string;
  shortLabel: string;
  tapCount: number;
  baseUrl: string;
  badgeBg: string;
  badgeText: string;
  accentColor: string;
}

const sanitizeUrl = (url?: string, fallback = 'https://backend.fitfob.com'): string => {
  const raw = (url || fallback).trim();
  return raw.replace(/\/+$/, '');
};

export const ENV_CONFIG: Record<AppEnvironment, EnvironmentMeta> = {
  production: {
    key: 'production',
    label: 'Production',
    shortLabel: 'PROD',
    tapCount: 0,
    baseUrl: sanitizeUrl(
      process.env.EXPO_PUBLIC_API_URL_PROD || process.env.EXPO_PUBLIC_API_URL,
      'https://backend.fitfob.com'
    ),
    badgeBg: '#ECFDF5',
    badgeText: '#047857',
    accentColor: '#10B981',
  },
  development: {
    key: 'development',
    label: 'Development',
    shortLabel: 'DEV',
    tapCount: 5,
    baseUrl: sanitizeUrl(
      process.env.EXPO_PUBLIC_API_URL_DEV,
      'https://api-ffdev.xyzdemowebsites.com'
    ),
    badgeBg: '#EFF6FF',
    badgeText: '#1D4ED8',
    accentColor: '#3B82F6',
  },
  test: {
    key: 'test',
    label: 'Test',
    shortLabel: 'TEST',
    tapCount: 7,
    baseUrl: sanitizeUrl(
      process.env.EXPO_PUBLIC_API_URL_TEST,
      'https://api-fftest.xyzdemowebsites.com'
    ),
    badgeBg: '#FFFBEB',
    badgeText: '#B45309',
    accentColor: '#F59E0B',
  },
};

export const ENV_STORAGE_KEY = '@fitfob_app_environment';

const getTapCountForEnv = (env: AppEnvironment): number => {
  if (env === 'development') return ENV_CONFIG.development.tapCount;
  if (env === 'test') return ENV_CONFIG.test.tapCount;
  return 0;
};

interface EnvStore {
  environment: AppEnvironment;
  isEnvInitialized: boolean;
  tapCount: number;
  setEnvironment: (env: AppEnvironment) => Promise<void>;
  initializeEnv: () => Promise<void>;
  incrementTapCount: () => number;
  resetTapCount: () => void;
  resetEnv: () => void;
}

export const useEnvStore = create<EnvStore>((set, get) => ({
  environment: 'production',
  isEnvInitialized: false,
  tapCount: 0,

  setEnvironment: async (env: AppEnvironment) => {
    const nextTapCount = getTapCountForEnv(env);
    set({ environment: env, tapCount: nextTapCount });
    try {
      await AsyncStorage.setItem(ENV_STORAGE_KEY, env);
    } catch (error) {
      console.warn('Failed to persist selected environment:', error);
    }
  },

  initializeEnv: async () => {
    try {
      const saved = await AsyncStorage.getItem(ENV_STORAGE_KEY);
      if (saved === 'development' || saved === 'test' || saved === 'production') {
        set({
          environment: saved,
          isEnvInitialized: true,
          tapCount: getTapCountForEnv(saved),
        });
        return;
      }
    } catch (error) {
      console.warn('Failed to load persisted environment:', error);
    }
    set({ environment: 'production', isEnvInitialized: true, tapCount: 0 });
  },

  incrementTapCount: () => {
    const next = get().tapCount + 1;
    if (next > 7) {
      // Any tap count greater than 7 resets to 0 and selects Production
      set({ tapCount: 0, environment: 'production' });
      AsyncStorage.setItem(ENV_STORAGE_KEY, 'production').catch(() => {});
      return 0;
    }
    set({ tapCount: next });
    return next;
  },

  resetTapCount: () => {
    set({ tapCount: 0 });
  },

  resetEnv: () => {
    set({ environment: 'production', tapCount: 0 });
  },
}));

/**
 * Returns the active environment's API base URL dynamically.
 * If tapCount is 0 or > 7, always resolves to Production (main URL).
 */
export const getApiBaseUrl = (): string => {
  const { environment, tapCount } = useEnvStore.getState();
  if (tapCount === 0 || tapCount > 7) {
    return ENV_CONFIG.production.baseUrl;
  }
  if (environment === 'development') {
    return ENV_CONFIG.development.baseUrl;
  }
  if (environment === 'test') {
    return ENV_CONFIG.test.baseUrl;
  }
  return ENV_CONFIG.production.baseUrl;
};

/**
 * Resolves a relative or absolute media URL against the active environment base URL.
 */
export const resolveMediaUrl = (url?: string | null): string => {
  if (!url) return '';
  const clean = String(url).trim();
  if (!clean) return '';
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('file://') ||
    clean.startsWith('content://') ||
    clean.startsWith('data:')
  ) {
    return clean;
  }
  const base = getApiBaseUrl();
  return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`;
};
