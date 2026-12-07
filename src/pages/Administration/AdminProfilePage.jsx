import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Phone,
  Edit2,
  Shield,
  ShieldCheck,
  Key,
  UserCheck,
  Clock,
  CheckCircle,
  Activity,
  Award,
  RefreshCw,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { AvatarUploadField } from '../../components/common/AvatarUploadField';
import { useApp } from '../../context/AppContext';
import { supabase, isSupabaseConfigured, fetchUserProfile } from '../../lib/supabase';

const PERMISSION_DESCRIPTIONS = {
  'Full Executive Console & Override Authority': 'Manage all dashboard sections, pricing, and team permissions.',
  'Contractor Onboarding & Approvals': 'Review and approve contractor applications and certifications.',
  'No-Tech HVAC Quality Audits': 'Oversee installation quality checks and compliance reviews.',
  'Customer Reservations & Batch Tracking': 'View and manage customer reservations and production batches.',
  'Scheduling & Dispatch Oversight': 'Manage installation schedules and regional time slots.',
  'Support Inquiries & Chatbot': 'Respond to customer inquiries and manage support messages.',
};

export const AdminProfilePage = () => {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser, addToast } = useApp();
  const [profileTab, setProfileTab] = useState('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    hub: '',
    avatar: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  if (!currentUser) {
    return (
      <div className="water-card rounded-2xl p-8 text-center text-sm text-slate-600 dark:text-slate-300">
        No active profile found.
      </div>
    );
  }

  const isSuper = currentUser.role === 'Super Admin';
  const isLM = (currentUser.role || '').includes('Mechanical');

  const handleOpenEdit = () => {
    setEditForm({
      name: currentUser.name || '',
      email: currentUser.email || '',
      phone: currentUser.phone || '',
      hub: currentUser.hub || 'NorCal Assembly Hub',
      avatar: currentUser.avatar || '',
    });
    setIsEditing(true);
  };

  const handleRefreshProfile = async () => {
    if (isSupabaseConfigured && supabase && currentUser?.id) {
      try {
        const profile = await fetchUserProfile(currentUser.id);
        if (profile) {
          setCurrentUser((prev) => ({
            ...prev,
            name: profile.full_name || prev.name,
            email: profile.email || prev.email,
            phone: profile.phone || prev.phone,
            avatar: profile.avatar_url || prev.avatar,
            role: profile.role || prev.role,
          }));
        }
      } catch (err) {
        console.warn('[AdminProfile] Refresh failed:', err?.message || err);
      }
    }
    addToast('Profile refreshed', 'info');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmedName = editForm.name.trim();
    if (!trimmedName) {
      addToast('Full name is required', 'error');
      return;
    }

    setIsSaving(true);
    try {
      if (isSupabaseConfigured && supabase && currentUser?.id) {
        const { error } = await supabase
          .from('users')
          .update({
            full_name: trimmedName,
            phone: editForm.phone.trim() || null,
            avatar_url: editForm.avatar || null,
          })
          .eq('id', currentUser.id);

        if (error) throw error;

        // Keep Supabase Auth user metadata in sync
        await supabase.auth.updateUser({
          data: {
            full_name: trimmedName,
            avatar_url: editForm.avatar || null,
          },
        }).catch(() => {});
      }

      setCurrentUser((prev) => ({
        ...prev,
        name: trimmedName,
        phone: editForm.phone.trim(),
        hub: editForm.hub.trim() || prev.hub,
        avatar: editForm.avatar,
      }));
      setIsEditing(false);
      addToast('Profile updated successfully', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update profile', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenChangePassword = () => {
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPasswordError('');
    setShowPasswords({ current: false, next: false, confirm: false });
    setIsChangingPassword(true);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    const { currentPassword, newPassword, confirmPassword } = passwordForm;
    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from your current password.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      if (isSupabaseConfigured && supabase && currentUser?.email) {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: currentUser.email,
          password: currentPassword,
        });
        if (verifyErr) {
          setPasswordError('Current password is incorrect.');
          return;
        }

        const { error: updateErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updateErr) throw updateErr;
      }

      setIsChangingPassword(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      addToast('Password changed successfully', 'success');
    } catch (err) {
      setPasswordError(err?.message || 'Unable to change password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const permissions = currentUser.permissions || [];

  return (
    <div className="space-y-6 animate-fade-in w-full font-sans">
      {/* Top Navigation & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#252A30] transition-colors shadow-2xs"
          >
            <ArrowLeft className="w-4 h-4 text-slate-500" />
            <span>Back to Overview</span>
          </button>
          <div className="text-xs text-[#6D6E71] dark:text-[#8D8E92] hidden md:flex items-center gap-1.5">
            <span>Admin Profile</span>
            <span>/</span>
            <span className="text-slate-900 dark:text-white font-semibold">{currentUser.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleOpenChangePassword}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#252A30] transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
            <span>Change Password</span>
          </button>

          <button
            type="button"
            onClick={handleOpenEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold clean-pill-active shadow-sm"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Hero Profile Card */}
      <div className="water-card rounded-2xl p-6 sm:p-7 border border-white/80 dark:border-white/10 shadow-water">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            <img
              src={
                currentUser.avatar ||
                'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=160&auto=format&fit=crop&q=80'
              }
              alt={currentUser.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[#A4A77E]/70 shadow-sm flex-shrink-0"
            />

            <div className="space-y-1.5 min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {currentUser.name}
              </h2>
              <p className="text-sm font-medium text-[#555D50] dark:text-[#A4A77E]">
                {currentUser.role} · {currentUser.hub || 'NorCal Assembly Hub'}
              </p>
              <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 flex-wrap pt-1">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#A4A77E]" />
                  <span>{currentUser.email}</span>
                </span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#A4A77E]" />
                  <span>{currentUser.phone || '(555) 019-4821'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:w-auto w-full pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-[#2B3037]">
            <div className="px-4 py-3 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/60 dark:bg-[#1E2227]/60 text-center min-w-[110px]">
              <span className="text-[11px] font-medium text-slate-500 block">Role</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block truncate">
                {currentUser.role}
              </span>
            </div>

            <div className="px-4 py-3 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/60 dark:bg-[#1E2227]/60 text-center min-w-[110px]">
              <span className="text-[11px] font-medium text-slate-500 block">Permissions</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">
                {permissions.length} Enabled
              </span>
            </div>

            <div className="px-4 py-3 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/60 dark:bg-[#1E2227]/60 text-center min-w-[110px]">
              <span className="text-[11px] font-medium text-slate-500 block">Status</span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {currentUser.authorityStatus || 'Active'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs">
        {[
          { id: 'overview', title: 'Overview', icon: UserCheck },
          { id: 'scopes', title: 'Permissions', icon: Key },
          { id: 'qc', title: 'Quality & Compliance', icon: Award },
          { id: 'audit', title: 'Recent Activity', icon: Activity },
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
              <span>{tab.title}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {profileTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6D6E71] dark:text-[#8D8E92]">Assigned Permissions</span>
                <div className="w-8 h-8 rounded-xl bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] flex items-center justify-center">
                  <Key className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {permissions.length} Areas
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sections this profile can view and manage
              </p>
            </div>

            <div className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6D6E71] dark:text-[#8D8E92]">Role &amp; Access</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {currentUser.role}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentUser.securityTier || 'Standard Access'}
              </p>
            </div>

            <div className="water-card p-5 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6D6E71] dark:text-[#8D8E92]">Last Active</span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {currentUser.lastActive || 'Active now'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentUser.hub || 'NorCal Assembly Hub'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 1: Profile Details */}
            <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#A4A77E]" />
                  <span>Profile Details</span>
                </h3>
              </div>

              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Full Name</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{currentUser.name}</span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Email Address</span>
                  <span className="font-medium text-slate-900 dark:text-white">{currentUser.email}</span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Phone Number</span>
                  <span className="font-medium text-slate-900 dark:text-white">{currentUser.phone || '(555) 019-4821'}</span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Role</span>
                  <span className="font-semibold text-[#4E5637] dark:text-[#C5CAB0]">
                    {currentUser.role}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Access Level</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {currentUser.securityTier || 'Standard Access'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Location / Hub</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {currentUser.hub || 'NorCal Assembly Hub'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-[#262A30]">
                  <span className="text-slate-500 dark:text-slate-400">Team</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    No-Tech HVAC Operations
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500 dark:text-slate-400">Member Since</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {currentUser.joinedDate || 'January 14, 2024'}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Responsibilities & Access */}
            <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Responsibilities &amp; Access</span>
                  </h3>
                </div>

                <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-[#1E2227]/70 border border-slate-100 dark:border-[#2B3037] text-xs">
                  <div className="flex items-start gap-2.5">
                    <Shield className="w-4 h-4 text-[#A4A77E] flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {isLM
                          ? 'Quality & Compliance Oversight'
                          : isSuper
                            ? 'Full Administrative Access'
                            : 'Operations & Scheduling Management'}
                      </span>
                      <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-1 leading-relaxed">
                        {isLM
                          ? 'Reviews contractor applications, oversees quality inspections, and ensures installation standards are met.'
                          : isSuper
                            ? 'Full access to manage pricing, reservations, contractor approvals, customer support, and team permissions.'
                            : 'Manages daily fulfillment schedules, unit inventory, and customer appointment windows.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-[#2B3037]">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span className="font-medium text-slate-800 dark:text-slate-200">Quality Inspections</span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600">
                      {isLM || isSuper ? 'Full Access' : 'View Only'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-[#2B3037]">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span className="font-medium text-slate-800 dark:text-slate-200">Contractor Approvals &amp; Training</span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600">
                      {isLM || isSuper ? 'Full Access' : 'View Only'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-[#2B3037]">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span className="font-medium text-slate-800 dark:text-slate-200">Pricing &amp; Catalog Management</span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600">
                      {isSuper ? 'Full Access' : 'Standard'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-[#2B3037]">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span className="font-medium text-slate-800 dark:text-slate-200">Orders &amp; Scheduling</span>
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {isSuper || (currentUser.role || '').includes('Operations') ? 'Full Access' : 'View Only'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleOpenChangePassword}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#252A30] transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Change Password</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#252A30] transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PERMISSIONS */}
      {profileTab === 'scopes' && (
        <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Assigned Permissions</h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                Areas enabled for {currentUser.name} ({currentUser.role}).
              </p>
            </div>
            <span className="text-xs font-semibold text-[#4E5637] dark:text-[#C5CAB0]">
              {permissions.length} Enabled
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {permissions.map((permName, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-slate-100 dark:border-[#2B3037] bg-white/60 dark:bg-[#1E2227]/60 space-y-1.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span className="font-semibold text-slate-900 dark:text-white">{permName}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 pl-6">
                  {PERMISSION_DESCRIPTIONS[permName] || 'Enabled for this user profile.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: QUALITY & COMPLIANCE */}
      {profileTab === 'qc' && (
        <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quality &amp; Compliance Overview</h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                Installation standards, contractor certifications, and quality reviews.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1E2227]/70 border border-slate-100 dark:border-[#2B3037] space-y-3">
            <span className="font-bold text-xs text-slate-900 dark:text-white block">
              Installation &amp; Safety Standards
            </span>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              All modular unit installations follow No-Tech HVAC quality guidelines and require verified contractor credentials before activation.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-[#252A30] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-500 block">Unit Verification</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">Pre-Checked Modules</span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-[#252A30] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-500 block">Performance Range</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">18.0°F – 22.0°F</span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-[#252A30] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-500 block">Contractor Status</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">Verified &amp; Certified</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <span className="font-bold text-xs text-slate-800 dark:text-slate-200 block">Recent Approvals</span>
            <div className="space-y-2 text-xs">
              {[
                {
                  target: 'Marcus Vance (Vance Mechanical Services)',
                  type: 'Contractor Certification',
                  date: 'Yesterday at 3:15 PM',
                  status: 'Approved',
                },
                {
                  target: 'David Sterling (Order NT-BATCH-2026-084)',
                  type: 'Installation Quality Check',
                  date: 'Oct 24, 2026',
                  status: 'Passed',
                },
                {
                  target: 'Robert Vance Jr. (Lic #CA-94812)',
                  type: 'Contractor Authorization',
                  date: 'Oct 23, 2026',
                  status: 'Issued',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-100 dark:border-[#2B3037] bg-white/60 dark:bg-[#1E2227]/60 flex items-center justify-between"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white block">{item.target}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{item.type}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-emerald-600 font-semibold block">{item.status}</span>
                    <span className="text-[11px] text-slate-400">{item.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RECENT ACTIVITY */}
      {profileTab === 'audit' && (
        <div className="water-card p-6 rounded-2xl border border-white/80 dark:border-white/10 shadow-water space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activity</h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                Latest actions completed by {currentUser.name}.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {(currentUser.recentActivity || [
              {
                id: 'act-def-1',
                action: 'Updated batch schedule for NT-BATCH-2026-084',
                timestamp: 'Today at 10:24 AM',
                status: 'Completed',
              },
              {
                id: 'act-def-2',
                action: 'Approved contractor certification renewal for Marcus Vance',
                timestamp: 'Yesterday at 3:15 PM',
                status: 'Approved',
              },
              {
                id: 'act-def-3',
                action: 'Reviewed installation quality check for CUST-8024',
                timestamp: 'Oct 24, 2026',
                status: 'Signed Off',
              },
              {
                id: 'act-def-4',
                action: 'Updated warehouse compartment stock counts',
                timestamp: 'Oct 21, 2026',
                status: 'Updated',
              },
            ]).map((log, idx) => (
              <div
                key={log.id || idx}
                className="p-4 rounded-xl border border-slate-100 dark:border-[#2B3037] bg-white/60 dark:bg-[#1E2227]/60 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 text-slate-600 dark:text-slate-300">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white block">{log.action}</span>
                    <span className="text-[11px] text-slate-500">
                      {currentUser.hub || 'NorCal Assembly Hub'}
                    </span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block">
                    {log.status || 'Completed'}
                  </span>
                  <span className="text-[11px] text-slate-400 block">{log.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Profile SlideOverPanel */}
      <SlideOverPanel
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        title="Edit Admin Profile"
        subtitle="Update your profile details."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-xl water-pill font-semibold text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-profile-edit-form"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl clean-pill-active font-semibold shadow-sm disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="admin-profile-edit-form" onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <AvatarUploadField
            label="Profile Photo"
            value={editForm.avatar}
            onChange={(url) => setEditForm((p) => ({ ...p, avatar: url }))}
          />
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={editForm.name}
              onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={editForm.email}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-slate-100 dark:bg-[#1A1D21] text-slate-500 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Phone Number
            </label>
            <input
              type="text"
              placeholder="(555) 019-4821"
              value={editForm.phone}
              onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Location / Hub
            </label>
            <input
              type="text"
              placeholder="NorCal Assembly Hub"
              value={editForm.hub}
              onChange={(e) => setEditForm((p) => ({ ...p, hub: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>
        </form>
      </SlideOverPanel>

      {/* Change Password SlideOverPanel */}
      <SlideOverPanel
        isOpen={isChangingPassword}
        onClose={() => setIsChangingPassword(false)}
        title="Change Password"
        subtitle="Update your account password."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsChangingPassword(false)}
              className="px-4 py-2 rounded-xl water-pill font-semibold text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-change-password-form"
              disabled={isUpdatingPassword}
              className="px-5 py-2 rounded-xl clean-pill-active font-semibold shadow-sm disabled:opacity-60"
            >
              {isUpdatingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </>
        }
      >
        <form id="admin-change-password-form" onSubmit={handleChangePassword} className="space-y-4 text-xs">
          {passwordError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-xs font-medium">
              {passwordError}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showPasswords.current ? 'text' : 'password'}
                required
                placeholder="Enter current password"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
                className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((s) => ({ ...s, current: !s.current }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Toggle current password visibility"
              >
                {showPasswords.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              New Password
            </label>
            <div className="relative">
              <input
                type={showPasswords.next ? 'text' : 'password'}
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((s) => ({ ...s, next: !s.next }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Toggle new password visibility"
              >
                {showPasswords.next ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                type={showPasswords.confirm ? 'text' : 'password'}
                required
                minLength={8}
                placeholder="Re-enter new password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((s) => ({ ...s, confirm: !s.confirm }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Toggle confirm password visibility"
              >
                {showPasswords.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Use at least 8 characters. After saving, use your new password the next time you sign in.
          </p>
        </form>
      </SlideOverPanel>
    </div>
  );
};
