import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Country, State, City } from 'country-state-city';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  HardHat,
  Star,
  ShieldCheck,
  Phone,
  Mail,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  ArrowLeft,
  Calendar,
  Building2,
  Briefcase,
  Award,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { IconButton } from '../../components/common/IconButton';
import { Avatar } from '../../components/common/Avatar';
import { AvatarUploadField } from '../../components/common/AvatarUploadField';
import { DocumentUploadField } from '../../components/common/DocumentUploadField';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { DataTable } from '../../components/common/DataTable';
import { KpiCard } from '../../components/common/KpiCard';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const ALL_COUNTRIES = Country.getAllCountries();
const CITY_ZIP_CACHE = new Map();

const fetchCityZips = async (cityName, countryIso, stateIso) => {
  if (!cityName || !countryIso || !stateIso) return [];
  const cacheKey = `${countryIso}:${stateIso}:${cityName.toLowerCase()}`;
  if (CITY_ZIP_CACHE.has(cacheKey)) return CITY_ZIP_CACHE.get(cacheKey);

  let zips = [];
  try {
    const res = await fetch(
      `https://api.zippopotam.us/${countryIso.toLowerCase()}/${stateIso.toLowerCase()}/${encodeURIComponent(cityName.toLowerCase())}`
    );
    if (res.ok) {
      const data = await res.json();
      zips = [
        ...new Set(
          (data?.places || []).map((p) => p?.['post code']?.trim()).filter(Boolean)
        ),
      ];
    }
  } catch {
    // ignore network errors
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
            ...new Set(postOffices.map((po) => po?.Pincode?.trim()).filter(Boolean)),
          ];
        }
      }
    } catch {
      // ignore fallback errors
    }
  }

  CITY_ZIP_CACHE.set(cacheKey, zips);
  return zips;
};

const parseStructuredAddress = (raw) => {
  const val = String(raw || '').trim();
  if (!val || val === '—') {
    return { street: '', city: '', state: '', zip: '', country: 'United States' };
  }
  const parts = val.split(',').map((p) => p.trim()).filter(Boolean);
  let country = 'United States';
  if (parts.length >= 4) {
    const maybeCountry = parts[parts.length - 1];
    const matchedCountry = ALL_COUNTRIES.find(
      (c) =>
        c.name.toLowerCase() === maybeCountry.toLowerCase() ||
        c.isoCode.toLowerCase() === maybeCountry.toLowerCase()
    );
    if (matchedCountry) {
      country = matchedCountry.name;
      parts.pop();
    }
  }

  const countryObj = ALL_COUNTRIES.find((c) => c.name === country) || ALL_COUNTRIES.find((c) => c.isoCode === 'US');
  const statesList = countryObj ? State.getStatesOfCountry(countryObj.isoCode) : [];

  // Handle comma-separated trailing ZIP (e.g. "1200 Congress Ave, Austin, Texas, 73301")
  let trailingZip = '';
  if (parts.length >= 4 && /^\d{4,10}(?:-\d{4})?$/.test(parts[parts.length - 1])) {
    trailingZip = parts.pop();
  }

  if (parts.length >= 3) {
    const stateZip = parts[parts.length - 1];
    const city = parts[parts.length - 2];
    const street = parts.slice(0, parts.length - 2).join(', ');
    const match = stateZip.match(/^(.+?)\s+(\d{4,10}(?:-\d{4})?)$/);
    const rawState = match ? match[1].trim() : stateZip;
    const matchedState = statesList.find(
      (s) =>
        s.name.toLowerCase() === rawState.toLowerCase() ||
        s.isoCode.toLowerCase() === rawState.toLowerCase()
    );
    return {
      street,
      city,
      state: matchedState ? matchedState.name : rawState,
      zip: trailingZip || (match ? match[2].trim() : ''),
      country,
    };
  }
  if (parts.length === 2) {
    return { street: parts[0], city: parts[1], state: '', zip: '', country };
  }
  return { street: val, city: '', state: '', zip: '', country };
};

const formatStructuredAddress = ({ street, city, state, zip, country }) => {
  const s = String(street || '').trim();
  const c = String(city || '').trim();
  const st = String(state || '').trim();
  const z = String(zip || '').trim();
  const co = String(country || '').trim();
  const stateZip = [st, z].filter(Boolean).join(' ');
  const includeCountry = co && co !== 'United States' ? co : '';
  const combined = [s, c, stateZip, includeCountry].filter(Boolean).join(', ');
  return combined || null;
};

const EMPTY_CONTRACTOR_FORM = {
  avatar: '',
  name: '',
  company: '',
  phone: '',
  email: '',
  region: '',
  businessAddress: '',
  businessStreet: '',
  businessCity: '',
  businessState: '',
  businessZip: '',
  businessCountry: 'United States',
  sameAsBusiness: false,
  shippingAddress: '',
  shippingStreet: '',
  shippingCity: '',
  shippingState: '',
  shippingZip: '',
  shippingCountry: 'United States',
  epaLicense: '',
  stateLicense: '',
  experienceYears: '0',
  distanceMiles: '0',
  insuranceCarrier: '',
  specialties: '',
  documents: [],
  approvalStatus: 'Pending',
  status: 'Active',
  password: '',
  confirmPassword: '',
};

const isDuplicateEmailError = (err) => {
  const rawMsg = (err?.message || '').toLowerCase();
  return (
    err?.code === '23505' ||
    rawMsg.includes('already registered') ||
    rawMsg.includes('already exists') ||
    rawMsg.includes('user_already_exists')
  );
};

