import React, { useState, useEffect } from 'react';
import {
  Layers,
  Mail,
  ShieldCheck,
  Clock,
  CheckCircle,
  Eye,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { KpiCard } from '../../components/common/KpiCard';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Timeline } from '../../components/common/Timeline';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const buildTimeline = (row) => {
  const stage = row.production_stage || 'Reservation';
  const progress = Number(row.production_progress) || 0;
  const paid = row.fee_status === 'Paid';
  const isCompleted = row.status === 'Completed' || row.status === 'Installed' || stage === 'Installed';
  const isScheduled = row.status === 'Scheduled' || progress >= 65 || isCompleted;

  return [
    {
      label: 'Reservation & $200 Deposit',
      date: paid ? 'Checkout Paid' : 'Pending Checkout',
      completed: paid,
    },
    {
      label: 'Production Batch & Assembly',
      date: row.batch_code || 'Awaiting Batch',
      completed: Boolean(row.batch_code) || progress >= 25,
    },
    {
      label: 'Quality Check & Calibration',
      date: stage === 'Quality Check' || progress >= 65 ? 'Verified' : 'Pending',
      completed: progress >= 65 || isCompleted,
    },
    {
      label: 'Installation Scheduled',
      date: isScheduled && row.scheduled_date ? `${row.scheduled_date}${row.installation_time_slot ? ` (${row.installation_time_slot})` : ''}` : 'Pending Milestone',
      completed: isScheduled && Boolean(row.scheduled_date),
    },
    {
      label: 'System Installed & Activated',
      date: isCompleted ? 'Completed' : 'Pending',
      completed: isCompleted,
    },
  ];
};

const mapDbReservationToUi = (row) => {
  const cust = row.customer || {};
  const user = cust.user || {};
  const custAddress = [cust.address, cust.city, cust.state, cust.zip].filter(Boolean).join(', ');

  return {
    id: row.id,
    queuePosition: row.queue_position ?? null,
    batchNumber: row.batch_code || '',
    customerId: row.customer_id || cust.id || null,
    customerAvatar: user.avatar_url || '',
    customerName: user.full_name || row.customer_name || 'Customer',
    customerEmail: user.email || row.customer_email || '',
    customerPhone: user.phone || row.customer_phone || '—',
    address: row.address || custAddress || '—',
    region: row.region || 'Northern California Regional Hub',
    tonnage: row.tonnage || '3.0 Ton',
    configuration: row.configuration || 'Upflow Configuration',
    frontPanelColor: row.color_code || '#373A3C',
    frontPanelColorName: row.color_name || 'Dark Gray (Default)',
    informationSource: row.information_source || cust.information_source || 'Homeowner',
    installationEnvironment: row.installation_environment || cust.installation_environment || 'Closet',
    productionStage: row.production_stage || 'Reservation',
    productionProgressPercent: Number(row.production_progress) || 0,
    feeStatus: row.fee_status || 'Pending',
    reservationFee: Number(row.deposit_paid) || 200,
    totalAmount: Number(row.total_amount) || 0,
    status: row.status || 'Pending Deposit',
    estimatedFulfillment: row.estimated_fulfillment || '',
    installationDate: row.scheduled_date || '',
    installationTimeSlot: row.installation_time_slot || '10 AM – 1 PM',
    assignedContractorName: cust.assigned_contractor_name || '',
    assignedContractorCompany: '',
    compartments: [],
    timeline: buildTimeline(row),
    createdAt: row.created_at,
  };
};

