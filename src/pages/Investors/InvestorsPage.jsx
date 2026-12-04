import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  Plus,
  Mail,
  Phone,
  MapPin,
  DollarSign,
  Briefcase,
  ShieldCheck,
  Clock,
  ArrowLeft,
  Calendar,
  Layers,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { IconButton } from '../../components/common/IconButton';
import { Avatar } from '../../components/common/Avatar';
import { AvatarUploadField } from '../../components/common/AvatarUploadField';
import { DataTable } from '../../components/common/DataTable';
import { KpiCard } from '../../components/common/KpiCard';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const DEFAULT_ROUNDS = [
  'Series A Preferred',
  'Seed Extension',
  'Bridge Note',
  'Series B',
];

const INVESTOR_TYPES = [
  'Angel',
  'Syndicate',
  'Venture Capital',
  'Family Office',
  'Institutional',
];

const EMPTY_FORM = {
  avatar: '',
  name: '',
  firm: '',
  investorType: 'Angel',
  location: '',
  phone: '',
  email: '',
  round: 'Series A Preferred',
  targetTranche: '',
  accreditation: 'Pending',
  status: 'Active',
  notes: '',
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

export const InvestorsPage = () => {
  const { addToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [investors, setInvestors] = useState([]);
  const [allocationRequests, setAllocationRequests] = useState([]);
  const [loadingInvestors, setLoadingInvestors] = useState(false);

  // View & SlideOver & Modal states
  const [viewMode, setViewMode] = useState('list');
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false);
  const [viewingInvestor, setViewingInvestor] = useState(null);
  const [editingInvestor, setEditingInvestor] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Filter states
  const [filters, setFilters] = useState({
    accreditation: 'all',
    round: 'all',
  });

  // Form state for Add/Edit
  const [formData, setFormData] = useState(EMPTY_FORM);

  const fetchInvestors = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setInvestors([]);
      setAllocationRequests([]);
      return;
    }

    setLoadingInvestors(true);
    try {
      const [
        { data: invRows, error: invErr },
        { data: reqRows, error: reqErr },
      ] = await Promise.all([
        supabase
          .from('investors')
          .select('*, user:users(id, full_name, email, phone, avatar_url, status, last_login)')
          .order('created_at', { ascending: false }),
        supabase.from('allocation_requests').select('*').order('created_at', { ascending: false }),
      ]);

      if (invErr) throw invErr;

      const mappedInvestors = (invRows || []).map((row) => ({
        id: row.id,
        userId: row.user_id || row.user?.id || null,
        avatar: row.user?.avatar_url || '',
        name: row.user?.full_name || row.name || '',
        firm: row.firm || 'Independent',
        investorType: row.investor_type || 'Angel',
        email: row.user?.email || row.email || '',
        phone: row.user?.phone || '—',
        location: row.location || '—',
        round: row.tier || 'Series A Preferred',
        targetTranche: Number(row.committed_amount) || 0,
        accreditation: row.accreditation || 'Pending',
        status: row.user?.status || row.status || 'Active',
        notes: row.notes || '',
        lastLogin: row.user?.last_login || null,
        createdAt: row.created_at,
      }));

      setInvestors(mappedInvestors);

      if (viewingInvestor) {
        const refreshed = mappedInvestors.find((i) => i.id === viewingInvestor.id);
        if (refreshed) setViewingInvestor(refreshed);
      }

      if (!reqErr && reqRows) {
        setAllocationRequests(
          reqRows.map((r) => ({
            id: r.id,
            investorId: r.investor_id,
            roundName: r.round_name,
            amount: Number(r.requested_amount) || 0,
            status: r.status || 'Pending',
            requestedOn: r.created_at ? r.created_at.split('T')[0] : '',
          }))
        );
      }
    } catch (err) {
      addToast(err?.message || 'Failed to load investors from Supabase', 'error');
    } finally {
      setLoadingInvestors(false);
    }
  };

  useEffect(() => {
    fetchInvestors();
  }, []);

  useEffect(() => {
    const profileId = searchParams.get('profile');
    if (profileId && investors.length > 0) {
      const match = investors.find((i) => i.id === profileId);
      if (match) {
        setViewingInvestor(match);
        setViewMode('profile');
      }
    }
  }, [searchParams, investors]);

  const openInvestorProfile = (inv) => {
    setViewingInvestor(inv);
    setViewMode('profile');
    setSearchParams({ profile: inv.id });
  };

  const closeInvestorProfile = () => {
    setViewingInvestor(null);
    setViewMode('list');
    setSearchParams({});
  };

  const isEditMode = !!editingInvestor;
  const isFormSheetOpen = isAddDrawerOpen || isEditMode;

  const closeFormSheet = () => {
    if (isSubmitting) return;
    setIsAddDrawerOpen(false);
    setEditingInvestor(null);
    setFormErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormData(EMPTY_FORM);
  };

  const handleOpenAdd = () => {
    setEditingInvestor(null);
    setFormErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormData(EMPTY_FORM);
    setIsAddDrawerOpen(true);
  };

  const handleOpenEdit = (inv) => {
    setIsAddDrawerOpen(false);
    setFormErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingInvestor(inv);
    setFormData({
      avatar: inv.avatar || '',
      name: inv.name || '',
      firm: inv.firm === 'Independent' ? '' : inv.firm || '',
      investorType: inv.investorType || 'Angel',
      location: inv.location === '—' ? '' : inv.location || '',
      phone: inv.phone === '—' ? '' : inv.phone || '',
      email: inv.email || '',
      round: inv.round || 'Series A Preferred',
      targetTranche: inv.targetTranche ?? '',
      accreditation: inv.accreditation || 'Pending',
      status: inv.status === 'Inactive' ? 'Inactive' : inv.status || 'Active',
      notes: inv.notes || '',
      password: '',
      confirmPassword: '',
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

  const validateForm = () => {
    const errors = {};
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();

    if (!trimmedName) errors.name = 'Full name is required.';
    if (!formData.firm.trim()) errors.firm = 'Firm / Syndicate is required.';

    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    } else if (
      investors.some(
        (inv) =>
          (!isEditMode || inv.id !== editingInvestor.id) &&
          (inv.email || '').trim().toLowerCase() === trimmedEmail.toLowerCase()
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
    const trimmedEmail = formData.email.trim();

    setIsSubmitting(true);
    try {
      // Check centralized public.users table for email uniqueness across all roles
      let userEmailQuery = supabase
        .from('users')
        .select('id')
        .ilike('email', trimmedEmail)
        .limit(1);
      if (isEditMode && editingInvestor.userId) {
        userEmailQuery = userEmailQuery.neq('id', editingInvestor.userId);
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
        if (editingInvestor.userId) {
          const { error: userErr } = await supabase
            .from('users')
            .update({
              avatar_url: formData.avatar || null,
              full_name: trimmedName,
              email: trimmedEmail,
              phone: formData.phone.trim() || null,
              status: formData.status === 'Inactive' ? 'Inactive' : 'Active',
            })
            .eq('id', editingInvestor.userId);
          if (userErr) throw userErr;
        }

        const { error: invErr } = await supabase
          .from('investors')
          .update({
            name: trimmedName,
            firm: formData.firm.trim() || null,
            investor_type: formData.investorType || 'Angel',
            email: trimmedEmail,
            location: formData.location.trim() || null,
            tier: formData.round || 'Series A Preferred',
            committed_amount: Number(formData.targetTranche) || 0,
            accreditation: formData.accreditation || 'Pending',
            status: formData.status || 'Active',
            notes: formData.notes.trim() || null,
          })
          .eq('id', editingInvestor.id);
        if (invErr) throw invErr;

        await fetchInvestors();
        addToast(`Investor profile for ${trimmedName} updated`, 'success');
        setIsAddDrawerOpen(false);
        setEditingInvestor(null);
        setFormErrors({});
        setFormData(EMPTY_FORM);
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
            role: 'Investor',
            status: 'Active',
          },
          { onConflict: 'id' }
        );
      if (userUpdateErr) throw userUpdateErr;

      const { error: invUpsertErr } = await supabase
        .from('investors')
        .upsert(
          {
            user_id: newUserId,
            name: trimmedName,
            firm: formData.firm.trim() || null,
            investor_type: formData.investorType || 'Angel',
            email: trimmedEmail,
            location: formData.location.trim() || null,
            tier: formData.round || 'Series A Preferred',
            committed_amount: Number(formData.targetTranche) || 0,
            accreditation: formData.accreditation || 'Pending',
            status: 'Active',
            notes: formData.notes.trim() || null,
          },
          { onConflict: 'user_id' }
        );
      if (invUpsertErr) throw invUpsertErr;

      await fetchInvestors();
      setIsAddDrawerOpen(false);
      setEditingInvestor(null);
      setFormErrors({});
      setShowPassword(false);
      setShowConfirmPassword(false);
      setFormData(EMPTY_FORM);
      addToast(`Investor "${trimmedName}" created and synced with User Management`, 'success');
    } catch (err) {
      if (isDuplicateEmailError(err)) {
        const msg = 'An account with this email already exists.';
        setFormErrors((prev) => ({ ...prev, email: msg }));
        addToast(`${msg} Please use a different email.`, 'error');
      } else {
        addToast(err?.message || 'Failed to save investor record', 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !supabase || isDeleting) return;
    setIsDeleting(true);
    try {
      // Delete from public.users when linked so cascade deletes public.investors + auth.users (two-way sync)
      const { error } = deleteTarget.userId
        ? await supabase.from('users').delete().eq('id', deleteTarget.userId)
        : await supabase.from('investors').delete().eq('id', deleteTarget.id);
      if (error) throw error;

      setInvestors((prev) => prev.filter((inv) => inv.id !== deleteTarget.id));
      if (viewingInvestor?.id === deleteTarget.id) {
        setViewingInvestor(null);
        setViewMode('list');
        setSearchParams({});
      }
      if (editingInvestor?.id === deleteTarget.id) setEditingInvestor(null);
      addToast(`Investor record for ${deleteTarget.name} removed`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete investor', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Dynamic known funding rounds from defaults + live records
  const allKnownRounds = useMemo(() => {
    const names = [...DEFAULT_ROUNDS, ...investors.map((i) => i.round)].filter(Boolean);
    return Array.from(new Set(names));
  }, [investors]);

  // Table Columns matching User Management layout
  const columns = [
    {
      key: 'avatar',
      label: 'Avatar',
      width: '72px',
      render: (_, row) => <Avatar src={row.avatar} name={row.name} size="sm" />,
    },
    {
      key: 'name',
      label: 'Investor',
      sortable: true,
      width: '22%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
            {val}
          </div>
          <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate flex items-center gap-1">
            <Briefcase className="w-3 h-3 text-[#A4A77E] flex-shrink-0" />
            <span className="truncate">{row.firm}</span>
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
      key: 'round',
      label: 'Round',
      sortable: true,
      width: '16%',
      hideBelowXl: true,
      render: (val) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 truncate block">
          {val}
        </span>
      ),
    },
    {
      key: 'targetTranche',
      label: 'Target Tranche',
      sortable: true,
      width: '14%',
      render: (val) => (
        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
          ${(Number(val) || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'accreditation',
      label: 'Accreditation',
      sortable: true,
      width: '13%',
      isStatus: true,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '12%',
      isStatus: true,
    },
  ];

  // Filters configuration (clean labels matching User Management)
  const filterOptions = [
    {
      key: 'accreditation',
      label: 'All Accreditation',
      options: [
        { label: 'Verified', value: 'Verified' },
        { label: 'Pending', value: 'Pending' },
        { label: 'Rejected', value: 'Rejected' },
      ],
    },
    {
      key: 'round',
      label: 'All Rounds',
      options: allKnownRounds.map((r) => ({ label: r, value: r })),
    },
  ];

  const getRowActions = (row) => [
    {
      label: 'View Details',
      icon: Eye,
      onClick: () => openInvestorProfile(row),
    },
    {
      label: 'Edit Investor',
      icon: Edit2,
      onClick: () => handleOpenEdit(row),
    },
    { divider: true },
    {
      label: 'Delete Investor',
      icon: Trash2,
      variant: 'danger',
      onClick: () => setDeleteTarget(row),
    },
  ];

  const totalTargetCapital = useMemo(
    () => investors.reduce((sum, inv) => sum + (Number(inv.targetTranche) || 0), 0),
    [investors]
  );

  const investorFormSheet = (
    <SlideOverPanel
      isOpen={isFormSheetOpen}
      onClose={closeFormSheet}
      title={isEditMode ? 'Edit Investor' : 'Add Investor'}
      subtitle={
        isEditMode
          ? 'Update investor accreditation, account details, and target tranche.'
          : 'Create a centralized investor login and accreditation profile.'
      }
      icon={isEditMode ? Edit2 : Plus}
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button variant="secondary" disabled={isSubmitting} onClick={closeFormSheet}>
            Cancel
          </Button>
          <Button type="submit" form="unified-investor-form" loading={isSubmitting}>
            {isSubmitting
              ? isEditMode
                ? 'Saving...'
                : 'Creating...'
              : isEditMode
                ? 'Save Changes'
                : 'Create Investor'}
          </Button>
        </div>
      }
    >
      <form
        id="unified-investor-form"
        onSubmit={handleSaveForm}
        noValidate
        className="space-y-4 font-sans text-xs"
      >
        <AvatarUploadField
          name={formData.name || 'Investor'}
          value={formData.avatar}
          onChange={(avatar) => updateForm({ avatar })}
        />

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Investor Details
          </p>

          <InputField
            label="Full Name"
            type="text"
            required
            placeholder="e.g. Elena Rostova"
            value={formData.name}
            error={formErrors.name}
            onChange={(e) => updateForm({ name: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Email Address"
              type="email"
              required
              placeholder="e.g. e.rostova@horizonventures.com"
              value={formData.email}
              error={formErrors.email}
              onChange={(e) => updateForm({ email: e.target.value })}
            />

            <InputField
              label="Phone Number"
              type="text"
              placeholder="e.g. (415) 790-2210"
              value={formData.phone}
              error={formErrors.phone}
              onChange={(e) => updateForm({ phone: e.target.value })}
            />
          </div>

          <InputField
            label="Location"
            type="text"
            placeholder="e.g. San Francisco, CA"
            value={formData.location}
            onChange={(e) => updateForm({ location: e.target.value })}
          />
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Organization & Capital Profile
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Firm / Syndicate"
              type="text"
              required
              placeholder="e.g. Horizon Climate Ventures"
              value={formData.firm}
              error={formErrors.firm}
              onChange={(e) => updateForm({ firm: e.target.value })}
            />

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Investor Type
              </label>
              <CustomSelect
                value={formData.investorType}
                onChange={(e) => updateForm({ investorType: e.target.value })}
                className="w-full"
                size="lg"
              >
                {INVESTOR_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </CustomSelect>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Funding Round
              </label>
              <CustomSelect
                value={formData.round}
                onChange={(e) => updateForm({ round: e.target.value })}
                className="w-full"
                size="lg"
              >
                {allKnownRounds.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </CustomSelect>
            </div>

            <InputField
              label="Target Tranche ($)"
              type="number"
              required
              min="0"
              step="5000"
              placeholder="250000"
              value={formData.targetTranche}
              onChange={(e) => updateForm({ targetTranche: e.target.value })}
            />
          </div>

          <div className={`grid grid-cols-1 ${isEditMode ? 'sm:grid-cols-2' : ''} gap-3`}>
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Accreditation Status
              </label>
              <CustomSelect
                value={formData.accreditation}
                onChange={(e) => updateForm({ accreditation: e.target.value })}
                className="w-full"
                size="lg"
              >
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </CustomSelect>
            </div>

            {isEditMode && (
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Status
                </label>
                <CustomSelect
                  value={formData.status}
                  onChange={(e) => updateForm({ status: e.target.value })}
                  className="w-full"
                  size="lg"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </CustomSelect>
              </div>
            )}
          </div>

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Internal Notes (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Investment thesis, LP background, check size parameters..."
              value={formData.notes}
              onChange={(e) => updateForm({ notes: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#A4A77E]/60 focus:border-[#A4A77E]"
            />
          </div>
        </div>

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
                placeholder="Min 6 characters"
                value={formData.password}
                error={formErrors.password}
                onChange={(e) => updateForm({ password: e.target.value })}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              <InputField
                label="Confirm Password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                error={formErrors.confirmPassword}
                onChange={(e) => updateForm({ confirmPassword: e.target.value })}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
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
      title="Delete Investor"
      message={`Are you sure you want to delete investor "${deleteTarget?.name || ''}" (${deleteTarget?.firm || ''})? This will also remove their centralized user account.`}
      confirmLabel="Delete Investor"
      variant="danger"
    />
  );

  // =========================================================================
  // VIEW MODE: FULL-PAGE INVESTOR PROFILE
  // =========================================================================
  if (viewMode === 'profile' && viewingInvestor) {
    const linkedRequests = allocationRequests.filter(
      (r) => r.investorId === viewingInvestor.id
    );
    const joinedDate = viewingInvestor.createdAt
      ? viewingInvestor.createdAt.split('T')[0]
      : '—';

    return (
      <div className="space-y-6 animate-fade-in w-full font-sans">
        {/* Page Header with Back Arrow */}
        <PageHeader
          compact
          title="Investor Details"
          subtitle="Investor profile, accreditation, and allocation history."
          leading={
            <IconButton
              icon={ArrowLeft}
              variant="olive"
              size="lg"
              iconClassName="w-5 h-5"
              onClick={closeInvestorProfile}
              title="Back to Investors"
            />
          }
          actions={
            <Button icon={Edit2} onClick={() => handleOpenEdit(viewingInvestor)}>
              Edit Profile
            </Button>
          }
        />

        {/* Clean Profile Hero Summary Card (no dark banner, matching User Management) */}
        <div className="water-card rounded-2xl p-5 sm:p-6 border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1A1D21] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar src={viewingInvestor.avatar} name={viewingInvestor.name} size="2xl" />
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                  {viewingInvestor.name}
                </h2>
                <StatusPill status={viewingInvestor.accreditation} size="xs" />
                <StatusPill status={viewingInvestor.status} size="xs" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#A4A77E]" />
                  {viewingInvestor.firm} ({viewingInvestor.investorType})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#A4A77E]" />
                  {viewingInvestor.email || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#A4A77E]" />
                  Joined {joinedDate}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
          <KpiCard
            compact
            accent="olive"
            title="Target Tranche"
            value={`$${(Number(viewingInvestor.targetTranche) || 0).toLocaleString()}`}
            icon={DollarSign}
            subtext="Committed target capital"
          />
          <KpiCard
            compact
            accent="blue"
            title="Funding Round"
            value={viewingInvestor.round}
            icon={Layers}
            subtext="Active investment round"
          />
          <KpiCard
            compact
            accent={viewingInvestor.accreditation === 'Verified' ? 'emerald' : 'amber'}
            title="Accreditation"
            value={viewingInvestor.accreditation}
            icon={ShieldCheck}
            subtext="SEC accreditation review"
          />
          <KpiCard
            compact
            accent="amber"
            title="Allocation Requests"
            value={linkedRequests.length}
            icon={Clock}
            subtext="Submitted tranche requests"
          />
        </div>

        {/* 2 Side-by-Side Detail Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Card: Contact & Account Details */}
          <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-[#2B3037]">
              Account & Contact Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Full Name
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.name}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Email Address
                </span>
                <span className="font-semibold text-slate-900 dark:text-white break-all">
                  {viewingInvestor.email || '—'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Phone Number
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.phone || '—'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Location
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.location || '—'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Account Status
                </span>
                <StatusPill status={viewingInvestor.status} size="xs" />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Last Sign-In
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.lastLogin || 'No sign-in recorded yet'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Card: Organization, Capital & Notes */}
          <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-[#2B3037]">
              Organization, Capital & Notes
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Firm / Syndicate
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.firm}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Investor Type
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.investorType}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Funding Round
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingInvestor.round}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D]">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                  Target Tranche
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  ${(Number(viewingInvestor.targetTranche) || 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#1E2228] border border-slate-200/60 dark:border-[#2E343D] text-xs">
              <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-medium mb-1">
                Internal Notes
              </span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {viewingInvestor.notes || 'No internal notes added for this investor.'}
              </p>
            </div>
          </div>
        </div>

        {/* Full-Width Allocation Requests History Card */}
        <div className="water-card p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#1A1D21] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Allocation Requests History
            </h3>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {linkedRequests.length} {linkedRequests.length === 1 ? 'request' : 'requests'}
            </span>
          </div>

          {linkedRequests.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-[#383E47] text-center text-xs text-slate-500 dark:text-slate-400">
              No allocation requests recorded for this investor yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {linkedRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white block">
                      {req.roundName || req.id} · ${(Number(req.amount) || 0).toLocaleString()}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Requested on {req.requestedOn || '—'}
                    </span>
                  </div>
                  <StatusPill status={req.status} size="xs" />
                </div>
              ))}
            </div>
          )}
        </div>

        {investorFormSheet}
        {deleteConfirmModal}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={Users}
        title="Investor Management"
        subtitle="Manage investor profiles and accreditation."
        actions={
          <Button icon={Plus} onClick={handleOpenAdd}>
            Add Investor
          </Button>
        }
      />

      {/* 4 Standard KPI Overview Cards matching User Management */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Total Investors"
          value={investors.length}
          icon={Users}
          subtext="Registered investor profiles"
        />
        <KpiCard
          compact
          accent="emerald"
          title="Verified"
          value={investors.filter((i) => i.accreditation === 'Verified').length}
          icon={ShieldCheck}
          subtext="Accredited investor accounts"
        />
        <KpiCard
          compact
          accent="amber"
          title="Pending"
          value={investors.filter((i) => i.accreditation === 'Pending').length}
          icon={Clock}
          subtext="Awaiting accreditation review"
        />
        <KpiCard
          compact
          accent="blue"
          title="Target Capital"
          value={`$${totalTargetCapital.toLocaleString()}`}
          icon={DollarSign}
          subtext="Combined target tranches"
        />
      </div>

      {/* Main DataTable */}
      <DataTable
        compact
        columns={columns}
        data={investors}
        onRowClick={(row) => openInvestorProfile(row)}
        searchPlaceholder="Search investors..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={filterOptions}
        activeFilters={filters}
        onFilterChange={(key, val) => setFilters((prev) => ({ ...prev, [key]: val }))}
        pageSize={10}
        rowActions={getRowActions}
        emptyTitle={loadingInvestors ? 'Loading investors...' : 'No investors found'}
        emptyMessage={
          loadingInvestors
            ? 'Fetching investor profiles from Supabase.'
            : 'No investor records found. Click Add Investor to create one.'
        }
      />

      {investorFormSheet}
      {deleteConfirmModal}
    </div>
  );
};
