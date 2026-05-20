import { environment } from '../../../environments/environment';

type RuntimeConfig = {
  apiBaseUrl?: string;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
};

const runtimeConfig =
  typeof window === 'undefined'
    ? undefined
    : (window as Window & { __env?: RuntimeConfig }).__env;

export const appConfig = {
  production: environment.production,
  apiBaseUrl: normalizeBaseUrl(runtimeConfig?.apiBaseUrl ?? environment.apiBaseUrl),
  supabaseUrl: runtimeConfig?.supabaseUrl?.trim() || environment.supabaseUrl,
  supabasePublishableKey:
    runtimeConfig?.supabasePublishableKey?.trim() || environment.publishableDefaultKey,
};

export function apiUrl(path: string) {
  return buildUrl(appConfig.apiBaseUrl, path);
}

export function hubUrl(path: string) {
  return buildUrl(appConfig.apiBaseUrl, path);
}

function buildUrl(baseUrl: string, path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, '');
}
