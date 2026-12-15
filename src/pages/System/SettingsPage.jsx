import React, { useState, useEffect, useMemo } from 'react';
import { Country, State, City } from 'country-state-city';
import {
  Settings,
  Save,
  Edit2,
  X,
  Building2,
  ShieldCheck,
  CalendarClock,
  Sliders,
  Mail,
  Phone,
  MapPin,
  Globe,
  Briefcase,
  Upload,
  Image as ImageIcon,
  Trash2,
  Bell,
  Smartphone,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { SectionCard } from '../../components/common/SectionCard';
import { InputField } from '../../components/common/InputField';
import { CustomSelect } from '../../components/common/CustomSelect';
import { ToggleSwitch } from '../../components/common/ToggleSwitch';
import { BadgePill } from '../../components/common/BadgePill';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import {
  EMPTY_SYSTEM_SETTINGS,
  fetchSystemSettings,
  saveSystemSettings,
  uploadBrandAsset,
} from '../../lib/settingsSupabase';
import { useApp } from '../../context/AppContext';

const SETTINGS_TABS = [
  {
    id: 'organization',
    title: 'Organization',
    description: 'Brand, logo, address & support',
    icon: Building2,
  },
  {
    id: 'qc',
    title: 'QC & Compliance',
    description: 'Delta-T, photos & RFID rules',
    icon: ShieldCheck,
  },
  {
    id: 'booking',
    title: 'Booking & Warranty',
    description: 'Reschedule notice & coverage',
    icon: CalendarClock,
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description: 'Admin alert routing & events',
    icon: Bell,
  },
  {
    id: 'platform',
    title: 'Platform Controls',
    description: 'Maintenance, version & modules',
    icon: Sliders,
  },
];

const ReadOnlyField = ({
  label,
  value,
  suffix = '',
  icon: Icon,
  multiline = false,
}) => {
  const hasValue = value !== '' && value !== null && value !== undefined;
  return (
    <div className="py-2 border-b border-slate-100 dark:border-[#2B3037] last:border-b-0">
      <span className="block font-sans text-[11px] font-medium text-[#6D6E71] dark:text-[#8D8E92] mb-1">
        {label}
      </span>
      <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white min-h-[22px]">
        {Icon && <Icon className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] shrink-0" />}
        <span className={multiline ? 'whitespace-pre-wrap leading-relaxed' : 'truncate'}>
          {hasValue ? `${value}${suffix ? ` ${suffix}` : ''}` : '—'}
        </span>
      </div>
    </div>
  );
};

const ALL_COUNTRIES = Country.getAllCountries();
const CITY_ZIP_CACHE = new Map();

const fetchCityPostalCodes = async (cityName, countryIso, stateIso) => {
  if (!cityName || !countryIso || !stateIso) return [];
  const cacheKey = `${countryIso}:${stateIso}:${cityName.toLowerCase()}`;
  if (CITY_ZIP_CACHE.has(cacheKey)) {
    return CITY_ZIP_CACHE.get(cacheKey);
  }

  let zips = [];
  try {
    const res = await fetch(
      `https://api.zippopotam.us/${countryIso.toLowerCase()}/${stateIso.toLowerCase()}/${encodeURIComponent(cityName.toLowerCase())}`
    );
    if (res.ok) {
      const data = await res.json();
      zips = [
        ...new Set(
          (data?.places || [])
            .map((p) => p?.['post code']?.trim())
            .filter(Boolean)
        ),
      ];
    }
  } catch {
    // Ignore network errors and try fallback if applicable
  }

  if (zips.length === 0 && countryIso.toUpperCase() === 'IN') {
    try {
      const res = await fetch(
        `https://api.postalpincode.in/postoffice/${encodeURIComponent(cityName)}`
      );
      if (res.ok) {
        const data = await res.json();
        const postOffices = Array.isArray(data) ? data[0]?.PostOffice : null;
        if (Array.isArray(postOffices)) {
          zips = [
            ...new Set(
              postOffices
                .map((po) => po?.Pincode?.trim())
                .filter(Boolean)
            ),
          ];
        }
      }
    } catch {
      // Ignore fallback network errors
    }
  }

  CITY_ZIP_CACHE.set(cacheKey, zips);
  return zips;
};

const FIELD_TAB_MAP = {
  brandName: 'organization',
  zipCode: 'organization',
  supportEmail: 'organization',
  supportPhone: 'organization',
  websiteUrl: 'organization',
  termsUrl: 'organization',
  privacyUrl: 'organization',
  minDeltaT: 'qc',
  minProofPhotos: 'qc',
  rescheduleNoticeHours: 'booking',
  warrantyYears: 'booking',
  adminAlertEmail: 'notifications',
  maintenanceMessage: 'platform',
  minAppVersion: 'platform',
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(String(value || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isValidPhone = (value) => {
  const trimmed = String(value || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  return /^[+\d\s().-]{7,20}$/.test(trimmed) && digits.length >= 7;
};

const validateSystemSettings = (values) => {
  const errors = {};

  if (!String(values.brandName || '').trim()) {
    errors.brandName = 'System Brand Name is required.';
  }

  const zip = String(values.zipCode || '').trim();
  if (zip && !/^[A-Za-z0-9\s-]{3,12}$/.test(zip)) {
    errors.zipCode = 'Enter a valid ZIP / postal code.';
  }

  const supportEmail = String(values.supportEmail || '').trim();
  if (!supportEmail) {
    errors.supportEmail = 'Support Email is required.';
  } else if (!isValidEmail(supportEmail)) {
    errors.supportEmail = 'Enter a valid email address.';
  }

  const supportPhone = String(values.supportPhone || '').trim();
  if (supportPhone && !isValidPhone(supportPhone)) {
    errors.supportPhone = 'Enter a valid phone number.';
  }

  [
    ['websiteUrl', 'Public Website URL'],
    ['termsUrl', 'Terms of Service URL'],
    ['privacyUrl', 'Privacy Policy URL'],
  ].forEach(([field, label]) => {
    const raw = String(values[field] || '').trim();
    if (raw && !isValidHttpUrl(raw)) {
      errors[field] = `${label} must start with http:// or https://.`;
    }
  });

  const minDeltaT = Number(values.minDeltaT);
  if (values.minDeltaT === '' || Number.isNaN(minDeltaT) || minDeltaT < 0 || minDeltaT > 100) {
    errors.minDeltaT = 'Minimum Delta-T must be between 0 and 100 °F.';
  }

  const minProofPhotos = Number(values.minProofPhotos);
  if (
    values.minProofPhotos === '' ||
    !Number.isInteger(minProofPhotos) ||
    minProofPhotos < 0 ||
    minProofPhotos > 6
  ) {
    errors.minProofPhotos = 'Minimum proof photos must be a whole number between 0 and 6.';
  }

  const rescheduleNoticeHours = Number(values.rescheduleNoticeHours);
  if (
    values.rescheduleNoticeHours === '' ||
    Number.isNaN(rescheduleNoticeHours) ||
    rescheduleNoticeHours < 0 ||
    rescheduleNoticeHours > 720
  ) {
    errors.rescheduleNoticeHours = 'Reschedule notice must be between 0 and 720 hours.';
  }

  const warrantyYears = Number(values.warrantyYears);
  if (
    values.warrantyYears === '' ||
    Number.isNaN(warrantyYears) ||
    warrantyYears < 1 ||
    warrantyYears > 50
  ) {
    errors.warrantyYears = 'Warranty coverage must be between 1 and 50 years.';
  }

  const adminAlertEmail = String(values.adminAlertEmail || '').trim();
  if (adminAlertEmail && !isValidEmail(adminAlertEmail)) {
    errors.adminAlertEmail = 'Enter a valid email address.';
  }

  if (values.maintenanceMode && !String(values.maintenanceMessage || '').trim()) {
    errors.maintenanceMessage = 'Maintenance banner message is required when maintenance mode is enabled.';
  }

  const minAppVersion = String(values.minAppVersion || '').trim();
  if (minAppVersion && !/^\d+\.\d+\.\d+$/.test(minAppVersion)) {
    errors.minAppVersion = 'Use semantic version format (e.g., 1.0.0).';
  }

  return errors;
};

export const SettingsPage = () => {
  const { addToast, currentUser } = useApp();
  const [activeTab, setActiveTab] = useState('organization');
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingFiles, setPendingFiles] = useState({ brandLogoUrl: null, faviconUrl: null });
  const [savedSettings, setSavedSettings] = useState(EMPTY_SYSTEM_SETTINGS);
  const [settings, setSettings] = useState(EMPTY_SYSTEM_SETTINGS);
  const [availableZips, setAvailableZips] = useState([]);
  const [loadingZips, setLoadingZips] = useState(false);

  const validationErrors = useMemo(
    () => (isEditing ? validateSystemSettings(settings) : {}),
    [isEditing, settings]
  );

  const hasChanges = useMemo(
    () =>
      Boolean(
        pendingFiles.brandLogoUrl ||
          pendingFiles.faviconUrl ||
          JSON.stringify(settings) !== JSON.stringify(savedSettings)
      ),
    [pendingFiles, settings, savedSettings]
  );

  const selectedCountryObj = useMemo(() => {
    const raw = String(settings.country || '').trim();
    if (!raw) return null;
    return (
      ALL_COUNTRIES.find(
        (c) =>
          c.name.toLowerCase() === raw.toLowerCase() ||
          c.isoCode.toLowerCase() === raw.toLowerCase()
      ) || null
    );
  }, [settings.country]);

  const availableStates = useMemo(
    () => (selectedCountryObj ? State.getStatesOfCountry(selectedCountryObj.isoCode) || [] : []),
    [selectedCountryObj]
  );

  const selectedStateObj = useMemo(() => {
    const raw = String(settings.state || '').trim();
    if (!raw || availableStates.length === 0) return null;
    return (
      availableStates.find(
        (s) =>
          s.name.toLowerCase() === raw.toLowerCase() ||
          s.isoCode.toLowerCase() === raw.toLowerCase()
      ) || null
    );
  }, [availableStates, settings.state]);

  const availableCities = useMemo(() => {
    if (!selectedCountryObj || !selectedStateObj) return [];
    const raw = City.getCitiesOfState(selectedCountryObj.isoCode, selectedStateObj.isoCode) || [];
    const seen = new Set();
    return raw.filter((c) => {
      if (!c.name || seen.has(c.name)) return false;
      seen.add(c.name);
      return true;
    });
  }, [selectedCountryObj, selectedStateObj]);

  useEffect(() => {
    if (!isEditing || !selectedCountryObj?.isoCode || !selectedStateObj?.isoCode || !settings.city) {
      setAvailableZips([]);
      setLoadingZips(false);
      return;
    }

    let active = true;
    setLoadingZips(true);
    fetchCityPostalCodes(settings.city, selectedCountryObj.isoCode, selectedStateObj.isoCode).then(
      (zips) => {
        if (!active) return;
        setAvailableZips(zips);
        setLoadingZips(false);
      }
    );

    return () => {
      active = false;
    };
  }, [isEditing, selectedCountryObj?.isoCode, selectedStateObj?.isoCode, settings.city]);

  useEffect(() => {
    let mounted = true;
    fetchSystemSettings().then(({ settings: loaded, error }) => {
      if (!mounted) return;
      if (error) {
        addToast(error, 'error');
      }
      setSavedSettings(loaded);
      setSettings(loaded);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [addToast]);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!isEditing || saving || !hasChanges) return;

    const firstErrorField = Object.keys(validationErrors)[0];
    if (firstErrorField) {
      const targetTab = FIELD_TAB_MAP[firstErrorField];
      if (targetTab && targetTab !== activeTab) {
        setActiveTab(targetTab);
      }
      addToast('Please fix the highlighted validation errors before saving.', 'error');
      return;
    }

    setSaving(true);
    try {
      let brandLogoUrl = settings.brandLogoUrl;
      let faviconUrl = settings.faviconUrl;

      if (pendingFiles.brandLogoUrl) {
        const uploadedLogo = await uploadBrandAsset(pendingFiles.brandLogoUrl, 'logo');
        if (uploadedLogo) brandLogoUrl = uploadedLogo;
      }

      if (pendingFiles.faviconUrl) {
        const uploadedFavicon = await uploadBrandAsset(pendingFiles.faviconUrl, 'favicon');
        if (uploadedFavicon) faviconUrl = uploadedFavicon;
      }

      const formattedAddress = [
        settings.streetAddress,
        settings.city,
        settings.state,
        settings.zipCode,
        settings.country,
      ]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .join(', ');

      const nextSettings = {
        ...settings,
        brandLogoUrl,
        faviconUrl,
        businessAddress: formattedAddress || settings.businessAddress,
      };

      const { settings: persisted } = await saveSystemSettings(nextSettings, currentUser?.id);
      setSettings(persisted);
      setSavedSettings(persisted);
      setPendingFiles({ brandLogoUrl: null, faviconUrl: null });
      setIsEditing(false);
      addToast('System settings saved.', 'success');
    } catch (err) {
      addToast(err?.message || 'Unable to save system settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setSettings(savedSettings);
    setPendingFiles({ brandLogoUrl: null, faviconUrl: null });
    setIsEditing(false);
  };

  const handleAssetUpload = (field, file) => {
    if (!isEditing || !file) return;
    if (!file.type.startsWith('image/')) {
      addToast('Please select a valid image file (PNG, JPG, SVG, WebP, or ICO).', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      addToast('Image must be 2 MB or smaller.', 'error');
      return;
    }
    setPendingFiles((prev) => ({ ...prev, [field]: file }));
    const reader = new FileReader();
    reader.onload = () => {
      setSettings((prev) => ({ ...prev, [field]: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const renderToggleOrBadge = (checked, onChange, ariaLabel) =>
    isEditing ? (
      <ToggleSwitch checked={Boolean(checked)} onChange={onChange} ariaLabel={ariaLabel} />
    ) : (
      <BadgePill variant={checked ? 'emerald' : 'slate'}>
        {checked ? 'Enabled' : 'Disabled'}
      </BadgePill>
    );

  return (
    <div className="space-y-6 animate-fade-in w-full font-sans">
      <PageHeader
        icon={Settings}
        title={
          <span className="flex items-center gap-2.5">
            <span>System Settings</span>
            {isEditing && (
              <BadgePill
                variant="amber"
                className="py-0 px-1.5 text-[10px] leading-4 tracking-normal"
              >
                Edit Mode
              </BadgePill>
            )}
          </span>
        }
        subtitle="Global organization identity, QC standards, booking rules, and platform controls."
        actions={
          isEditing ? (
            <>
              <Button
                type="button"
                variant="secondary"
                icon={X}
                disabled={saving}
                onClick={handleCancelEdit}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="settings-form"
                variant="primary"
                icon={Save}
                loading={saving}
                disabled={saving || !hasChanges}
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="primary"
              icon={Edit2}
              disabled={loading}
              onClick={() => setIsEditing(true)}
            >
              Edit Settings
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-6 items-start">
        {/* Left Settings Navigation Rail */}
        <aside className="w-full space-y-3 lg:sticky lg:top-6">
          <div className="water-card rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] p-1.5 shadow-2xs">
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#2B3037] mb-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Configuration
              </span>
            </div>

            <nav aria-label="System settings sections" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1">
              {SETTINGS_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`group w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-xl border transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-[#5A633C] text-white border-[#5A633C] shadow-xs'
                        : 'bg-transparent text-slate-700 dark:text-slate-300 border-transparent hover:bg-[#F3F5F0] dark:hover:bg-[#232721]'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-100 dark:bg-[#22262C] text-slate-500 dark:text-slate-400 group-hover:text-[#5A633C] dark:group-hover:text-[#A4A77E]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-bold block truncate">{tab.title}</span>
                      <span
                        className={`text-[10px] block truncate mt-0.5 ${
                          isActive
                            ? 'text-white/80'
                            : 'text-[#6D6E71] dark:text-[#8D8E92]'
                        }`}
                      >
                        {tab.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Right Content Panel */}
        <form id="settings-form" onSubmit={handleSave} noValidate className="w-full min-w-0">
          {loading ? (
            <div className="water-card rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] p-12 flex items-center justify-center">
              <LoadingSpinner size="md" label="Loading system settings..." />
            </div>
          ) : (
            <div className="w-full min-w-0">
              {/* TAB 1: Organization & Support Contact */}
              {activeTab === 'organization' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  <SectionCard title="Brand Identity" icon={Building2}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Displayed on QA certificates, customer receipts, and headers.
                    </p>

                    {isEditing ? (
                      <div className="space-y-4">
                        <InputField
                          label="System Brand Name"
                          required
                          error={validationErrors.brandName}
                          leftElement={<Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                          value={settings.brandName}
                          onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                          placeholder="No-Tech HVAC Systems"
                        />
                        <InputField
                          label="Parent Company"
                          leftElement={<Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                          value={settings.parentCompany}
                          onChange={(e) => setSettings({ ...settings, parentCompany: e.target.value })}
                          placeholder="Local Mechanical Systems"
                        />
                        <InputField
                          label="Street Address"
                          leftElement={<MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                          value={settings.streetAddress}
                          onChange={(e) => setSettings({ ...settings, streetAddress: e.target.value })}
                          placeholder="4820 Sierra Oaks Dr"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              Country
                            </label>
                            <CustomSelect
                              value={selectedCountryObj?.name || settings.country}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  country: e.target.value,
                                  state: '',
                                  city: '',
                                  zipCode: '',
                                })
                              }
                              searchable
                              searchPlaceholder="Search country..."
                              placeholder="Select country..."
                              options={ALL_COUNTRIES.map((c) => ({
                                label: c.name,
                                value: c.name,
                              }))}
                              className="w-full"
                              size="md"
                            />
                          </div>

                          {availableStates.length > 0 ? (
                            <div>
                              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                State / Province
                              </label>
                              <CustomSelect
                                value={selectedStateObj?.name || settings.state}
                                onChange={(e) =>
                                  setSettings({
                                    ...settings,
                                    state: e.target.value,
                                    city: '',
                                    zipCode: '',
                                  })
                                }
                                searchable
                                searchPlaceholder="Search state..."
                                placeholder="Select state..."
                                options={availableStates.map((s) => ({
                                  label: s.name,
                                  value: s.name,
                                }))}
                                className="w-full"
                                size="md"
                              />
                            </div>
                          ) : (
                            <InputField
                              label="State / Province"
                              value={settings.state}
                              onChange={(e) => setSettings({ ...settings, state: e.target.value })}
                              placeholder="California"
                            />
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {availableCities.length > 0 ? (
                            <div>
                              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                City
                              </label>
                              <CustomSelect
                                value={settings.city}
                                onChange={(e) =>
                                  setSettings({
                                    ...settings,
                                    city: e.target.value,
                                    zipCode: '',
                                  })
                                }
                                searchable
                                searchPlaceholder="Search city..."
                                placeholder="Select city..."
                                options={availableCities.map((c) => ({
                                  label: c.name,
                                  value: c.name,
                                }))}
                                className="w-full"
                                size="md"
                              />
                            </div>
                          ) : (
                            <InputField
                              label="City"
                              value={settings.city}
                              onChange={(e) => setSettings({ ...settings, city: e.target.value })}
                              placeholder="Sacramento"
                            />
                          )}
                          {loadingZips || availableZips.length > 0 ? (
                            <div>
                              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                ZIP / Postal Code
                              </label>
                              <CustomSelect
                                value={settings.zipCode}
                                onChange={(e) =>
                                  setSettings({ ...settings, zipCode: e.target.value })
                                }
                                disabled={loadingZips}
                                searchable
                                searchPlaceholder="Search ZIP / postal code..."
                                placeholder={
                                  loadingZips
                                    ? 'Loading postal codes...'
                                    : 'Select ZIP / postal code...'
                                }
                                options={availableZips.map((zip) => ({
                                  label: zip,
                                  value: zip,
                                }))}
                                className="w-full"
                                size="md"
                              />
                              {validationErrors.zipCode && (
                                <p className="mt-1 text-[11px] font-medium text-red-500">
                                  {validationErrors.zipCode}
                                </p>
                              )}
                            </div>
                          ) : (
                            <InputField
                              label="ZIP / Postal Code"
                              error={validationErrors.zipCode}
                              value={settings.zipCode}
                              onChange={(e) => setSettings({ ...settings, zipCode: e.target.value })}
                              placeholder="95814"
                            />
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <ReadOnlyField label="System Brand Name" value={settings.brandName} icon={Building2} />
                        <ReadOnlyField label="Parent Company" value={settings.parentCompany} icon={Briefcase} />
                        <ReadOnlyField label="Street Address" value={settings.streetAddress} icon={MapPin} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-100 dark:border-[#2B3037]">
                          <ReadOnlyField label="City" value={settings.city} />
                          <ReadOnlyField label="State" value={settings.state} />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <ReadOnlyField label="ZIP / Postal Code" value={settings.zipCode} />
                          <ReadOnlyField label="Country" value={settings.country} />
                        </div>
                      </div>
                    )}
                  </SectionCard>

                  <div className="space-y-6">
                    <SectionCard title="Brand Assets" icon={ImageIcon}>
                      <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                        Logo and browser icon used across the Dashboard, App, and Website.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Brand Logo */}
                        <div className="p-4 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-[#F8FAF6]/70 dark:bg-[#22262C]/70 flex flex-col justify-between gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Brand Logo
                            </span>
                            {isEditing ? (
                              <span className="text-[10px] font-medium text-slate-400">PNG / SVG · Max 2MB</span>
                            ) : (
                              <BadgePill variant={settings.brandLogoUrl ? 'emerald' : 'slate'}>
                                {settings.brandLogoUrl ? 'Active' : 'Not set'}
                              </BadgePill>
                            )}
                          </div>

                          <div className="h-32 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] flex items-center justify-center p-4 overflow-hidden">
                            {settings.brandLogoUrl ? (
                              <img
                                src={settings.brandLogoUrl}
                                alt="Brand logo preview"
                                className="max-h-20 max-w-full object-contain dark:brightness-0 dark:invert"
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-1.5 text-slate-400">
                                <ImageIcon className="w-5 h-5" />
                                <span className="text-xs">No logo uploaded</span>
                              </div>
                            )}
                          </div>

                          {isEditing && (
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2B3037] cursor-pointer transition-colors">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{settings.brandLogoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                  className="sr-only"
                                  onChange={(e) => {
                                    handleAssetUpload('brandLogoUrl', e.target.files?.[0]);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {settings.brandLogoUrl && (
                                <button
                                  type="button"
                                  onClick={() => setSettings((prev) => ({ ...prev, brandLogoUrl: '' }))}
                                  title="Remove logo"
                                  className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Favicon */}
                        <div className="p-4 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-[#F8FAF6]/70 dark:bg-[#22262C]/70 flex flex-col justify-between gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Favicon
                            </span>
                            {isEditing ? (
                              <span className="text-[10px] font-medium text-slate-400">ICO / PNG · 32×32</span>
                            ) : (
                              <BadgePill variant={settings.faviconUrl ? 'emerald' : 'slate'}>
                                {settings.faviconUrl ? 'Active' : 'Not set'}
                              </BadgePill>
                            )}
                          </div>

                          <div className="h-32 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] flex items-center justify-center p-4 overflow-hidden">
                            {settings.faviconUrl ? (
                              <div className="w-16 h-16 rounded-2xl border border-slate-200/80 dark:border-[#383E47] bg-[#F8FAF6] dark:bg-[#22262C] flex items-center justify-center p-2.5">
                                <img
                                  src={settings.faviconUrl}
                                  alt="Favicon preview"
                                  className="w-11 h-11 object-contain"
                                />
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1.5 text-slate-400">
                                <Globe className="w-5 h-5" />
                                <span className="text-xs">No favicon uploaded</span>
                              </div>
                            )}
                          </div>

                          {isEditing && (
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2B3037] cursor-pointer transition-colors">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{settings.faviconUrl ? 'Replace Favicon' : 'Upload Favicon'}</span>
                                <input
                                  type="file"
                                  accept="image/x-icon,image/png,image/svg+xml,image/webp"
                                  className="sr-only"
                                  onChange={(e) => {
                                    handleAssetUpload('faviconUrl', e.target.files?.[0]);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {settings.faviconUrl && (
                                <button
                                  type="button"
                                  onClick={() => setSettings((prev) => ({ ...prev, faviconUrl: '' }))}
                                  title="Remove favicon"
                                  className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </SectionCard>

                    <SectionCard
                      title="Support & Legal Links"
                      icon={Mail}
                      action={<BadgePill variant="olive">App &amp; Website</BadgePill>}
                    >
                      <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                        Used by Contact Support actions and Website footer links.
                      </p>

                      {isEditing ? (
                        <div className="space-y-4">
                          <InputField
                            label="Support Email"
                            type="email"
                            required
                            error={validationErrors.supportEmail}
                            leftElement={<Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                            value={settings.supportEmail}
                            onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                            placeholder="support@notechhvac.com"
                          />
                          <InputField
                            label="Support Phone"
                            error={validationErrors.supportPhone}
                            leftElement={<Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                            value={settings.supportPhone}
                            onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                            placeholder="(800) 555-0199"
                          />
                          <InputField
                            label="Public Website URL"
                            error={validationErrors.websiteUrl}
                            leftElement={<Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                            value={settings.websiteUrl}
                            onChange={(e) => setSettings({ ...settings, websiteUrl: e.target.value })}
                            placeholder="https://notechhvac.com"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <InputField
                              label="Terms of Service URL"
                              error={validationErrors.termsUrl}
                              value={settings.termsUrl}
                              onChange={(e) => setSettings({ ...settings, termsUrl: e.target.value })}
                              placeholder="https://notechhvac.com/terms"
                            />
                            <InputField
                              label="Privacy Policy URL"
                              error={validationErrors.privacyUrl}
                              value={settings.privacyUrl}
                              onChange={(e) => setSettings({ ...settings, privacyUrl: e.target.value })}
                              placeholder="https://notechhvac.com/privacy"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <ReadOnlyField label="Support Email" value={settings.supportEmail} icon={Mail} />
                          <ReadOnlyField label="Support Phone" value={settings.supportPhone} icon={Phone} />
                          <ReadOnlyField label="Public Website URL" value={settings.websiteUrl} icon={Globe} />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <ReadOnlyField label="Terms of Service URL" value={settings.termsUrl} />
                            <ReadOnlyField label="Privacy Policy URL" value={settings.privacyUrl} />
                          </div>
                        </div>
                      )}
                    </SectionCard>
                  </div>
                </div>
              )}

              {/* TAB 2: Installation & QC Standards */}
              {activeTab === 'qc' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <SectionCard
                    title="Telemetry & Photo Thresholds"
                    icon={Sliders}
                  >
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Required handover metrics validated before QC sign-off.
                    </p>

                    {isEditing ? (
                      <div className="space-y-4">
                        <InputField
                          label="Minimum Delta-T Threshold"
                          type="number"
                          min={0}
                          max={100}
                          error={validationErrors.minDeltaT}
                          rightElement={
                            <span className="text-[11px] font-semibold text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">°F</span>
                          }
                          value={settings.minDeltaT}
                          onChange={(e) => setSettings({ ...settings, minDeltaT: e.target.value })}
                        />
                        <InputField
                          label="Minimum Proof Photos Required"
                          type="number"
                          min={0}
                          max={6}
                          error={validationErrors.minProofPhotos}
                          rightElement={
                            <span className="text-[11px] font-semibold text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">photos</span>
                          }
                          value={settings.minProofPhotos}
                          onChange={(e) =>
                            setSettings({ ...settings, minProofPhotos: e.target.value })
                          }
                        />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <ReadOnlyField label="Minimum Delta-T Threshold" value={settings.minDeltaT} suffix="°F" />
                        <ReadOnlyField label="Minimum Proof Photos Required" value={settings.minProofPhotos} suffix="photos" />
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard title="Verification Requirements" icon={ShieldCheck}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Compliance checks enforced across contractor onboarding and installation QC.
                    </p>

                    <div className="divide-y divide-slate-100 dark:divide-[#2B3037] rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2228]/70">
                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Require Certificate of Insurance (COI)
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Contractors must list No-Tech HVAC Systems on their COI prior to approval.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.requireCoILocalMechanicalListed,
                          (val) => setSettings({ ...settings, requireCoILocalMechanicalListed: val }),
                          'Require Certificate of Insurance'
                        )}
                      </div>

                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Require Compartment RFID Scan
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Enforce compartment RFID scan completion before QC sign-off and certificate issuance.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.autoDisallowUnregisteredRFID,
                          (val) => setSettings({ ...settings, autoDisallowUnregisteredRFID: val }),
                          'Require Compartment RFID Scan'
                        )}
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* TAB 3: Booking, Scheduling & Warranty Rules */}
              {activeTab === 'booking' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <SectionCard title="Scheduling & Coverage" icon={CalendarClock}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Booking change windows and standard warranty terms shown to customers.
                    </p>

                    {isEditing ? (
                      <div className="space-y-4">
                        <InputField
                          label="Minimum Reschedule / Cancel Notice"
                          type="number"
                          min={0}
                          max={720}
                          error={validationErrors.rescheduleNoticeHours}
                          rightElement={
                            <span className="text-[11px] font-semibold text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">hours</span>
                          }
                          value={settings.rescheduleNoticeHours}
                          onChange={(e) =>
                            setSettings({ ...settings, rescheduleNoticeHours: e.target.value })
                          }
                        />
                        <InputField
                          label="Standard Warranty Coverage"
                          type="number"
                          min={1}
                          max={50}
                          error={validationErrors.warrantyYears}
                          rightElement={
                            <span className="text-[11px] font-semibold text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">years</span>
                          }
                          value={settings.warrantyYears}
                          onChange={(e) =>
                            setSettings({ ...settings, warrantyYears: e.target.value })
                          }
                        />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <ReadOnlyField label="Minimum Reschedule / Cancel Notice" value={settings.rescheduleNoticeHours} suffix="hours" />
                        <ReadOnlyField label="Standard Warranty Coverage" value={settings.warrantyYears} suffix="years" />
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard title="Contractor Scheduling Permissions" icon={ShieldCheck}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Controls how field technicians coordinate installation windows with customers.
                    </p>

                    <div className="rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2228]/70">
                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Allow Contractor Reschedule Proposals
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Let assigned contractors propose alternative installation windows for customer approval.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.allowContractorReschedule,
                          (val) => setSettings({ ...settings, allowContractorReschedule: val }),
                          'Allow Contractor Reschedule Proposals'
                        )}
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* TAB 4: Notifications */}
              {activeTab === 'notifications' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <SectionCard title="Admin Alert Routing" icon={Mail}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Destination inbox for real-time operational and compliance alerts.
                    </p>

                    {isEditing ? (
                      <InputField
                        label="Admin Alert Email"
                        type="email"
                        error={validationErrors.adminAlertEmail}
                        leftElement={<Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                        value={settings.adminAlertEmail}
                        onChange={(e) => setSettings({ ...settings, adminAlertEmail: e.target.value })}
                        placeholder="ops@notechhvac.com"
                      />
                    ) : (
                      <ReadOnlyField label="Admin Alert Email" value={settings.adminAlertEmail} icon={Mail} />
                    )}
                  </SectionCard>

                  <SectionCard title="Automated Alert Toggles" icon={Bell}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Choose which workflow events trigger email and in-app notifications.
                    </p>

                    <div className="divide-y divide-slate-100 dark:divide-[#2B3037] rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2228]/70">
                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Booking &amp; Schedule Updates
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Notify when reservations are created, rescheduled, or canceled.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.notifyBookings,
                          (val) => setSettings({ ...settings, notifyBookings: val }),
                          'Booking & Schedule Updates'
                        )}
                      </div>

                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Contractor Onboarding Alerts
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Notify admins when a new contractor submits onboarding documents.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.notifyContractorApps,
                          (val) => setSettings({ ...settings, notifyContractorApps: val }),
                          'Contractor Onboarding Alerts'
                        )}
                      </div>

                      <div className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Installation &amp; QC Alerts
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Notify when an installation report is submitted or flagged for QC.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.notifyQcSubmissions,
                          (val) => setSettings({ ...settings, notifyQcSubmissions: val }),
                          'Installation & QC Alerts'
                        )}
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* TAB 5: Platform & Feature Controls */}
              {activeTab === 'platform' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <SectionCard
                    title="Maintenance Mode"
                    icon={Sliders}
                    action={
                      <BadgePill variant={settings.maintenanceMode ? 'amber' : 'emerald'}>
                        {settings.maintenanceMode ? 'Maintenance Active' : 'Live'}
                      </BadgePill>
                    }
                  >
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Broadcast a system-wide maintenance notice across the App and Website.
                    </p>

                    <div className="space-y-4">
                      <div className="p-4 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2228]/70 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            Enable Maintenance Banner
                          </p>
                          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                            Show a planned downtime notice to customers and contractors.
                          </p>
                        </div>
                        {renderToggleOrBadge(
                          settings.maintenanceMode,
                          (val) => setSettings({ ...settings, maintenanceMode: val }),
                          'Maintenance Mode'
                        )}
                      </div>

                      {isEditing ? (
                        <InputField
                          label="Maintenance Banner Message"
                          multiline
                          rows={3}
                          required={Boolean(settings.maintenanceMode)}
                          error={validationErrors.maintenanceMessage}
                          value={settings.maintenanceMessage}
                          onChange={(e) =>
                            setSettings({ ...settings, maintenanceMessage: e.target.value })
                          }
                          placeholder="Enter maintenance notice..."
                        />
                      ) : (
                        <ReadOnlyField label="Maintenance Banner Message" value={settings.maintenanceMessage} multiline />
                      )}
                    </div>
                  </SectionCard>

                  <SectionCard title="App & Website Modules" icon={Globe}>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] -mt-1 mb-4">
                      Toggle optional portals and enforce minimum mobile app versions.
                    </p>

                    <div className="space-y-4">
                      {isEditing ? (
                        <InputField
                          label="Minimum Mobile App Version"
                          error={validationErrors.minAppVersion}
                          leftElement={<Smartphone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />}
                          value={settings.minAppVersion}
                          onChange={(e) => setSettings({ ...settings, minAppVersion: e.target.value })}
                          placeholder="1.0.0"
                        />
                      ) : (
                        <ReadOnlyField label="Minimum Mobile App Version" value={settings.minAppVersion} icon={Smartphone} />
                      )}

                      <div className="divide-y divide-slate-100 dark:divide-[#2B3037] rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2228]/70">
                        <div className="p-4 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                              Enable AI Chatbot
                            </p>
                            <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                              Show the AI HVAC assistant on the Website and Mobile App.
                            </p>
                          </div>
                          {renderToggleOrBadge(
                            settings.enableAiChatbot,
                            (val) => setSettings({ ...settings, enableAiChatbot: val }),
                            'Enable AI Chatbot'
                          )}
                        </div>

                        <div className="p-4 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                              Enable Investor Portal
                            </p>
                            <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                              Allow investor sign-in and allocation requests in the App and Website.
                            </p>
                          </div>
                          {renderToggleOrBadge(
                            settings.enableInvestorPortal,
                            (val) => setSettings({ ...settings, enableInvestorPortal: val }),
                            'Enable Investor Portal'
                          )}
                        </div>
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
