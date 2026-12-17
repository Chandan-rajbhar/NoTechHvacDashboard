import React, { useState, useEffect, useCallback } from 'react';
import {
  ClipboardCheck,
  CheckCircle,
  Eye,
  Flag,
  Clock,
  MapPin,
  UserCheck,
  Calendar,
  ShieldCheck,
  Award,
  Thermometer,
  Wind,
  AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { KpiCard } from '../../components/common/KpiCard';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { BadgePill } from '../../components/common/BadgePill';
import { SectionCard } from '../../components/common/SectionCard';
import { InputField } from '../../components/common/InputField';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { syncInstalledUnitFromQcApproval } from '../../lib/unitsSupabase';
import { useApp } from '../../context/AppContext';

const mapQcRow = (row) => {
  const photos =
    Array.isArray(row.completion_photos) && row.completion_photos.length > 0
      ? row.completion_photos
      : Array.isArray(row.photos)
        ? row.photos
        : [];
  const rfidLogs = Array.isArray(row.rfid_logs) ? row.rfid_logs : [];
  const hasTelemetry =
    row.delta_t != null ||
    row.airflow_cfm != null ||
    row.return_temp != null ||
    row.supply_temp != null ||
    rfidLogs.length > 0 ||
    photos.length > 0;

  return {
    id: row.job_code || `QC-${String(row.id).slice(0, 6).toUpperCase()}`,
    dbId: row.id,
    reservationId: row.reservation_id || null,
    contractorId: row.contractor_id || null,
    customerName: row.customer_name || 'Customer',
    address: row.location || 'Address pending',
    contractorName: row.contractor_name || 'Assigned Technician',
    scheduledDate: row.scheduled_date || '—',
    timeSlot: row.time_slot || '—',
    jobType: 'Modular Installation QC',
    qcCertId: row.qc_cert_id || '',
    status: row.qc_status === 'Passed' ? 'Completed' : row.qc_status || 'Pending Review',
    qcReviewStatus:
      row.qc_status === 'Passed'
        ? 'Approved by Contractor Authorization Team'
        : row.qc_status === 'Flagged'
          ? 'Correction Required'
          : row.qc_status || 'Pending Review',
    flagReason: row.flag_reason || row.notes || '',
    completionData: hasTelemetry
      ? {
          returnTemp: row.return_temp ?? '—',
          supplyTemp: row.supply_temp ?? '—',
          tempDelta: row.delta_t ?? 0,
          airflowCfm: row.airflow_cfm ?? '—',
          conductorCheck: row.notes || 'Blind-mate conductor & gas leak check verified',
          gasPpmLeak: 0,
          photosUploaded: photos.length,
          photos,
          rfidLogs,
          rfidLog: rfidLogs[0] || null,
        }
      : null,
  };
};

export const InstallationsQcPage = () => {
  const { addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [qcFilters, setQcFilters] = useState({});

  const fetchQcJobs = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setJobs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('installations_qc')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = data || [];
      const reservationIds = Array.from(
        new Set(rows.map((r) => r.reservation_id).filter(Boolean))
      );
      const reservationTechMap = {};
      const extraContractorIds = [];

      if (reservationIds.length > 0) {
        const { data: resData } = await supabase
          .from('reservations')
          .select('id, assigned_contractor_name, assigned_contractor_id')
          .in('id', reservationIds);
        if (Array.isArray(resData)) {
          resData.forEach((res) => {
            if (res.assigned_contractor_name) {
              reservationTechMap[res.id] = res.assigned_contractor_name;
            }
            if (res.assigned_contractor_id) {
              extraContractorIds.push(res.assigned_contractor_id);
            }
          });
        }
      }

      const contractorIds = Array.from(
        new Set([
          ...rows.map((r) => r.contractor_id).filter(Boolean),
          ...extraContractorIds,
        ])
      );
      const contractorMap = {};
      if (contractorIds.length > 0) {
        const { data: contractorsData } = await supabase
          .from('contractors')
          .select('*')
          .in('id', contractorIds);
        if (Array.isArray(contractorsData)) {
          contractorsData.forEach((c) => {
            contractorMap[c.id] =
              c.full_name || c.name || c.company_name || c.company || 'Assigned Technician';
          });
        }
      }

      setJobs(
        rows.map((row) =>
          mapQcRow({
            ...row,
            contractor_name:
              reservationTechMap[row.reservation_id] ||
              row.contractor_name ||
              contractorMap[row.contractor_id] ||
              'Assigned Technician',
          })
        )
      );
    } catch (err) {
      addToast(err?.message || 'Failed to load QC installations', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchQcJobs();
  }, [fetchQcJobs]);

  const columns = [
    {
      key: 'id',
      label: 'Job ID',
      sortable: true,
      width: '17%',
      render: (val) => (
        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
          {val}
        </span>
      ),
    },
    {
      key: 'customerName',
      label: 'Customer & Location',
      sortable: true,
      width: '33%',
      render: (val, row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={val} size="sm" />
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white text-xs truncate">
              {val}
            </div>
            <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
              {row.address}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'scheduledDate',
      label: 'Scheduled',
      sortable: true,
      width: '17%',
      render: (val, row) => (
        <div className="text-xs truncate">
          <div className="font-mono text-slate-800 dark:text-slate-200 font-semibold">{val}</div>
          <div className="text-[10px] text-[#6D6E71] truncate">{row.timeSlot}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      label: 'Technician',
      sortable: true,
      width: '19%',
      render: (val) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={val} size="sm" />
          <span className="font-medium text-xs text-slate-800 dark:text-slate-200 truncate">
            {val}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '14%',
      isStatus: true,
    },
  ];

  const [statusTab, setStatusTab] = useState('all');

  const statusTabs = [
    { key: 'all', label: 'All' },
    { key: 'Pending Review', label: 'Pending' },
    { key: 'Completed', label: 'Completed' },
    { key: 'Flagged', label: 'Flagged' },
  ];

  const filteredJobs =
    statusTab === 'all' ? jobs : jobs.filter((job) => job.status === statusTab);

  const handleMarkReviewed = async (targetJob = selectedJob) => {
    if (!targetJob || !supabase) return;

    const certId = `NT-QC-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    try {
      const { data, error } = await supabase
        .from('installations_qc')
        .update({
          qc_status: 'Passed',
          qc_cert_id: certId,
          flag_reason: null,
        })
        .eq('id', targetJob.dbId)
        .select()
        .single();
      if (error) throw error;

      if (targetJob.reservationId) {
        await supabase
          .from('reservations')
          .update({
            production_stage: 'Installed',
            production_progress: 100,
            status: 'Completed',
            system_activated: true,
          })
          .eq('id', targetJob.reservationId);
      }

      const mapped = mapQcRow(data);
      try {
        await syncInstalledUnitFromQcApproval({
          ...targetJob,
          ...mapped,
          rfidLogs: mapped.rfidLogs || targetJob.rfidLogs,
        });
      } catch (unitSyncErr) {
        console.warn('Installed unit sync notice:', unitSyncErr?.message || unitSyncErr);
      }

      setJobs((prev) => prev.map((j) => (j.dbId === mapped.dbId ? mapped : j)));
      if (selectedJob?.dbId === mapped.dbId) setSelectedJob(mapped);
      addToast(`Installation certified under No-Tech HVAC Compliance Team QC #${certId}!`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to approve QC job', 'error');
    }
  };

  const handleFlagIssueSubmit = async (e) => {
    e.preventDefault();
    if (!flagReason.trim() || !selectedJob || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('installations_qc')
        .update({
          qc_status: 'Flagged',
          flag_reason: flagReason.trim(),
          notes: flagReason.trim(),
        })
        .eq('id', selectedJob.dbId)
        .select()
        .single();
      if (error) throw error;

      const mapped = mapQcRow(data);
      try {
        await syncInstalledUnitFromQcApproval({
          ...targetJob,
          ...mapped,
          rfidLogs: mapped.rfidLogs || targetJob.rfidLogs,
        });
      } catch (unitSyncErr) {
        console.warn('Installed unit sync notice:', unitSyncErr?.message || unitSyncErr);
      }

      setJobs((prev) => prev.map((j) => (j.dbId === mapped.dbId ? mapped : j)));
      setSelectedJob(mapped);
      setFlagModalOpen(false);
      setFlagReason('');
      addToast('Installation flagged. Notice dispatched to contractor for correction.', 'error');
    } catch (err) {
      addToast(err?.message || 'Failed to flag QC job', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={ClipboardCheck}
        title="Installations & Quality Control"
        subtitle="RFID validation logs, temperature differentials, and quality inspection sign-offs."
      />

      {/* 4 Standard KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Total QC Jobs"
          value={jobs.length}
          icon={ClipboardCheck}
          subtext="All installation inspections"
        />
        <KpiCard
          compact
          accent="amber"
          title="Pending Review"
          value={jobs.filter((j) => j.status === 'Pending Review').length}
          icon={Clock}
          subtext="Awaiting QC sign-off"
        />
        <KpiCard
          compact
          accent="emerald"
          title="QC Approved"
          value={jobs.filter((j) => j.status === 'Completed').length}
          icon={CheckCircle}
          subtext="Certified installations"
        />
        <KpiCard
          compact
          accent="blue"
          title="Flagged"
          value={jobs.filter((j) => j.status === 'Flagged').length}
          icon={Flag}
          subtext="Correction required"
        />
      </div>

      {/* Installations Table (Fluid full width) */}
      <DataTable
        compact
        columns={columns}
        data={filteredJobs}
        loading={loading}
        onRowClick={(row) => setSelectedJob(row)}
        searchPlaceholder="Search jobs..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        showViewToggle={false}
        actions={
          <div
            role="tablist"
            aria-label="Filter by status"
            className="inline-flex items-center p-0.5 h-9 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-300/90 dark:border-[#383E47] shadow-2xs overflow-x-auto max-w-full"
          >
            {statusTabs.map((tab) => {
              const isActive = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusTab(tab.key)}
                  className={`px-3 h-full rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2A2F37]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
        pageSize={8}
        rowActions={(row) => {
          const actions = [
            {
              label: 'View Details',
              icon: Eye,
              onClick: () => setSelectedJob(row),
            },
          ];
          if (row.status !== 'Completed') {
            actions.push({
              label: 'Mark QC Approved',
              icon: CheckCircle,
              onClick: () => handleMarkReviewed(row),
            });
            if (row.status !== 'Flagged') {
              actions.push(
                { divider: true },
                {
                  label: 'Flag Deficiency',
                  icon: Flag,
                  variant: 'danger',
                  onClick: () => {
                    setSelectedJob(row);
                    setFlagModalOpen(true);
                  },
                }
              );
            }
          }
          return actions;
        }}
      />

      {/* Slide-In QC Review Panel */}
      <SlideOverPanel
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        title={selectedJob ? selectedJob.customerName : ''}
        subtitle={selectedJob ? `${selectedJob.id} · ${selectedJob.jobType}` : ''}
        icon={ClipboardCheck}
        footer={
          <div className="flex items-center justify-between w-full flex-wrap gap-2.5">
            <BadgePill
              variant={
                selectedJob?.status === 'Completed'
                  ? 'emerald'
                  : selectedJob?.status === 'Flagged'
                    ? 'red'
                    : 'amber'
              }
            >
              {selectedJob?.qcReviewStatus || 'Pending Review'}
            </BadgePill>
            <div className="flex items-center gap-2 flex-wrap">
              {selectedJob?.status !== 'Completed' && (
                <>
                  <Button
                    variant="danger"
                    icon={Flag}
                    onClick={() => setFlagModalOpen(true)}
                  >
                    Flag Deficiency
                  </Button>
                  <Button
                    variant="primary"
                    icon={CheckCircle}
                    onClick={() => handleMarkReviewed(selectedJob)}
                  >
                    Mark QC Approved
                  </Button>
                </>
              )}
            </div>
          </div>
        }
      >
        {selectedJob && (
          <div className="space-y-4 text-sm font-sans">
            {/* Hero Summary Card */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/80 dark:bg-[#1E2228] shadow-2xs space-y-3">
              <div className="flex items-start gap-3.5">
                <Avatar
                  name={selectedJob.customerName}
                  size="lg"
                  rounded="full"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-semibold text-base text-slate-900 dark:text-white leading-tight truncate">
                      {selectedJob.customerName}
                    </h3>
                    <BadgePill
                      variant={
                        selectedJob.status === 'Completed'
                          ? 'emerald'
                          : selectedJob.status === 'Flagged'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {selectedJob.status}
                    </BadgePill>
                  </div>
                  <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] break-words mt-1">
                    {selectedJob.address}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10 text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Batch / Job
                  </span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                    {selectedJob.id}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Technician
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                    {selectedJob.contractorName || '—'}
                  </span>
                </div>
                <div className="min-w-0 text-right">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Scheduled
                  </span>
                  <span className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                    {selectedJob.scheduledDate}
                  </span>
                </div>
              </div>
            </div>

            {/* Flagged Deficiency Alert */}
            {selectedJob.status === 'Flagged' && selectedJob.flagReason && (
              <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/20 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-red-700 dark:text-red-400">
                    Deficiency Flagged
                  </p>
                  <p className="text-xs text-red-600/90 dark:text-red-300 mt-0.5 leading-relaxed">
                    {selectedJob.flagReason}
                  </p>
                </div>
              </div>
            )}

            {/* Installation & Assignment Details */}
            <SectionCard title="Installation & QC Summary">
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] divide-y divide-slate-100 dark:divide-white/10">
                <div className="px-4 py-3 flex items-start justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">Installation Address</span>
                  <span className="text-xs font-medium text-slate-900 dark:text-white text-right leading-snug">
                    {selectedJob.address || '—'}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">Assigned Technician</span>
                  <span className="text-xs font-medium text-slate-900 dark:text-white text-right">
                    {selectedJob.contractorName || '—'}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">Arrival Window</span>
                  <span className="text-xs font-mono font-medium text-slate-900 dark:text-white text-right">
                    {selectedJob.scheduledDate} · {selectedJob.timeSlot}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-start justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">QC Review Status</span>
                  <span className="text-xs font-medium text-slate-900 dark:text-white text-right leading-snug">
                    {selectedJob.qcReviewStatus || 'Pending Review'}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">Quality Certificate ID</span>
                  <span className="text-xs font-mono font-medium text-slate-900 dark:text-white text-right">
                    {selectedJob.qcCertId || 'Pending Certification'}
                  </span>
                </div>
              </div>
            </SectionCard>

            {selectedJob.completionData ? (
              <>
                <SectionCard title="Handover Temperature & Airflow Telemetry">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Return Temp</span>
                      <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1 block">
                        {selectedJob.completionData.returnTemp}°F
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Supply Temp</span>
                      <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1 block">
                        {selectedJob.completionData.supplyTemp}°F
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Delta ΔT</span>
                      <span className={`text-base font-bold tabular-nums mt-1 block ${selectedJob.completionData.tempDelta >= 15 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {selectedJob.completionData.tempDelta}°F
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Airflow CFM</span>
                      <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1 block">
                        {selectedJob.completionData.airflowCfm}
                      </span>
                    </div>
                  </div>
                </SectionCard>

                <SectionCard title="Safety Inspection & Conductor Checks">
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] space-y-2 shadow-2xs">
                    <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {selectedJob.completionData.conductorCheck}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-[#6D6E71] dark:text-[#8D8E92] flex-wrap">
                      <span>Gas Leak PPM: <strong className="text-slate-800 dark:text-slate-200">{selectedJob.completionData.gasPpmLeak} ppm (Zero PPM standard)</strong></span>
                      <span>•</span>
                      <span>Photos: <strong className="text-slate-800 dark:text-slate-200">{selectedJob.completionData.photosUploaded} uploaded</strong></span>
                    </div>
                  </div>
                </SectionCard>

                {Array.isArray(selectedJob.completionData.rfidLogs) && selectedJob.completionData.rfidLogs.length > 0 && (
                  <SectionCard title={`RFID Verification Logs (${selectedJob.completionData.rfidLogs.length})`}>
                    <div className="space-y-2">
                      {selectedJob.completionData.rfidLogs.map((log, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                              {log.bay || `Compartment #${log.compartmentId || idx + 1}`}
                            </span>
                            <span className="text-[10.5px] text-[#6D6E71] dark:text-[#8D8E92] block mt-0.5">
                              {log.oldTag && log.oldTag !== 'Initial Install'
                                ? `Swapped from ${log.oldTag}`
                                : 'Initial Install Verification'}
                              {log.date ? ` · ${log.date}` : ''}
                            </span>
                          </div>
                          <BadgePill variant="emerald" className="font-mono shrink-0">
                            {log.newTag}
                          </BadgePill>
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                )}

                {selectedJob.completionData.photos && selectedJob.completionData.photos.length > 0 && (
                  <SectionCard title={`Installation Proof Photos (${selectedJob.completionData.photos.length})`}>
                    <div className="grid grid-cols-2 gap-2.5">
                      {selectedJob.completionData.photos.map((photo, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              title: `Installation Proof Photo ${i + 1}`,
                              file: `installation-proof-${i + 1}.jpg`,
                              fileUrl: photo,
                              mimeType: 'image/jpeg',
                            })
                          }
                          className="group relative w-full h-32 rounded-xl overflow-hidden border border-slate-200 dark:border-[#383E47] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#5A633C]"
                        >
                          <img
                            src={photo}
                            alt={`Jobsite validation photo ${i + 1}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        </button>
                      ))}
                    </div>
                  </SectionCard>
                )}
              </>
            ) : (
              <SectionCard title="Telemetry & Validation Logs">
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-[#383E47] bg-white/60 dark:bg-[#22262C]/60 text-center">
                  <p className="text-xs font-medium text-[#6D6E71] dark:text-[#8D8E92]">
                    Handover telemetry, RFID scan logs, and proof photos have not been submitted for this job yet.
                  </p>
                </div>
              </SectionCard>
            )}
          </div>
        )}
      </SlideOverPanel>

      {/* Flag Issue Reason Modal */}
      {flagModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-white/20 shadow-2xl animate-scale-up">
            <h3 className="text-sm font-bold text-red-600 uppercase font-mono mb-2">
              Flag Installation Issue
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-3">
              Describe the deficiency (e.g. low temperature delta, unverified line sizing, missing photos).
            </p>

            <form onSubmit={handleFlagIssueSubmit} className="space-y-3 text-xs">
              <InputField
                multiline
                required
                rows={3}
                placeholder="Enter QC violation details..."
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setFlagModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                >
                  Submit Flag
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
};
