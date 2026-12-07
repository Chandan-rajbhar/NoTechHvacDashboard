import React, { useState, useEffect, useCallback } from 'react';
import {
  UserCheck,
  FileText,
  CheckCircle,
  Eye,
  Check,
  X,
  ShieldCheck,
  Clock,
  Phone,
  Mail,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { DocumentVerifyRow } from '../../components/common/DocumentVerifyRow';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { BadgePill } from '../../components/common/BadgePill';
import { SectionCard } from '../../components/common/SectionCard';
import { InputField } from '../../components/common/InputField';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const getApprovalBlockers = (app) => {
  if (!app) return [];
  const blockers = [];
  const docs = Array.isArray(app.documents) ? app.documents : [];
  const unverifiedCount = docs.filter((d) => !d.verified).length;
  if (unverifiedCount > 0) {
    blockers.push(`Verify all ${docs.length || 5} mandatory documents (${unverifiedCount} remaining)`);
  }
  const score = Number(app.questionnaireScore) || 0;
  if (score > 0 && score < 8) {
    blockers.push(`Installation Assessment score (${score}/10) must be at least 8/10`);
  }
  if (!app.region || app.region === 'Unassigned Territory') {
    blockers.push('Assign a Service Region / Hub before approving');
  }
  if (!app.email || app.email === '—' || !app.phone || app.phone === '—') {
    blockers.push('Complete contractor email and phone number');
  }
  return blockers;
};

const buildDefaultDocuments = (row) => [
  {
    id: 'epa',
    name: 'EPA 608 Certification',
    type: 'Regulatory License',
    file: row.epa_license || 'Pending upload',
    verified: Boolean(row.epa_certified),
  },
  {
    id: 'state_license',
    name: 'State Contractor License',
    type: 'State Licensing',
    file: row.state_license || 'Pending upload',
    verified: false,
  },
  {
    id: 'coi',
    name: 'Certificate of Insurance (No-Tech HVAC Listed)',
    type: 'Liability & Coverage',
    file: row.insurance_carrier || 'Pending upload',
    verified: Boolean(row.coi_verified),
  },
  {
    id: 'business_address',
    name: 'Business Address Verification',
    type: 'Business Location',
    file: row.business_address || 'Pending verification',
    verified: false,
  },
  {
    id: 'shipping_address',
    name: 'Shipping Depot Address',
    type: 'Equipment Delivery',
    file: row.shipping_address || 'Pending verification',
    verified: false,
  },
];

const mapContractorToApproval = (row) => {
  const defaults = buildDefaultDocuments(row);
  const uploaded = Array.isArray(row.documents) ? row.documents : [];
  const docs = defaults.map((def) => {
    const match = uploaded.find((u) => u && u.id === def.id);
    return match ? { ...def, ...match } : def;
  });
  return {
    id: row.id,
    displayId: row.external_ref || `CNT-${String(row.id).slice(0, 6).toUpperCase()}`,
    contractorName: row.contact_name || row.company_name || 'Contractor',
    company: row.company_name || 'Independent Contractor',
    region: row.region || 'Unassigned Territory',
    email: row.email || '—',
    phone: row.phone || '—',
    submittedDate: row.created_at ? String(row.created_at).split('T')[0] : '—',
    questionnaireScore: Number(row.questionnaire_score) || 0,
    status: row.approval_status || 'Pending',
    statusNotes:
      row.rejection_reason ||
      (row.approval_status === 'Approved'
        ? 'Approved by No-Tech HVAC Contractor Authorization Team'
        : 'Awaiting compliance & document verification'),
    documents: docs,
    allVerified: docs.every((d) => d.verified),
  };
};

export const ContractorApprovalsPage = () => {
  const { addToast } = useApp();
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState(null);
  const [activeFilters, setActiveFilters] = useState({
    status: 'all',
  });

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  const fetchApprovals = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setApprovals([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('contractors')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setApprovals((data || []).map(mapContractorToApproval));
    } catch (err) {
      addToast(err?.message || 'Failed to load contractor approvals', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const columns = [
    {
      key: 'displayId',
      label: 'App ID',
      sortable: true,
      width: '13%',
      render: (val) => (
        <BadgePill variant="slate" className="font-sans tabular-nums">
          {val}
        </BadgePill>
      ),
    },
    {
      key: 'contractorName',
      label: 'Applicant & Company',
      sortable: true,
      width: '26%',
      render: (val, row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={val} size="sm" />
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white text-xs truncate">
              {val}
            </div>
            <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
              {row.company}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'region',
      label: 'Territory',
      sortable: true,
      width: '19%',
      render: (val) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 truncate block font-medium">
          {val}
        </span>
      ),
    },
    {
      key: 'submittedDate',
      label: 'Submitted',
      sortable: true,
      width: '12%',
      hideBelowXl: true,
      render: (val) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          {val}
        </span>
      ),
    },
    {
      key: 'questionnaireScore',
      label: 'Assessment',
      sortable: true,
      width: '14%',
      render: (val) => {
        if (!val) {
          return <BadgePill variant="slate">Not Taken</BadgePill>;
        }
        return (
          <BadgePill variant={val >= 8 ? 'emerald' : 'amber'}>
            {val}/10 {val >= 8 ? 'Passed' : 'Failed'}
          </BadgePill>
        );
      },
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
      key: 'status',
      label: 'All Queue Statuses',
      options: [
        { label: 'Pending', value: 'Pending' },
        { label: 'Approved', value: 'Approved' },
        { label: 'Rejected', value: 'Rejected' },
        { label: 'Suspended', value: 'Suspended' },
      ]
    }
  ];

  const handleToggleDocVerify = async (docId) => {
    if (!selectedApp || !supabase) return;

    const updatedDocs = selectedApp.documents.map((d) => {
      if (d.id === docId) {
        return {
          ...d,
          verified: !d.verified,
          verifiedAt: !d.verified ? new Date().toISOString().split('T')[0] : null,
        };
      }
      return d;
    });

    const epaVerified = Boolean(updatedDocs.find((d) => d.id === 'epa')?.verified);
    const coiVerified = Boolean(updatedDocs.find((d) => d.id === 'coi')?.verified);

    try {
      const { error } = await supabase
        .from('contractors')
        .update({
          documents: updatedDocs,
          epa_certified: epaVerified,
          coi_verified: coiVerified,
        })
        .eq('id', selectedApp.id);
      if (error) throw error;

      const updatedApp = {
        ...selectedApp,
        documents: updatedDocs,
        allVerified: updatedDocs.every((d) => d.verified),
      };
      setSelectedApp(updatedApp);
      setApprovals((prev) => prev.map((a) => (a.id === selectedApp.id ? updatedApp : a)));
      addToast('Document verification status updated', 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to update document status', 'error');
    }
  };

  const handleApprove = async (target = selectedApp) => {
    if (!target || !supabase) return;
    if (target.status === 'Approved') {
      addToast(`${target.contractorName} is already approved`, 'info');
      return;
    }
    const blockers = getApprovalBlockers(target);
    if (blockers.length > 0) {
      addToast(`Cannot approve: ${blockers[0]}`, 'error');
      setSelectedApp(target);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('contractors')
        .update({
          approval_status: 'Approved',
          epa_certified: true,
          coi_verified: true,
          rejection_reason: null,
        })
        .eq('id', target.id)
        .select()
        .single();
      if (error) throw error;

      const mapped = mapContractorToApproval(data);
      setApprovals((prev) => prev.map((a) => (a.id === mapped.id ? mapped : a)));
      if (selectedApp?.id === mapped.id) setSelectedApp(mapped);
      addToast(`Contractor ${mapped.contractorName} approved by Contractor Authorization Team`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to approve contractor', 'error');
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectReason.trim() || !selectedApp || !supabase) return;
    const reasonText = `Rejected by Contractor Authorization Team: ${rejectReason.trim()}`;
    try {
      const { data, error } = await supabase
        .from('contractors')
        .update({
          approval_status: 'Rejected',
          rejection_reason: reasonText,
        })
        .eq('id', selectedApp.id)
        .select()
        .single();
      if (error) throw error;

      const mapped = mapContractorToApproval(data);
      setApprovals((prev) => prev.map((a) => (a.id === mapped.id ? mapped : a)));
      setSelectedApp(mapped);
      setRejectModalOpen(false);
      setRejectReason('');
      addToast('Application rejected with audit trail feedback', 'error');
    } catch (err) {
      addToast(err?.message || 'Failed to reject application', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={UserCheck}
        title="Contractor Approvals"
        subtitle="Review licensing credentials and verify installer compliance documentation."
      />

      {/* Approvals Data Table (Full Width) */}
      <DataTable
        compact
        columns={columns}
        data={approvals}
        loading={loading}
        onRowClick={(row) => setSelectedApp(row)}
        searchPlaceholder="Search applications..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={filterOptions}
        activeFilters={activeFilters}
        onFilterChange={(k, v) => setActiveFilters(prev => ({ ...prev, [k]: v }))}
        pageSize={8}
        rowActions={(row) => [
          {
            label: 'View Details',
            icon: Eye,
            onClick: () => setSelectedApp(row),
          },
          {
            label: 'Approve',
            icon: Check,
            disabled: row.status === 'Approved',
            onClick: () => handleApprove(row),
          },
          { divider: true },
          {
            label: 'Reject',
            icon: X,
            variant: 'danger',
            onClick: () => {
              setSelectedApp(row);
              setRejectModalOpen(true);
            },
          },
        ]}
      />

      {/* Slide-In Verification Panel */}
      <SlideOverPanel
        isOpen={!!selectedApp}
        onClose={() => setSelectedApp(null)}
        title="Contractor Application Details"
        subtitle={selectedApp ? `Submitted: ${selectedApp.submittedDate}` : ''}
        icon={UserCheck}
        footer={
          selectedApp && (() => {
            const blockers = getApprovalBlockers(selectedApp);
            const isApproved = selectedApp.status === 'Approved';
            return (
              <div className="flex items-center justify-between w-full gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setSelectedApp(null)}
                >
                  Close
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="danger"
                    icon={X}
                    onClick={() => setRejectModalOpen(true)}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="primary"
                    icon={Check}
                    disabled={isApproved || blockers.length > 0}
                    onClick={() => handleApprove(selectedApp)}
                    title={
                      isApproved
                        ? 'Already approved'
                        : blockers.length > 0
                          ? blockers[0]
                          : 'Approve'
                    }
                  >
                    {isApproved ? 'Approved' : 'Approve'}
                  </Button>
                </div>
              </div>
            );
          })()
        }
      >
        {selectedApp && (
          <div className="space-y-4 text-sm font-sans">
            {/* Hero Summary Card */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/70 dark:bg-[#1E2228] shadow-2xs">
              <div className="flex items-center gap-3.5">
                <Avatar name={selectedApp.contractorName} size="lg" rounded="full" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight truncate">
                      {selectedApp.contractorName}
                    </h3>
                    <StatusPill status={selectedApp.status} size="xs" />
                  </div>
                  <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] truncate mt-0.5">
                    {selectedApp.company} · {selectedApp.statusNotes}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 pt-2.5 border-t border-slate-200/70 dark:border-[#30363F] text-xs text-slate-700 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0" />
                  <span>{selectedApp.phone}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Mail className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0" />
                  <span className="truncate">{selectedApp.email}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0" />
                  <span className="truncate">{selectedApp.region}</span>
                </span>
              </div>
            </div>

            {/* Assessment & Onboarding */}
            <SectionCard title="Assessment & Onboarding">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 flex items-center gap-3 shadow-2xs">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${selectedApp.questionnaireScore > 0
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                      }`}
                  >
                    {selectedApp.questionnaireScore > 0 ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Training Video
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block mt-0.5">
                      {selectedApp.questionnaireScore > 0 ? 'Completed' : 'Pending'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 flex items-center gap-3 shadow-2xs">
                  <div className="w-9 h-9 rounded-lg bg-[#A4A77E]/15 text-[#5E633C] dark:text-[#C5CAB0] flex items-center justify-center flex-shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Installation Assessment
                    </span>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        {selectedApp.questionnaireScore
                          ? `${selectedApp.questionnaireScore} / 10`
                          : 'Not Taken'}
                      </span>
                      {selectedApp.questionnaireScore > 0 && (
                        <BadgePill variant={selectedApp.questionnaireScore >= 8 ? 'emerald' : 'amber'}>
                          {selectedApp.questionnaireScore >= 8 ? 'Passed' : 'Failed'}
                        </BadgePill>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </SectionCard>

            {/* 5 Mandatory Regulatory Documents */}
            <SectionCard
              title="Mandatory Regulatory Documents"
              action={
                <BadgePill variant={selectedApp.allVerified ? 'emerald' : 'amber'}>
                  {(selectedApp.documents || []).filter((d) => d.verified).length} / {(selectedApp.documents || []).length} Verified
                </BadgePill>
              }
            >
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] divide-y divide-slate-100 dark:divide-[#2B3037] overflow-hidden shadow-2xs">
                {(selectedApp.documents || []).map((doc) => (
                  <DocumentVerifyRow
                    key={doc.id}
                    doc={doc}
                    onToggleVerify={handleToggleDocVerify}
                    onViewDoc={(d) => setPreviewDoc(d)}
                  />
                ))}
              </div>
            </SectionCard>
          </div>
        )}
      </SlideOverPanel>

      {/* Reusable Document Preview Modal */}
      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {/* Reject with Reason Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-white/20 shadow-2xl animate-scale-up">
            <h3 className="text-sm font-bold text-red-600 dark:text-red-400 uppercase font-sans tracking-wide mb-2">
              Reject Contractor Application
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-3">
              State the specific compliance deficiency per Contractor Authorization Team rules (e.g. missing COI endorsement or incorrect line sizing score).
            </p>

            <form onSubmit={handleRejectSubmit} className="space-y-3 text-xs">
              <InputField
                multiline
                required
                rows={3}
                placeholder="Enter formal rejection rationale..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setRejectModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger">
                  Confirm Rejection
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
