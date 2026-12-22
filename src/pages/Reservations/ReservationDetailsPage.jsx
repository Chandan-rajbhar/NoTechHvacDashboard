import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Layers,
  Mail,
  Calendar,
  MapPin,
  Phone,
  Wrench,
  Clock,
  DollarSign,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { HeaderIconBox } from '../../components/common/HeaderIconBox';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { StatusPill } from '../../components/common/StatusPill';
import { Timeline } from '../../components/common/Timeline';
import { CustomSelect } from '../../components/common/CustomSelect';
import { InputField } from '../../components/common/InputField';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { fetchAllPricingOptions, PRICING_KEYS } from '../../lib/pricingSupabase';
import { MockService } from '../../data/mockService';
import { useApp } from '../../context/AppContext';
import {
  STAGE_PROGRESS_MAP,
  STATUS_OPTIONS,
  STAGE_OPTIONS,
  isEarlyStage,
  buildTimeline,
  enrichReservationRows,
} from './reservationUtils';

const formatMoney = (value) =>
  `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString() : '—';

const normalizeRegion = (value) => String(value || '').trim().toLowerCase();

const isAssignableContractor = (contractor, region) =>
  contractor.approval_status === 'Approved' &&
  ['active', 'available'].includes(
    String(contractor.availability_status || '').trim().toLowerCase()
  ) &&
  Boolean(normalizeRegion(region)) &&
  normalizeRegion(contractor.region) === normalizeRegion(region);

export const ReservationDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useApp();

  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [approvedContractors, setApprovedContractors] = useState([]);
  const [pricingMap, setPricingMap] = useState({});
  const [unitTab, setUnitTab] = useState('config'); // 'config' | 'compatibility'

  // Anchored Action Dropdowns / Popovers
  const [openMenu, setOpenMenu] = useState(null); // 'status' | 'stage' | 'batch' | 'fulfillment' | null
  const [newBatchNumber, setNewBatchNumber] = useState('');
  const [batchError, setBatchError] = useState('');
  const [newFulfillmentDate, setNewFulfillmentDate] = useState('');
  const [fulfillmentError, setFulfillmentError] = useState('');
  const actionsRef = useRef(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!id || !isSupabaseConfigured || !supabase) {
        if (active) {
          setReservation(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('reservations')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          if (active) setReservation(null);
          return;
        }

        const [mapped] = await enrichReservationRows([data], supabase);
        if (active) setReservation(mapped || null);

        const [contractorsRes, pricingData] = await Promise.all([
          supabase
            .from('contractors')
            .select('id, company_name, contact_name, region, approval_status, availability_status')
            .eq('approval_status', 'Approved')
            .order('contact_name', { ascending: true }),
          fetchAllPricingOptions(),
        ]);
        if (active && Array.isArray(contractorsRes?.data)) {
          setApprovedContractors(contractorsRes.data);
        }
        if (active && pricingData) {
          setPricingMap(pricingData);
        }
      } catch (err) {
        addToast(err?.message || 'Failed to load reservation details', 'error');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const applyUpdatedRow = (updatedRow) => {
    if (!updatedRow) return;
    setReservation((prev) =>
      prev
        ? {
          ...prev,
          batchNumber: updatedRow.batch_code || '',
          status: updatedRow.status || prev.status,
          productionStage: updatedRow.production_stage || prev.productionStage,
          productionProgressPercent:
            updatedRow.production_progress != null
              ? Number(updatedRow.production_progress)
              : prev.productionProgressPercent,
          estimatedFulfillment: updatedRow.estimated_fulfillment || '',
          installationDate: updatedRow.scheduled_date || '',
          installationTimeSlot: updatedRow.installation_time_slot || '',
          assignedContractorId: updatedRow.assigned_contractor_id ?? prev.assignedContractorId,
          assignedContractorName: updatedRow.assigned_contractor_name ?? prev.assignedContractorName,
          updatedAt: updatedRow.updated_at || prev.updatedAt,
          timeline: buildTimeline(updatedRow),
        }
        : prev
    );
  };

  const handleUpdateField = async (updates, successMessage, closeModal) => {
    if (!reservation || !supabase || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { data: updatedRow, error } = await supabase
        .from('reservations')
        .update(updates)
        .eq('id', reservation.id)
        .select('*')
        .single();
      if (error) throw error;

      applyUpdatedRow(updatedRow);
      closeModal?.();
      addToast(successMessage, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update reservation', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectStatus = (statusOption) => {
    if (!statusOption || !reservation || statusOption === reservation.status) {
      setOpenMenu(null);
      return;
    }

    const hasBatch = Boolean(reservation.batchNumber);
    if (!hasBatch && ['In Production', 'Scheduled', 'Completed'].includes(statusOption)) {
      addToast('Assign a batch code before moving to this status.', 'error');
      return;
    }
    if (statusOption === 'Scheduled' && !reservation.installationDate) {
      addToast('Customer must select an installation date before setting Scheduled.', 'error');
      return;
    }
    if (
      statusOption === 'Completed' &&
      !['Ready', 'Installed'].includes(reservation.productionStage) &&
      reservation.status !== 'Scheduled'
    ) {
      addToast('Unit must reach Ready or Scheduled before marking Completed.', 'error');
      return;
    }

    const updates = { status: statusOption };
    if (statusOption === 'Queued') {
      updates.production_stage = 'Reservation';
      updates.production_progress = STAGE_PROGRESS_MAP.Reservation;
    } else if (statusOption === 'In Production' && reservation.productionStage === 'Reservation') {
      updates.production_stage = 'Assembly & Pre-Calibration';
      updates.production_progress = STAGE_PROGRESS_MAP['Assembly & Pre-Calibration'];
    } else if (statusOption === 'Completed') {
      updates.production_stage = 'Installed';
      updates.production_progress = STAGE_PROGRESS_MAP.Installed;
    }

    handleUpdateField(
      updates,
      `Reservation status updated to ${statusOption}`,
      () => setOpenMenu(null)
    );
  };

  const handleSelectStage = (stageOption) => {
    if (!stageOption || !reservation || stageOption === reservation.productionStage) {
      setOpenMenu(null);
      return;
    }

    if (['On Hold', 'Cancelled'].includes(reservation.status)) {
      addToast(`Cannot change stage while reservation is ${reservation.status}.`, 'error');
      return;
    }
    if (stageOption !== 'Reservation' && !reservation.batchNumber) {
      addToast('Assign a batch code before advancing production stage.', 'error');
      return;
    }
    if (
      stageOption === 'Installed' &&
      !['Ready', 'Installed'].includes(reservation.productionStage) &&
      reservation.status !== 'Scheduled'
    ) {
      addToast('Unit must be Ready or Scheduled before marking Installed.', 'error');
      return;
    }

    const progress =
      STAGE_PROGRESS_MAP[stageOption] ?? reservation?.productionProgressPercent ?? 0;
    const updates = {
      production_stage: stageOption,
      production_progress: progress,
    };

    if (stageOption === 'Reservation') {
      updates.status = 'Queued';
    } else if (stageOption === 'Assembly & Pre-Calibration' || stageOption === 'Quality Check') {
      updates.status = 'In Production';
    } else if (stageOption === 'Ready') {
      updates.status = reservation.status === 'Scheduled' ? 'Scheduled' : 'In Production';
    } else if (stageOption === 'Installed') {
      updates.status = 'Completed';
    }

    handleUpdateField(
      updates,
      `Production stage updated to ${stageOption}`,
      () => setOpenMenu(null)
    );
  };

  const getNextBatchCode = async () => {
    const year = new Date().getFullYear();
    const prefix = `NT-Batch-${year}-`;
    if (!supabase) return `${prefix}000001`;

    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('batch_code')
        .not('batch_code', 'is', null);

      if (error || !data?.length) return `${prefix}000001`;

      let maxSeq = 0;
      const pattern = new RegExp(`^NT-Batch-${year}-(\\d+)$`, 'i');
      data.forEach((row) => {
        const match = String(row.batch_code || '').trim().match(pattern);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxSeq) maxSeq = num;
        }
      });

      const nextSeq = Math.max(maxSeq, data.length) + 1;
      return `${prefix}${String(nextSeq).padStart(6, '0')}`;
    } catch {
      return `${prefix}000001`;
    }
  };

  const handleAssignBatchSubmit = async (e) => {
    e.preventDefault();
    if (!reservation || !supabase || isSubmitting) return;

    if (reservation.batchNumber) {
      setBatchError('Batch code is already assigned and cannot be changed.');
      return;
    }

    if (['Completed', 'Cancelled'].includes(reservation.status)) {
      setBatchError(`Cannot assign batch when status is ${reservation.status}.`);
      return;
    }

    const rawBatch = newBatchNumber.trim();
    if (!rawBatch) {
      setBatchError('Batch code is required.');
      return;
    }
    if (!/^NT-Batch-\d{4}-\d{6}$/i.test(rawBatch)) {
      setBatchError('Use format NT-Batch-YYYY-000001 (e.g. NT-Batch-2026-000001).');
      return;
    }
    const batch = rawBatch.replace(/^nt-batch-/i, 'NT-Batch-');

    setBatchError('');
    setIsSubmitting(true);
    try {
      const { data: existing, error: checkErr } = await supabase
        .from('reservations')
        .select('id')
        .eq('batch_code', batch)
        .neq('id', reservation.id)
        .maybeSingle();

      if (checkErr) throw checkErr;
      if (existing) {
        setBatchError('Batch code is already assigned to another reservation.');
        return;
      }

      const updates = { batch_code: batch };
      if (reservation.status === 'Queued' || reservation.productionStage === 'Reservation') {
        updates.status = 'In Production';
        updates.production_stage = 'Assembly & Pre-Calibration';
        updates.production_progress = STAGE_PROGRESS_MAP['Assembly & Pre-Calibration'];
      }

      const { data: updatedRow, error } = await supabase
        .from('reservations')
        .update(updates)
        .eq('id', reservation.id)
        .select('*')
        .single();
      if (error) throw error;

      applyUpdatedRow(updatedRow);
      setOpenMenu(null);
      setNewBatchNumber('');
      addToast(`Batch ${batch} assigned and moved to In Production`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to assign batch', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveFulfillmentDate = (e) => {
    e.preventDefault();
    if (!reservation) return;

    if (['Completed', 'Cancelled'].includes(reservation.status)) {
      setFulfillmentError(`Cannot update ready date when status is ${reservation.status}.`);
      return;
    }
    if (!newFulfillmentDate) {
      setFulfillmentError('Please select an estimated ready date.');
      return;
    }
    const todayDate = new Date();
    const todayIso = todayDate.toISOString().split('T')[0];
    const maxReadyDate = new Date(todayDate);
    maxReadyDate.setFullYear(maxReadyDate.getFullYear() + 2);
    const maxReadyIso = maxReadyDate.toISOString().split('T')[0];
    if (newFulfillmentDate < todayIso) {
      setFulfillmentError('Estimated ready date cannot be in the past.');
      return;
    }
    const maxDate = new Date();
    maxDate.setFullYear(maxDate.getFullYear() + 2);
    const maxIso = maxDate.toISOString().split('T')[0];
    if (newFulfillmentDate > maxIso) {
      setFulfillmentError('Estimated ready date must be within 2 years.');
      return;
    }
    if (newFulfillmentDate === reservation.estimatedFulfillment) {
      setFulfillmentError('');
      setOpenMenu(null);
      return;
    }

    setFulfillmentError('');
    handleUpdateField(
      { estimated_fulfillment: newFulfillmentDate },
      `Estimated ready date set to ${newFulfillmentDate}`,
      () => setOpenMenu(null)
    );
  };

  const handleResendEmail = () => {
    if (!reservation || !reservation.customerEmail) {
      addToast('Customer email is missing on this reservation.', 'error');
      return;
    }
    addToast('Email service is not configured yet.', 'info');
  };

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse w-full">
        <div className="h-14 bg-slate-200/80 dark:bg-slate-800 rounded-2xl w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-32 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
            <div className="h-56 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
          </div>
          <div className="space-y-4">
            <div className="h-44 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
            <div className="h-44 bg-slate-200/80 dark:bg-slate-800 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!reservation) {
    return (
      <div className="space-y-6 animate-fade-in w-full">
        <PageHeader
          compact
          icon={Layers}
          title="Reservation Not Found"
          subtitle="This reservation record may have been removed or the link is invalid."
          actions={
            <Button
              variant="secondary"
              size="md"
              icon={ArrowLeft}
              onClick={() => navigate('/reservations')}
            >
              Back to Reservations
            </Button>
          }
        />
      </div>
    );
  }

  const hasBatch = Boolean(reservation.batchNumber);
  const isTerminalStatus = ['Completed', 'Cancelled'].includes(reservation.status);
  const isStageLocked = ['On Hold', 'Cancelled'].includes(reservation.status);
  const canMarkCompleted =
    hasBatch &&
    (['Ready', 'Installed'].includes(reservation.productionStage) ||
      reservation.status === 'Scheduled' ||
      reservation.status === 'Completed');

  const hasScheduledSlot = Boolean(reservation.installationDate);
  const statusSelectOptions = isTerminalStatus
    ? []
    : STATUS_OPTIONS.filter((opt) => {
      if (opt === reservation.status) return false;
      if (reservation.status === 'On Hold') {
        if (opt === 'Queued') return !hasBatch;
        if (opt === 'In Production') return hasBatch && !hasScheduledSlot;
        if (opt === 'Scheduled') return hasBatch && hasScheduledSlot;
        if (opt === 'Cancelled') return true;
        return false;
      }
      // Normal active states: Change Status handles On Hold and Cancelled (Scheduled is set via customer date booking)
      if (opt === 'On Hold' || opt === 'Cancelled') return true;
      return false;
    }).map((opt) => ({
      value: opt,
      label: opt,
    }));

  const currentStageIndex = STAGE_OPTIONS.indexOf(reservation.productionStage);
  const stageSelectOptions = STAGE_OPTIONS.filter((opt, idx) => {
    if (opt === 'Reservation' || !hasBatch) return false;
    if (idx <= currentStageIndex) return false;
    if (opt === 'Installed') return false;
    return true;
  }).map((opt) => ({
    value: opt,
    label: opt,
  }));

  const todayDate = new Date();
  const todayIso = todayDate.toISOString().split('T')[0];
  const maxReadyDate = new Date(todayDate);
  maxReadyDate.setFullYear(maxReadyDate.getFullYear() + 2);
  const maxReadyIso = maxReadyDate.toISOString().split('T')[0];

  const balanceDue = Math.max(0, reservation.totalAmount - reservation.depositPaid);
  const assignableContractors = approvedContractors.filter((contractor) =>
    isAssignableContractor(contractor, reservation.region)
  );
  const currentContractorIsIneligible =
    reservation.assignedContractorId &&
    !assignableContractors.some(
      (contractor) => String(contractor.id) === String(reservation.assignedContractorId)
    );
  const contractorOptions = [
    ...(currentContractorIsIneligible
      ? [{
          label: `${reservation.assignedContractorName || 'Current contractor'} · Current assignment (not eligible)`,
          value: reservation.assignedContractorId,
          disabled: true,
        }]
      : []),
    ...assignableContractors.map((contractor) => ({
      label: `${contractor.contact_name || contractor.company_name}${contractor.region ? ` · ${contractor.region}` : ''}`,
      value: contractor.id,
    })),
  ];

  const resolveOptionLabel = (pricingKey, rawValue, fallbackList = []) => {
    if (!rawValue) return '—';
    const rawStr = String(rawValue).trim();
    const list = Array.isArray(pricingMap?.[pricingKey]) && pricingMap[pricingKey].length > 0
      ? pricingMap[pricingKey]
      : fallbackList;
    const match = list.find(
      (item) =>
        item &&
        (String(item.id || '').toLowerCase() === rawStr.toLowerCase() ||
          String(item.value || '').toLowerCase() === rawStr.toLowerCase() ||
          String(item.label || item.name || '').toLowerCase() === rawStr.toLowerCase())
    );
    if (match) return match.label || match.name || rawStr;
    return rawStr.charAt(0).toUpperCase() + rawStr.slice(1);
  };

  const resolvedConfigLabel = resolveOptionLabel(
    PRICING_KEYS.CONFIG,
    reservation.configuration,
    [
      { id: 'upflow', label: 'Upflow Configuration' },
      { id: 'horizontal', label: 'Horizontal Configuration' },
    ]
  );
  const resolvedSourceLabel =
    reservation.informationSource === 'other' && reservation.informationSourceOther
      ? reservation.informationSourceOther
      : resolveOptionLabel(
        PRICING_KEYS.INFO_SOURCES,
        reservation.informationSource,
        MockService.getInformationSources()
      );
  const resolvedEnvLabel = resolveOptionLabel(
    PRICING_KEYS.INSTALL_ENVS,
    reservation.installationEnvironment,
    MockService.getInstallationEnvironments()
  );
  const resolvedTextureLabel = reservation.texture
    ? resolveOptionLabel(PRICING_KEYS.TEXTURES, reservation.texture, MockService.getPanelTextures())
    : '';
  const resolvedFinishLabel = reservation.finish
    ? resolveOptionLabel(PRICING_KEYS.FINISHES, reservation.finish, MockService.getSurfaceFinishes())
    : '';
  const headerTitle =
    reservation.batchNumber
      ? `Batch: ${reservation.batchNumber}`
      : `Reservation: ${reservation.reservationCode || '—'}`;

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        leading={
          <button
            type="button"
            onClick={() => navigate('/reservations')}
            title="Back to Reservations"
            aria-label="Back to Reservations"
            className="cursor-pointer rounded-xl transition-transform active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
          >
            <HeaderIconBox
              icon={ArrowLeft}
              className="hover:bg-[#A4A77E]/30 transition-colors"
            />
          </button>
        }
        title={headerTitle}
        subtitle={`System Reservation · ${reservation.customerName}`}
        actions={
          <div ref={actionsRef} className="flex items-center gap-2 flex-wrap">
            {/* Assign Batch Popover (Single-Time Only) */}
            {!hasBatch && !isTerminalStatus && (
              <div className="relative">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={async () => {
                    if (openMenu === 'batch') {
                      setOpenMenu(null);
                      return;
                    }
                    setBatchError('');
                    const nextCode = await getNextBatchCode();
                    setNewBatchNumber(nextCode);
                    setOpenMenu('batch');
                  }}
                >
                  Assign Batch
                </Button>
                {openMenu === 'batch' && (
                  <form
                    noValidate
                    onSubmit={handleAssignBatchSubmit}
                    className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/90 dark:border-[#383E47] shadow-xl p-4 z-50 space-y-3"
                  >
                    <InputField
                      label="Batch Number"
                      type="text"
                      size="sm"
                      required
                      error={batchError}
                      className="font-mono"
                      value={newBatchNumber}
                      onChange={(e) => {
                        setBatchError('');
                        setNewBatchNumber(e.target.value);
                      }}
                      placeholder="NT-Batch-2026-000001"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => {
                          setBatchError('');
                          setOpenMenu(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" loading={isSubmitting}>
                        Save
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Set Fulfillment Date Popover */}
            {!isTerminalStatus && (
              <div className="relative">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => {
                    setFulfillmentError('');
                    setNewFulfillmentDate(reservation.estimatedFulfillment || '');
                    setOpenMenu((prev) => (prev === 'fulfillment' ? null : 'fulfillment'));
                  }}
                >
                  {reservation.estimatedFulfillment ? 'Change Date' : 'Set Date'}
                </Button>
                {openMenu === 'fulfillment' && (
                  <form
                    noValidate
                    onSubmit={handleSaveFulfillmentDate}
                    className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/90 dark:border-[#383E47] shadow-xl p-4 z-50 space-y-3"
                  >
                    <InputField
                      label="Estimated Fulfillment Date"
                      type="date"
                      size="sm"
                      min={todayIso}
                      max={maxReadyIso}
                      required
                      error={fulfillmentError}
                      value={newFulfillmentDate}
                      onChange={(e) => {
                        setFulfillmentError('');
                        setNewFulfillmentDate(e.target.value);
                      }}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => {
                          setFulfillmentError('');
                          setOpenMenu(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" loading={isSubmitting}>
                        Save
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {hasBatch && !isStageLocked && !isTerminalStatus && stageSelectOptions.length > 0 && (
              <CustomSelect
                variant="button"
                size="sm"
                displayLabel="Change Stage"
                value={reservation.productionStage}
                onChange={(e) => handleSelectStage(e.target.value)}
                disabled={isSubmitting}
                options={stageSelectOptions}
                align="right"
                minWidth={210}
              />
            )}

            {!isTerminalStatus && statusSelectOptions.length > 0 && (
              <CustomSelect
                variant="button"
                size="sm"
                displayLabel="Change Status"
                value={reservation.status}
                onChange={(e) => handleSelectStatus(e.target.value)}
                disabled={isSubmitting}
                options={statusSelectOptions}
                align="right"
                minWidth={190}
              />
            )}

            {(reservation.productionStage === 'Ready' ||
              reservation.status === 'Scheduled') &&
              reservation.status !== 'Completed' &&
              reservation.status !== 'Cancelled' &&
              reservation.productionStage !== 'Installed' && (
                <CustomSelect
                  variant="button"
                  size="sm"
                  searchable
                  searchPlaceholder="Search approved contractor..."
                  displayLabel={
                    reservation.assignedContractorName
                      ? 'Change Contractor'
                      : 'Assign Contractor'
                  }
                  value={reservation.assignedContractorId || ''}
                  disabled={isSubmitting}
                  align="right"
                  minWidth={240}
                  onChange={async (e) => {
                    const selectedId = e.target.value;
                    const chosen = assignableContractors.find(
                      (contractor) => String(contractor.id) === String(selectedId)
                    );
                    if (!chosen) {
                      addToast(
                        'Select an approved, active contractor in the reservation region.',
                        'error'
                      );
                      return;
                    }
                    const displayName = chosen.contact_name || chosen.company_name;

                    if (
                      supabase &&
                      reservation.installationDate &&
                      reservation.installationTimeSlot
                    ) {
                      const { data: conflicts, error: conflictError } = await supabase
                        .from('reservations')
                        .select('id, customer_name')
                        .eq('assigned_contractor_id', chosen.id)
                        .eq('scheduled_date', reservation.installationDate)
                        .eq('installation_time_slot', reservation.installationTimeSlot)
                        .neq('id', reservation.id)
                        .not('status', 'in', '(Cancelled,Completed)')
                        .limit(1);

                      if (conflictError) {
                        addToast(
                          conflictError.message || 'Unable to verify contractor availability.',
                          'error'
                        );
                        return;
                      }

                      if (Array.isArray(conflicts) && conflicts.length > 0) {
                        addToast(
                          `${displayName} is already booked on ${reservation.installationDate} (${reservation.installationTimeSlot}) for ${conflicts[0].customer_name || 'another customer'}.`,
                          'error'
                        );
                        return;
                      }
                    }

                    await handleUpdateField(
                      {
                        assigned_contractor_id: chosen.id,
                        assigned_contractor_name: displayName,
                      },
                      `Assigned contractor ${displayName}`
                    );
                    if (reservation.customerId && supabase) {
                      await supabase
                        .from('customers')
                        .update({
                          assigned_contractor_id: chosen.id,
                          assigned_contractor_name: displayName,
                        })
                        .eq('id', reservation.customerId);
                    }
                  }}
                  options={contractorOptions}
                />
              )}

            {Boolean(reservation.customerEmail) && (
              <Button
                size="sm"
                icon={Mail}
                disabled={isSubmitting}
                onClick={handleResendEmail}
              >
                Send Email
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left / Main Column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Status, Stage & Production Progress */}
          <div className="p-5 rounded-2xl water-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <StatusPill status={reservation.status} size="sm" />
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-[#22262C] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-[#383E47]">
                  Stage: {reservation.productionStage}
                </span>
              </div>
              <div className="flex items-center flex-wrap gap-2 text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                {reservation.reservationCode && (
                  <>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {reservation.reservationCode}
                    </span>
                    <span>•</span>
                  </>
                )}
                <span>•</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {reservation.batchNumber || 'Not Batched'}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-[#6D6E71] dark:text-[#8D8E92]">
                  Production &amp; Assembly Progress
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {reservation.productionProgressPercent}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#22262C] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#A4A77E] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, reservation.productionProgressPercent))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Pricing & Payment Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl water-card">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold text-[#6D6E71] dark:text-[#8D8E92]">
                <span>Total Amount</span>
                <DollarSign className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white mt-1.5 font-mono tabular-nums">
                {formatMoney(reservation.totalAmount)}
              </div>
              <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                Configured system total
              </span>
            </div>

            <div className="p-4 rounded-2xl water-card">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold text-[#6D6E71] dark:text-[#8D8E92]">
                <span>Deposit Paid</span>
                <StatusPill status={reservation.feeStatus} size="xs" />
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white mt-1.5 font-mono tabular-nums">
                {formatMoney(reservation.depositPaid)}
              </div>
              <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                Fee Status: {reservation.feeStatus}
              </span>
            </div>

            <div className="p-4 rounded-2xl water-card">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold text-[#6D6E71] dark:text-[#8D8E92]">
                <span>Balance Due</span>
                <Clock className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white mt-1.5 font-mono tabular-nums">
                {formatMoney(balanceDue)}
              </div>
              <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                Remaining upon fulfillment
              </span>
            </div>
          </div>

          {/* Lightweight Link to Unified Transactions Hub */}
          <div className="p-4 rounded-2xl water-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <CreditCard className="w-4 h-4 text-[#73784F] dark:text-[#A4A77E] flex-shrink-0" />
              <div className="text-xs">
                <span className="font-semibold text-slate-900 dark:text-white block">
                  Payment &amp; Stripe Reconciliation
                </span>
                <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                  View deposit, balance settlements, and Stripe logs for this reservation.
                </span>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/payments?reservation=${reservation.id}`)}
              className="flex-shrink-0"
            >
              <span>View Transactions</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          {/* Segmented Tabs for Unit Configuration & Preliminary Compatibility */}
          <div className="space-y-3">
            <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs">
              {[
                { id: 'config', label: 'Unit Configuration', icon: Layers },
                { id: 'compatibility', label: 'Compatibility Answers', icon: Wrench },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = unitTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setUnitTab(tab.id)}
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
                    <span className="font-sans">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {unitTab === 'config' && (
              /* Unit Configuration */
              <div className="p-5 rounded-2xl water-card border border-[#CCD4BE]/70 dark:border-[#384435] bg-gradient-to-br from-[#F8FAF6] to-[#EFF4EB] dark:from-[#1E251E] dark:to-[#171D17] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-[#465B43] dark:text-[#BFC399] font-bold">
                    Customer Unit Configuration
                  </span>
                  <span className="text-xs px-3 py-0.5 rounded-full bg-[#121417] text-white dark:bg-[#A4A77E] dark:text-[#121417] font-bold">
                    {reservation.tonnage}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                      Tonnage
                    </span>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">
                      {reservation.tonnage}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                      Airflow Orientation
                    </span>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">
                      {resolvedConfigLabel}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                      Panel Color
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-6 h-6 rounded-lg border border-black/15 shadow-sm flex-shrink-0"
                        style={{ backgroundColor: reservation.frontPanelColor }}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white leading-tight truncate">
                          {reservation.frontPanelColorName}
                        </div>
                        <span className="font-mono text-[10.5px] text-[#6D6E71] dark:text-[#8D8E92]">
                          {reservation.frontPanelColor}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                      Information Source
                    </span>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {resolvedSourceLabel}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                      Installation Environment
                    </span>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {resolvedEnvLabel}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                      Service Region
                    </span>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {reservation.region}
                    </div>
                  </div>

                  {resolvedTextureLabel && (
                    <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                      <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                        Panel Texture
                      </span>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {resolvedTextureLabel}
                      </div>
                    </div>
                  )}

                  {resolvedFinishLabel && (
                    <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                      <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                        Surface Finish
                      </span>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {resolvedFinishLabel}
                      </div>
                    </div>
                  )}
                </div>

                {reservation.compartmentColors && Object.keys(reservation.compartmentColors).length > 0 && (
                  <div className="p-3.5 rounded-xl bg-white/85 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm space-y-2">
                    <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                      Compartment Colors
                    </span>
                    <div className="flex flex-wrap gap-3 text-xs">
                      {Object.entries(reservation.compartmentColors).map(([key, colorVal]) => (
                        <div key={key} className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded border border-black/15 flex-shrink-0"
                            style={{ backgroundColor: typeof colorVal === 'string' ? colorVal : colorVal?.code || '#373A3C' }}
                          />
                          <span className="font-medium text-slate-700 dark:text-slate-200 capitalize">
                            {key}:
                          </span>
                          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {typeof colorVal === 'string' ? colorVal : colorVal?.name || colorVal?.code || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {unitTab === 'compatibility' && (
              /* Preliminary Compatibility & Customer Site Answers */
              <div className="p-5 rounded-2xl water-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs uppercase tracking-wider text-slate-900 dark:text-white font-bold">
                    Preliminary Compatibility &amp; Customer Site Selections
                  </span>
                  {reservation.preliminaryCompatibility?.verification_status && (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                      {reservation.preliminaryCompatibility.verification_status}
                    </span>
                  )}
                </div>

                {reservation.preliminaryCompatibility?.answers ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47]">
                        <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                          Space &amp; Clearance
                        </span>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {reservation.preliminaryCompatibility.answers.space_clearance || '—'}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47]">
                        <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                          Fuel Source
                        </span>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {reservation.preliminaryCompatibility.answers.fuel_source || '—'}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47]">
                        <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                          Electrical Power
                        </span>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {reservation.preliminaryCompatibility.answers.electrical_power || '—'}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47]">
                        <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                          Unit Distance / Line Length
                        </span>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {reservation.preliminaryCompatibility.answers.unit_distance || '—'}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47]">
                        <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                          Support Platform
                        </span>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {reservation.preliminaryCompatibility.answers.support_platform || '—'}
                        </div>
                      </div>

                      {reservation.preliminaryCompatibility.submitted_at && (
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47]">
                          <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block mb-1">
                            Submitted At
                          </span>
                          <div className="font-mono text-slate-900 dark:text-white">
                            {formatDateTime(reservation.preliminaryCompatibility.submitted_at)}
                          </div>
                        </div>
                      )}
                    </div>

                    {Array.isArray(reservation.preliminaryCompatibility.site_visit_items) &&
                      reservation.preliminaryCompatibility.site_visit_items.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-[#2B3037] space-y-2">
                          <span className="text-[10.5px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] font-semibold block">
                            Site Visit Verification Items
                          </span>
                          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                            {reservation.preliminaryCompatibility.site_visit_items.map((item, idx) => (
                              <li
                                key={idx}
                                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#22262C] border border-slate-200/70 dark:border-[#383E47]"
                              >
                                {typeof item === 'string' ? item : item?.label || item?.title || JSON.stringify(item)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </>
                ) : (
                  <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                    No preliminary compatibility answers recorded for this reservation.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Reservation Contact & Installation Address */}
          <div className="p-5 rounded-2xl water-card space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] font-semibold">
                Reservation Customer &amp; Service Address
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#F4F6F0] dark:bg-[#22262C] text-[#555D50] dark:text-[#A4A77E] font-semibold">
                {reservation.region}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Avatar
                src={reservation.customerAvatar}
                name={reservation.customerName}
                size="md"
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-white text-sm truncate">
                  {reservation.customerName}
                </div>
                <div className="text-xs text-[#6D6E71] dark:text-[#8D8E92] break-all">
                  {reservation.customerEmail || '—'}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#2B3037] text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-[#6D6E71] mt-0.5 flex-shrink-0" />
                <span>{reservation.customerPhone || '—'}</span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#6D6E71] mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                    Installation / Service Address
                  </span>
                  <span>{reservation.serviceAddress || reservation.address || '—'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Account Holder (Booked By) */}
          {(reservation.accountName || reservation.accountEmail || reservation.accountPhone || reservation.accountAddress) && (
            <div className="p-5 rounded-2xl water-card space-y-3">
              <span className="text-[11px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] font-semibold block">
                Account Holder (Booked By)
              </span>

              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <div className="font-bold text-slate-900 dark:text-white text-sm">
                  {reservation.accountName || '—'}
                </div>
                {reservation.accountEmail && (
                  <div className="text-[#6D6E71] dark:text-[#8D8E92] break-all">
                    {reservation.accountEmail}
                  </div>
                )}
                {reservation.accountPhone && (
                  <div className="flex items-center gap-2 pt-1">
                    <Phone className="w-3.5 h-3.5 text-[#6D6E71] flex-shrink-0" />
                    <span>{reservation.accountPhone}</span>
                  </div>
                )}
                {reservation.accountAddress && (
                  <div className="flex items-start gap-2 pt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#6D6E71] mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] block">
                        Account Profile Address
                      </span>
                      <span>{reservation.accountAddress}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Fulfillment, Schedule & Contractor */}
          <div className="p-5 rounded-2xl water-card space-y-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#6D6E71] dark:text-[#8D8E92] font-semibold">
              Fulfillment &amp; Installation
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-[#73784F] dark:text-[#A4A77E] mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[#6D6E71] dark:text-[#8D8E92] block text-[10.5px]">
                    Estimated Fulfillment Date
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {reservation.estimatedFulfillment || 'Not Set'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#73784F] dark:text-[#A4A77E] mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[#6D6E71] dark:text-[#8D8E92] block text-[10.5px]">
                    Scheduled Date &amp; Time Slot
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white block">
                    {reservation.installationDate || 'Not Scheduled'}
                  </span>
                  <span className="text-[11px] text-[#73784F] dark:text-[#A4A77E]">
                    {reservation.installationTimeSlot || 'No time slot selected'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2 border-t border-slate-100 dark:border-[#2B3037]">
                <Wrench className="w-4 h-4 text-[#73784F] dark:text-[#A4A77E] mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-[#6D6E71] dark:text-[#8D8E92] block text-[10.5px]">
                    Assigned Certified Technician
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {reservation.assignedContractorName || 'Pending Contractor Assignment'}
                  </span>
                  {!(['Ready', 'Installed'].includes(reservation.productionStage) ||
                    reservation.status === 'Scheduled') && (
                      <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-1">
                        Contractor assignment unlocks once stage reaches Ready.
                      </p>
                    )}
                </div>
              </div>
            </div>
          </div>

          {/* Order & Assembly Lifecycle */}
          <div className="p-5 rounded-2xl water-card border border-slate-200/80 dark:border-white/10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2B3037]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Order &amp; Assembly Lifecycle
              </h4>
              <span className="text-xs font-semibold text-[#73784F] dark:text-[#A4A77E]">
                {reservation.timeline.filter((s) => s.completed).length}/
                {reservation.timeline.length} Completed
              </span>
            </div>
            <Timeline steps={reservation.timeline} />
          </div>
        </div>
      </div>
    </div>
  );
};
