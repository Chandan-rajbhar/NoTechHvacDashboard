import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  ShieldCheck,
  Clock,
  CheckCircle,
  Eye,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Avatar } from '../../components/common/Avatar';
import { KpiCard } from '../../components/common/KpiCard';
import { DataTable } from '../../components/common/DataTable';
import { StatusPill } from '../../components/common/StatusPill';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';
import {
  STATUS_OPTIONS,
  STAGE_OPTIONS,
  isEarlyStage,
  isMilestoneReady,
  enrichReservationRows,
} from './reservationUtils';

export const ReservationsPage = () => {
  const navigate = useNavigate();
  const { addToast } = useApp();
  const [reservations, setReservations] = useState([]);
  const [loadingReservations, setLoadingReservations] = useState(false);
  const [activeFilters, setActiveFilters] = useState({
    status: 'all',
    productionStage: 'all',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openDetails = (res) => {
    if (res?.id) {
      navigate(`/reservations/${res.id}`);
    }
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

      const mapped = await enrichReservationRows(data || [], supabase);
      setReservations(mapped);
    } catch (err) {
      addToast(err?.message || 'Failed to load reservations from Supabase', 'error');
    } finally {
      setLoadingReservations(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, []);

  const columns = [
    {
      key: 'queuePosition',
      label: 'Queue',
      sortable: true,
      width: '8%',
      render: (val) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] border border-[#A4A77E]/30 tabular-nums">
          #{val || '—'}
        </span>
      ),
    },
    {
      key: 'batchNumber',
      label: 'Batch',
      sortable: true,
      width: '15%',
      render: (val, row) => (
        <div className="truncate">
          {isEarlyStage(row) && !val ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400 border border-slate-200/80 dark:border-white/10">
              Not Batched
            </span>
          ) : (
            <span className="font-semibold text-slate-900 dark:text-white text-xs block truncate">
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
        <div className="text-xs truncate">
          {row.feeStatus === 'Paid' ? (
            <div className="inline-flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/40">
                Paid
              </span>
              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">${val}</span>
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
        <span className="text-xs text-slate-700 dark:text-slate-300 truncate block">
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
      key: 'status',
      label: 'All Statuses',
      options: STATUS_OPTIONS.map((opt) => ({ label: opt, value: opt })),
    },
    {
      key: 'productionStage',
      label: 'All Stages',
      exact: true,
      minWidth: 235,
      options: STAGE_OPTIONS.map((opt) => ({ label: opt, value: opt })),
    },
  ];

  const handleFilterChange = (key, value) => {
    setActiveFilters((prev) => ({ ...prev, [key]: value }));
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
      addToast(`Reservation removed from production ledger`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete reservation', 'error');
    } finally {
      setIsDeleting(false);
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
