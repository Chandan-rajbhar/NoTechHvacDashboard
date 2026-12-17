import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
import { ContractorApplicationDetailsSheet } from './ContractorApplicationDetailsSheet';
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
  if (!app.videoCompleted) {
    blockers.push('Contractor must complete the Training Video');
  }
  const score = Number(app.questionnaireScore) || 0;
  const maxScore = Number(app.maxScore) || 10;
  if (!app.assessmentTaken) {
    blockers.push('Contractor must complete the Installation Assessment');
  } else if (!app.assessmentPassed) {
    blockers.push(`Installation Assessment (${score}/${maxScore}) must be passed before approving`);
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

const isDocumentReadyForVerification = (doc) => {
  if (!doc) return false;
  if (['epa', 'state_license', 'coi'].includes(doc.id)) {
    return Boolean(doc.storagePath || doc.fileUrl);
  }
  return Boolean(doc.file && !/pending/i.test(doc.file) && doc.file !== '—');
};

const mapContractorToApproval = (row, assessmentResult = null) => {
  const defaults = buildDefaultDocuments(row);
  const uploaded = Array.isArray(row.documents) ? row.documents : [];
  const isApprovedRow = row.approval_status === 'Approved';
  const docs = defaults.map((def) => {
    const match = uploaded.find((u) => u && u.id === def.id);
    const merged = match
      ? {
          ...def,
          ...match,
          verified: Boolean(match.verified || def.verified || isApprovedRow),
        }
      : {
          ...def,
          verified: Boolean(def.verified || isApprovedRow),
        };
    return isDocumentReadyForVerification(merged)
      ? merged
      : { ...merged, verified: false };
  });
  const rowScore = Number(row.questionnaire_score) || 0;
  const hasResultRow = Boolean(
    assessmentResult &&
      assessmentResult.completed_at &&
      assessmentResult.completed_at !== 'In Progress'
  );
  const effectiveScore = hasResultRow ? Number(assessmentResult.score ?? 0) : rowScore;
  const maxScore = Number(assessmentResult?.max_score) || 10;
  const assessmentTaken = hasResultRow || rowScore > 0;
  const assessmentPassed = hasResultRow
    ? Boolean(assessmentResult.passed)
    : rowScore >= 8;
  const videoCompleted = Boolean(assessmentResult?.video_completed || assessmentTaken);

  return {
    id: row.id,
    displayId: row.external_ref || `CNT-${String(row.id).slice(0, 6).toUpperCase()}`,
    contractorName: row.contact_name || row.company_name || 'Contractor',
    company: row.company_name || 'Independent Contractor',
    region: row.region || 'Unassigned Territory',
    email: row.email || '—',
    phone: row.phone || '—',
    submittedDate: row.created_at ? String(row.created_at).split('T')[0] : '—',
    questionnaireScore: effectiveScore,
    maxScore,
    videoCompleted,
    assessmentTaken,
    assessmentPassed,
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
  const [rejectTargetApp, setRejectTargetApp] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [isApprovingId, setIsApprovingId] = useState(null);

  const fetchApprovals = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setApprovals([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [{ data, error }, { data: resultsData }] = await Promise.all([
        supabase
          .from('contractors')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('contractor_assessment_results')
          .select('*')
          .order('updated_at', { ascending: false }),
      ]);
      if (error) throw error;
      const resultsList = Array.isArray(resultsData) ? resultsData : [];
      setApprovals(
        (data || []).map((row) => {
          const matchedResult = resultsList.find(
            (r) =>
              r.contractor_id === row.id ||
              (r.contractor_name &&
                row.contact_name &&
                r.contractor_name.trim().toLowerCase() === row.contact_name.trim().toLowerCase())
          );
          return mapContractorToApproval(row, matchedResult || null);
        })
      );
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
    if (!selectedApp || !supabase || isApprovingId === selectedApp.id || isRejecting) return;
    if (selectedApp.status === 'Approved') {
      addToast('Approved contractor documents cannot be modified', 'info');
      return;
    }

    const targetDoc = selectedApp.documents.find((d) => d.id === docId);
    if (!targetDoc) return;
    if (!targetDoc.verified && !isDocumentReadyForVerification(targetDoc)) {
      addToast('Document must be uploaded before it can be verified', 'error');
      return;
    }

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
    if (!target || !supabase || isApprovingId) return;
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
    setIsApprovingId(target.id);
    try {
      const todayIsoDate = new Date().toISOString().split('T')[0];
      const verifiedDocs = (Array.isArray(target.documents) ? target.documents : []).map((doc) => ({
        ...doc,
        verified: true,
        verifiedAt: doc.verifiedAt || todayIsoDate,
      }));
      const { data, error } = await supabase
        .from('contractors')
        .update({
          approval_status: 'Approved',
          epa_certified: true,
          coi_verified: true,
          documents: verifiedDocs,
          rejection_reason: null,
        })
        .eq('id', target.id)
        .select()
        .single();
      if (error) throw error;

      const baseMapped = mapContractorToApproval(data);
      const mapped = {
        ...baseMapped,
        questionnaireScore: target.questionnaireScore ?? baseMapped.questionnaireScore,
        maxScore: target.maxScore ?? baseMapped.maxScore,
        videoCompleted: target.videoCompleted ?? baseMapped.videoCompleted,
        assessmentTaken: target.assessmentTaken ?? baseMapped.assessmentTaken,
        assessmentPassed: target.assessmentPassed ?? baseMapped.assessmentPassed,
      };
      setApprovals((prev) => prev.map((a) => (a.id === mapped.id ? mapped : a)));
      if (selectedApp?.id === mapped.id) setSelectedApp(mapped);
      addToast(`Contractor ${mapped.contractorName} approved by Contractor Authorization Team`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to approve contractor', 'error');
    } finally {
      setIsApprovingId(null);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    const target = rejectTargetApp || selectedApp;
    if (!rejectReason.trim() || !target || !supabase || isRejecting) return;
    if (target.status === 'Approved' || target.status === 'Rejected') {
      addToast(
        target.status === 'Approved'
          ? 'Approved contractors cannot be rejected here. Manage status in Contractor Management.'
          : `${target.contractorName} is already rejected.`,
        'info'
      );
      setRejectModalOpen(false);
      setRejectTargetApp(null);
      return;
    }
    const reasonText = `Rejected by Contractor Authorization Team: ${rejectReason.trim()}`;
    setIsRejecting(true);
    try {
      const { data, error } = await supabase
        .from('contractors')
        .update({
          approval_status: 'Rejected',
          rejection_reason: reasonText,
        })
        .eq('id', target.id)
        .select()
        .single();
      if (error) throw error;

      const baseMapped = mapContractorToApproval(data);
      const mapped = {
        ...baseMapped,
        questionnaireScore: target.questionnaireScore ?? baseMapped.questionnaireScore,
        maxScore: target.maxScore ?? baseMapped.maxScore,
        videoCompleted: target.videoCompleted ?? baseMapped.videoCompleted,
        assessmentTaken: target.assessmentTaken ?? baseMapped.assessmentTaken,
        assessmentPassed: target.assessmentPassed ?? baseMapped.assessmentPassed,
      };
      setApprovals((prev) => prev.map((a) => (a.id === mapped.id ? mapped : a)));
      if (selectedApp?.id === mapped.id) {
        setSelectedApp(mapped);
      }
      setRejectModalOpen(false);
      setRejectTargetApp(null);
      setRejectReason('');
      addToast('Application rejected with audit trail feedback', 'error');
    } catch (err) {
      addToast(err?.message || 'Failed to reject application', 'error');
    } finally {
      setIsRejecting(false);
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
        pageSize={10}
        rowActions={(row) => [
          {
            label: 'View Details',
            icon: Eye,
            onClick: () => setSelectedApp(row),
          },
          {
            label: 'Approve',
            icon: Check,
            disabled: row.status === 'Approved' || getApprovalBlockers(row).length > 0,
            onClick: () => handleApprove(row),
          },
          { divider: true },
          {
            label: 'Reject',
            icon: X,
            variant: 'danger',
            disabled: row.status === 'Approved' || row.status === 'Rejected',
            onClick: () => {
              setRejectTargetApp(row);
              setRejectReason('');
              setRejectModalOpen(true);
            },
          },
        ]}
      />

      {/* Dedicated Contractor Application Details Sheet */}
      <ContractorApplicationDetailsSheet
        selectedApp={selectedApp}
        onClose={() => setSelectedApp(null)}
        blockers={selectedApp ? getApprovalBlockers(selectedApp) : []}
        isApproving={Boolean(selectedApp && isApprovingId === selectedApp.id)}
        onApprove={handleApprove}
        onOpenReject={() => {
          setRejectTargetApp(selectedApp);
          setRejectReason('');
          setRejectModalOpen(true);
        }}
        onToggleDocVerify={handleToggleDocVerify}
        onViewDoc={(d) => setPreviewDoc(d)}
      />

      {/* Reusable Document Preview Modal */}
      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {/* Reject with Reason Modal */}
      {rejectModalOpen && (() => {
        const modalTarget = rejectTargetApp || selectedApp;
        const closeRejectModal = () => {
          if (isRejecting) return;
          setRejectModalOpen(false);
          setRejectTargetApp(null);
          setRejectReason('');
        };
        return createPortal(
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#1E2228] border border-slate-200 dark:border-[#383E47] shadow-2xl overflow-hidden animate-fade-in font-sans"
            >
              {/* Modal Header */}
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/90 dark:bg-[#1E2227]/90 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#B4443C]/10 text-[#B4443C] dark:text-[#E89994] border border-[#B4443C]/20 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      Reject Contractor Application
                    </h3>
                    {modalTarget && (
                      <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                        {modalTarget.contractorName} · {modalTarget.displayId}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isRejecting}
                  onClick={closeRejectModal}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2B3037] transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleRejectSubmit} className="flex-1 min-h-0 flex flex-col">
                <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
                  <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] leading-relaxed">
                    State the specific compliance deficiency per Contractor Authorization Team rules.
                  </p>

                  {/* Quick Reason Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                      Quick Select Reason
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Missing COI endorsement', text: 'Missing COI certificate holder endorsement' },
                        { label: 'Expired State License', text: 'Invalid or expired State Contractor License' },
                        { label: 'Missing EPA 608 cert', text: 'Missing EPA 608 certification document' },
                        { label: 'Low assessment score', text: 'Assessment score below passing threshold' },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setRejectReason(preset.text)}
                          className={`px-3 py-1 rounded-full border text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            rejectReason === preset.text
                              ? 'bg-[#B4443C]/10 border-[#B4443C]/30 text-[#B4443C] dark:text-[#E89994]'
                              : 'bg-slate-50 dark:bg-[#22262C] border-slate-200 dark:border-[#383E47] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#2B3037]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block">
                      Rejection Rationale <span className="text-[#B4443C]">*</span>
                    </label>
                    <InputField
                      multiline
                      required
                      rows={3}
                      placeholder="Enter formal rejection rationale..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    />
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="px-5 py-3.5 bg-[#F8FAF6]/90 dark:bg-[#1E2227]/90 border-t border-slate-200 dark:border-[#383E47] flex items-center justify-end gap-2">
                  <Button variant="secondary" disabled={isRejecting} onClick={closeRejectModal}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="danger" loading={isRejecting} disabled={!rejectReason.trim()}>
                    {isRejecting ? 'Rejecting...' : 'Confirm Rejection'}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
};