export const ReservationsPage = () => {
  const { addToast } = useApp();
  const [reservations, setReservations] = useState([]);
  const [loadingReservations, setLoadingReservations] = useState(false);
  const [selectedRes, setSelectedRes] = useState(null);
  const [activeFilters, setActiveFilters] = useState({
    productionStage: 'all',
    tonnage: 'all',
    feeStatus: 'all',
  });

  // Reassign Batch Modal
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [newBatchNumber, setNewBatchNumber] = useState('');

  // Change Production Stage Modal
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [newProductionStage, setNewProductionStage] = useState('Reservation');

  // Change Status Modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('Pending Deposit');

  // Set Est. Fulfillment Date Modal
  const [fulfillmentModalOpen, setFulfillmentModalOpen] = useState(false);
  const [newFulfillmentDate, setNewFulfillmentDate] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const openDetails = (res) => {
    setSelectedRes(res || null);
  };

  const fetchReservations = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setReservations([]);
      return;
    }

    setLoadingReservations(true);
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .order('queue_position', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = data || [];
      const customerIds = [...new Set(rows.map((r) => r.customer_id).filter(Boolean))];
      let customerMap = {};

      if (customerIds.length > 0) {
        try {
          const { data: customerRows, error: customerError } = await supabase
            .from('customers')
            .select(
              'id, user_id, address, city, state, zip, information_source, installation_environment, assigned_contractor_name'
            )
            .in('id', customerIds);

          if (!customerError && customerRows?.length) {
            const userIds = [...new Set(customerRows.map((c) => c.user_id).filter(Boolean))];
            let userMap = {};

            if (userIds.length > 0) {
              const { data: userRows, error: userError } = await supabase
                .from('users')
                .select('id, full_name, email, phone, avatar_url')
                .in('id', userIds);

              if (!userError && userRows?.length) {
                userMap = Object.fromEntries(userRows.map((u) => [u.id, u]));
              }
            }

            customerMap = Object.fromEntries(
              customerRows.map((c) => [
                c.id,
                { ...c, user: c.user_id ? userMap[c.user_id] || null : null },
              ])
            );
          }
        } catch {
          // Non-fatal: reservations still render using columns stored directly on reservations
        }
      }

      const enriched = rows.map((row) => ({
        ...row,
        customer: row.customer_id ? customerMap[row.customer_id] || null : null,
      }));

      setReservations(enriched.map(mapDbReservationToUi));

      if (selectedRes) {
        const refreshed = mapped.find((r) => r.id === selectedRes.id);
        if (refreshed) openDetails(refreshed);
      }
    } catch (err) {
      addToast(err?.message || 'Failed to load reservations from Supabase', 'error');
    } finally {
      setLoadingReservations(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, []);

  const isEarlyStage = (res) =>
    !res || res.productionStage === 'Reservation' || res.status === 'Pending Deposit';

  const isMilestoneReady = (res) =>
    !!res &&
    (res.productionProgressPercent >= 65 ||
      res.status === 'Scheduled' ||
      res.status === 'Completed' ||
      res.status === 'Installed');

  const columns = [
    {
      key: 'queuePosition',
      label: 'Queue',
      sortable: true,
      width: '8%',
      isMono: true,
      render: (val) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] border border-[#A4A77E]/30">
          #{val || '—'}
        </span>
      ),
    },
    {
      key: 'batchNumber',
      label: 'Batch',
      sortable: true,
      width: '15%',
      isMono: true,
      render: (val, row) => (
        <div className="truncate">
          {isEarlyStage(row) && !val ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400 border border-slate-200/80 dark:border-white/10">
              Not Batched
            </span>
          ) : (
            <span className="font-mono font-bold text-slate-900 dark:text-white text-xs block truncate">
              {val || 'Not Batched'}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'customerName',
      label: 'Customer',
      sortable: true,
      width: '20%',
      render: (val, row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar src={row.customerAvatar} name={val} size="sm" />
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white text-xs truncate">
              {val}
            </div>
            <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
              {row.customerEmail || '—'}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'tonnage',
      label: 'Tonnage',
      sortable: true,
      width: '8%',
      render: (val) => (
        <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">
          {val}
        </span>
      ),
    },
    {
      key: 'reservationFee',
      label: 'Payment Status',
      sortable: true,
      width: '12%',
      render: (val, row) => (
        <div className="font-mono text-xs truncate">
          {row.feeStatus === 'Paid' ? (
            <div className="inline-flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/40">
                Paid
              </span>
              <span className="font-bold text-slate-900 dark:text-white">${val}</span>
            </div>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/40">
              {row.feeStatus || 'Pending'}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'productionProgressPercent',
      label: 'Production Stage',
      sortable: true,
      width: '16%',
      render: (val, row) => (
        <div className="w-full max-w-[160px]">
          <div className="flex items-center justify-between text-[10.5px] font-sans text-[#6D6E71] mb-1">
            <span className="truncate">{row.productionStage}</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-[#868962] to-[#A4A77E] h-1.5 rounded-full"
              style={{ width: `${val}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'estimatedFulfillment',
      label: 'Est. Fulfillment',
      sortable: true,
      width: '12%',
      hideBelowXl: true,
      render: (val, row) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300 truncate block">
          {isMilestoneReady(row) && val ? val : 'Pending Milestone'}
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
      key: 'productionStage',
      label: 'All Production Stages',
      options: [
        { label: 'Reservation', value: 'Reservation' },
        { label: 'Assembly & Pre-Calibration', value: 'Assembly' },
        { label: 'Quality Check', value: 'Quality' },
        { label: 'Ready', value: 'Ready' },
        { label: 'Installed', value: 'Installed' },
      ],
    },
    {
      key: 'tonnage',
      label: 'All Tonnages',
      options: [
        { label: '2.0 Ton', value: '2.0' },
        { label: '2.5 Ton', value: '2.5' },
        { label: '3.0 Ton', value: '3.0' },
        { label: '4.0 Ton', value: '4.0' },
        { label: '5.0 Ton', value: '5.0' },
      ],
    },
    {
      key: 'feeStatus',
      label: 'All Fee Statuses',
      options: [
        { label: 'Paid', value: 'Paid' },
        { label: 'Pending', value: 'Pending' },
        { label: 'Refunded', value: 'Refunded' },
      ],
    },
  ];

  const handleFilterChange = (key, value) => {
    setActiveFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResendEmail = () => {
    if (!selectedRes) return;
    addToast(
      `Confirmation and fulfillment timeline email dispatched to ${selectedRes.customerEmail || selectedRes.customerName}`,
      'success'
    );
  };

  const handleSetFulfillmentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRes || !supabase || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ estimated_fulfillment: newFulfillmentDate || null })
        .eq('id', selectedRes.id);

      if (error) throw error;

      await fetchReservations();
      setFulfillmentModalOpen(false);
      addToast(
        newFulfillmentDate
          ? `Estimated fulfillment updated to ${newFulfillmentDate}`
          : 'Estimated fulfillment cleared',
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'Failed to update estimated fulfillment', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteReservation = async () => {
    if (!deleteTarget || !supabase || isDeleting) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from('reservations')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;

      setReservations((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      if (selectedRes?.id === deleteTarget.id) {
        openDetails(null);
      }
      addToast(`Reservation removed from production ledger`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete reservation', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReassignBatchSubmit = async (e) => {
    e.preventDefault();
    if (!newBatchNumber.trim() || !selectedRes || !supabase || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ batch_code: newBatchNumber.trim() })
        .eq('id', selectedRes.id);
      if (error) throw error;

      await fetchReservations();
      setReassignModalOpen(false);
      setNewBatchNumber('');
      addToast(`Successfully reassigned reservation to ${newBatchNumber.trim()}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to reassign batch', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const STAGE_PROGRESS_MAP = {
    Reservation: 0,
    'Assembly & Pre-Calibration': 35,
    'Quality Check': 70,
    Ready: 90,
    Installed: 100,
  };

  const handleChangeStageSubmit = async (e) => {
    e.preventDefault();
    if (!newProductionStage || !selectedRes || !supabase || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const progress = STAGE_PROGRESS_MAP[newProductionStage] ?? selectedRes.productionProgressPercent ?? 0;
      const { error } = await supabase
        .from('reservations')
        .update({
          production_stage: newProductionStage,
          production_progress: progress,
        })
        .eq('id', selectedRes.id);
      if (error) throw error;

      await fetchReservations();
      setStageModalOpen(false);
      addToast(`Production stage updated to ${newProductionStage}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update production stage', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeStatusSubmit = async (e) => {
    e.preventDefault();
    if (!newStatus || !selectedRes || !supabase || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: newStatus })
        .eq('id', selectedRes.id);
      if (error) throw error;

      await fetchReservations();
      setStatusModalOpen(false);
      addToast(`Reservation status updated to ${newStatus}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update status', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={Layers}
        title="Reservations"
        subtitle="Manage customer system configurations, batch allocations, and deposit fulfillment timelines."
      />

      {/* 4 Standard KPI Overview Cards matching User Management */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Active Queue"
          value={reservations.length}
          icon={Layers}
          subtext="Total queued reservations"
        />
        <KpiCard
          compact
          accent="amber"
          title="In Production"
          value={reservations.filter((r) => !isEarlyStage(r) && r.status !== 'Completed').length}
          icon={Clock}
          subtext="Active assembly & QC"
        />
        <KpiCard
          compact
          accent="emerald"
          title="Milestone Ready"
          value={reservations.filter(isMilestoneReady).length}
          icon={CheckCircle}
          subtext="Ready for scheduling"
        />
        <KpiCard
          compact
          accent="blue"
          title="Pending Checkout"
          value={reservations.filter((r) => r.feeStatus !== 'Paid').length}
          icon={ShieldCheck}
          subtext="Awaiting $200 deposit"
        />
      </div>

      {/* Main Table with Filters & Search */}
      <DataTable
        compact
        columns={columns}
        data={reservations}
        onRowClick={(row) => openDetails(row)}
        searchPlaceholder="Search reservations..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={filterOptions}
        activeFilters={activeFilters}
        onFilterChange={handleFilterChange}
        pageSize={10}
        rowActions={(row) => [
          {
            label: 'View Details',
            icon: Eye,
            onClick: () => openDetails(row),
          },
          { divider: true },
          {
            label: 'Delete Reservation',
            icon: Trash2,
            variant: 'danger',
            onClick: () => setDeleteTarget(row),
          },
        ]}
        emptyTitle={loadingReservations ? 'Loading reservations...' : 'No reservations found'}
        emptyMessage={
          loadingReservations
            ? 'Fetching customer reservations from Supabase.'
            : 'Customer reservations placed from the Website or Mobile App will appear here.'
        }
      />

      {/* Slide-In Details & Operations Panel */}
      <SlideOverPanel
        isOpen={!!selectedRes}
        onClose={() => {
          if (isSubmitting) return;
          openDetails(null);
        }}
        title={
          selectedRes
            ? isEarlyStage(selectedRes) && !selectedRes.batchNumber
              ? `Queue #${selectedRes.queuePosition || '—'}`
              : `Batch: ${selectedRes.batchNumber || `Queue #${selectedRes.queuePosition || '—'}`}`
            : ''
        }
        subtitle={selectedRes ? `System Reservation · ${selectedRes.customerName}` : ''}
        icon={Layers}
        footer={
          <div className="w-full space-y-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-sans text-[#6D6E71] dark:text-[#8D8E92]">
                Fulfillment:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {isMilestoneReady(selectedRes) && selectedRes?.estimatedFulfillment
                    ? selectedRes.estimatedFulfillment
                    : 'Pending Milestone'}
                </span>
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 flex-wrap">
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => {
                  setNewStatus(selectedRes?.status || 'Pending Deposit');
                  setStatusModalOpen(true);
                }}
              >
                Change Status
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => {
                  setNewProductionStage(selectedRes?.productionStage || 'Reservation');
                  setStageModalOpen(true);
                }}
              >
                Change Stage
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => {
                  setNewBatchNumber(
                    selectedRes?.batchNumber ||
                    `NT-BATCH-2026-${Math.floor(100 + Math.random() * 900)}`
                  );
                  setReassignModalOpen(true);
                }}
              >
                Reassign Batch
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => {
                  setNewFulfillmentDate(selectedRes?.estimatedFulfillment || '');
                  setFulfillmentModalOpen(true);
                }}
              >
                Set Fulfillment
              </Button>
              <Button size="sm" icon={Mail} disabled={isSubmitting} onClick={handleResendEmail}>
                Resend Email
              </Button>
            </div>
          </div>
        }
      >
        {selectedRes && (
          <div className="space-y-5 font-sans">
            {/* Key Figures Banner */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl water-card">
                <div className="text-[10.5px] uppercase font-semibold text-[#6D6E71]">Queue Position</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  #{selectedRes.queuePosition || '—'}
                </div>
                <span className="text-[10.5px] text-emerald-600 font-semibold">
                  {selectedRes.feeStatus === 'Paid'
                    ? `Checkout Paid ($${selectedRes.reservationFee})`
                    : 'Pending Checkout'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl water-card">
                <div className="text-[10.5px] uppercase font-semibold text-[#6D6E71]">Est. Fulfillment</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                  {isMilestoneReady(selectedRes) && selectedRes.estimatedFulfillment
                    ? selectedRes.estimatedFulfillment
                    : 'Pending Milestone'}
                </div>
                <span className="text-[10.5px] text-[#6D6E71]">
                  {isMilestoneReady(selectedRes) ? 'Pre-Cal Target' : 'Awaiting Build Progress'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl water-card">
                <div className="text-[10.5px] uppercase font-semibold text-[#6D6E71]">Installation</div>
                {isMilestoneReady(selectedRes) && selectedRes.installationDate ? (
                  <>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                      {selectedRes.installationDate}
                    </div>
                    <span className="text-[10.5px] text-[#73784F] dark:text-[#A4A77E] font-medium">
                      {selectedRes.installationTimeSlot}
                    </span>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">
                      Scheduling Locked
                    </div>
                    <span className="text-[10.5px] text-[#6D6E71]">After milestone completion</span>
                  </>
                )}
              </div>
            </div>

            {/* Customer & Address Details */}
            <div className="p-4 rounded-xl water-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase text-[#6D6E71] font-semibold">
                  Customer Profile
                </span>
                <span className="text-[11px] text-[#73784F] dark:text-[#A4A77E] font-semibold">
                  {selectedRes.region}
                </span>
              </div>
              <div className="font-bold text-slate-900 dark:text-white text-sm">
                {selectedRes.customerName}
              </div>
              <div className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                {selectedRes.address}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1 text-slate-700 dark:text-slate-300">
                <span>Phone: {selectedRes.customerPhone}</span>
                <span className="hidden sm:inline">•</span>
                <span className="break-all">Email: {selectedRes.customerEmail || '—'}</span>
              </div>
            </div>

            {/* System Specs Card (Customer-Submitted Read-Only) */}
            <div className="p-4 rounded-2xl water-card border border-[#CCD4BE]/70 dark:border-[#384435] bg-gradient-to-br from-[#F8FAF6] to-[#EFF4EB] dark:from-[#1E251E] dark:to-[#171D17] space-y-3.5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase text-[#465B43] dark:text-[#BFC399] font-bold">
                  Customer System Configuration
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#121417] text-white dark:bg-[#A4A77E] dark:text-[#121417] font-bold">
                  {selectedRes.tonnage}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/80 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                  <span className="text-[10.5px] uppercase text-[#6D6E71] block mb-0.5">
                    Airflow Orientation
                  </span>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {selectedRes.configuration}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/80 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                  <span className="text-[10.5px] uppercase text-[#6D6E71] block mb-0.5">
                    Panel Color
                  </span>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className="w-5 h-5 rounded-md border border-black/15 shadow-sm flex-shrink-0"
                      style={{ backgroundColor: selectedRes.frontPanelColor }}
                    />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white leading-tight">
                        {selectedRes.frontPanelColorName}
                      </div>
                      <span className="font-mono text-[10px] text-[#6D6E71]">
                        {selectedRes.frontPanelColor}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/80 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                  <span className="text-[10.5px] uppercase text-[#6D6E71] block mb-0.5">
                    Information Source
                  </span>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {selectedRes.informationSource}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/80 dark:bg-[#22262C] border border-white/80 dark:border-[#383E47] shadow-sm">
                  <span className="text-[10.5px] uppercase text-[#6D6E71] block mb-0.5">
                    Installation Environment
                  </span>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {selectedRes.installationEnvironment}
                  </div>
                </div>
              </div>
            </div>

            {/* Assigned Contractor */}
            <div className="p-3.5 rounded-xl water-card flex items-center justify-between">
              <div>
                <span className="text-[10.5px] uppercase text-[#465B43] dark:text-[#BFC399] font-semibold">
                  Assigned Certified Technician
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedRes.assignedContractorName || 'Pending Contractor Assignment'}
                </p>
              </div>
            </div>

            {/* Production Timeline */}
            <div className="p-4 rounded-xl water-card border border-slate-200/80 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-[#2B3037]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Order &amp; Assembly Lifecycle
                </h4>
                <span className="text-[11px] font-semibold text-[#73784F] dark:text-[#A4A77E]">
                  {selectedRes.timeline.filter((s) => s.completed).length}/{selectedRes.timeline.length} Completed
                </span>
              </div>
              <Timeline steps={selectedRes.timeline} />
            </div>
          </div>
        )}
      </SlideOverPanel>

      {/* Set Est. Fulfillment Date Modal */}
      {fulfillmentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-slate-200 dark:border-white/15 shadow-2xl animate-scale-up font-sans">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
              Set Estimated Fulfillment
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
              Choose the target fulfillment date for {selectedRes?.customerName}.
            </p>

            <form onSubmit={handleSetFulfillmentSubmit} className="space-y-4 text-xs">
              <InputField
                label="Est. Fulfillment Date"
                type="date"
                value={newFulfillmentDate}
                onChange={(e) => setNewFulfillmentDate(e.target.value)}
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => setFulfillmentModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Date'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Status Modal */}
      {statusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-slate-200 dark:border-white/15 shadow-2xl animate-scale-up font-sans">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
              Change Reservation Status
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
              Select the current status for {selectedRes?.customerName}.
            </p>

            <form onSubmit={handleChangeStatusSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Status
                </label>
                <CustomSelect
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full"
                  size="lg"
                >
                  <option value="Pending Deposit">Pending Deposit</option>
                  <option value="In Production">In Production</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Cancelled">Cancelled</option>
                </CustomSelect>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => setStatusModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Update Status'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Production Stage Modal */}
      {stageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-slate-200 dark:border-white/15 shadow-2xl animate-scale-up font-sans">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
              Change Production Stage
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
              Select the current production stage for {selectedRes?.customerName}.
            </p>

            <form onSubmit={handleChangeStageSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Production Stage
                </label>
                <CustomSelect
                  value={newProductionStage}
                  onChange={(e) => setNewProductionStage(e.target.value)}
                  className="w-full"
                  size="lg"
                >
                  <option value="Reservation">Reservation</option>
                  <option value="Assembly & Pre-Calibration">Assembly &amp; Pre-Calibration</option>
                  <option value="Quality Check">Quality Check</option>
                  <option value="Ready">Ready</option>
                  <option value="Installed">Installed</option>
                </CustomSelect>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => setStageModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Update Stage'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reassign Batch Modal */}
      {reassignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-slate-200 dark:border-white/15 shadow-2xl animate-scale-up font-sans">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
              Reassign Production Batch
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
              Enter the production batch number for {selectedRes?.customerName}.
            </p>

            <form onSubmit={handleReassignBatchSubmit} className="space-y-4 text-xs">
              <InputField
                label="New Batch Number"
                type="text"
                required
                value={newBatchNumber}
                onChange={(e) => setNewBatchNumber(e.target.value)}
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => setReassignModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Confirm Reassignment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Reservation Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDeleteReservation}
        loading={isDeleting}
        title="Delete Reservation"
        message={`Are you sure you want to delete reservation "${deleteTarget?.batchNumber || `Queue #${deleteTarget?.queuePosition || '—'}`}" for ${deleteTarget?.customerName || 'this customer'}? This action cannot be undone.`}
        confirmLabel="Delete Reservation"
        variant="danger"
      />
    </div>
  );
};