export const ContractorsDirectoryPage = () => {
  const { addToast } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [contractors, setContractors] = useState([]);
  const [regionNames, setRegionNames] = useState([]);
  const [loadingContractors, setLoadingContractors] = useState(false);
  const [assignedJobs, setAssignedJobs] = useState([]);
  const [loadingAssignedJobs, setLoadingAssignedJobs] = useState(false);

  // View & Modal states
  const [viewMode, setViewMode] = useState('list');
  const [profileTab, setProfileTab] = useState('overview');
  const [previewDoc, setPreviewDoc] = useState(null);
  const [selectedContractor, setSelectedContractor] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingContractor, setEditingContractor] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [bizSuggestedZips, setBizSuggestedZips] = useState([]);
  const [shipSuggestedZips, setShipSuggestedZips] = useState([]);
  const [bizManualZip, setBizManualZip] = useState(false);
  const [shipManualZip, setShipManualZip] = useState(false);

  const [activeFilters, setActiveFilters] = useState({
    status: 'all',
    approvalStatus: 'all',
  });

  const [formData, setFormData] = useState(EMPTY_CONTRACTOR_FORM);

  const fetchContractors = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setContractors([]);
      return;
    }

    setLoadingContractors(true);
    try {
      const [{ data, error }, { data: regionsData }] = await Promise.all([
        supabase
          .from('contractors')
          .select('*, user:users(id, full_name, email, phone, avatar_url, status, last_login)')
          .order('created_at', { ascending: false }),
        supabase
          .from('regions')
          .select('name')
          .eq('is_active', true)
          .order('name', { ascending: true }),
      ]);

      if (error) throw error;
      if (Array.isArray(regionsData)) {
        setRegionNames(regionsData.map((r) => r.name).filter(Boolean));
      }

      const mapped = (data || []).map((row) => ({
        id: row.id,
        userId: row.user_id || row.user?.id || null,
        avatar: row.user?.avatar_url || '',
        name: row.user?.full_name || row.contact_name || '',
        company: row.company_name || 'Independent Contractor',
        email: row.user?.email || row.email || '',
        phone: row.user?.phone || row.phone || '—',
        region: row.region || '—',
        businessAddress: row.business_address || '—',
        shippingAddress: row.shipping_address || '—',
        epaLicense: row.epa_license || '—',
        stateLicense: row.state_license || '—',
        experienceYears: Number(row.experience_years) || 0,
        distanceMiles: Number(row.distance_miles) || 0,
        insuranceCarrier: row.insurance_carrier || '—',
        specialties: row.specialties || 'Modular Compartment Swaps',
        documents: Array.isArray(row.documents) ? row.documents : [],
        approvalStatus: row.approval_status || 'Pending',
        status:
          row.user?.status ||
          (row.availability_status === 'Inactive' ? 'Inactive' : 'Active'),
        userStatus: row.user?.status || 'Active',
        rating: Number(row.rating) || 0,
        reviewCount: Number(row.review_count) || 0,
        unselectCount: Number(row.unselect_count) || 0,
        completedJobs: Number(row.completed_jobs) || 0,
        lastLogin: row.user?.last_login || null,
        createdAt: row.created_at,
      }));

      setContractors(mapped);

      if (selectedContractor) {
        const refreshed = mapped.find((c) => c.id === selectedContractor.id);
        if (refreshed) setSelectedContractor(refreshed);
      }
    } catch (err) {
      addToast(err?.message || 'Failed to load contractors from Supabase', 'error');
    } finally {
      setLoadingContractors(false);
    }
  };

  useEffect(() => {
    fetchContractors();
  }, []);

  useEffect(() => {
    let active = true;
    const loadContractorJobs = async () => {
      if (
        viewMode !== 'profile' ||
        !selectedContractor?.id ||
        !isSupabaseConfigured ||
        !supabase
      ) {
        if (active) setAssignedJobs([]);
        return;
      }
      setLoadingAssignedJobs(true);
      try {
        const { data, error } = await supabase
          .from('reservations')
          .select(
            'id, batch_code, customer_name, region, address, scheduled_date, installation_time_slot, production_stage, status, tonnage, configuration'
          )
          .eq('assigned_contractor_id', selectedContractor.id)
          .order('scheduled_date', { ascending: true });
        if (!error && Array.isArray(data) && active) {
          setAssignedJobs(data);
        }
      } catch {
        // non-fatal
      } finally {
        if (active) setLoadingAssignedJobs(false);
      }
    };
    loadContractorJobs();
    return () => {
      active = false;
    };
  }, [viewMode, selectedContractor?.id]);

  useEffect(() => {
    const profileId = searchParams.get('profile');
    if (profileId && contractors.length > 0) {
      const match = contractors.find((c) => c.id === profileId);
      if (match) {
        setSelectedContractor(match);
        setViewMode('profile');
        setProfileTab('overview');
      }
    }
  }, [searchParams, contractors]);

  const openContractorProfile = (contractor) => {
    setSelectedContractor(contractor);
    setViewMode('profile');
    setProfileTab('overview');
    setSearchParams({ profile: contractor.id });
  };

  const closeContractorProfile = () => {
    setSelectedContractor(null);
    setViewMode('list');
    setProfileTab('overview');
    setSearchParams({});
  };

  const isEditMode = !!editingContractor;
  const isFormSheetOpen = isAddModalOpen || isEditMode;

  const closeFormSheet = () => {
    if (isSubmitting) return;
    setIsAddModalOpen(false);
    setEditingContractor(null);
    setFormErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormData(EMPTY_CONTRACTOR_FORM);
  };

  const handleOpenAdd = () => {
    setEditingContractor(null);
    setFormErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormData(EMPTY_CONTRACTOR_FORM);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (contractor) => {
    setIsAddModalOpen(false);
    setFormErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingContractor(contractor);
    const rawBiz = contractor.businessAddress === '—' ? '' : contractor.businessAddress || '';
    const rawShip = contractor.shippingAddress === '—' ? '' : contractor.shippingAddress || '';
    const bizParsed = parseStructuredAddress(rawBiz);
    const shipParsed = parseStructuredAddress(rawShip);
    const isSame = Boolean(rawBiz) && rawShip === rawBiz;

    setFormData({
      avatar: contractor.avatar || '',
      name: contractor.name || '',
      company: contractor.company === 'Independent Contractor' ? '' : contractor.company || '',
      phone: contractor.phone === '—' ? '' : contractor.phone || '',
      email: contractor.email || '',
      region: contractor.region === '—' ? '' : contractor.region || '',
      businessAddress: rawBiz,
      businessStreet: bizParsed.street,
      businessCity: bizParsed.city,
      businessState: bizParsed.state,
      businessZip: bizParsed.zip,
      businessCountry: bizParsed.country || 'United States',
      sameAsBusiness: isSame,
      shippingAddress: rawShip,
      shippingStreet: shipParsed.street,
      shippingCity: shipParsed.city,
      shippingState: shipParsed.state,
      shippingZip: shipParsed.zip,
      shippingCountry: shipParsed.country || 'United States',
      epaLicense: contractor.epaLicense === '—' ? '' : contractor.epaLicense || '',
      stateLicense: contractor.stateLicense === '—' ? '' : contractor.stateLicense || '',
      experienceYears: String(contractor.experienceYears ?? 0),
      distanceMiles: String(contractor.distanceMiles ?? 0),
      insuranceCarrier:
        contractor.insuranceCarrier === '—' ? '' : contractor.insuranceCarrier || '',
      specialties: contractor.specialties || '',
      documents: Array.isArray(contractor.documents) ? contractor.documents : [],
      approvalStatus: contractor.approvalStatus || 'Pending',
      status: contractor.status === 'Inactive' ? 'Inactive' : 'Active',
      password: '',
      confirmPassword: '',
    });
  };

  const handleDocumentChange = (docId, nextDoc) => {
    setFormData((prev) => {
      const existing = Array.isArray(prev.documents) ? prev.documents : [];
      const filtered = existing.filter((d) => d.id !== docId);
      return {
        ...prev,
        documents: nextDoc ? [...filtered, nextDoc] : filtered,
      };
    });
  };

  const updateForm = (patch) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    const keys = Object.keys(patch);
    setFormErrors((prev) => {
      if (!keys.some((k) => prev[k])) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  };

  const loadZipsForAddress = useCallback(async (prefix, cityName, countryName, stateName) => {
    const cObj = ALL_COUNTRIES.find((c) => c.name === countryName);
    const sObj = cObj ? State.getStatesOfCountry(cObj.isoCode).find((s) => s.name === stateName) : null;
    if (!cObj || !sObj || !cityName) {
      if (prefix === 'business') setBizSuggestedZips([]);
      else setShipSuggestedZips([]);
      return;
    }
    const zips = await fetchCityZips(cityName, cObj.isoCode, sObj.isoCode);
    if (prefix === 'business') setBizSuggestedZips(zips);
    else setShipSuggestedZips(zips);
  }, []);

  useEffect(() => {
    if (!isAddModalOpen && !editingContractor) return;
    loadZipsForAddress('business', formData.businessCity, formData.businessCountry, formData.businessState);
  }, [isAddModalOpen, editingContractor, formData.businessCity, formData.businessCountry, formData.businessState, loadZipsForAddress]);

  useEffect(() => {
    if ((!isAddModalOpen && !editingContractor) || formData.sameAsBusiness) return;
    loadZipsForAddress('shipping', formData.shippingCity, formData.shippingCountry, formData.shippingState);
  }, [isAddModalOpen, editingContractor, formData.sameAsBusiness, formData.shippingCity, formData.shippingCountry, formData.shippingState, loadZipsForAddress]);

  const validateForm = () => {
    const errors = {};
    const trimmedName = formData.name.trim();
    const trimmedCompany = formData.company.trim();
    const trimmedEmail = formData.email.trim();

    if (!trimmedName) errors.name = 'Full name is required.';
    if (!trimmedCompany) errors.company = 'Company name is required.';

    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    } else if (
      contractors.some(
        (c) =>
          (!isEditMode || c.id !== editingContractor.id) &&
          (c.email || '').trim().toLowerCase() === trimmedEmail.toLowerCase()
      )
    ) {
      errors.email = 'An account with this email already exists.';
      addToast('An account with this email already exists. Please use a different email.', 'error');
    }

    if (formData.phone.trim() && !/^[+\d\s().-]{7,20}$/.test(formData.phone.trim())) {
      errors.phone = 'Enter a valid phone number.';
    }

    if (!isEditMode) {
      if (!formData.password) {
        errors.password = 'Password is required.';
      } else if (formData.password.length < 6) {
        errors.password = 'Password must be at least 6 characters.';
      }
      if (!formData.confirmPassword) {
        errors.confirmPassword = 'Please confirm your password.';
      } else if (formData.password !== formData.confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validateForm()) return;

    if (!isSupabaseConfigured || !supabase) {
      addToast('Supabase is not configured', 'error');
      return;
    }

    const trimmedName = formData.name.trim();
    const trimmedCompany = formData.company.trim();
    const trimmedEmail = formData.email.trim();

    const formattedBusinessAddress = formatStructuredAddress({
      street: formData.businessStreet,
      city: formData.businessCity,
      state: formData.businessState,
      zip: formData.businessZip,
      country: formData.businessCountry,
    });
    const formattedShippingAddress = formData.sameAsBusiness
      ? formattedBusinessAddress
      : formatStructuredAddress({
        street: formData.shippingStreet,
        city: formData.shippingCity,
        state: formData.shippingState,
        zip: formData.shippingZip,
        country: formData.shippingCountry,
      });

    setIsSubmitting(true);
    try {
      // Check centralized public.users table for email uniqueness across all roles
      let userEmailQuery = supabase
        .from('users')
        .select('id')
        .ilike('email', trimmedEmail)
        .limit(1);
      if (isEditMode && editingContractor.userId) {
        userEmailQuery = userEmailQuery.neq('id', editingContractor.userId);
      }
      const { data: existingUsers, error: userCheckErr } = await userEmailQuery;
      if (userCheckErr) throw userCheckErr;
      if (existingUsers && existingUsers.length > 0) {
        const msg = 'An account with this email already exists.';
        setFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
        return;
      }

      if (isEditMode) {
        if (editingContractor.userId) {
          const { error: userErr } = await supabase
            .from('users')
            .update({
              avatar_url: formData.avatar || null,
              full_name: trimmedName,
              email: trimmedEmail,
              phone: formData.phone.trim() || null,
              status: formData.status === 'Inactive' ? 'Inactive' : 'Active',
            })
            .eq('id', editingContractor.userId);
          if (userErr) throw userErr;
        }

        const { error: contractorErr } = await supabase
          .from('contractors')
          .update({
            contact_name: trimmedName,
            company_name: trimmedCompany,
            email: trimmedEmail,
            phone: formData.phone.trim() || null,
            region: formData.region.trim() || null,
            business_address: formattedBusinessAddress,
            shipping_address: formattedShippingAddress,
            epa_license: formData.epaLicense.trim() || null,
            state_license: formData.stateLicense.trim() || null,
            epa_certified: !!formData.epaLicense.trim(),
            coi_verified: !!formData.insuranceCarrier.trim(),
            experience_years: Number(formData.experienceYears) || 0,
            distance_miles: Number(formData.distanceMiles) || 0,
            insurance_carrier: formData.insuranceCarrier.trim() || null,
            specialties: formData.specialties.trim() || null,
            documents: Array.isArray(formData.documents) ? formData.documents : [],
            availability_status: formData.status === 'Inactive' ? 'Inactive' : 'Active',
          })
          .eq('id', editingContractor.id);
        if (contractorErr) throw contractorErr;

        await fetchContractors();
        addToast(`Contractor "${trimmedName}" updated successfully`, 'success');
        setIsAddModalOpen(false);
        setEditingContractor(null);
        setFormErrors({});
        setFormData(EMPTY_CONTRACTOR_FORM);
        return;
      }

      // Create centralized auth login using a non-persisting client so admin session stays intact
      const { createClient } = await import('@supabase/supabase-js');
      const tempClient = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );
      const { data: signUpData, error: signUpError } = await tempClient.auth.signUp({
        email: trimmedEmail,
        password: formData.password,
        options: {
          data: {
            full_name: trimmedName,
            avatar_url: formData.avatar || null,
          },
        },
      });
      if (signUpError) throw signUpError;
      if (signUpData?.user?.identities && signUpData.user.identities.length === 0) {
        const msg = 'An account with this email already exists.';
        setFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
        return;
      }

      const newUserId = signUpData?.user?.id;
      if (!newUserId) {
        throw new Error('Failed to create linked user account');
      }

      const { error: userUpdateErr } = await supabase
        .from('users')
        .upsert(
          {
            id: newUserId,
            email: trimmedEmail,
            full_name: trimmedName,
            phone: formData.phone.trim() || null,
            avatar_url: formData.avatar || null,
            role: 'Contractor',
            status: 'Active',
          },
          { onConflict: 'id' }
        );
      if (userUpdateErr) throw userUpdateErr;

      const { error: contractorUpsertErr } = await supabase
        .from('contractors')
        .upsert(
          {
            user_id: newUserId,
            contact_name: trimmedName,
            company_name: trimmedCompany,
            email: trimmedEmail,
            phone: formData.phone.trim() || null,
            region: formData.region.trim() || null,
            business_address: formattedBusinessAddress,
            shipping_address: formattedShippingAddress,
            epa_license: formData.epaLicense.trim() || null,
            state_license: formData.stateLicense.trim() || null,
            epa_certified: !!formData.epaLicense.trim(),
            coi_verified: !!formData.insuranceCarrier.trim(),
            experience_years: Number(formData.experienceYears) || 0,
            distance_miles: Number(formData.distanceMiles) || 0,
            insurance_carrier: formData.insuranceCarrier.trim() || null,
            specialties: formData.specialties.trim() || null,
            documents: Array.isArray(formData.documents) ? formData.documents : [],
            approval_status: 'Pending',
            availability_status: 'Active',
          },
          { onConflict: 'user_id' }
        );
      if (contractorUpsertErr) throw contractorUpsertErr;

      await fetchContractors();
      setIsAddModalOpen(false);
      setEditingContractor(null);
      setFormErrors({});
      setShowPassword(false);
      setShowConfirmPassword(false);
      setFormData(EMPTY_CONTRACTOR_FORM);
      addToast(`Contractor "${trimmedName}" created and synced with User Management`, 'success');
    } catch (err) {
      if (isDuplicateEmailError(err)) {
        const msg = 'An account with this email already exists.';
        setFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
      } else {
        addToast(err?.message || 'Failed to save contractor record', 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !supabase || isDeleting) return;
    setIsDeleting(true);
    try {
      // Delete from public.users when linked so cascade deletes public.contractors + auth.users (two-way sync)
      const { error } = deleteTarget.userId
        ? await supabase.from('users').delete().eq('id', deleteTarget.userId)
        : await supabase.from('contractors').delete().eq('id', deleteTarget.id);
      if (error) throw error;

      setContractors((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (selectedContractor?.id === deleteTarget.id) {
        setSelectedContractor(null);
        setViewMode('list');
        setSearchParams({});
      }
      if (editingContractor?.id === deleteTarget.id) setEditingContractor(null);
      addToast(`Contractor "${deleteTarget.name}" removed`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete contractor', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: 'avatar',
      label: 'Avatar',
      width: '72px',
      render: (_, row) => <Avatar src={row.avatar} name={row.name} size="sm" />,
    },
    {
      key: 'name',
      label: 'Contractor & Company',
      sortable: true,
      width: '23%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
            {val}
          </div>
          <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate flex items-center gap-1">
            <Building2 className="w-3 h-3 text-[#A4A77E] flex-shrink-0" />
            <span className="truncate">{row.company}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      sortable: true,
      width: '20%',
      hideOnMobile: true,
      render: (val) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 truncate block">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'epaLicense',
      label: 'EPA & State Lic',
      width: '16%',
      hideBelowXl: true,
      render: (val, row) => {
        const hasEpa = Boolean(val && val !== '—');
        const hasState = Boolean(row.stateLicense && row.stateLicense !== '—');
        if (!hasEpa && !hasState) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <div className="text-xs truncate">
            {hasEpa && (
              <div className="text-slate-800 dark:text-slate-200 font-medium truncate">{val}</div>
            )}
            {hasState && (
              <div className="text-[10.5px] text-slate-500 truncate">{row.stateLicense}</div>
            )}
          </div>
        );
      },
    },
    {
      key: 'rating',
      label: 'Rating',
      sortable: true,
      width: '10%',
      render: (val, row) => (
        <div className="flex items-center gap-1 text-xs tabular-nums">
          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 flex-shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-white">{val || '0.0'}</span>
          <span className="text-[11px] text-slate-500">({row.reviewCount})</span>
        </div>
      ),
    },
    {
      key: 'approvalStatus',
      label: 'Approval',
      sortable: true,
      width: '12%',
      isStatus: true,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '11%',
      isStatus: true,
    },
  ];

  const filterOptions = [
    {
      key: 'approvalStatus',
      label: 'All Approvals',
      exact: true,
      options: [
        { label: 'Approved', value: 'Approved' },
        { label: 'Pending', value: 'Pending' },
        { label: 'Rejected', value: 'Rejected' },
        { label: 'Suspended', value: 'Suspended' },
      ],
    },
    {
      key: 'status',
      label: 'All Statuses',
      exact: true,
      options: [
        { label: 'Active', value: 'Active' },
        { label: 'Inactive', value: 'Inactive' },
      ],
    },
  ];

  const getRowActions = (row) => [
    {
      label: 'View Details',
      icon: Eye,
      onClick: () => openContractorProfile(row),
    },
    {
      label: 'Edit Contractor',
      icon: Edit2,
      onClick: () => handleOpenEdit(row),
    },
    { divider: true },
    {
      label: 'Delete Contractor',
      icon: Trash2,
      variant: 'danger',
      onClick: () => setDeleteTarget(row),
    },
  ];

  const avgRating = useMemo(() => {
    if (contractors.length === 0) return '0.0';
    const sum = contractors.reduce((acc, c) => acc + (Number(c.rating) || 0), 0);
    return (sum / contractors.length).toFixed(1);
  }, [contractors]);

  const contractorFormSheet = (
    <SlideOverPanel
      isOpen={isFormSheetOpen}
      onClose={closeFormSheet}
      title={isEditMode ? 'Edit Contractor' : 'Add Contractor'}
      subtitle={
        isEditMode
          ? 'Update contractor credentials, company details, and availability.'
          : 'Create a centralized contractor login and authorization profile.'
      }
      icon={isEditMode ? Edit2 : Plus}
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button variant="secondary" disabled={isSubmitting} onClick={closeFormSheet}>
            Cancel
          </Button>
          <Button type="submit" form="unified-contractor-form" loading={isSubmitting}>
            {isSubmitting
              ? isEditMode
                ? 'Saving...'
                : 'Creating...'
              : isEditMode
                ? 'Save Changes'
                : 'Create Contractor'}
          </Button>
        </div>
      }
    >
      <form
        id="unified-contractor-form"
        onSubmit={handleSaveForm}
        noValidate
        className="space-y-4 font-sans text-xs"
      >
        <AvatarUploadField
          name={formData.name || 'Contractor'}
          value={formData.avatar}
          onChange={(avatar) => updateForm({ avatar })}
        />

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Contractor Details
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Full Name"
              type="text"
              required
              placeholder="e.g. Marcus Vance"
              value={formData.name}
              error={formErrors.name}
              onChange={(e) => updateForm({ name: e.target.value })}
            />

            <InputField
              label="Company Name"
              type="text"
              required
              placeholder="e.g. Vance Climate Solutions"
              value={formData.company}
              error={formErrors.company}
              onChange={(e) => updateForm({ company: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Email Address"
              type="email"
              required
              placeholder="e.g. m.vance@vanceclimate.com"
              value={formData.email}
              error={formErrors.email}
              onChange={(e) => updateForm({ email: e.target.value })}
            />

            <InputField
              label="Phone Number"
              type="text"
              placeholder="e.g. (916) 555-0192"
              value={formData.phone}
              error={formErrors.phone}
              onChange={(e) => updateForm({ phone: e.target.value })}
            />
          </div>

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Service Region
            </label>
            <CustomSelect
              value={formData.region}
              placeholder="Select Service Region"
              onChange={(e) => updateForm({ region: e.target.value })}
              className="w-full"
              size="md"
            >
              <option value="">Select Service Region</option>
              {regionNames.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
              {formData.region &&
                !regionNames.some((r) => r.toLowerCase() === formData.region.toLowerCase()) && (
                  <option value={formData.region}>{formData.region}</option>
                )}
            </CustomSelect>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Licensing &amp; Qualifications
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="EPA License"
              type="text"
              placeholder="e.g. EPA-608-99412"
              value={formData.epaLicense}
              onChange={(e) => updateForm({ epaLicense: e.target.value })}
            />

            <InputField
              label="State Contractor License"
              type="text"
              placeholder="e.g. CA-C20-884120"
              value={formData.stateLicense}
              onChange={(e) => updateForm({ stateLicense: e.target.value })}
            />
          </div>

          <InputField
            label="Insurance Carrier (COI)"
            type="text"
            placeholder="e.g. Travelers Commercial (No-Tech HVAC Systems Listed)"
            value={formData.insuranceCarrier}
            onChange={(e) => updateForm({ insuranceCarrier: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Experience (Years)"
              type="number"
              min="0"
              value={formData.experienceYears}
              onChange={(e) => updateForm({ experienceYears: e.target.value })}
            />

            <InputField
              label="Depot Radius (Miles)"
              type="number"
              min="0"
              step="0.5"
              value={formData.distanceMiles}
              onChange={(e) => updateForm({ distanceMiles: e.target.value })}
            />
          </div>

          <InputField
            label="Specialties"
            type="text"
            placeholder="e.g. Modular Compartment Swaps, Airflow Diagnostics"
            value={formData.specialties}
            onChange={(e) => updateForm({ specialties: e.target.value })}
          />

          <div className="pt-2 border-t border-slate-200/80 dark:border-[#383E47] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Compliance Documents
            </p>
            {[
              {
                id: 'epa',
                label: 'EPA 608 Certification',
                docType: 'Regulatory License',
                docFolder: 'epa-certification',
              },
              {
                id: 'state_license',
                label: 'State Contractor License',
                docType: 'State Licensing',
                docFolder: 'state-license',
              },
              {
                id: 'coi',
                label: 'Certificate of Insurance (COI)',
                docType: 'Liability & Coverage',
                docFolder: 'coi-insurance',
              },
            ].map((docDef) => {
              const currentDoc = (formData.documents || []).find((d) => d.id === docDef.id) || null;
              const folderId = editingContractor?.id || formData.email || formData.company || 'draft';
              return (
                <DocumentUploadField
                  key={docDef.id}
                  label={docDef.label}
                  docId={docDef.id}
                  docType={docDef.docType}
                  docFolder={docDef.docFolder}
                  contractorFolder={folderId}
                  value={currentDoc}
                  onChange={(nextDoc) => handleDocumentChange(docDef.id, nextDoc)}
                  onError={(msg) => addToast(msg, 'error')}
                />
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          {(() => {
            const renderCascadingAddress = (prefix, streetPlaceholder) => {
              const isBiz = prefix === 'business';
              const countryKey = isBiz ? 'businessCountry' : 'shippingCountry';
              const stateKey = isBiz ? 'businessState' : 'shippingState';
              const cityKey = isBiz ? 'businessCity' : 'shippingCity';
              const zipKey = isBiz ? 'businessZip' : 'shippingZip';
              const streetKey = isBiz ? 'businessStreet' : 'shippingStreet';

              const selectedCountry = formData[countryKey] || 'United States';
              const countryObj =
                ALL_COUNTRIES.find((c) => c.name === selectedCountry) ||
                ALL_COUNTRIES.find((c) => c.isoCode === 'US');
              const states = countryObj ? State.getStatesOfCountry(countryObj.isoCode) : [];
              const selectedStateObj = states.find((s) => s.name === formData[stateKey]);
              const cities =
                countryObj && selectedStateObj
                  ? City.getCitiesOfState(countryObj.isoCode, selectedStateObj.isoCode)
                  : [];
              const suggestedZips = isBiz ? bizSuggestedZips : shipSuggestedZips;
              const isManualZip = isBiz ? bizManualZip : shipManualZip;
              const setManualZip = isBiz ? setBizManualZip : setShipManualZip;

              return (
                <>
                  <InputField
                    label="Street Address"
                    type="text"
                    placeholder={streetPlaceholder}
                    value={formData[streetKey]}
                    onChange={(e) => updateForm({ [streetKey]: e.target.value })}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        State
                      </label>
                      <CustomSelect
                        searchable
                        searchPlaceholder="Search state..."
                        placeholder="Select State"
                        value={formData[stateKey]}
                        onChange={(e) => {
                          setManualZip(false);
                          updateForm({
                            [countryKey]: 'United States',
                            [stateKey]: e.target.value,
                            [cityKey]: '',
                            [zipKey]: '',
                          });
                        }}
                        className="w-full"
                        size="md"
                        options={[
                          { label: 'Select State', value: '' },
                          ...states.map((s) => ({ label: s.name, value: s.name })),
                          ...(formData[stateKey] &&
                            !states.some((s) => s.name === formData[stateKey])
                            ? [{ label: formData[stateKey], value: formData[stateKey] }]
                            : []),
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        City
                      </label>
                      <CustomSelect
                        searchable
                        searchPlaceholder="Search city..."
                        placeholder={formData[stateKey] ? 'Select City' : 'Select State first'}
                        disabled={!formData[stateKey]}
                        value={formData[cityKey]}
                        onChange={(e) => {
                          setManualZip(false);
                          updateForm({
                            [cityKey]: e.target.value,
                            [zipKey]: '',
                          });
                        }}
                        className="w-full"
                        size="md"
                        options={[
                          { label: formData[stateKey] ? 'Select City' : 'Select State first', value: '' },
                          ...cities.map((c) => ({ label: c.name, value: c.name })),
                          ...(formData[cityKey] &&
                            !cities.some((c) => c.name === formData[cityKey])
                            ? [{ label: formData[cityKey], value: formData[cityKey] }]
                            : []),
                        ]}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300">
                        ZIP Code
                      </label>
                      {suggestedZips.length > 0 && isManualZip && (
                        <button
                          type="button"
                          onClick={() => setManualZip(false)}
                          className="text-[10.5px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline cursor-pointer"
                        >
                          Pick from list
                        </button>
                      )}
                    </div>
                    {suggestedZips.length > 0 && !isManualZip ? (
                      <CustomSelect
                        searchable
                        searchPlaceholder="Search ZIP..."
                        placeholder="Select ZIP Code"
                        value={formData[zipKey]}
                        onChange={(e) => {
                          if (e.target.value === '__manual__') {
                            setManualZip(true);
                            updateForm({ [zipKey]: '' });
                          } else {
                            updateForm({ [zipKey]: e.target.value });
                          }
                        }}
                        className="w-full"
                        size="md"
                        options={[
                          { label: 'Select ZIP Code', value: '' },
                          ...suggestedZips.map((z) => ({ label: z, value: z })),
                          ...(formData[zipKey] && !suggestedZips.includes(formData[zipKey])
                            ? [{ label: formData[zipKey], value: formData[zipKey] }]
                            : []),
                          { label: 'Enter ZIP manually...', value: '__manual__' },
                        ]}
                      />
                    ) : (
                      <InputField
                        type="text"
                        placeholder="e.g. 95814"
                        value={formData[zipKey]}
                        onChange={(e) => updateForm({ [zipKey]: e.target.value })}
                        className="font-sans tabular-nums"
                      />
                    )}
                  </div>
                </>
              );
            };

            return (
              <>
                <div className="space-y-3 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Business Address
                  </p>
                  {renderCascadingAddress('business', 'e.g. 742 Evergreen Terrace')}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-[#383E47]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Shipping Address (Parts / Depot)
                    </p>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={!!formData.sameAsBusiness}
                        onChange={(e) => updateForm({ sameAsBusiness: e.target.checked })}
                        className="rounded border-slate-300 text-[#5A633C] focus:ring-[#5A633C]"
                      />
                      <span>Same as Business Address</span>
                    </label>
                  </div>

                  {formData.sameAsBusiness ? (
                    <div className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1A1D21] border border-slate-200/80 dark:border-[#383E47] text-xs text-slate-600 dark:text-slate-300">
                      {formatStructuredAddress({
                        street: formData.businessStreet,
                        city: formData.businessCity,
                        state: formData.businessState,
                        zip: formData.businessZip,
                        country: formData.businessCountry,
                      }) || 'Will mirror Business Address once entered above.'}
                    </div>
                  ) : (
                    renderCascadingAddress('shipping', 'e.g. 1200 Depot Way')
                  )}
                </div>
              </>
            );
          })()}

        </div>

        {isEditMode && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Account Status
            </p>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Status
              </label>
              <CustomSelect
                value={formData.status}
                onChange={(e) => updateForm({ status: e.target.value })}
                className="w-full"
                size="md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </CustomSelect>
            </div>
          </div>
        )}

        {!isEditMode && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Account Security
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={formData.password}
                error={formErrors.password}
                className="pr-10"
                onChange={(e) => updateForm({ password: e.target.value })}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              <InputField
                label="Confirm Password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                error={formErrors.confirmPassword}
                className="pr-10"
                onChange={(e) => updateForm({ confirmPassword: e.target.value })}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
              />
            </div>
          </div>
        )}
      </form>
    </SlideOverPanel>
  );

  const deleteConfirmModal = (
    <ConfirmModal
      isOpen={!!deleteTarget}
      onClose={() => {
        if (!isDeleting) setDeleteTarget(null);
      }}
      onConfirm={confirmDelete}
      loading={isDeleting}
      title="Delete Contractor"
      message={`Are you sure you want to delete contractor "${deleteTarget?.name || ''}" (${deleteTarget?.company || ''})? This will also remove their centralized user account.`}
      confirmLabel="Delete Contractor"
      variant="danger"
    />
  );

  // =========================================================================
  // VIEW MODE: FULL-PAGE CONTRACTOR DETAILS
  // =========================================================================
  if (viewMode === 'profile' && selectedContractor) {
    const joinedDate = selectedContractor.createdAt
      ? selectedContractor.createdAt.split('T')[0]
      : '—';

    return (
      <div className="space-y-6 animate-fade-in w-full font-sans">
        <PageHeader
          compact
          title="Contractor Details"
          subtitle="Contractor authorization, licensing, and service coverage."
          leading={
            <IconButton
              icon={ArrowLeft}
              variant="olive"
              size="lg"
              iconClassName="w-5 h-5"
              onClick={closeContractorProfile}
              title="Back to Contractors"
            />
          }
          actions={
            <Button icon={Edit2} onClick={() => handleOpenEdit(selectedContractor)}>
              Edit Profile
            </Button>
          }
        />

        {/* Hero Summary Card */}
        <div className="water-card rounded-2xl p-5 sm:p-6 border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1A1D21] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar src={selectedContractor.avatar} name={selectedContractor.name} size="2xl" />
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                  {selectedContractor.name}
                </h2>
                <StatusPill status={selectedContractor.approvalStatus} size="xs" />
                <StatusPill status={selectedContractor.status} size="xs" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#A4A77E]" />
                  {selectedContractor.company}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#A4A77E]" />
                  {selectedContractor.email || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#A4A77E]" />
                  Joined {joinedDate}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Segmented Sub-Tabs Navigation Bar */}
        <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs">
          {[
            { id: 'overview', title: 'Overview', icon: Eye },
            { id: 'licensing', title: 'Licensing & Addresses', icon: ShieldCheck },
            { id: 'jobs', title: 'Assigned Jobs', badge: `${assignedJobs.length}`, icon: Briefcase },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = profileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProfileTab(tab.id)}
                className={`group relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold tracking-tight whitespace-nowrap border transition-colors duration-150 cursor-pointer ${isActive
                  ? 'bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] border-[#5A633C] dark:border-[#A4A77E] shadow-xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-[#F3F5F0] dark:hover:bg-[#232721]'
                  }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 flex-shrink-0 transition-colors ${isActive
                    ? 'text-white dark:text-[#121417]'
                    : 'text-slate-400 dark:text-slate-500 group-hover:text-[#5A633C] dark:group-hover:text-[#A4A77E]'
                    }`}
                />
                <span className="font-sans">{tab.title}</span>
                {tab.badge && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-transparent leading-none transition-colors ${isActive
                      ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#121417]'
                      : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                      }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {profileTab === 'overview' && (
          <div className="space-y-6">
            {/* 4 Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
              <KpiCard
                compact
                accent="olive"
                title="Authorization"
                value={selectedContractor.approvalStatus}
                icon={ShieldCheck}
                subtext="Contractor Authorization Team"
              />
              <KpiCard
                compact
                accent="amber"
                title="Rating"
                value={selectedContractor.rating ? `${selectedContractor.rating} ★` : '—'}
                icon={Star}
                subtext={`${selectedContractor.reviewCount} customer reviews`}
              />
              <KpiCard
                compact
                accent="blue"
                title="Experience"
                value={`${selectedContractor.experienceYears} yrs`}
                icon={Award}
                subtext={`${selectedContractor.distanceMiles} mi depot radius`}
              />
              <KpiCard
                compact
                accent="emerald"
                title="Completed Jobs"
                value={selectedContractor.completedJobs}
                icon={Briefcase}
                subtext={`${selectedContractor.unselectCount} customer unselects`}
              />
            </div>

            {/* Account & Contact Details */}
            <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-[#2B3037]">
                Account &amp; Contact Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                    Full Name
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedContractor.name}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                    Company Name
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedContractor.company}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                    Email Address
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white break-all">
                    {selectedContractor.email || '—'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                    Phone Number
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedContractor.phone || '—'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                    Service Region
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedContractor.region || '—'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                    Last Sign-In
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedContractor.lastLogin || 'No sign-in recorded yet'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LICENSING & ADDRESSES */}
        {profileTab === 'licensing' && (
          <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-[#2B3037]">
              Licensing, Insurance &amp; Addresses
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  EPA License
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedContractor.epaLicense}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  State Contractor License
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedContractor.stateLicense}
                </span>
              </div>

              <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Insurance Carrier (COI)
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedContractor.insuranceCarrier}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Business Address
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedContractor.businessAddress}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Shipping Address
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedContractor.shippingAddress}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-[#2B3037] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Compliance Documents
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { id: 'epa', label: 'EPA 608 Certification' },
                  { id: 'state_license', label: 'State Contractor License' },
                  { id: 'coi', label: 'Certificate of Insurance (COI)' },
                ].map((docDef) => {
                  const uploaded = (selectedContractor.documents || []).find(
                    (d) => d && d.id === docDef.id
                  );
                  const hasFile = Boolean(uploaded?.storagePath || uploaded?.fileUrl);
                  return (
                    <div
                      key={docDef.id}
                      className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D] flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium">
                          {docDef.label}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                          {hasFile ? uploaded.file : 'Not uploaded'}
                        </span>
                      </div>
                      {hasFile && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Eye}
                          onClick={() => setPreviewDoc(uploaded)}
                        >
                          View
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ASSIGNED JOBS & INSTALLATIONS */}
        {profileTab === 'jobs' && (
          <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#2B3037]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Assigned Jobs &amp; Installations ({assignedJobs.length})
              </h3>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Live from Reservations
              </span>
            </div>

            {loadingAssignedJobs ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                Loading assigned jobs...
              </p>
            ) : assignedJobs.length === 0 ? (
              <div className="p-5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D] text-center text-xs text-slate-500 dark:text-slate-400">
                No reservations assigned to this contractor yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {assignedJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {job.customer_name || 'Customer'}
                        </span>
                        {job.batch_code && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-white/10 font-sans tabular-nums text-[10.5px] text-slate-700 dark:text-slate-300">
                            {job.batch_code}
                          </span>
                        )}
                        <StatusPill status={job.status || 'Scheduled'} />
                        {job.production_stage && (
                          <span className="text-[11px] font-medium text-[#5A633C] dark:text-[#A4A77E]">
                            Stage: {job.production_stage}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {[job.address, job.region].filter(Boolean).join(', ') || 'Address pending'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-sans tabular-nums">
                          <Clock className="w-3 h-3" />
                          {job.scheduled_date || 'Date TBD'}
                          {job.installation_time_slot ? ` (${job.installation_time_slot})` : ''}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={ExternalLink}
                      onClick={() => navigate(`/reservations/${job.id}`)}
                    >
                      View Reservation
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {contractorFormSheet}
        {deleteConfirmModal}
        <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={HardHat}
        title="Contractor Management"
        subtitle="Vetted installer network, licensing credentials, and customer performance ratings."
        actions={
          <Button icon={Plus} onClick={handleOpenAdd}>
            Add Contractor
          </Button>
        }
      />

      {/* 4 Standard KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Total Contractors"
          value={contractors.length}
          icon={HardHat}
          subtext="Registered contractor accounts"
        />
        <KpiCard
          compact
          accent="emerald"
          title="Approved"
          value={contractors.filter((c) => c.approvalStatus === 'Approved').length}
          icon={ShieldCheck}
          subtext="Authorized for installations"
        />
        <KpiCard
          compact
          accent="blue"
          title="Active"
          value={contractors.filter((c) => c.status === 'Active').length}
          icon={MapPin}
          subtext="Active contractor accounts"
        />
        <KpiCard
          compact
          accent="amber"
          title="Avg Rating"
          value={avgRating}
          icon={Star}
          subtext="Across contractor reviews"
        />
      </div>

      {/* Main DataTable */}
      <DataTable
        compact
        columns={columns}
        data={contractors}
        onRowClick={(row) => openContractorProfile(row)}
        searchPlaceholder="Search contractors..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={filterOptions}
        activeFilters={activeFilters}
        onFilterChange={(k, v) => setActiveFilters((prev) => ({ ...prev, [k]: v }))}
        pageSize={10}
        rowActions={getRowActions}
        emptyTitle={loadingContractors ? 'Loading contractors...' : 'No contractors found'}
        emptyMessage={
          loadingContractors
            ? 'Fetching contractor profiles from Supabase.'
            : 'No contractor records found. Click Add Contractor to create one.'
        }
      />

      {contractorFormSheet}
      {deleteConfirmModal}
    </div>
  );
};
