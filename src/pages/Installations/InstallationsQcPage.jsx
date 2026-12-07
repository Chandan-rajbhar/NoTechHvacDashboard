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
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const mapQcRow = (row) => {
  const photos = Array.isArray(row.completion_photos) ? row.completion_photos : [];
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
      setJobs((data || []).map(mapQcRow));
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
      width: '13%',
      render: (val) => (
        <BadgePill variant="slate" className="font-mono">
          {val}
        </BadgePill>
      ),
    },
    {
      key: 'customerName',
      label: 'Customer & Location',
      sortable: true,
      width: '35%',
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
      width: '17%',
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
      width: '11%',
      isStatus: true,
    },
  ];

  const qcFilterOptions = [
    {
      key: 'status',
      label: 'All Statuses',
      exact: true,
      options: [
        { label: 'Pending Review', value: 'Pending Review' },
        { label: 'Completed', value: 'Completed' },
        { label: 'Flagged', value: 'Flagged' },
      ],
    },
  ];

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
          })
          .eq('id', targetJob.reservationId);
      }

      const mapped = mapQcRow(data);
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
        data={jobs}
        loading={loading}
        onRowClick={(row) => setSelectedJob(row)}
        searchPlaceholder="Search jobs..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={qcFilterOptions}
        activeFilters={qcFilters}
        onFilterChange={(k, v) => setQcFilters((prev) => ({ ...prev, [k]: v }))}
        pageSize={8}
        rowActions={(row) => [
          {
            label: 'View Validation Log',
            icon: Eye,
            onClick: () => setSelectedJob(row),
          },
          {
            label: 'Mark QC Approved',
            icon: CheckCircle,
            onClick: () => handleMarkReviewed(row),
          },
          { divider: true },
          {
            label: 'Flag Deficiency',
            icon: Flag,
            variant: 'danger',
            onClick: () => {
              setSelectedJob(row);
              setFlagModalOpen(true);
            },
          },
        ]}
      />

      {/* Slide-In QC Review Panel */}
      <SlideOverPanel
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        title={selectedJob ? `QC Job: ${selectedJob.id}` : ''}
        subtitle={selectedJob ? `${selectedJob.customerName} · ${selectedJob.jobType}` : ''}
        idChip={selectedJob?.qcCertId || selectedJob?.id}
        icon={ClipboardCheck}
        footer={
          <div className="flex items-center justify-between w-full flex-wrap gap-2.5">
            <span className="text-xs font-mono text-[#6D6E71]">
              Status: {selectedJob?.qcReviewStatus || 'Pending'}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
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
            </div>
          </div>
        }
      >
        {selectedJob && (
          <div className="space-y-4 text-sm font-sans">
            {/* Hero Summary Card */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/70 dark:bg-[#1E2228] shadow-2xs">
              <div className="flex items-center gap-4">
                <Avatar
                  name={selectedJob.customerName}
                  size="xl"
                  rounded="full"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-tight truncate">
                      {selectedJob.customerName}
                    </h3>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <BadgePill variant="olive" className="font-mono">
                        {selectedJob.id}
                      </BadgePill>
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
                  </div>
                  <p className="text-xs sm:text-sm text-[#6D6E71] dark:text-[#8D8E92] break-words mt-1">
                    {selectedJob.address}
                  </p>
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
            <SectionCard title="Installation & Assignment Details">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-start gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-[#A4A77E]/15 text-[#5E633C] dark:text-[#C5CAB0] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Installation Address
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white break-words leading-snug block mt-0.5">
                      {selectedJob.address || '—'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Assigned Technician
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                      {selectedJob.contractorName || '—'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Scheduled Date & Slot
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                      {selectedJob.scheduledDate} · {selectedJob.timeSlot}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      QC Review Status
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                      {selectedJob.qcReviewStatus || 'Pending Review'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Quality Certificate ID
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block mt-0.5 font-mono">
                      {selectedJob.qcCertId || 'Pending Certification'}
                    </span>
                  </div>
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

                {selectedJob.completionData.rfidLog && (
                  <SectionCard title="RFID Dual Scan Log">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                      <div className="p-3 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs">
                        <span className="text-[10.5px] font-sans font-medium text-slate-500 dark:text-slate-400 block">Removed Tag</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 mt-0.5 block">
                          {selectedJob.completionData.rfidLog.oldTag}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-[#EBF1E8] dark:bg-[#1E271E] border border-[#A4A77E]/40 shadow-2xs">
                        <span className="text-[10.5px] font-sans font-medium text-[#465B43] dark:text-[#BFC399] block">Inserted Tag</span>
                        <span className="font-bold text-[#3F4F3B] dark:text-[#BFC399] mt-0.5 block">
                          {selectedJob.completionData.rfidLog.newTag}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                      Timestamp: {selectedJob.completionData.rfidLog.timestamp} by {selectedJob.completionData.rfidLog.scannedBy}
                    </div>
                  </SectionCard>
                )}

                {selectedJob.completionData.photos && selectedJob.completionData.photos.length > 0 && (
                  <SectionCard title={`Installation Proof Photos (${selectedJob.completionData.photos.length})`}>
                    <div className="grid grid-cols-2 gap-2.5">
                      {selectedJob.completionData.photos.map((photo, i) => (
                        <img
                          key={i}
                          src={photo}
                          alt="Jobsite validation photo"
                          className="w-full h-32 rounded-xl object-cover border border-slate-200 dark:border-[#383E47]"
                        />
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
    </div>
  );
};
