import React, { useState, useEffect, useCallback } from 'react';
import { State, City } from 'country-state-city';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  Phone,
  Mail,
  MapPin,
  RefreshCw,
  Plus,
  Send,
  MessageSquare,
  History,
  ShieldCheck,
  UserX,
  Edit,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  ArrowLeft,
  Copy,
  Check,
  CheckCircle,
  Calendar,
  Clock,
  DollarSign,
  CreditCard,
  Wrench,
  Layers,
  Box,
  ClipboardCheck,
  ArrowRight,
  ChevronRight,
  Shield,
  FileText,
  Truck,
  RotateCcw,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { IconButton } from '../../components/common/IconButton';
import { Avatar } from '../../components/common/Avatar';
import { BadgePill } from '../../components/common/BadgePill';
import { DetailField } from '../../components/common/DetailField';
import { EmptyState } from '../../components/common/EmptyState';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { InputField } from '../../components/common/InputField';
import { AvatarUploadField } from '../../components/common/AvatarUploadField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { ApprovedByLocalMechanicalSeal } from '../../assets/logos';
import { INFORMATION_SOURCES, INSTALLATION_ENVIRONMENTS } from '../../data/mockData';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const US_STATES = State.getStatesOfCountry('US');
const CUST_ZIP_CACHE = new Map();

const fetchUsCityZips = async (cityName, stateIso) => {
  if (!cityName || !stateIso) return [];
  const cacheKey = `US:${stateIso}:${cityName.toLowerCase()}`;
  if (CUST_ZIP_CACHE.has(cacheKey)) return CUST_ZIP_CACHE.get(cacheKey);
  let zips = [];
  try {
    const res = await fetch(
      `https://api.zippopotam.us/us/${stateIso.toLowerCase()}/${encodeURIComponent(cityName.toLowerCase())}`
    );
    if (res.ok) {
      const data = await res.json();
      zips = [
        ...new Set((data?.places || []).map((p) => p?.['post code']?.trim()).filter(Boolean)),
      ];
    }
  } catch {
    // ignore network errors
  }
  CUST_ZIP_CACHE.set(cacheKey, zips);
  return zips;
};

const normalizeUsStateName = (raw) => {
  const val = String(raw || '').trim();
  if (!val) return '';
  const match = US_STATES.find(
    (s) => s.name.toLowerCase() === val.toLowerCase() || s.isoCode.toLowerCase() === val.toLowerCase()
  );
  return match ? match.name : val;
};

const parseInformationSource = (val) => {
  const raw = (val || '').trim();
  if (raw.startsWith('Other:')) {
    return { source: 'Other', otherText: raw.slice(6).trim() };
  }
  if (raw === 'Other') {
    return { source: 'Other', otherText: '' };
  }
  return { source: raw || 'Homeowner', otherText: '' };
};

const formatInformationSource = (source, otherText) => {
  if (source !== 'Other') return source || 'Homeowner';
  const trimmed = (otherText || '').trim();
  return trimmed ? `Other: ${trimmed}` : 'Other';
};

const mapDbCustomerToUi = (row) => {
  const created = row.created_at ? new Date(row.created_at) : null;
  return {
    id: row.id,
    userId: row.user_id,
    customerCode: row.customer_code || '',
    name: row.user?.full_name || row.user?.email?.split('@')[0] || 'Customer',
    email: row.user?.email || '',
    phone: row.user?.phone || '',
    avatar: row.user?.avatar_url || '',
    userStatus: row.user?.status || 'Active',
    lastLogin: row.user?.last_login
      ? new Date(row.user.last_login).toISOString().split('T')[0]
      : null,
    address: row.address || '',
    city: row.city || '',
    state: row.state || '',
    zip: row.zip || '',
    informationSource: row.information_source || 'Homeowner',
    installationEnvironment: row.installation_environment || 'Closet',
    region: row.region || '',
    propertySqft: row.property_sqft || null,
    tonnage: row.tonnage || '3.0 Ton',
    configuration: row.configuration || 'Upflow Configuration',
    panelColor: row.panel_color || '#373A3C',
    panelColorName: row.panel_color_name || 'Dark Gray (Default)',
    batchNumber: row.batch_number || '—',
    reservationId: row.batch_number ? row.batch_number.replace('BATCH', 'RES') : '—',
    reservationFeePaid: !!row.reservation_fee_paid,
    assignedContractor: row.assigned_contractor_name || 'Unassigned',
    assignedContractorId: row.assigned_contractor_id || null,
    installStatus: row.install_status || 'Pending',
    scheduledDate: row.scheduled_date || null,
    scheduledSlot: row.scheduled_slot || null,
    notes: Array.isArray(row.notes) ? row.notes : [],
    unselectHistory: Array.isArray(row.unselect_history) ? row.unselect_history : [],
    joinedDate: created ? created.toISOString().split('T')[0] : '—',
  };
};

