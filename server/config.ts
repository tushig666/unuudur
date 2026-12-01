import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class ConfigurationError extends Error {
  public readonly statusCode = 503;
  public readonly code: string;

  constructor(message: string, code = 'SERVER_CONFIGURATION_ERROR') {
    super(message);
    this.name = 'ConfigurationError';
    this.code = code;
  }
}

export function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL === '1' ||
    Boolean(process.env.VERCEL_ENV)
  );
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
}

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
  storageBucket: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  const rawBucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'article-images';
  const storageBucket = rawBucket.replace(/[^a-zA-Z0-9_-]/g, '') || 'article-images';

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey, storageBucket };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdminClient(): SupabaseClient {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new ConfigurationError(
      'Supabase өгөгдлийн сан тохируулагдаагүй байна. SUPABASE_URL болон SUPABASE_SERVICE_ROLE_KEY орчны хувьсагчийг тохируулна уу.',
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  const key = `${cfg.url}::${cfg.serviceRoleKey}`;
  if (cachedClient && cachedClientKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedClientKey = key;
  return cachedClient;
}
