import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Country, State, City } from 'country-state-city';
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Globe,
  Clock,
  Hash,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { DataTable } from '../../components/common/DataTable';
import { InputField } from '../../components/common/InputField';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const US_STATE_TIMEZONES = {
  Alabama: 'America/Chicago',
  Alaska: 'America/Anchorage',
  Arizona: 'America/Phoenix',
  Arkansas: 'America/Chicago',
  California: 'America/Los_Angeles',
  Colorado: 'America/Denver',
  Connecticut: 'America/New_York',
  Delaware: 'America/New_York',
  'District of Columbia': 'America/New_York',
  Florida: 'America/New_York',
  Georgia: 'America/New_York',
  Hawaii: 'Pacific/Honolulu',
  Idaho: 'America/Denver',
  Illinois: 'America/Chicago',
  Indiana: 'America/New_York',
  Iowa: 'America/Chicago',
  Kansas: 'America/Chicago',
  Kentucky: 'America/New_York',
  Louisiana: 'America/Chicago',
  Maine: 'America/New_York',
  Maryland: 'America/New_York',
  Massachusetts: 'America/New_York',
  Michigan: 'America/New_York',
  Minnesota: 'America/Chicago',
  Mississippi: 'America/Chicago',
  Missouri: 'America/Chicago',
  Montana: 'America/Denver',
  Nebraska: 'America/Chicago',
  Nevada: 'America/Los_Angeles',
  'New Hampshire': 'America/New_York',
  'New Jersey': 'America/New_York',
  'New Mexico': 'America/Denver',
  'New York': 'America/New_York',
  'North Carolina': 'America/New_York',
  'North Dakota': 'America/Chicago',
  Ohio: 'America/New_York',
  Oklahoma: 'America/Chicago',
  Oregon: 'America/Los_Angeles',
  Pennsylvania: 'America/New_York',
  'Rhode Island': 'America/New_York',
  'South Carolina': 'America/New_York',
  'South Dakota': 'America/Chicago',
  Tennessee: 'America/Chicago',
  Texas: 'America/Chicago',
  Utah: 'America/Denver',
  Vermont: 'America/New_York',
  Virginia: 'America/New_York',
  Washington: 'America/Los_Angeles',
  'West Virginia': 'America/New_York',
  Wisconsin: 'America/Chicago',
  Wyoming: 'America/Denver',
};

const ALL_COUNTRIES = Country.getAllCountries();
const CITY_ZIP_CACHE = new Map();

const suggestHubCode = (regionName, countryName, existingRegions, excludeId) => {
  const words = String(regionName || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length === 0) return '';

  const nameToken =
    words.length === 1
      ? words[0].slice(0, 4)
      : words
        .slice(0, 4)
        .map((w) => w[0])
        .join('');
  if (!nameToken) return '';

  const prefix = nameToken;

  const used = new Set(
    existingRegions
      .filter((r) => r.id !== excludeId)
      .map((r) => String(r.code || '').toUpperCase())
  );
  let num = 1;
  while (used.has(`${prefix}-${String(num).padStart(2, '0')}`)) {
    num += 1;
  }
  return `${prefix}-${String(num).padStart(2, '0')}`;
};