export const CustomersPage = () => {
  const { addToast } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeletingCust, setIsDeletingCust] = useState(false);
  const [isSubmittingCust, setIsSubmittingCust] = useState(false);
  const [selectedCust, setSelectedCust] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'profile'
  const [profileTab, setProfileTab] = useState('overview'); // 'overview' | 'reservations' | 'specs' | 'batch' | 'dispatch' | 'billing' | 'notes'
  const [customerReservations, setCustomerReservations] = useState([]);
  const [loadingReservations, setLoadingReservations] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    let active = true;
    const loadCustomerReservations = async () => {
      if (viewMode !== 'profile' || !selectedCust?.id || !isSupabaseConfigured || !supabase) {
        if (active) {
          setCustomerReservations([]);
        }
        return;
      }
      setLoadingReservations(true);
      try {
        const { data, error } = await supabase
          .from('reservations')
          .select('*')
          .eq('customer_id', selectedCust.id)
          .order('created_at', { ascending: false });

        const rows = !error && Array.isArray(data) ? data : [];
        if (active) {
          setCustomerReservations(rows);
        }
      } catch {
        if (active) {
          setCustomerReservations([]);
        }
      } finally {
        if (active) setLoadingReservations(false);
      }
    };

    loadCustomerReservations();
    return () => {
      active = false;
    };
  }, [viewMode, selectedCust?.id]);

  const fetchCustomers = async ({ showToast = false } = {}) => {
    if (!isSupabaseConfigured || !supabase) {
      setCustomers([]);
      setLoadingCustomers(false);
      return;
    }

    setLoadingCustomers(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*, user:users(id, full_name, email, phone, avatar_url, status, last_login)')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mapped = (data || []).map(mapDbCustomerToUi);
      setCustomers(mapped);

      if (selectedCust) {
        const refreshed = mapped.find((c) => c.id === selectedCust.id);
        if (refreshed) setSelectedCust(refreshed);
      }

      if (showToast) {
        addToast('Customer list refreshed', 'info');
      }
    } catch (err) {
      addToast(err?.message || 'Failed to load customers from Supabase', 'error');
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Deep linking to specific customer profile via query params
  useEffect(() => {
    const custId = searchParams.get('id') || searchParams.get('profile');
    if (custId) {
      const match = customers.find((c) => c.id === custId);
      if (match) {
        setSelectedCust(match);
        setViewMode('profile');
        setProfileTab('overview');
      }
    }
  }, [searchParams, customers]);

  // Add Customer Drawer State
  const [isAddCustModalOpen, setIsAddCustModalOpen] = useState(false);
  const [showNewCustPassword, setShowNewCustPassword] = useState(false);
  const [showConfirmCustPassword, setShowConfirmCustPassword] = useState(false);
  const [custFormErrors, setCustFormErrors] = useState({});
  const [newCustForm, setNewCustForm] = useState({
    avatar: '',
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    informationSource: 'Homeowner',
    informationSourceOther: '',
    installationEnvironment: 'Closet',
  });

  // Edit Customer Drawer State
  const [isEditingCust, setIsEditingCust] = useState(false);
  const [custEditForm, setCustEditForm] = useState(null);
  const [custSuggestedZips, setCustSuggestedZips] = useState([]);
  const [custManualZip, setCustManualZip] = useState(false);
  const [custFilters, setCustFilters] = useState({ userStatus: 'all' });

  const custFilterOptions = [
    {
      key: 'userStatus',
      label: 'All Statuses',
      exact: true,
      options: [
        { label: 'Active', value: 'Active' },
        { label: 'Inactive', value: 'Inactive' },
      ],
    },
  ];

  const columns = [
    {
      key: 'avatar',
      label: 'Avatar',
      width: '7%',
      render: (val, row) => <Avatar src={val} name={row.name} size="sm" />,
    },
    {
      key: 'name',
      label: 'Customer',
      sortable: true,
      width: '20%',
      render: (val) => (
        <span className="font-bold text-xs text-slate-900 dark:text-white truncate block">
          {val}
        </span>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      sortable: true,
      width: '26%',
      render: (val) => (
        <span className="font-sans text-xs text-[#6D6E71] dark:text-[#8D8E92] truncate block">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      width: '15%',
      hideBelowLg: true,
      render: (val) => (
        <span className="font-sans text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'userStatus',
      label: 'Status',
      sortable: true,
      width: '12%',
      render: (val) => {
        const isActive = (val || 'Active') === 'Active';
        return (
          <BadgePill variant={isActive ? 'emerald' : 'slate'}>
            {isActive ? 'Active' : 'Inactive'}
          </BadgePill>
        );
      },
    },
    {
      key: 'joinedDate',
      label: 'Joined',
      sortable: true,
      width: '14%',
      hideBelowXl: true,
      render: (val) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-sans">
          <Calendar className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          <span>{val || '—'}</span>
        </div>
      ),
    },
  ];

  const handleOpenCustEdit = (cust) => {
    const parsedSource = parseInformationSource(cust.informationSource);
    setSelectedCust(cust);
    setCustFormErrors({});
    setCustEditForm({
      avatar: cust.avatar || '',
      name: cust.name,
      email: cust.email,
      phone: cust.phone,
      status: cust.userStatus === 'Inactive' ? 'Inactive' : 'Active',
      address: cust.address,
      city: cust.city,
      state: normalizeUsStateName(cust.state),
      zip: cust.zip,
      informationSource: parsedSource.source,
      informationSourceOther: parsedSource.otherText,
      installationEnvironment: cust.installationEnvironment || 'Closet',
    });
    setIsEditingCust(true);
  };

  const handleSaveCustEdit = async (e) => {
    e.preventDefault();
    if (isSubmittingCust) return;
    if (!selectedCust || !custEditForm || !supabase) return;

    const trimmedEmail = (custEditForm.email || '').trim();
    if (!trimmedEmail) {
      setCustFormErrors((prev) => ({ ...prev, email: 'Email is required.' }));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setCustFormErrors((prev) => ({ ...prev, email: 'Enter a valid email address.' }));
      return;
    }
    if (
      customers.some(
        (c) =>
          c.id !== selectedCust.id &&
          (c.email || '').trim().toLowerCase() === trimmedEmail.toLowerCase()
      )
    ) {
      const msg = 'An account with this email already exists.';
      setCustFormErrors((prev) => ({ ...prev, email: msg }));
      addToast(`${msg} Please use a different email.`, 'error');
      return;
    }

    setIsSubmittingCust(true);
    try {
      let emailQuery = supabase
        .from('users')
        .select('id')
        .ilike('email', trimmedEmail)
        .limit(1);
      if (selectedCust.userId) {
        emailQuery = emailQuery.neq('id', selectedCust.userId);
      }
      const { data: existingUsers, error: emailCheckErr } = await emailQuery;
      if (emailCheckErr) throw emailCheckErr;
      if (existingUsers && existingUsers.length > 0) {
        const msg = 'An account with this email already exists.';
        setCustFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
        return;
      }

      if (selectedCust.userId) {
        const { error: userErr } = await supabase
          .from('users')
          .update({
            avatar_url: custEditForm.avatar || null,
            full_name: custEditForm.name.trim(),
            email: trimmedEmail,
            phone: custEditForm.phone || null,
            status: custEditForm.status === 'Inactive' ? 'Inactive' : 'Active',
          })
          .eq('id', selectedCust.userId);
        if (userErr) throw userErr;
      }

      const formattedInfoSource = formatInformationSource(
        custEditForm.informationSource,
        custEditForm.informationSourceOther
      );

      const { error: custErr } = await supabase
        .from('customers')
        .update({
          address: custEditForm.address || null,
          city: custEditForm.city || null,
          state: custEditForm.state || null,
          zip: custEditForm.zip || null,
          information_source: formattedInfoSource,
          installation_environment: custEditForm.installationEnvironment || 'Closet',
        })
        .eq('id', selectedCust.id);

      if (custErr) throw custErr;

      await fetchCustomers();
      setSelectedCust((prev) => ({
        ...prev,
        ...custEditForm,
        informationSource: formattedInfoSource,
      }));
      setIsEditingCust(false);
      addToast(`Customer "${custEditForm.name.trim()}" updated successfully`, 'success');
    } catch (err) {
      const rawMsg = (err?.message || '').toLowerCase();
      if (
        err?.code === '23505' ||
        rawMsg.includes('already registered') ||
        rawMsg.includes('already exists') ||
        rawMsg.includes('user_already_exists')
      ) {
        const msg = 'An account with this email already exists.';
        setCustFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
      } else {
        addToast(err?.message || 'Failed to update customer', 'error');
      }
    } finally {
      setIsSubmittingCust(false);
    }
  };

  const handleDeleteCustomer = (id, name, userId) => {
    setDeleteTarget({ id, userId: userId || null, name: name || 'this customer' });
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget || !supabase) return;
    setIsDeletingCust(true);
    try {
      // Delete from public.users when linked so cascade deletes public.customers too (two-way sync)
      const { error } = deleteTarget.userId
        ? await supabase.from('users').delete().eq('id', deleteTarget.userId)
        : await supabase.from('customers').delete().eq('id', deleteTarget.id);
      if (error) throw error;

      setCustomers((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (selectedCust?.id === deleteTarget.id) {
        setSelectedCust(null);
        setIsEditingCust(false);
        setViewMode('list');
      }
      addToast(`Customer "${deleteTarget.name}" deleted successfully`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete customer', 'error');
    } finally {
      setIsDeletingCust(false);
    }
  };

  const handleToggleDeactivate = async (cust) => {
    if (!supabase || !cust?.userId) return;
    const newStatus = cust.userStatus === 'Inactive' ? 'Active' : 'Inactive';
    try {
      const { error } = await supabase
        .from('users')
        .update({ status: newStatus })
        .eq('id', cust.userId);
      if (error) throw error;

      await fetchCustomers();
      if (selectedCust?.id === cust.id) {
        setSelectedCust((prev) => ({ ...prev, userStatus: newStatus }));
      }
      addToast(`Customer account marked as ${newStatus}`, 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to update status', 'error');
    }
  };

  const validateAddCustomer = () => {
    const errors = {};
    if (!newCustForm.name.trim()) {
      errors.name = 'Full name is required.';
    }
    if (!newCustForm.email.trim()) {
      errors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newCustForm.email.trim())) {
      errors.email = 'Enter a valid email address.';
    } else {
      const normalizedEmail = newCustForm.email.trim().toLowerCase();
      if (customers.some((c) => (c.email || '').trim().toLowerCase() === normalizedEmail)) {
        errors.email = 'An account with this email already exists.';
        addToast('An account with this email already exists. Please use a different email.', 'error');
      }
    }
    if (newCustForm.phone.trim() && !/^[+\d\s().-]{7,20}$/.test(newCustForm.phone.trim())) {
      errors.phone = 'Enter a valid phone number.';
    }
    if (!newCustForm.password) {
      errors.password = 'Password is required.';
    } else if (newCustForm.password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (!newCustForm.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (newCustForm.password !== newCustForm.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setCustFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateCustomerSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingCust) return;
    if (!validateAddCustomer()) return;
    if (!isSupabaseConfigured || !supabase) {
      addToast('Supabase is not configured', 'error');
      return;
    }

    setIsSubmittingCust(true);
    const trimmedEmail = newCustForm.email.trim();
    try {
      const { data: existingUsers, error: emailCheckErr } = await supabase
        .from('users')
        .select('id')
        .ilike('email', trimmedEmail)
        .limit(1);

      if (emailCheckErr) throw emailCheckErr;
      if (existingUsers && existingUsers.length > 0) {
        const msg = 'An account with this email already exists.';
        setCustFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
        return;
      }

      const { createClient } = await import('@supabase/supabase-js');
      const tempClient = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );
      const { data: signUpData, error: signUpError } = await tempClient.auth.signUp({
        email: newCustForm.email.trim(),
        password: newCustForm.password,
        options: {
          data: {
            full_name: newCustForm.name.trim(),
            avatar_url: newCustForm.avatar || null,
          },
        },
      });
      if (signUpError) throw signUpError;

      const userId = signUpData?.user?.id;
      if (!userId) throw new Error('Failed to create linked user account');

      const { error: userUpdateErr } = await supabase
        .from('users')
        .update({
          full_name: newCustForm.name.trim(),
          phone: newCustForm.phone || null,
          avatar_url: newCustForm.avatar || null,
          role: 'Customer',
          status: 'Active',
        })
        .eq('id', userId);
      if (userUpdateErr) throw userUpdateErr;

      const { error: custUpsertErr } = await supabase
        .from('customers')
        .upsert(
          {
            user_id: userId,
            customer_code: `CUST-${userId.replace(/-/g, '').slice(0, 6).toUpperCase()}`,
            address: newCustForm.address || null,
            city: newCustForm.city || null,
            state: newCustForm.state || null,
            zip: newCustForm.zip || null,
            information_source: formatInformationSource(
              newCustForm.informationSource,
              newCustForm.informationSourceOther
            ),
            installation_environment: newCustForm.installationEnvironment || 'Closet',
            install_status: 'Pending',
          },
          { onConflict: 'user_id' }
        );
      if (custUpsertErr) throw custUpsertErr;

      await fetchCustomers();
      setIsAddCustModalOpen(false);
      setCustFormErrors({});
      setShowNewCustPassword(false);
      setShowConfirmCustPassword(false);
      setNewCustForm({
        avatar: '',
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        address: '',
        city: '',
        state: '',
        zip: '',
        informationSource: 'Homeowner',
        informationSourceOther: '',
        installationEnvironment: 'Closet',
      });
      addToast(`Customer "${newCustForm.name.trim()}" created successfully`, 'success');
    } catch (err) {
      const rawMsg = (err?.message || '').toLowerCase();
      if (
        err?.code === '23505' ||
        rawMsg.includes('already registered') ||
        rawMsg.includes('already exists') ||
        rawMsg.includes('user_already_exists')
      ) {
        const msg = 'An account with this email already exists.';
        setCustFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
      } else {
        addToast(err?.message || 'Failed to create customer', 'error');
      }
    } finally {
      setIsSubmittingCust(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !selectedCust || !supabase) return;

    const noteEntry = {
      date: new Date().toISOString().split('T')[0],
      author: 'Operations Support',
      text: newNote.trim(),
    };
    const nextNotes = [noteEntry, ...(selectedCust.notes || [])];

    try {
      const { error } = await supabase
        .from('customers')
        .update({ notes: nextNotes })
        .eq('id', selectedCust.id);
      if (error) throw error;

      setCustomers((prev) =>
        prev.map((c) => (c.id === selectedCust.id ? { ...c, notes: nextNotes } : c))
      );
      setSelectedCust((prev) => ({ ...prev, notes: nextNotes }));
      setNewNote('');
      addToast('Note appended to customer activity log', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to add note', 'error');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(true);
    addToast(`Copied ID to clipboard: ${text}`, 'info');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const getInitials = (name = '') => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (name.slice(0, 2) || 'CU').toUpperCase();
  };

  const loadCustZips = useCallback(async (cityName, stateName) => {
    const stObj = US_STATES.find((s) => s.name === normalizeUsStateName(stateName));
    if (!stObj || !cityName) {
      setCustSuggestedZips([]);
      return;
    }
    const zips = await fetchUsCityZips(cityName, stObj.isoCode);
    setCustSuggestedZips(zips);
  }, []);

  // Unified Add / Edit Customer Slide-Over Sheet
  const isCustEditMode = isEditingCust && !!custEditForm;
  const isCustSheetOpen = isAddCustModalOpen || isCustEditMode;
  const activeCustForm = isCustEditMode ? custEditForm : newCustForm;

  useEffect(() => {
    if (!isCustSheetOpen) return;
    loadCustZips(activeCustForm?.city, activeCustForm?.state);
  }, [isCustSheetOpen, activeCustForm?.city, activeCustForm?.state, loadCustZips]);
  const updateCustForm = (patch) => {
    if (isCustEditMode) {
      setCustEditForm((prev) => ({ ...prev, ...patch }));
    } else {
      setNewCustForm((prev) => ({ ...prev, ...patch }));
    }
    const keys = Object.keys(patch);
    setCustFormErrors((prev) => {
      if (!keys.some((k) => prev[k])) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  };
  const closeCustSheet = () => {
    if (isSubmittingCust) return;
    setIsAddCustModalOpen(false);
    setIsEditingCust(false);
    setCustFormErrors({});
    setShowNewCustPassword(false);
    setShowConfirmCustPassword(false);
    setNewCustForm({
      avatar: '',
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      informationSource: 'Homeowner',
      informationSourceOther: '',
      installationEnvironment: 'Closet',
    });
  };

  const customerFormSheet = (
    <SlideOverPanel
      isOpen={isCustSheetOpen}
      onClose={closeCustSheet}
      title={isCustEditMode ? 'Edit Customer' : 'Add Customer'}
      subtitle={
        isCustEditMode
          ? 'Update customer account and jobsite address.'
          : 'Create a customer account with jobsite address.'
      }
      icon={isCustEditMode ? Edit2 : Plus}
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button variant="secondary" disabled={isSubmittingCust} onClick={closeCustSheet}>
            Cancel
          </Button>
          <Button type="submit" form="unified-customer-form" loading={isSubmittingCust}>
            {isSubmittingCust
              ? isCustEditMode
                ? 'Saving...'
                : 'Creating...'
              : isCustEditMode
                ? 'Save Changes'
                : 'Create Customer'}
          </Button>
        </div>
      }
    >
      <form
        id="unified-customer-form"
        noValidate={!isCustEditMode}
        onSubmit={isCustEditMode ? handleSaveCustEdit : handleCreateCustomerSubmit}
        className="space-y-4 text-xs"
      >
        <AvatarUploadField
          value={activeCustForm?.avatar || ''}
          name={activeCustForm?.name || ''}
          onChange={(avatar) => updateCustForm({ avatar })}
          onError={(msg) => addToast(msg, 'error')}
        />

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Customer Details
          </p>

          <InputField
            label="Full Name"
            type="text"
            required
            placeholder="e.g. Jessica Palmer"
            value={activeCustForm?.name || ''}
            error={!isCustEditMode ? custFormErrors.name : undefined}
            onChange={(e) => updateCustForm({ name: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Email"
              type="email"
              required
              placeholder="j.palmer@example.com"
              value={activeCustForm?.email || ''}
              error={custFormErrors.email}
              onChange={(e) => updateCustForm({ email: e.target.value })}
            />

            <InputField
              label="Phone Number"
              type="text"
              placeholder="(555) 789-0123"
              value={activeCustForm?.phone || ''}
              error={!isCustEditMode ? custFormErrors.phone : undefined}
              onChange={(e) => updateCustForm({ phone: e.target.value })}
            />
          </div>

          {isCustEditMode && (
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Status <span className="text-red-500">*</span>
              </label>
              <CustomSelect
                value={custEditForm.status}
                onChange={(e) => setCustEditForm((prev) => ({ ...prev, status: e.target.value }))}
                className="w-full"
                size="md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </CustomSelect>
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Jobsite Address
          </p>

          <InputField
            label="Address"
            type="text"
            placeholder="1204 Oak Ridge Dr"
            value={activeCustForm?.address || ''}
            onChange={(e) => updateCustForm({ address: e.target.value })}
          />

          {(() => {
            const currentState = normalizeUsStateName(activeCustForm?.state || '');
            const selectedStateObj = US_STATES.find((s) => s.name === currentState);
            const cities = selectedStateObj
              ? City.getCitiesOfState('US', selectedStateObj.isoCode)
              : [];
            const currentCity = activeCustForm?.city || '';
            const currentZip = activeCustForm?.zip || '';

            return (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      State
                    </label>
                    <CustomSelect
                      searchable
                      searchPlaceholder="Search state..."
                      placeholder="Select State"
                      value={currentState}
                      onChange={(e) => {
                        setCustManualZip(false);
                        updateCustForm({ state: e.target.value, city: '', zip: '' });
                      }}
                      className="w-full"
                      size="md"
                      options={[
                        { label: 'Select State', value: '' },
                        ...US_STATES.map((s) => ({ label: s.name, value: s.name })),
                        ...(currentState && !US_STATES.some((s) => s.name === currentState)
                          ? [{ label: currentState, value: currentState }]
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
                      placeholder={currentState ? 'Select City' : 'Select State first'}
                      disabled={!currentState}
                      value={currentCity}
                      onChange={(e) => {
                        setCustManualZip(false);
                        updateCustForm({ city: e.target.value, zip: '' });
                      }}
                      className="w-full"
                      size="md"
                      options={[
                        { label: currentState ? 'Select City' : 'Select State first', value: '' },
                        ...cities.map((c) => ({ label: c.name, value: c.name })),
                        ...(currentCity && !cities.some((c) => c.name === currentCity)
                          ? [{ label: currentCity, value: currentCity }]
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
                    {custSuggestedZips.length > 0 && custManualZip && (
                      <button
                        type="button"
                        onClick={() => setCustManualZip(false)}
                        className="text-[10.5px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline cursor-pointer"
                      >
                        Pick from list
                      </button>
                    )}
                  </div>
                  {custSuggestedZips.length > 0 && !custManualZip ? (
                    <CustomSelect
                      searchable
                      searchPlaceholder="Search ZIP..."
                      placeholder="Select ZIP Code"
                      value={currentZip}
                      onChange={(e) => {
                        if (e.target.value === '__manual__') {
                          setCustManualZip(true);
                          updateCustForm({ zip: '' });
                        } else {
                          updateCustForm({ zip: e.target.value });
                        }
                      }}
                      className="w-full"
                      size="md"
                      options={[
                        { label: 'Select ZIP Code', value: '' },
                        ...custSuggestedZips.map((z) => ({ label: z, value: z })),
                        ...(currentZip && !custSuggestedZips.includes(currentZip)
                          ? [{ label: currentZip, value: currentZip }]
                          : []),
                        { label: 'Enter ZIP manually...', value: '__manual__' },
                      ]}
                    />
                  ) : (
                    <InputField
                      type="text"
                      placeholder="95814"
                      value={currentZip}
                      onChange={(e) => updateCustForm({ zip: e.target.value })}
                      className="font-mono"
                    />
                  )}
                </div>
              </>
            );
          })()}
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            System Selection &amp; Installation Context
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Information Source
              </label>
              <CustomSelect
                value={activeCustForm?.informationSource || 'Homeowner'}
                onChange={(e) => updateCustForm({ informationSource: e.target.value })}
                className="w-full"
                size="md"
              >
                {INFORMATION_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </CustomSelect>
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Installation Environment
              </label>
              <CustomSelect
                value={activeCustForm?.installationEnvironment || 'Closet'}
                onChange={(e) => updateCustForm({ installationEnvironment: e.target.value })}
                className="w-full"
                size="md"
              >
                {INSTALLATION_ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </CustomSelect>
            </div>
          </div>

          {(activeCustForm?.informationSource || 'Homeowner') === 'Other' && (
            <InputField
              label="Specify Information Source"
              type="text"
              placeholder="e.g. General Contractor, Referral, Inspector..."
              value={activeCustForm?.informationSourceOther || ''}
              onChange={(e) => updateCustForm({ informationSourceOther: e.target.value })}
            />
          )}
        </div>

        {!isCustEditMode && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Account Security
            </p>

            <InputField
              label="Password"
              type={showNewCustPassword ? 'text' : 'password'}
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={newCustForm.password}
              error={custFormErrors.password}
              onChange={(e) => updateCustForm({ password: e.target.value })}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowNewCustPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  title={showNewCustPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewCustPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <InputField
              label="Confirm Password"
              type={showConfirmCustPassword ? 'text' : 'password'}
              required
              minLength={6}
              placeholder="Re-enter password"
              value={newCustForm.confirmPassword}
              error={custFormErrors.confirmPassword}
              onChange={(e) => updateCustForm({ confirmPassword: e.target.value })}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowConfirmCustPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  title={showConfirmCustPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmCustPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
          </div>
        )}
      </form>
    </SlideOverPanel>
  );

  // ==========================================
  // VIEW MODE: BEAUTY OASIS STYLE PROFILE VIEW
  // ==========================================
  if (viewMode === 'profile' && selectedCust) {
    const initials = getInitials(selectedCust.name);
    const fullAddress = [
      selectedCust.address,
      selectedCust.city,
      [selectedCust.state, selectedCust.zip].filter(Boolean).join(' '),
    ]
      .filter(Boolean)
      .join(', ');

    return (
      <div className="space-y-6 animate-fade-in w-full font-sans">
        {/* Page Header with Back Arrow */}
        <PageHeader
          compact
          title="Customer Details"
          subtitle="Customer account profile, jobsite address, and activity."
          leading={
            <IconButton
              icon={ArrowLeft}
              variant="olive"
              size="lg"
              iconClassName="w-5 h-5"
              onClick={() => {
                setViewMode('list');
                setSelectedCust(null);
                setProfileTab('overview');
                setSearchParams({});
              }}
              title="Back to Customers"
            />
          }
          actions={
            <Button icon={Edit2} onClick={() => handleOpenCustEdit(selectedCust)}>
              Edit Profile
            </Button>
          }
        />

        {/* Hero Header Card */}
        <div className="water-card rounded-2xl p-6 sm:p-7 border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] shadow-water">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            {/* Left: Avatar + Details */}
            <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
              <Avatar src={selectedCust.avatar} name={selectedCust.name} size="2xl" />

              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {selectedCust.name}
                  </h2>
                  <StatusPill status={selectedCust.userStatus} size="sm" />
                  <BadgePill variant="blue" size="xs">
                    Role: Customer
                  </BadgePill>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                  <span>
                    Joined: <strong className="text-slate-800 dark:text-slate-200 font-semibold">{selectedCust.joinedDate}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 flex-wrap pt-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#A4A77E]" />
                    <span>{selectedCust.email || '—'}</span>
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#A4A77E]" />
                    <span>{selectedCust.phone || '—'}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: 3 Real Metric Counters */}
            <div className="grid grid-cols-3 gap-3 sm:gap-3.5 lg:w-auto w-full pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-200/70 dark:border-[#2B3037]">
              <div className="px-4 py-3.5 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] text-center min-w-[110px]">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 block">
                  Reservations
                </span>
                <span className="text-sm sm:text-base font-bold text-[#4E5637] dark:text-[#C5CAB0] mt-1 block font-mono">
                  {customerReservations.length}
                </span>
              </div>

              <div className="px-4 py-3.5 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] text-center min-w-[110px]">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 block">
                  Deposits Paid
                </span>
                <span className="text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400 mt-1 block font-mono">
                  ${customerReservations.reduce((sum, r) => sum + (r.fee_status === 'Paid' ? Number(r.deposit_paid || 0) : 0), 0).toLocaleString()}
                </span>
              </div>

              <div className="px-4 py-3.5 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] text-center min-w-[110px]">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 block">
                  Client Since
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-1.5 block truncate">
                  {selectedCust.joinedDate}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Sub-Tabs Navigation Bar */}
        <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs">
          {[
            { id: 'overview', title: 'Overview', icon: Eye },
            { id: 'reservations', title: 'Reservations', badge: `${customerReservations.length}`, icon: ClipboardCheck },
            { id: 'specs', title: 'HVAC System & Telemetry', icon: Layers },
            { id: 'batch', title: 'Production Batch Flow', icon: Box },
            { id: 'dispatch', title: 'Installation & Dispatch', icon: Truck },
            { id: 'billing', title: 'Billing & Deposits', icon: DollarSign },
            { id: 'notes', title: 'Staff Activity Log', badge: `${selectedCust.notes?.length || 0}`, icon: FileText },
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
            {/* Top 3 KPI Cards (Real Data) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="water-card p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] hover:border-[#A4A77E]/60 transition-colors shadow-water space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Account Status</span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white">
                  {selectedCust.userStatus}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedCust.lastLogin ? `Last sign-in: ${selectedCust.lastLogin}` : 'No sign-in recorded yet'}
                </p>
              </div>

              <div className="water-card p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] hover:border-[#A4A77E]/60 transition-colors shadow-water space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Jobsite Location</span>
                  <div className="w-9 h-9 rounded-xl bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white truncate">
                  {[selectedCust.city, selectedCust.state].filter(Boolean).join(', ') || '—'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {selectedCust.address || 'No street address on file'}
                </p>
              </div>

              <div className="water-card p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] hover:border-[#A4A77E]/60 transition-colors shadow-water space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Customer Since</span>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white truncate">
                  {selectedCust.joinedDate}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {selectedCust.customerCode ? `Code: ${selectedCust.customerCode}` : 'Synced with Supabase Auth'}
                </p>
              </div>
            </div>

            {/* 2 Side-by-Side Real Data Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card: Customer & Account Details */}
              <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] shadow-water space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Account & Contact Details
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Full Name</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedCust.name}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Account Status</span>
                    <StatusPill status={selectedCust.userStatus} size="xs" />
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Email Address</span>
                    <span className="font-semibold text-slate-900 dark:text-white break-all">
                      {selectedCust.email || '—'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Phone Number</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedCust.phone || '—'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Client Since</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedCust.joinedDate}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Last Login</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedCust.lastLogin || 'Never'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Card: Jobsite Address */}
              <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] shadow-water space-y-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] flex items-center justify-center">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Jobsite Address
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenCustEdit(selectedCust)}
                      className="text-xs font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mt-4">
                    <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                      <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">Street Address</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedCust.address || '—'}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                      <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">City</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedCust.city || '—'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">State</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {selectedCust.state || '—'}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">ZIP</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {selectedCust.zip || '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-[#2B3037] flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {fullAddress || 'No jobsite address saved yet'}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenCustEdit(selectedCust)}
                  >
                    Update Address
                  </Button>
                </div>
              </div>
            </div>

            {/* System Selection & Site Context */}
            {(() => {
              const infoSource = selectedCust.informationSource || 'Homeowner';
              const installEnv = selectedCust.installationEnvironment || 'Closet';
              const isHomeownerSource = infoSource === 'Homeowner';
              return (
                <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] shadow-water space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] flex items-center justify-center">
                        <Layers className="w-4 h-4" />
                      </div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        System Selection &amp; Site Context
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenCustEdit(selectedCust)}
                      className="text-xs font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D] flex items-center justify-between gap-2">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                          Information Source
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {infoSource}
                        </span>
                      </div>
                      <BadgePill
                        variant={isHomeownerSource ? 'amber' : 'emerald'}
                        size="xs"
                      >
                        {isHomeownerSource ? 'Verify Sizing' : 'Pro Spec'}
                      </BadgePill>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                      <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                        Installation Environment
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {installEnv}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 2: RESERVATIONS */}
        {profileTab === 'reservations' && (
          <div className="space-y-4">
            {loadingReservations ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
                <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
                <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
                <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
              </div>
            ) : customerReservations.length === 0 ? (
              <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
                <EmptyState
                  dashed
                  icon={ClipboardCheck}
                  title="No Reservations Found"
                  message="Reservations placed by this customer will appear here."
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {customerReservations.map((res) => (
                  <div
                    key={res.id}
                    onClick={() => navigate(`/reservations/${res.id}`)}
                    className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 hover:border-[#A4A77E] shadow-water transition-all cursor-pointer flex flex-col justify-between gap-4"
                  >
                    {/* Card Header: Queue, Batch & Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0]">
                          {res.reservation_code || `Reservation ${String(res.id).slice(0, 8).toUpperCase()}`}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {res.batch_code || 'Not Batched'}
                        </span>
                      </div>
                      <StatusPill status={res.status || 'Queued'} size="xs" />
                    </div>

                    {/* Unit Summary */}
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {res.tonnage || '3.0 Ton'} · {res.configuration || 'Upflow Configuration'}
                    </div>

                    {/* Required Details Grid */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#1E2228] border border-slate-200/70 dark:border-[#383E47]">
                        <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                          Stage
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {res.production_stage || 'Reservation'} ({Number(res.production_progress) || 0}%)
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#1E2228] border border-slate-200/70 dark:border-[#383E47]">
                        <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                          Est. Fulfillment
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {res.estimated_fulfillment || 'Not Set'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#1E2228] border border-slate-200/70 dark:border-[#383E47]">
                        <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                          Deposit
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          ${Number(res.deposit_paid || 0).toLocaleString()} · {res.fee_status || 'Pending'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#1E2228] border border-slate-200/70 dark:border-[#383E47]">
                        <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                          Total
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          ${Number(res.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#2B3037] text-xs">
                      <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                        {res.scheduled_date ? `Scheduled: ${res.scheduled_date}` : 'Not Scheduled'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#5A633C] dark:text-[#A4A77E]">
                        <span>View Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: HVAC SYSTEM & TELEMETRY */}
        {profileTab === 'specs' && (
          customerReservations.length === 0 ? (
            <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
              <EmptyState
                dashed
                icon={Layers}
                title="No HVAC System & Telemetry Data"
                message="Unit specifications and configurations will appear here once reserved."
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {customerReservations.map((res) => (
                <div
                  key={res.id}
                  onClick={() => navigate(`/reservations/${res.id}`)}
                  className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 hover:border-[#A4A77E] shadow-water transition-all cursor-pointer space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0]">
                      {res.reservation_code || `Reservation ${String(res.id).slice(0, 8).toUpperCase()}`}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#121417] text-white dark:bg-[#A4A77E] dark:text-[#121417] font-bold">
                      {res.tonnage || '3.0 Ton'}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {res.configuration || 'Upflow Configuration'}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#1E2228] border border-slate-200/70 dark:border-[#383E47]">
                      <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                        Panel Color
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-4 h-4 rounded border border-black/15 flex-shrink-0"
                          style={{ backgroundColor: res.color_code || '#373A3C' }}
                        />
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {res.color_name || 'Standard'}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#1E2228] border border-slate-200/70 dark:border-[#383E47]">
                      <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                        Environment
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {res.installation_environment || 'Closet'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* TAB 4: PRODUCTION BATCH FLOW */}
        {profileTab === 'batch' && (() => {
          const batched = customerReservations.filter((r) => Boolean(r.batch_code));
          return batched.length === 0 ? (
            <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
              <EmptyState
                dashed
                icon={Box}
                title="No Production Batch Assigned"
                message="Production batch allocations for this customer will appear here once assigned."
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {batched.map((res) => {
                const progress = Number(res.production_progress) || 0;
                return (
                  <div
                    key={res.id}
                    onClick={() => navigate(`/reservations/${res.id}`)}
                    className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 hover:border-[#A4A77E] shadow-water transition-all cursor-pointer space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {res.batch_code}
                      </span>
                      <StatusPill status={res.status || 'In Production'} size="xs" />
                    </div>

                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {res.reservation_code || 'Reservation'} · {res.tonnage || '3.0 Ton'}
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1.5">
                        <span className="text-[#6D6E71] dark:text-[#8D8E92]">
                          {res.production_stage || 'Assembly & Pre-Calibration'}
                        </span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {progress}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#22262C] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#A4A77E]"
                          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] pt-1 border-t border-slate-100 dark:border-[#2B3037]">
                      Est. Fulfillment: <strong className="text-slate-800 dark:text-slate-200">{res.estimated_fulfillment || 'Not Set'}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* TAB 5: INSTALLATION & DISPATCH */}
        {profileTab === 'dispatch' && (() => {
          const scheduled = customerReservations.filter(
            (r) => Boolean(r.scheduled_date) || r.status === 'Scheduled' || r.status === 'Completed'
          );
          return scheduled.length === 0 ? (
            <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
              <EmptyState
                dashed
                icon={Truck}
                title="No Installation & Dispatch Records"
                message="Contractor assignments and installation windows will appear here once scheduled."
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {scheduled.map((res) => (
                <div
                  key={res.id}
                  onClick={() => navigate(`/reservations/${res.id}`)}
                  className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 hover:border-[#A4A77E] shadow-water transition-all cursor-pointer space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0]">
                      {res.reservation_code || `Reservation ${String(res.id).slice(0, 8).toUpperCase()}`}
                    </span>
                    <StatusPill status={res.status || 'Scheduled'} size="xs" />
                  </div>

                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {res.scheduled_date || 'Date Pending'}
                  </div>

                  <div className="space-y-1.5 text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                    <div>Time Slot: <strong className="text-slate-800 dark:text-slate-200">{res.installation_time_slot || '—'}</strong></div>
                    <div>Region: <strong className="text-slate-800 dark:text-slate-200">{res.region || '—'}</strong></div>
                    <div>Contractor: <strong className="text-slate-800 dark:text-slate-200">{selectedCust.assignedContractorName || 'Pending Assignment'}</strong></div>
                  </div>
                </div>
              ))}
            </div>
          )
        })()}

        {/* TAB 6: BILLING & DEPOSITS */}
        {profileTab === 'billing' && (() => {
          const totalOrderValue = customerReservations.reduce((s, r) => s + Number(r.total_amount || 0), 0);
          const totalDeposits = customerReservations.reduce(
            (s, r) => s + (r.fee_status === 'Paid' ? Number(r.deposit_paid || 0) : 0),
            0
          );
          const totalBalance = Math.max(0, totalOrderValue - totalDeposits);

          return customerReservations.length === 0 ? (
            <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
              <EmptyState
                dashed
                icon={DollarSign}
                title="No Billing & Deposit Records"
                message="Payment and reservation deposit transactions will appear here once recorded."
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="water-card p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[#6D6E71] dark:text-[#8D8E92] block">
                    Total Order Value
                  </span>
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                    ${totalOrderValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="water-card p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[#6D6E71] dark:text-[#8D8E92] block">
                    Total Deposits Paid
                  </span>
                  <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                    ${totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="water-card p-4 rounded-2xl border border-white/80 dark:border-white/10 shadow-water">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[#6D6E71] dark:text-[#8D8E92] block">
                    Remaining Balance
                  </span>
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                    ${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {customerReservations.map((res) => {
                  const total = Number(res.total_amount || 0);
                  const deposit = Number(res.deposit_paid || 0);
                  const balance = Math.max(0, total - (res.fee_status === 'Paid' ? deposit : 0));
                  return (
                    <div
                      key={res.id}
                      onClick={() => navigate(`/reservations/${res.id}`)}
                      className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 hover:border-[#A4A77E] shadow-water transition-all cursor-pointer space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0]">
                          {res.reservation_code || `Reservation ${String(res.id).slice(0, 8).toUpperCase()}`}
                        </span>
                        <StatusPill status={res.fee_status || 'Pending'} size="xs" />
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {res.tonnage || '3.0 Ton'} · {res.configuration || 'Upflow Configuration'}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                        <div>
                          <span className="text-[10px] uppercase text-[#6D6E71] block">Deposit</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            ${deposit.toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase text-[#6D6E71] block">Balance Due</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            ${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-slate-100 dark:border-[#2B3037] flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/payments?reservation=${res.id}`);
                          }}
                          className="text-[11px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>View Transactions</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Lightweight Link to Unified Payments & Transactions Hub */}
              <div className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 shadow-water flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CreditCard className="w-4 h-4 text-[#73784F] dark:text-[#A4A77E] flex-shrink-0" />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white block">
                      Full Payment &amp; Stripe History
                    </span>
                    <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                      Inspect deposits, balance charges, service swaps, and refunds for {selectedCust.name}.
                    </span>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/payments?customer=${encodeURIComponent(selectedCust.name || selectedCust.id)}`)}
                  className="flex-shrink-0"
                >
                  <span>View Transactions</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          );
        })()}

        {/* TAB 6: STAFF ACTIVITY LOG & NOTES */}
        {profileTab === 'notes' && (
          <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] shadow-water space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Staff Activity Notes & Communications Audit
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Internal operator notes and customer service coordination records.
                </p>
              </div>
            </div>

            {/* Note composer */}
            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                placeholder="Append internal operator note to this customer account..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="flex-1 px-4 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#A4A77E]/60 focus:border-[#A4A77E]"
              />
              <Button type="submit">Post Note</Button>
            </form>

            {/* Notes List */}
            {(selectedCust.notes || []).length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-[#383E47] text-center text-xs text-slate-500 dark:text-slate-400">
                No notes recorded for this customer yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {(selectedCust.notes || []).map((n, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-white">{n.author}</span>
                      <span>{n.date}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">
                      {n.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Unified Add / Edit Customer Sheet */}
        {customerFormSheet}
      </div>
    );
  }

  // ==========================================
  // VIEW MODE: TABLE REGISTRY (DEFAULT VIEW)
  // ==========================================
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        compact
        icon={Users}
        title="Customer Management"
        subtitle="Customer accounts, batch associations, and delivery status."
        actions={
          <Button icon={Plus} onClick={() => setIsAddCustModalOpen(true)}>
            Add Customer
          </Button>
        }
      />

      <DataTable
        compact
        columns={columns}
        data={customers}
        onRowClick={(row) => {
          setSelectedCust(row);
          setViewMode('profile');
          setProfileTab('overview');
          setSearchParams({ profile: row.id });
        }}
        searchPlaceholder="Search customers..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={custFilterOptions}
        activeFilters={custFilters}
        onFilterChange={(k, v) => setCustFilters((prev) => ({ ...prev, [k]: v }))}
        pageSize={10}
        rowActions={(row) => [
          {
            label: 'View Profile',
            icon: Eye,
            onClick: () => {
              setSelectedCust(row);
              setViewMode('profile');
              setProfileTab('overview');
              setSearchParams({ profile: row.id });
            },
          },
          {
            label: 'Edit Customer',
            icon: Edit,
            onClick: () => handleOpenCustEdit(row),
          },
          { divider: true },
          {
            label: 'Delete Customer',
            icon: Trash2,
            variant: 'danger',
            onClick: () => handleDeleteCustomer(row.id, row.name, row.userId),
          },
        ]}
      />

      {/* Unified Add / Edit Customer Sheet */}
      {customerFormSheet}

      {/* Delete Customer Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Customer"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loadingLabel="Deleting..."
        isLoading={isDeletingCust}
        icon={Trash2}
        onConfirm={confirmDeleteCustomer}
      />
    </div>
  );
};
