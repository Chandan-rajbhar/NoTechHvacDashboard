import { supabase, isSupabaseConfigured } from './supabase';

export const PRICING_KEYS = {
  TONNAGE: 'tonnage_tiers',
  CONFIG: 'airflow_configurations',
  COLORS: 'color_spectrum',
  FINISHES: 'surface_finishes',
  TEXTURES: 'panel_textures',
  FINANCING: 'financing_plans',
  COMPATIBILITY: 'compatibility_questions',
  INFO_SOURCES: 'information_sources',
  INSTALL_ENVS: 'installation_environments',
  SWAPPABLE_MODULES: 'swappable_modules',
};

/**
 * Fetch all pricing & options rows from `public.pricing_options`.
 * Returns a map `{ [key]: data }` or `null` if Supabase is not configured / unavailable.
 */
export async function fetchAllPricingOptions() {
  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const { data, error } = await supabase
      .from('pricing_options')
      .select('key, data');

    if (error) {
      console.warn('[PricingSupabase] Fetch failed:', error.message);
      return null;
    }

    const map = {};
    (data || []).forEach((row) => {
      if (row?.key) map[row.key] = row.data;
    });
    return map;
  } catch (err) {
    console.warn('[PricingSupabase] Fetch error:', err?.message || err);
    return null;
  }
}

/**
 * Upsert a single pricing & options section (`key`) to `public.pricing_options`.
 */
export async function upsertPricingOption(key, data) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' };

  try {
    const { error } = await supabase
      .from('pricing_options')
      .upsert({ key, data }, { onConflict: 'key' });

    if (error) {
      console.warn(`[PricingSupabase] Upsert "${key}" failed:`, error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    console.warn(`[PricingSupabase] Upsert "${key}" error:`, err?.message || err);
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}
