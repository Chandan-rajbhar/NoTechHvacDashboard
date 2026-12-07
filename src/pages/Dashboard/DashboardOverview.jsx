import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  Box,
  Wrench,
  UserCheck,
  DollarSign,
  AlertTriangle,
  ArrowUpRight,
  Plus,
  CheckCircle,
  ExternalLink,
  Clock,
  Sparkles,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { CustomSelect } from '../../components/common/CustomSelect';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { KpiCard } from '../../components/common/KpiCard';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { DataTable } from '../../components/common/DataTable';
import { Avatar } from '../../components/common/Avatar';
import { isEarlyStage, isMilestoneReady } from '../Reservations/reservationUtils';
import { Timeline } from '../../components/common/Timeline';
import { LocalMechanicalBadge } from '../../assets/logos';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

export const DashboardOverview = () => {
  const navigate = useNavigate();
  const { addToast } = useApp();

  const [reservations, setReservations] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [pendingQcItems, setPendingQcItems] = useState([]);
  const [regionChartData, setRegionChartData] = useState([]);
  const [slotChartData, setSlotChartData] = useState([]);
  const [slotSummary, setSlotSummary] = useState({ booked: 0, capacity: 0, activeRegions: 0 });
  const [selectedRes, setSelectedRes] = useState(null);

  // Pagination for Recent Reservations
  const [resPage, setResPage] = useState(1);
  const resPageSize = 5;
  const totalResPages = Math.ceil(reservations.length / resPageSize) || 1;
  const pagedReservations = React.useMemo(
    () => reservations.slice((resPage - 1) * resPageSize, resPage * resPageSize),
    [reservations, resPage]
  );
  const resPageNumbers = React.useMemo(() => {
    if (totalResPages <= 5) {
      return Array.from({ length: totalResPages }, (_, i) => i + 1);
    }
    if (resPage <= 3) {
      return [1, 2, 3, '...', totalResPages];
    }
    if (resPage >= totalResPages - 2) {
      return [1, '...', totalResPages - 2, totalResPages - 1, totalResPages];
    }
    return [1, '...', resPage, '...', totalResPages];
  }, [totalResPages, resPage]);

  // Quick Action Modal states
  const [isCreateBatchModalOpen, setIsCreateBatchModalOpen] = useState(false);
  const [newBatchCustomer, setNewBatchCustomer] = useState('');
  const [newBatchTonnage, setNewBatchTonnage] = useState('3.0');

  // Real KPI State from Supabase
  const [kpiStats, setKpiStats] = useState({
    totalReservations: 0,
    queuedCount: 0,
    scheduledCount: 0,
    inProductionCount: 0,
    qcOrReadyCount: 0,
    approvedContractorsCount: 0,
    pendingContractorsCount: 0,
    depositsCollected: 0,
    completedCount: 0,
    stageCounts: {
      reservation: 0,
      assembly: 0,
      qualityCheck: 0,
      ready: 0,
      installed: 0,
    },
  });

  const fetchRealKpis = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const [resResult, contractorResult, slotsResult, regionsResult, qcResult] = await Promise.all([
        supabase
          .from('reservations')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('contractors')
          .select('id, contact_name, company_name, region, approval_status, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('scheduling_slots')
          .select('id, time_window, region, capacity, booked_jobs, status, start_time')
          .order('start_time', { ascending: true }),
        supabase
          .from('regions')
          .select('id, name, is_active')
          .eq('is_active', true),
        supabase
          .from('installations_qc')
          .select('id, job_code, customer_name, contractor_name, qc_status, created_at')
          .order('created_at', { ascending: false }),
      ]);

      const resRows = resResult.data || [];
      const contractorRows = contractorResult.data || [];
      const slotRows = slotsResult.data || [];
      const regionRows = regionsResult.data || [];
      const qcRows = qcResult.data || [];

      setReservations(
        resRows.map((r) => ({
          id: r.batch_code || `RES-${String(r.id).slice(0, 6).toUpperCase()}`,
          dbId: r.id,
          customerName: r.customer_name || '—',
          customerEmail: r.customer_email || '—',
          customerAvatar: '',
          queuePosition: r.queue_position,
          batchNumber: r.batch_code || '',
          tonnage: r.tonnage || '—',
          configuration: r.configuration || '—',
          frontPanelColor: r.color_code || '',
          frontPanelColorName: r.color_name || '—',
          reservationFee: Number(r.deposit_paid || 0),
          feeStatus: r.fee_status || '—',
          productionStage: r.production_stage || 'Reservation',
          productionProgressPercent: Number(r.production_progress ?? 0),
          estimatedFulfillment: r.estimated_fulfillment || '',
          status: r.status || 'Queued',
          assignedContractorName: r.assigned_contractor_name || '',
          region: r.region || '—',
        }))
      );

      setPendingApprovals(
        contractorRows.filter((c) => (c.approval_status || 'Pending') === 'Pending')
      );

      setPendingQcItems(
        qcRows.filter((q) => q.qc_status === 'Pending Review' || q.qc_status === 'Flagged')
      );

      const palette = ['#A4A77E', '#73784F', '#C2B59B', '#5D6D7E', '#465B43', '#868962'];
      const regionMap = {};
      resRows.forEach((r) => {
        const key = (r.region || 'Unassigned').trim();
        regionMap[key] = (regionMap[key] || 0) + 1;
      });
      const topRegionEntries = Object.entries(regionMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);
      const maxLabelLen =
        topRegionEntries.length <= 2
          ? 40
          : topRegionEntries.length === 3
            ? 28
            : topRegionEntries.length === 4
              ? 20
              : 15;
      const sortedRegions = topRegionEntries.map(([region, count], idx) => ({
        region:
          region.length > maxLabelLen ? `${region.slice(0, maxLabelLen - 1)}…` : region,
        fullRegion: region,
        count,
        fill: palette[idx % palette.length],
      }));
      setRegionChartData(sortedRegions);

      setSlotChartData(
        slotRows.map((s) => ({
          slot: s.time_window,
          count: Number(s.booked_jobs || 0),
        }))
      );

      const totalBooked = slotRows.reduce((sum, s) => sum + Number(s.booked_jobs || 0), 0);
      const totalCap = slotRows.reduce((sum, s) => sum + Number(s.capacity || 0), 0);
      setSlotSummary({
        booked: totalBooked,
        capacity: totalCap,
        activeRegions: regionRows.length,
      });

      setKpiStats({
        totalReservations: resRows.length,
        queuedCount: resRows.filter((r) => r.status === 'Queued').length,
        scheduledCount: resRows.filter((r) => r.status === 'Scheduled').length,
        inProductionCount: resRows.filter((r) => r.status === 'In Production').length,
        qcOrReadyCount: resRows.filter(
          (r) =>
            r.status === 'In Production' &&
            (r.production_stage === 'Quality Check' || r.production_stage === 'Ready')
        ).length,
        approvedContractorsCount: contractorRows.filter(
          (c) => c.approval_status === 'Approved'
        ).length,
        pendingContractorsCount: contractorRows.filter(
          (c) => (c.approval_status || 'Pending') === 'Pending'
        ).length,
        depositsCollected: resRows.reduce(
          (sum, r) =>
            sum +
            (r.fee_status === 'Paid' || r.fee_status === 'Fully Paid'
              ? Number(r.deposit_paid || 0)
              : 0),
          0
        ),
        completedCount: resRows.filter((r) => r.status === 'Completed').length,
        stageCounts: {
          reservation: resRows.filter(
            (r) => !r.production_stage || r.production_stage === 'Reservation'
          ).length,
          assembly: resRows.filter(
            (r) => r.production_stage === 'Assembly & Pre-Calibration' || r.production_stage === 'Assembly'
          ).length,
          qualityCheck: resRows.filter(
            (r) => r.production_stage === 'Quality Check'
          ).length,
          ready: resRows.filter((r) => r.production_stage === 'Ready').length,
          installed: resRows.filter((r) => r.production_stage === 'Installed').length,
        },
      });
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    fetchRealKpis();
  }, [fetchRealKpis]);

  // Chart 2: Production Stage Funnel (Real Data from Supabase)
  const funnelChartData = [
    { stage: 'Reservation (0%)', count: kpiStats.stageCounts.reservation, fill: '#6D6E71' },
    { stage: 'Assembly & Pre-Cal (35%)', count: kpiStats.stageCounts.assembly, fill: '#C2B59B' },
    { stage: 'Quality Check (70%)', count: kpiStats.stageCounts.qualityCheck, fill: '#A4A77E' },
    { stage: 'Ready (90%)', count: kpiStats.stageCounts.ready, fill: '#868962' },
    { stage: 'Installed (100%)', count: kpiStats.stageCounts.installed, fill: '#465B43' },
  ];

  return (
    <div className="space-y-6 animate-fade-in w-full font-sans">
      {/* Page Header */}
      <PageHeader
        compact
        icon={LayoutDashboard}
        title="Overview"
        subtitle="Real-time assembly telemetry, contractor network dispatch, and No-Tech HVAC Compliance Team oversight."
      />

      {/* 4 Real-Data Key Performance Indicator Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Total Reservations"
          value={kpiStats.totalReservations}
          subtext={`${kpiStats.queuedCount} Queued · ${kpiStats.scheduledCount} Scheduled`}
          icon={Layers}
        />
        <KpiCard
          compact
          accent="amber"
          title="In Production"
          value={kpiStats.inProductionCount}
          subtext={`${kpiStats.qcOrReadyCount} in Quality Check / Ready`}
          icon={Box}
        />
        <KpiCard
          compact
          accent="blue"
          title="Active Contractors"
          value={kpiStats.approvedContractorsCount}
          subtext={`${kpiStats.pendingContractorsCount} pending approval`}
          icon={UserCheck}
        />
        <KpiCard
          compact
          accent="emerald"
          title="Deposits Collected"
          value={`$${kpiStats.depositsCollected.toLocaleString()}`}
          subtext={`${kpiStats.completedCount} Completed installs`}
          icon={DollarSign}
        />
      </div>

      {/* Regional Hub Quota Banner with water sheen */}
      {(() => {
        const allocPct =
          slotSummary.capacity > 0
            ? Math.min(100, Math.round((slotSummary.booked / slotSummary.capacity) * 100))
            : 0;
        return (
          <div className="water-card water-shine rounded-2xl p-5 border border-white/80 dark:border-white/10 flex flex-col md:flex-row md:items-center md:justify-between gap-4 w-full">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl water-pill flex items-center justify-center text-[#465B43] dark:text-[#BFC399] flex-shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                    Regional Hub &amp; Dispatch Slot Allocation
                  </h3>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#E5E9E0] text-[#3F4F3B] dark:bg-[#252E23] dark:text-[#BFC399] border border-[#CCD4BE]/60">
                    {allocPct}% Allocated
                  </span>
                </div>
                <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                  {slotSummary.booked} of {slotSummary.capacity} slot capacity booked across {slotSummary.activeRegions} active service regions.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 flex-shrink-0">
              <div className="w-56 hidden sm:block">
                <div className="flex items-center justify-between text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mb-1">
                  <span>Capacity Used</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {slotSummary.booked} / {slotSummary.capacity}
                  </span>
                </div>
                <div className="w-full bg-slate-200/80 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-[#868962] to-[#A4A77E] h-2 rounded-full shadow-glow-green"
                    style={{ width: `${allocPct}%` }}
                  />
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/scheduling')}>
                <span>View Capacity</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        );
      })()}

      {/* Main Charts Row (Fluid Full Width) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
        {/* Chart 1: Reservations by Region (7 cols) */}
        <div className="xl:col-span-7 min-w-0 water-card rounded-2xl p-4 sm:p-6 border border-white/80 dark:border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Reservations by Geographic Region
              </h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                Active modular system reservations across regional hub service territories
              </p>
            </div>
            <span className="text-xs text-[#73784F] dark:text-[#BFC399] font-bold">
              {kpiStats.totalReservations} Total
            </span>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                <XAxis
                  dataKey="region"
                  tick={{ fontSize: 11, fill: '#6D6E71', fontFamily: 'Plus Jakarta Sans' }}
                  interval={0}
                  angle={0}
                  textAnchor="middle"
                  dy={6}
                />
                <YAxis tick={{ fontSize: 11, fill: '#6D6E71', fontFamily: 'Plus Jakarta Sans' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(164, 167, 126, 0.1)' }}
                  contentStyle={{
                    backgroundColor: '#1E2227',
                    border: '1px solid #383E47',
                    borderRadius: '12px',
                    color: '#FFF',
                    fontSize: '12px',
                    fontFamily: 'Plus Jakarta Sans'
                  }}
                  labelStyle={{ color: '#C5CAB0', fontWeight: 700, marginBottom: '2px' }}
                  itemStyle={{ color: '#F8FAFC', fontWeight: 600 }}
                  labelFormatter={(label, payload) => payload?.[0]?.payload?.fullRegion || label}
                  formatter={(val) => [`${val} Systems`, 'Reservations']}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {regionChartData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Production Stage Funnel (5 cols) */}
        <div className="xl:col-span-5 min-w-0 water-card rounded-2xl p-4 sm:p-6 border border-white/80 dark:border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Production Stage Funnel
              </h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                Work-in-progress distribution across stages
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded water-pill text-slate-600 dark:text-slate-300">
              Funnel
            </span>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={funnelChartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" opacity={0.6} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#6D6E71', fontFamily: 'Plus Jakarta Sans' }} />
                <YAxis
                  dataKey="stage"
                  type="category"
                  tick={{ fontSize: 11, fill: '#6D6E71', fontFamily: 'Plus Jakarta Sans' }}
                  width={155}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(164, 167, 126, 0.1)' }}
                  contentStyle={{
                    backgroundColor: '#1E2227',
                    border: '1px solid #383E47',
                    borderRadius: '12px',
                    color: '#FFF',
                    fontSize: '12px',
                    fontFamily: 'Plus Jakarta Sans'
                  }}
                  labelStyle={{ color: '#C5CAB0', fontWeight: 700, marginBottom: '2px' }}
                  itemStyle={{ color: '#F8FAFC', fontWeight: 600 }}
                  formatter={(val) => [`${val} Units`, 'Count']}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {funnelChartData.map((entry, idx) => (
                    <Cell key={`funnel-cell-${idx}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Installations by Time Slot & Side Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
        {/* Chart 3: Installations by Time Slot (7 cols) */}
        <div className="xl:col-span-7 min-w-0 water-card rounded-2xl p-4 sm:p-6 border border-white/80 dark:border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Installations by Time Slot
              </h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                Active 3-hour installation service windows
              </p>
            </div>
            <span className="text-xs text-[#73784F] dark:text-[#BFC399] font-bold">
              {slotChartData.length} Slots
            </span>
          </div>

          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={slotChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <defs>
                  <linearGradient id="slotGradientWater" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A4A77E" stopOpacity={0.65} />
                    <stop offset="95%" stopColor="#A4A77E" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                <XAxis
                  dataKey="slot"
                  tick={{ fontSize: 10, fill: '#6D6E71', fontFamily: 'Plus Jakarta Sans' }}
                  angle={0}
                  textAnchor="middle"
                  dy={6}
                />
                <YAxis tick={{ fontSize: 10, fill: '#6D6E71', fontFamily: 'Plus Jakarta Sans' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1E2227',
                    border: '1px solid #383E47',
                    borderRadius: '12px',
                    color: '#FFF',
                    fontSize: '12px',
                    fontFamily: 'Plus Jakarta Sans'
                  }}
                  labelStyle={{ color: '#C5CAB0', fontWeight: 700, marginBottom: '2px' }}
                  itemStyle={{ color: '#F8FAFC', fontWeight: 600 }}
                  formatter={(val) => [`${val} Jobs Assigned`, 'Dispatch Load']}
                />
                <Area type="monotone" dataKey="count" stroke="#73784F" strokeWidth={2.5} fillOpacity={1} fill="url(#slotGradientWater)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Side Cards: Contractor Approvals Waiting & Installations QC Queue (5 cols) */}
        <div className="xl:col-span-5 min-w-0 space-y-4">
          {/* Side Card 1: Contractor Approvals Waiting */}
          <div className="water-card rounded-2xl p-5 border border-white/80 dark:border-white/10">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
                  Approvals Waiting
                </h4>
              </div>
              <span className="text-xs font-bold text-[#73784F] dark:text-[#A4A77E]">
                {pendingApprovals.length} in Queue
              </span>
            </div>

            <div className="space-y-2.5">
              {pendingApprovals.length === 0 ? (
                <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] py-2">
                  No contractor applications pending review.
                </p>
              ) : (
                pendingApprovals.slice(0, 2).map((app) => (
                  <div
                    key={app.id}
                    onClick={() => navigate('/contractor-approvals')}
                    className="p-3 rounded-xl border border-slate-100 dark:border-white/5 bg-white/70 dark:bg-[#22262C] hover:border-[#CCD4BE] dark:hover:border-[#4B5640] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {app.contact_name || app.company_name || 'Applicant'}
                      </p>
                      <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                        {app.company_name || 'Independent'} • {app.region || 'Unassigned'}
                      </p>
                    </div>
                    <StatusPill status={app.approval_status || 'Pending'} size="xs" />
                  </div>
                ))
              )}
            </div>

            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full"
              onClick={() => navigate('/contractor-approvals')}
            >
              Open Contractor Authorization Queue →
            </Button>
          </div>

          {/* Side Card 2: Installations & QC Queue */}
          <div className="water-card rounded-2xl p-5 border border-white/80 dark:border-white/10">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>Pending Inspections</span>
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full water-pill text-slate-600 dark:text-slate-300">
                  {pendingQcItems.length} Pending
                </span>
              </h4>
              <Button variant="ghost" size="sm" onClick={() => navigate('/installations-qc')}>
                View all
              </Button>
            </div>

            <div className="space-y-2">
              {pendingQcItems.length === 0 ? (
                <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] py-2">
                  No installations awaiting QC review.
                </p>
              ) : (
                pendingQcItems.slice(0, 2).map((qc) => (
                  <div
                    key={qc.id}
                    onClick={() => navigate('/installations-qc')}
                    className="p-2.5 rounded-xl border border-slate-100 dark:border-white/5 hover:bg-white/90 dark:hover:bg-[#2B3037] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs font-bold mb-0.5">
                      <span className="text-slate-900 dark:text-white truncate">{qc.customer_name}</span>
                      <span className="font-mono text-[10px] text-[#6D6E71]">{qc.job_code}</span>
                    </div>
                    <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                      {qc.contractor_name || 'Contractor'} • {qc.qc_status}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Reservations Table */}
      <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 w-full">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Recent Production Reservations
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
              Latest 5 reservations
            </p>
          </div>
        </div>

        <DataTable
          compact
          showToolbar={false}
          showPagination={false}
          showViewToggle={false}
          data={reservations.slice(0, 5)}
          emptyTitle="No reservations found yet."
          emptyMessage="Recent production reservations will appear here once created."
          columns={[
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
          ]}
        />

        <div className="pt-4 mt-3 border-t border-slate-200/70 dark:border-white/5 flex items-center justify-center">
          <Button variant="secondary" size="sm" onClick={() => navigate('/reservations')}>
            <span>View More</span>
            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
          </Button>
        </div>
      </div>

      {/* Slide-In Panel for Reservation Details */}
      <SlideOverPanel
        isOpen={!!selectedRes}
        onClose={() => setSelectedRes(null)}
        title={selectedRes ? `Batch: ${selectedRes.batchNumber}` : ''}
        subtitle={selectedRes ? `${selectedRes.tonnage} System · ${selectedRes.customerName}` : ''}
        idChip={selectedRes?.id}
        icon={Layers}
        footer={
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-mono text-[#6D6E71] dark:text-[#8D8E92]">
              Fulfillment: {selectedRes?.estimatedFulfillment}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  addToast(`Re-sent batch production update email to ${selectedRes?.customerEmail}`, 'success');
                }}
                className="px-3.5 py-2 rounded-xl water-pill text-xs font-semibold transition-colors"
              >
                Resend Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRes(null);
                  navigate('/reservations');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold clean-pill-active transition-colors"
              >
                Open Full Batch View
              </button>
            </div>
          </div>
        }
      >
        {selectedRes && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl water-card">
                <span className="text-[10px] font-mono uppercase text-[#6D6E71] font-bold">
                  Customer & Jobsite
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                  {selectedRes.customerName}
                </p>
                <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                  {selectedRes.address}
                </p>
                <p className="text-[11px] font-mono text-[#73784F] dark:text-[#A4A77E] mt-1">
                  {selectedRes.customerPhone}
                </p>
              </div>

              <div className="p-3.5 rounded-xl water-card">
                <span className="text-[10px] font-mono uppercase text-[#6D6E71] font-bold">
                  System Specifications
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                  {selectedRes.tonnage} • {selectedRes.configuration}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: selectedRes.frontPanelColor }}
                  />
                  <span className="text-[11px] text-slate-700 dark:text-slate-300 font-medium">
                    {selectedRes.frontPanelColorName}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                  Deposit: ${selectedRes.reservationFee} Paid
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl water-card flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#555D50] dark:text-[#BFC399] font-bold">
                  Assigned Certified Contractor
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedRes.assignedContractorName || 'Pending Assignment'}
                </p>
                <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                  {selectedRes.assignedContractorCompany || '—'}
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white">
                  4 Modular Compartments Telemetry
                </h4>
                <span className="text-[10.5px] font-mono text-[#A4A77E] font-semibold">
                  Zero-Refrigerant-Loss
                </span>
              </div>

              <div className="space-y-2">
                {(selectedRes.compartments || []).map((comp) => (
                  <div
                    key={comp.id}
                    className="p-3 rounded-xl water-card flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {comp.name}
                      </span>
                      <div className="font-mono text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-0.5">
                        Tag: <span className="text-slate-800 dark:text-slate-200">{comp.rfidTag}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          {comp.health}% Health
                        </span>
                        <div className="text-[10px] text-[#6D6E71]">{comp.status}</div>
                      </div>
                      <StatusPill status={comp.status} size="xs" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white mb-3">
                Production & Dispatch Timeline
              </h4>
              <Timeline steps={selectedRes.timeline} />
            </div>
          </div>
        )}
      </SlideOverPanel>
    </div>
  );
};
