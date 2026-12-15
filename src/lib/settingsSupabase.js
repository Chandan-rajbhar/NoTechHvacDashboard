import { supabase, isSupabaseConfigured } from './supabase';

export const EMPTY_SYSTEM_SETTINGS = {
  brandName: '',
  parentCompany: '',
  brandLogoUrl: '',
  faviconUrl: '',
  streetAddress: '',
  city: '',
  state: '',
  zipCode: '',
  country: '',
  businessAddress: '',
  supportEmail: '',
  supportPhone: '',
  websiteUrl: '',
  termsUrl: '',
  privacyUrl: '',
  minDeltaT: '',
  minProofPhotos: '',
  requireCoILocalMechanicalListed: false,
  autoDisallowUnregisteredRFID: false,
  rescheduleNoticeHours: '',
  warrantyYears: '',
  allowContractorReschedule: false,
  adminAlertEmail: '',
  notifyBookings: false,
  notifyContractorApps: false,
  notifyQcSubmissions: false,
  maintenanceMode: false,
  maintenanceMessage: '',
  minAppVersion: '',
  enableAiChatbot: false,
  enableInvestorPortal: false,
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchSystemSettings() {
  if (!isSupabaseConfigured || !supabase) {
    return { settings: EMPTY_SYSTEM_SETTINGS, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('system_settings')
    .select('key, value, updated_at, updated_by')
    .eq('key', 'global')
    .maybeSingle();

  if (error) {
    return { settings: EMPTY_SYSTEM_SETTINGS, error: error.message };
  }

  if (!data || !data.value || typeof data.value !== 'object') {
    return { settings: EMPTY_SYSTEM_SETTINGS, error: null };
  }

  return {
    settings: { ...EMPTY_SYSTEM_SETTINGS, ...data.value },
    error: null,
  };
}

export async function uploadBrandAsset(file, kind = 'logo') {
  if (!file) return null;
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
  const path = `${kind}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('brand-assets')
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) {
    throw uploadError;
  }

  const { data: publicUrlData } = supabase.storage.from('brand-assets').getPublicUrl(path);
  return publicUrlData?.publicUrl || null;
}

export async function saveSystemSettings(settings, updatedBy = null) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const isUuid = UUID_REGEX.test(String(updatedBy || '').trim());
  const payload = {
    key: 'global',
    value: {
      ...settings,
      minDeltaT: settings.minDeltaT === '' ? null : Number(settings.minDeltaT),
      minProofPhotos: settings.minProofPhotos === '' ? null : Number(settings.minProofPhotos),
      rescheduleNoticeHours:
        settings.rescheduleNoticeHours === '' ? null : Number(settings.rescheduleNoticeHours),
      warrantyYears: settings.warrantyYears === '' ? null : Number(settings.warrantyYears),
    },
    updated_at: new Date().toISOString(),
    ...(isUuid ? { updated_by: String(updatedBy).trim() } : {}),
  };

  const { data, error } = await supabase
    .from('system_settings')
    .upsert(payload, { onConflict: 'key' })
    .select('key, value')
    .single();

  if (error) {
    throw error;
  }

  return {
    settings: { ...EMPTY_SYSTEM_SETTINGS, ...(data?.value || payload.value) },
  };
}