export const RegionsPage = () => {
  const { addToast } = useApp();
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilters, setActiveFilters] = useState({ status: 'all' });

  // View Details & Add / Edit SlideOver State
  const [viewRegion, setViewRegion] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingRegion, setEditingRegion] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    state: '',
    country: 'United States',
    timezone: '',
    cities: '',
    zipCodes: '',
    description: '',
    isActive: true,
  });
  const [formErrors, setFormErrors] = useState({});
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [customCodeMode, setCustomCodeMode] = useState(false);
  const [loadingZips, setLoadingZips] = useState(false);
  const [zipInput, setZipInput] = useState('');
  const [suggestedZips, setSuggestedZips] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [activeCityForZips, setActiveCityForZips] = useState('');
  const [coverageRows, setCoverageRows] = useState([]);
  const [editingCoverageState, setEditingCoverageState] = useState(null);
  const [, setZipCacheVersion] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Confirmation State
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchRegions = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setRegions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('regions')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;

      setRegions(
        (data || []).map((row) => ({
          ...row,
          status: row.is_active ? 'Active' : 'Inactive',
        }))
      );
    } catch (err) {
      addToast(err?.message || 'Failed to load regions from Supabase', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchRegions();
  }, [fetchRegions]);

  const openAddPanel = () => {
    setEditingRegion(null);
    setCodeManuallyEdited(false);
    setCustomCodeMode(false);
    setZipInput('');
    setSuggestedZips([]);
    setShowSuggestions(true);
    setLoadingZips(false);
    setCoverageRows([]);
    setEditingCoverageState(null);
    setFormData({
      name: '',
      code: '',
      state: '',
      country: 'United States',
      timezone: '',
      cities: '',
      zipCodes: '',
      description: '',
      isActive: true,
    });
    setFormErrors({});
    setPanelOpen(true);
  };

  const openEditPanel = (region) => {
    setEditingRegion(region);
    setCodeManuallyEdited(true);
    setCustomCodeMode(true);
    setZipInput('');
    setSuggestedZips([]);
    setShowSuggestions(true);
    setLoadingZips(false);
    setEditingCoverageState(null);

    const countryName = region.country || 'United States';
    const countryObj =
      ALL_COUNTRIES.find((c) => c.name === countryName) ||
      ALL_COUNTRIES.find((c) => c.isoCode === 'US');
    const savedStates = String(region.state || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const savedCities = Array.isArray(region.cities)
      ? region.cities
      : String(region.cities || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
    const savedZips = Array.isArray(region.zip_codes)
      ? region.zip_codes
      : String(region.zip_codes || '')
        .split(',')
        .map((z) => z.trim())
        .filter(Boolean);

    if (savedStates.length > 0) {
      const countryStates = countryObj ? State.getStatesOfCountry(countryObj.isoCode) : [];
      const assignedCities = new Set();
      const rows = savedStates.map((stName) => {
        const stObj = countryStates.find((s) => s.name === stName);
        const stCityNames =
          countryObj && stObj
            ? new Set(
                (City.getCitiesOfState(countryObj.isoCode, stObj.isoCode) || []).map((c) =>
                  c.name.toLowerCase()
                )
              )
            : new Set();
        const matchedCities = savedCities.filter((c) => {
          if (assignedCities.has(c)) return false;
          if (stCityNames.has(c.toLowerCase())) {
            assignedCities.add(c);
            return true;
          }
          return false;
        });
        return { state: stName, cities: matchedCities, zipCodes: [] };
      });
      const leftoverCities = savedCities.filter((c) => !assignedCities.has(c));
      if (rows.length > 0) {
        rows[0] = {
          ...rows[0],
          cities: [...rows[0].cities, ...leftoverCities],
          zipCodes: savedZips,
        };
      }
      setCoverageRows(rows);

      if (countryObj?.isoCode) {
        const prefetchJobs = rows.flatMap((row) => {
          const stObj = countryStates.find((s) => s.name === row.state);
          if (!stObj?.isoCode) return [];
          return row.cities.map((c) => fetchCityPostalCodes(c, countryObj.isoCode, stObj.isoCode));
        });
        if (prefetchJobs.length > 0) {
          setLoadingZips(true);
          Promise.all(prefetchJobs)
            .then(() => {
              const matchedByState = rows.map((row) => {
                const stObj = countryStates.find((s) => s.name === row.state);
                const stateZipSet = new Set(
                  stObj?.isoCode
                    ? row.cities.flatMap(
                        (c) =>
                          CITY_ZIP_CACHE.get(
                            `${countryObj.isoCode}:${stObj.isoCode}:${c.toLowerCase()}`
                          ) || []
                      )
                    : []
                );
                return {
                  ...row,
                  zipCodes: savedZips.filter((z) => stateZipSet.has(z)),
                };
              });
              const allMatched = new Set(matchedByState.flatMap((r) => r.zipCodes));
              const unmatched = savedZips.filter((z) => !allMatched.has(z));
              if (unmatched.length > 0 && matchedByState.length > 0) {
                matchedByState[0] = {
                  ...matchedByState[0],
                  zipCodes: [...new Set([...matchedByState[0].zipCodes, ...unmatched])],
                };
              }
              setCoverageRows(matchedByState);
              setZipCacheVersion((v) => v + 1);
            })
            .finally(() => setLoadingZips(false));
        }
      }
    } else {
      setCoverageRows([]);
    }

    setFormData({
      name: region.name || '',
      code: region.code || '',
      state: '',
      country: countryName,
      timezone: region.timezone || '',
      cities: '',
      zipCodes: '',
      description: region.description || '',
      isActive: region.is_active !== false,
    });
    setFormErrors({});
    setPanelOpen(true);
  };

  const selectedCountryObj = useMemo(
    () => ALL_COUNTRIES.find((c) => c.name === formData.country) || ALL_COUNTRIES.find((c) => c.isoCode === 'US'),
    [formData.country]
  );

  const availableStates = useMemo(
    () => (selectedCountryObj ? State.getStatesOfCountry(selectedCountryObj.isoCode) : []),
    [selectedCountryObj]
  );

  const selectedStateObj = useMemo(
    () => availableStates.find((s) => s.name === formData.state),
    [availableStates, formData.state]
  );

  const availableCities = useMemo(() => {
    if (!selectedCountryObj || !selectedStateObj) return [];
    const cities = City.getCitiesOfState(selectedCountryObj.isoCode, selectedStateObj.isoCode) || [];
    const seen = new Set();
    return cities.filter((c) => {
      if (!c.name || seen.has(c.name)) return false;
      seen.add(c.name);
      return true;
    });
  }, [selectedCountryObj, selectedStateObj]);

  const selectedCities = useMemo(
    () =>
      formData.cities
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
    [formData.cities]
  );

  const selectedZipCodes = useMemo(
    () => [
      ...new Set(
        formData.zipCodes
          .split(',')
          .map((z) => z.trim())
          .filter(Boolean)
      ),
    ],
    [formData.zipCodes]
  );

  const availableSuggestedZips = useMemo(
    () => suggestedZips.filter((z) => !selectedZipCodes.includes(z)),
    [suggestedZips, selectedZipCodes]
  );

  const isValidPostalCode = (code) => /^[A-Za-z0-9\s-]{3,10}$/.test(code.trim());

  const addZipCodesToSelection = (rawInput) => {
    const tokens = rawInput
      .split(/[,\n]+/)
      .map((z) => z.trim().toUpperCase())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const invalid = tokens.find((z) => !isValidPostalCode(z));
    if (invalid) {
      setFormErrors((prev) => ({
        ...prev,
        zipCodes: `Invalid ZIP / postal code "${invalid}". Use 3–10 letters/numbers (e.g. 75201 or 752 prefix).`,
      }));
      return;
    }

    setFormErrors((prev) => ({ ...prev, zipCodes: '' }));
    setFormData((prev) => {
      const existing = prev.zipCodes
        .split(',')
        .map((z) => z.trim())
        .filter(Boolean);
      return {
        ...prev,
        zipCodes: [...new Set([...existing, ...tokens])].join(', '),
      };
    });
    setZipInput('');
  };

  const removeZipFromSelection = (zip) => {
    setFormErrors((prev) => ({ ...prev, zipCodes: '' }));
    setFormData((prev) => ({
      ...prev,
      zipCodes: selectedZipCodes.filter((z) => z !== zip).join(', '),
    }));
  };

  const fetchCityPostalCodes = useCallback(
    async (cityName, countryIso, stateIso) => {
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

      // Free India Post fallback when Zippopotam lacks an Indian city entry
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
    },
    []
  );

  const selectCityForZips = async (cityName) => {
    if (!cityName) return;
    setActiveCityForZips(cityName);
    setShowSuggestions(true);
    if (selectedCountryObj?.isoCode && selectedStateObj?.isoCode) {
      const cacheKey = `${selectedCountryObj.isoCode}:${selectedStateObj.isoCode}:${cityName.toLowerCase()}`;
      if (!CITY_ZIP_CACHE.has(cacheKey)) {
        setLoadingZips(true);
        const zips = await fetchCityPostalCodes(
          cityName,
          selectedCountryObj.isoCode,
          selectedStateObj.isoCode
        );
        setLoadingZips(false);
        if (zips.length > 0) {
          setSuggestedZips((prev) => [...new Set([...prev, ...zips])]);
        }
      }
    }
  };

  const addCityToSelection = async (cityName) => {
    if (!cityName || selectedCities.includes(cityName)) return;
    setActiveCityForZips(cityName);
    setFormData((prev) => ({
      ...prev,
      cities: [...selectedCities, cityName].join(', '),
    }));

    if (selectedCountryObj?.isoCode && selectedStateObj?.isoCode) {
      setLoadingZips(true);
      const zips = await fetchCityPostalCodes(
        cityName,
        selectedCountryObj.isoCode,
        selectedStateObj.isoCode
      );
      setLoadingZips(false);

      if (zips.length > 0) {
        setShowSuggestions(true);
        setSuggestedZips((prev) => [...new Set([...prev, ...zips])]);
      }
    }
  };

  const removeCityFromSelection = (cityName) => {
    const remainingCities = selectedCities.filter((c) => c !== cityName);
    const countryIso = selectedCountryObj?.isoCode;
    const stateIso = selectedStateObj?.isoCode;

    if (activeCityForZips === cityName) {
      setActiveCityForZips(remainingCities[remainingCities.length - 1] || '');
    }

    if (countryIso && stateIso) {
      const remainingSuggestions = [
        ...new Set(
          remainingCities.flatMap(
            (c) =>
              CITY_ZIP_CACHE.get(`${countryIso}:${stateIso}:${c.toLowerCase()}`) || []
          )
        ),
      ];
      setSuggestedZips(remainingSuggestions);
    }

    setFormData((prev) => ({
      ...prev,
      cities: remainingCities.join(', '),
    }));
  };

  const addStateToCoverage = (stateName) => {
    if (!stateName) return;
    setFormErrors((prev) => ({ ...prev, state: '' }));
    setCoverageRows((prev) => {
      if (prev.some((r) => r.state.toLowerCase() === stateName.toLowerCase())) {
        return prev;
      }
      return [...prev, { state: stateName, cities: [], zipCodes: [] }];
    });

    const stateTz =
      formData.country === 'United States'
        ? US_STATE_TIMEZONES[stateName]
        : selectedCountryObj?.timezones?.[0]?.zoneName;
    if (stateTz && !formData.timezone) {
      setFormData((prev) => ({ ...prev, timezone: prev.timezone || stateTz }));
    }
  };

  const removeStateFromCoverage = (stateName) => {
    setCoverageRows((prev) => prev.filter((r) => r.state !== stateName));
  };

  const addCityToStateRow = async (stateName, cityName) => {
    if (!stateName || !cityName) return;
    setFormErrors((prev) => ({ ...prev, state: '' }));
    setCoverageRows((prev) =>
      prev.map((row) =>
        row.state === stateName && !row.cities.includes(cityName)
          ? { ...row, cities: [...row.cities, cityName] }
          : row
      )
    );

    const countryIso = selectedCountryObj?.isoCode;
    const stateObj = availableStates.find((s) => s.name === stateName);
    if (countryIso && stateObj?.isoCode) {
      setLoadingZips(true);
      await fetchCityPostalCodes(cityName, countryIso, stateObj.isoCode);
      setLoadingZips(false);
      setShowSuggestions(true);
      setZipCacheVersion((v) => v + 1);
    }
  };

  const removeCityFromStateRow = (stateName, cityName) => {
    const countryIso = selectedCountryObj?.isoCode;
    const stateObj = availableStates.find((s) => s.name === stateName);
    const stateIso = stateObj?.isoCode;

    setCoverageRows((prev) =>
      prev.map((row) => {
        if (row.state !== stateName) return row;
        const remainingCities = row.cities.filter((c) => c !== cityName);
        if (!countryIso || !stateIso) {
          return { ...row, cities: remainingCities };
        }
        const removedZips =
          CITY_ZIP_CACHE.get(`${countryIso}:${stateIso}:${cityName.toLowerCase()}`) || [];
        const keepZips = new Set(
          remainingCities.flatMap(
            (c) => CITY_ZIP_CACHE.get(`${countryIso}:${stateIso}:${c.toLowerCase()}`) || []
          )
        );
        const removeSet = new Set(removedZips.filter((z) => !keepZips.has(z)));
        return {
          ...row,
          cities: remainingCities,
          zipCodes: row.zipCodes.filter((z) => !removeSet.has(z)),
        };
      })
    );
  };

  const clearCitiesFromStateRow = (stateName) => {
    setCoverageRows((prev) =>
      prev.map((row) =>
        row.state === stateName ? { ...row, cities: [], zipCodes: [] } : row
      )
    );
  };

  const addZipsToStateRow = (stateName, zipsToAdd) => {
    const clean = (Array.isArray(zipsToAdd) ? zipsToAdd : [zipsToAdd])
      .map((z) => String(z || '').trim().toUpperCase())
      .filter((z) => z && isValidPostalCode(z));
    if (clean.length === 0) return;

    setFormErrors((prev) => ({ ...prev, zipCodes: '' }));
    setCoverageRows((prev) =>
      prev.map((row) =>
        row.state === stateName
          ? { ...row, zipCodes: [...new Set([...row.zipCodes, ...clean])] }
          : row
      )
    );
  };

  const removeZipFromStateRow = (stateName, zipToRemove) => {
    setFormErrors((prev) => ({ ...prev, zipCodes: '' }));
    setCoverageRows((prev) =>
      prev.map((row) =>
        row.state === stateName
          ? { ...row, zipCodes: row.zipCodes.filter((z) => z !== zipToRemove) }
          : row
      )
    );
  };

  const timezoneOptions = useMemo(() => {
    const zones = (selectedCountryObj?.timezones || []).map((tz) => ({
      label: `${tz.zoneName} (${tz.gmtOffsetName || tz.abbreviation || ''})`.trim(),
      value: tz.zoneName,
    }));
    const seen = new Set(zones.map((z) => z.value));
    if (formData.timezone && !seen.has(formData.timezone)) {
      zones.unshift({ label: formData.timezone, value: formData.timezone });
    }
    return [{ label: 'Select timezone (optional)', value: '' }, ...zones];
  }, [selectedCountryObj, formData.timezone]);

  const handleSaveRegion = async (e) => {
    e.preventDefault();
    if (!supabase || isSubmitting) return;

    const trimmedName = formData.name.trim();
    const trimmedCode = formData.code.trim().toUpperCase();
    const trimmedState = formData.state.trim();
    const trimmedCountry = formData.country.trim();
    const trimmedTimezone = formData.timezone.trim();
    const parsedCities = [...new Set(
      formData.cities
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    )];
    const parsedZipCodes = [...new Set(
      formData.zipCodes
        .split(',')
        .map((z) => z.trim())
        .filter(Boolean)
    )];
    const trimmedDescription = formData.description.trim();

    const mergedRows = [...coverageRows];
    if (trimmedState) {
      const draftRow = {
        state: trimmedState,
        cities: parsedCities,
        zipCodes: parsedZipCodes,
      };
      const targetKey = editingCoverageState || trimmedState;
      const existingIdx = mergedRows.findIndex(
        (r) => r.state.toLowerCase() === targetKey.toLowerCase()
      );
      if (existingIdx >= 0) {
        mergedRows[existingIdx] = draftRow;
      } else {
        mergedRows.push(draftRow);
      }
    }

    const allStates = [...new Set(mergedRows.map((r) => r.state).filter(Boolean))];
    const allCities = [...new Set(mergedRows.flatMap((r) => r.cities))];
    const allZipCodes = [...new Set(mergedRows.flatMap((r) => r.zipCodes))];

    const errors = {};
    if (!trimmedName) {
      errors.name = 'Region name is required.';
    } else if (trimmedName.length < 2) {
      errors.name = 'Region name must be at least 2 characters.';
    }
    if (!trimmedCode) {
      errors.code = 'Region code is required.';
    } else if (!/^[A-Z0-9-]{2,16}$/.test(trimmedCode)) {
      errors.code = 'Use 2–16 uppercase letters, numbers, or hyphens.';
    }
    if (allStates.length === 0) {
      errors.state = 'Select at least one State / Province.';
    } else {
      const stateWithoutCity = mergedRows.find((r) => r.cities.length === 0);
      if (stateWithoutCity) {
        errors.state = `Select at least one city for ${stateWithoutCity.state}.`;
      }
    }
    if (allZipCodes.some((z) => !/^[A-Za-z0-9\s-]{3,10}$/.test(z))) {
      errors.zipCodes = 'Enter valid ZIP / postal codes separated by commas.';
    }

    const duplicateName = regions.find(
      (r) =>
        r.name.toLowerCase() === trimmedName.toLowerCase() &&
        r.id !== editingRegion?.id
    );
    if (duplicateName) {
      errors.name = 'A region with this name already exists.';
    }

    const duplicateCode = regions.find(
      (r) =>
        trimmedCode &&
        String(r.code || '').toUpperCase() === trimmedCode &&
        r.id !== editingRegion?.id
    );
    if (duplicateCode) {
      errors.code = 'This region code is already in use.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        code: trimmedCode,
        state: allStates.join(', '),
        country: trimmedCountry || 'United States',
        timezone: trimmedTimezone || null,
        cities: allCities,
        zip_codes: allZipCodes,
        description: trimmedDescription || null,
        is_active: formData.isActive,
      };

      if (editingRegion) {
        const { error } = await supabase
          .from('regions')
          .update(payload)
          .eq('id', editingRegion.id);
        if (error) throw error;
        addToast(`Region "${trimmedName}" updated`, 'success');
      } else {
        const { error } = await supabase.from('regions').insert(payload);
        if (error) throw error;
        addToast(`Region "${trimmedName}" added`, 'success');
      }

      setPanelOpen(false);
      await fetchRegions();
    } catch (err) {
      addToast(err?.message || 'Failed to save region', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteRegion = async () => {
    if (!deleteTarget || !supabase || isDeleting) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from('regions')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;

      setRegions((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      addToast(`Region "${deleteTarget.name}" deleted`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete region', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Region Name',
      sortable: true,
      width: '28%',
      render: (val) => (
        <span className="font-semibold text-xs text-slate-900 dark:text-white">
          {val}
        </span>
      ),
    },
    {
      key: 'code',
      label: 'Region Code',
      sortable: true,
      width: '14%',
      render: (val) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'state',
      label: 'State / Province',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'country',
      label: 'Country',
      sortable: true,
      width: '16%',
      render: (val) => (
        <span className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
          {val || 'United States'}
        </span>
      ),
    },
    {
      key: 'timezone',
      label: 'Timezone',
      sortable: true,
      width: '14%',
      render: (val) => (
        <span className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '10%',
      isStatus: true,
    },
  ];

  const filterOptions = [
    {
      key: 'status',
      label: 'All Statuses',
      options: [
        { label: 'Active', value: 'Active' },
        { label: 'Inactive', value: 'Inactive' },
      ],
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={MapPin}
        title="Regions"
        subtitle="Manage active service hubs and regional territories for checkout and dispatch."
        actions={
          <Button size="md" icon={Plus} onClick={openAddPanel}>
            Add Region
          </Button>
        }
      />

      <DataTable
        compact
        columns={columns}
        data={regions}
        onRowClick={(row) => setViewRegion(row)}
        searchPlaceholder="Search region name, code, state..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={filterOptions}
        activeFilters={activeFilters}
        onFilterChange={(key, value) =>
          setActiveFilters((prev) => ({ ...prev, [key]: value }))
        }
        pageSize={10}
        rowActions={(row) => [
          {
            label: 'View Details',
            icon: Eye,
            onClick: () => setViewRegion(row),
          },
          {
            label: 'Edit Region',
            icon: Edit2,
            onClick: () => openEditPanel(row),
          },
          { divider: true },
          {
            label: 'Delete Region',
            icon: Trash2,
            variant: 'danger',
            onClick: () => setDeleteTarget(row),
          },
        ]}
        emptyTitle={loading ? 'Loading regions...' : 'No regions configured'}
        emptyMessage={
          loading
            ? 'Fetching service regions from Supabase.'
            : 'Add your first service region to standardize checkout and contractor dispatch.'
        }
      />

      {/* View Region Details SlideOver */}
      <SlideOverPanel
        isOpen={!!viewRegion}
        onClose={() => setViewRegion(null)}
        title={viewRegion?.name || 'Region Details'}
        subtitle="Service hub configuration and regional availability."
        icon={MapPin}
        footer={
          <>
            <Button variant="secondary" onClick={() => setViewRegion(null)}>
              Close
            </Button>
            <Button
              icon={Edit2}
              onClick={() => {
                const target = viewRegion;
                setViewRegion(null);
                if (target) openEditPanel(target);
              }}
            >
              Edit Region
            </Button>
          </>
        }
      >
        {viewRegion && (
          <div className="space-y-5 font-sans">
            {/* Clean Status & Hub Header Strip */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-[#2B3037]">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-[#22262C] text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-[#383E47]">
                  {viewRegion.code || '—'}
                </span>
                <span className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                  {viewRegion.state || '—'}, {viewRegion.country || 'United States'}
                </span>
              </div>
              <StatusPill status={viewRegion.status} size="sm" />
            </div>

            {/* Single Clean Divided Specification List */}
            <div className="rounded-xl border border-slate-200/90 dark:border-[#30363F] bg-white dark:bg-[#1B1F24] divide-y divide-slate-100 dark:divide-[#282D35] overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#6D6E71] dark:text-[#8D8E92] font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
                  <span>Region Name</span>
                </span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {viewRegion.name}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#6D6E71] dark:text-[#8D8E92] font-medium">
                  <Hash className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
                  <span>Region Code</span>
                </span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {viewRegion.code || '—'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#6D6E71] dark:text-[#8D8E92] font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
                  <span>State / Province</span>
                </span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {viewRegion.state || '—'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#6D6E71] dark:text-[#8D8E92] font-medium">
                  <Globe className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
                  <span>Country</span>
                </span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {viewRegion.country || 'United States'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#6D6E71] dark:text-[#8D8E92] font-medium">
                  <Clock className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
                  <span>Timezone</span>
                </span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {viewRegion.timezone || 'Not Specified'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-start justify-between gap-4 text-xs">
                <span className="text-[#6D6E71] dark:text-[#8D8E92] font-medium flex-shrink-0">
                  Cities
                </span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {Array.isArray(viewRegion.cities) && viewRegion.cities.length > 0
                    ? viewRegion.cities.join(', ')
                    : '—'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-start justify-between gap-4 text-xs">
                <span className="text-[#6D6E71] dark:text-[#8D8E92] font-medium flex-shrink-0">
                  ZIP / Postal Codes
                </span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {Array.isArray(viewRegion.zip_codes) && viewRegion.zip_codes.length > 0
                    ? viewRegion.zip_codes.join(', ')
                    : '—'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-start justify-between gap-4 text-xs">
                <span className="text-[#6D6E71] dark:text-[#8D8E92] font-medium flex-shrink-0">
                  Description
                </span>
                <span className="text-slate-700 dark:text-slate-300 text-right">
                  {viewRegion.description || '—'}
                </span>
              </div>
            </div>

            {/* Metadata Footer */}
            <div className="rounded-xl border border-slate-200/80 dark:border-[#30363F] bg-slate-50/70 dark:bg-[#181B20] px-4 py-3 flex items-center justify-between gap-4 text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
              <div>
                <span className="block text-[10px] uppercase tracking-wider">Created</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {viewRegion.created_at
                    ? new Date(viewRegion.created_at).toLocaleString()
                    : '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[10px] uppercase tracking-wider">Last Updated</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {viewRegion.updated_at
                    ? new Date(viewRegion.updated_at).toLocaleString()
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        )}
      </SlideOverPanel>

      {/* Add / Edit Region SlideOver */}
      <SlideOverPanel
        isOpen={panelOpen}
        onClose={() => {
          if (isSubmitting) return;
          setPanelOpen(false);
        }}
        title={editingRegion ? 'Edit Service Region' : 'Add Service Region'}
        subtitle="Configure regional hub availability for customer checkout and contractor matching."
        idChip={editingRegion?.code}
        icon={MapPin}
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => setPanelOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="region-form"
              loading={isSubmitting}
            >
              {editingRegion ? 'Save Changes' : 'Add Region'}
            </Button>
          </div>
        }
      >
        <form
          id="region-form"
          noValidate
          onSubmit={handleSaveRegion}
          className="space-y-4 text-xs"
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField
                label="Region Name"
                required
                error={formErrors.name}
                placeholder="e.g. Dallas-Fort Worth Metro"
                value={formData.name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setFormErrors((prev) => ({
                    ...prev,
                    name: '',
                    ...(!editingRegion && !codeManuallyEdited ? { code: '' } : {}),
                  }));
                  setFormData((prev) => ({
                    ...prev,
                    name: nextName,
                    code:
                      !editingRegion && !codeManuallyEdited
                        ? suggestHubCode(nextName, prev.country, regions, editingRegion?.id)
                        : prev.code,
                  }));
                }}
              />

              <InputField
                label="Region Code"
                required
                error={formErrors.code}
                readOnly={!customCodeMode}
                className={`uppercase placeholder:normal-case pr-20 ${!customCodeMode
                  ? 'bg-slate-50/90 dark:bg-[#14171B] text-slate-600 dark:text-slate-300 cursor-default'
                  : ''
                  }`}
                placeholder={
                  formData.name.trim()
                    ? 'Auto-generated'
                    : 'Enter region name first'
                }
                value={formData.code}
                onChange={(e) => {
                  if (!customCodeMode) return;
                  setCodeManuallyEdited(true);
                  setFormErrors((prev) => ({ ...prev, code: '' }));
                  setFormData((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase(),
                  }));
                }}
                rightElement={
                  <button
                    type="button"
                    onClick={() => {
                      const nextManual = !customCodeMode;
                      setCustomCodeMode(nextManual);
                      setCodeManuallyEdited(nextManual);
                      setFormErrors((prev) => ({ ...prev, code: '' }));
                      if (!nextManual && formData.name.trim()) {
                        setFormData((prev) => ({
                          ...prev,
                          code: suggestHubCode(formData.name, formData.country, regions, editingRegion?.id),
                        }));
                      }
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline cursor-pointer"
                  >
                    {customCodeMode ? 'Auto' : 'Manual'}
                  </button>
                }
              />
            </div>

            {editingRegion && (
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Status <span className="text-red-500 ml-0.5">*</span>
                </label>
                <CustomSelect
                  value={formData.isActive ? 'Active' : 'Inactive'}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      isActive: e.target.value === 'Active',
                    }))
                  }
                  options={[
                    { label: 'Active', value: 'Active' },
                    { label: 'Inactive', value: 'Inactive' },
                  ]}
                  className="w-full"
                  size="md"
                />
              </div>
            )}
          </div>

          {/* Geographical Coverage */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <p className="font-sans text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Geographical Coverage
                </p>
                {coverageRows.length > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#5A633C]/10 text-[#5A633C] dark:bg-[#A4A77E]/15 dark:text-[#A4A77E]">
                    {coverageRows.length} {coverageRows.length === 1 ? 'State' : 'States'}
                  </span>
                )}
              </div>

              <div className="w-56">
                <CustomSelect
                  value=""
                  onChange={(e) => addStateToCoverage(e.target.value)}
                  searchable
                  searchPlaceholder="Search state..."
                  placeholder="Select state..."
                  options={availableStates
                    .filter((s) => !coverageRows.some((r) => r.state === s.name))
                    .map((s) => ({ label: s.name, value: s.name }))}
                  className="w-full"
                  size="md"
                />
              </div>
            </div>

            {formErrors.state && (
              <div className="rounded-lg bg-red-50/80 dark:bg-red-500/10 border border-red-200/80 dark:border-red-500/20 px-3 py-2 text-[11px] text-[#B4443C] dark:text-red-400 font-medium">
                {formErrors.state}
              </div>
            )}

            {coverageRows.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01] px-4 py-6 text-center space-y-1">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  No states selected yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Choose a state from <span className="font-semibold text-[#5A633C] dark:text-[#A4A77E]">Select state...</span> above to configure its cities and ZIP codes.
                </p>
              </div>
            )}

            {coverageRows.map((row) => {
              const countryIso = selectedCountryObj?.isoCode;
              const stateObj = availableStates.find((s) => s.name === row.state);
              const stateIso = stateObj?.isoCode;
              const stateCitiesList = (() => {
                if (!countryIso || !stateIso) return [];
                const raw = City.getCitiesOfState(countryIso, stateIso) || [];
                const seen = new Set();
                return raw.filter((c) => {
                  if (!c.name || seen.has(c.name)) return false;
                  seen.add(c.name);
                  return true;
                });
              })();

              const assignedZips = new Set();
              const cityEntries = row.cities.map((city) => {
                const cacheZips =
                  countryIso && stateIso
                    ? CITY_ZIP_CACHE.get(`${countryIso}:${stateIso}:${city.toLowerCase()}`) || []
                    : [];
                const citySelected = cacheZips.filter((z) => row.zipCodes.includes(z));
                citySelected.forEach((z) => assignedZips.add(z));
                const cityAvailable = cacheZips.filter((z) => !row.zipCodes.includes(z));
                return { city, citySelected, cityAvailable, hasCache: cacheZips.length > 0 };
              });

              const allRemainingZips = [
                ...new Set(cityEntries.flatMap((e) => e.cityAvailable)),
              ];
              const anyCityHasCache = cityEntries.some((e) => e.hasCache);
              const otherSelectedZips = row.zipCodes.filter((z) => !assignedZips.has(z));
              if (otherSelectedZips.length > 0 && cityEntries.length === 1) {
                cityEntries[0] = {
                  ...cityEntries[0],
                  citySelected: [...new Set([...cityEntries[0].citySelected, ...otherSelectedZips])],
                };
              }

              return (
                <div
                  key={row.state}
                  className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.02] p-3.5 space-y-3"
                >
                  <div className={`flex items-start justify-between gap-3 ${row.cities.length > 0 ? 'pb-3 border-b border-slate-200/70 dark:border-white/10' : ''}`}>
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          {row.state}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10">
                          {row.cities.length} {row.cities.length === 1 ? 'city' : 'cities'} selected
                        </span>
                        {row.zipCodes.length > 0 && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#5A633C]/10 text-[#5A633C] dark:bg-[#A4A77E]/15 dark:text-[#A4A77E]">
                            {row.zipCodes.length} {row.zipCodes.length === 1 ? 'ZIP' : 'ZIPs'} selected
                          </span>
                        )}
                      </div>

                      <div className="w-64 max-w-full">
                        <CustomSelect
                          value=""
                          onChange={(e) => addCityToStateRow(row.state, e.target.value)}
                          searchable
                          searchPlaceholder="Search city..."
                          placeholder={
                            stateCitiesList.length > 0
                              ? 'Select city...'
                              : 'No preset cities'
                          }
                          options={stateCitiesList
                            .filter((c) => !row.cities.includes(c.name))
                            .map((c) => ({ label: c.name, value: c.name }))}
                          className="w-full"
                          size="md"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeStateFromCoverage(row.state)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-[#B4443C] hover:bg-red-50 dark:hover:text-red-400 dark:hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                      aria-label={`Remove ${row.state}`}
                      title={`Remove ${row.state}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {row.cities.length > 0 && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[#5A633C]/25 dark:border-[#A4A77E]/25 bg-[#5A633C]/[0.04] dark:bg-[#A4A77E]/[0.06] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#5A633C] dark:text-[#A4A77E]">
                            {loadingZips
                              ? 'Loading ZIPs for selected cities...'
                              : `Available ZIPs to Select (${allRemainingZips.length})`}
                          </span>
                          {!loadingZips && allRemainingZips.length > 0 && (
                            <div className="flex items-center gap-2.5">
                              {allRemainingZips.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => addZipsToStateRow(row.state, allRemainingZips)}
                                  className="text-[11px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline cursor-pointer"
                                >
                                  Add all ({allRemainingZips.length})
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setShowSuggestions((prev) => !prev)}
                                className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
                              >
                                {showSuggestions ? 'Hide' : 'Show'}
                              </button>
                            </div>
                          )}
                        </div>

                        {!loadingZips && allRemainingZips.length === 0 ? (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {anyCityHasCache
                              ? 'All available ZIPs have been selected.'
                              : 'No preset ZIPs found for the selected cities.'}
                          </p>
                        ) : showSuggestions && allRemainingZips.length > 0 ? (
                          <div className="space-y-2 max-h-40 overflow-y-auto pr-0.5">
                            {cityEntries
                              .filter((entry) => entry.cityAvailable.length > 0)
                              .map(({ city, cityAvailable }) => (
                                <div key={city} className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                      {city}{' '}
                                      <span className="text-slate-400 font-normal">
                                        ({cityAvailable.length})
                                      </span>
                                    </span>
                                    {cityAvailable.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => addZipsToStateRow(row.state, cityAvailable)}
                                        className="text-[11px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline cursor-pointer"
                                      >
                                        Add all ({cityAvailable.length})
                                      </button>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap gap-1.5">
                                    {cityAvailable.map((zip) => (
                                      <button
                                        key={zip}
                                        type="button"
                                        onClick={() => addZipsToStateRow(row.state, zip)}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-white dark:bg-[#1B1F24] text-slate-700 dark:text-slate-200 border border-[#5A633C]/25 dark:border-[#A4A77E]/25 hover:bg-[#5A633C] hover:text-white dark:hover:bg-[#A4A77E] dark:hover:text-[#111418] transition-colors cursor-pointer"
                                      >
                                        <span>+</span>
                                        <span>{zip}</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="rounded-xl border border-slate-200/80 dark:border-white/10 overflow-hidden bg-white dark:bg-[#1B1F24]">
                        <div className="max-h-52 overflow-y-auto">
                          <table className="w-full text-left border-collapse">
                            <thead className="sticky top-0 z-10">
                              <tr className="border-b border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-[#23282E] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <th className="py-2 px-3 w-[36%]">City</th>
                                <th className="py-2 px-3">Selected ZIPs</th>
                                <th className="py-2 px-3 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => clearCitiesFromStateRow(row.state)}
                                    className="text-[11px] font-semibold normal-case tracking-normal text-slate-500 hover:text-[#B4443C] dark:text-slate-400 dark:hover:text-red-400 hover:underline cursor-pointer"
                                  >
                                    Clear cities
                                  </button>
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                              {cityEntries.map(({ city, citySelected, cityAvailable, hasCache }) => (
                                <tr
                                  key={city}
                                  className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                                >
                                  <td className="py-2 px-3 align-middle">
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                                      <MapPin className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] shrink-0" />
                                      <span>{city}</span>
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 align-middle">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {citySelected.map((zip) => (
                                        <span
                                          key={zip}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#5A633C]/10 text-[#5A633C] dark:bg-[#A4A77E]/15 dark:text-[#A4A77E] border border-[#5A633C]/20 dark:border-[#A4A77E]/20"
                                        >
                                          {zip}
                                          <button
                                            type="button"
                                            onClick={() => removeZipFromStateRow(row.state, zip)}
                                            className="hover:text-[#B4443C] dark:hover:text-red-400 cursor-pointer"
                                            aria-label={`Remove ${zip}`}
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      ))}

                                      {cityAvailable.length > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => addZipsToStateRow(row.state, cityAvailable)}
                                          className="text-[11px] font-medium text-[#5A633C] dark:text-[#A4A77E] hover:underline cursor-pointer"
                                        >
                                          {cityAvailable.length === 1
                                            ? `+ Add ${cityAvailable[0]}`
                                            : `+ Add remaining (${cityAvailable.length})`}
                                        </button>
                                      ) : citySelected.length === 0 ? (
                                        !hasCache ? (
                                          <button
                                            type="button"
                                            onClick={() => addCityToStateRow(row.state, city)}
                                            className="text-[11px] text-slate-400 hover:text-[#5A633C] dark:hover:text-[#A4A77E] hover:underline cursor-pointer"
                                          >
                                            Load ZIPs
                                          </button>
                                        ) : (
                                          <span className="text-[11px] text-slate-400">No preset ZIPs</span>
                                        )
                                      ) : null}
                                    </div>
                                  </td>
                                  <td className="py-2 px-2 text-right align-middle">
                                    <button
                                      type="button"
                                      onClick={() => removeCityFromStateRow(row.state, city)}
                                      className="text-slate-400 hover:text-[#B4443C] dark:hover:text-red-400 cursor-pointer"
                                      aria-label={`Remove ${city}`}
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Notes & Description */}
          <div>
            <InputField
              label="Notes & Description"
              multiline
              rows={3}
              placeholder="Enter operational notes or hub coverage details (optional)"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>
        </form>
      </SlideOverPanel>

      {/* Delete Region Confirmation */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDeleteRegion}
        loading={isDeleting}
        title="Delete Service Region"
        message={`Are you sure you want to delete "${deleteTarget?.name || 'this region'}"?`}
        confirmLabel="Delete Region"
        variant="danger"
      />
    </div>
  );
};
