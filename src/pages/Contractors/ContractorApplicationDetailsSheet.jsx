import React from 'react';
import {
  UserCheck,
  Check,
  X,
  Phone,
  Mail,
  MapPin,
  CheckCircle,
  Clock,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { Avatar } from '../../components/common/Avatar';
import { StatusPill } from '../../components/common/StatusPill';
import { BadgePill } from '../../components/common/BadgePill';
import { Button } from '../../components/common/Button';
import { SectionCard } from '../../components/common/SectionCard';
import { DocumentVerifyRow } from '../../components/common/DocumentVerifyRow';

export const ContractorApplicationDetailsSheet = ({
  selectedApp,
  onClose,
  blockers = [],
  isApproving = false,
  onApprove,
  onOpenReject,
  onToggleDocVerify,
  onViewDoc,
}) => {
  const isApproved = selectedApp?.status === 'Approved';
  const isRejected = selectedApp?.status === 'Rejected';

  return (
    <SlideOverPanel
      isOpen={Boolean(selectedApp)}
      onClose={() => {
        if (!isApproving) onClose?.();
      }}
      title="Contractor Application Details"
      subtitle={
        selectedApp
          ? `${selectedApp.displayId || ''} · Submitted: ${selectedApp.submittedDate}`
          : ''
      }
      icon={UserCheck}
      footer={
        selectedApp && (
          <div className="flex items-center justify-between w-full gap-2">
            <Button
              variant="secondary"
              disabled={isApproving}
              onClick={onClose}
            >
              Close
            </Button>
            {!isApproved && (
              <div className="flex items-center gap-2">
                {!isRejected && (
                  <Button
                    variant="danger"
                    icon={X}
                    disabled={isApproving}
                    onClick={onOpenReject}
                  >
                    Reject
                  </Button>
                )}
                <Button
                  variant="primary"
                  icon={Check}
                  disabled={isApproving || blockers.length > 0}
                  onClick={() => onApprove?.(selectedApp)}
                  title={
                    isApproving
                      ? 'Approving contractor...'
                      : blockers.length > 0
                        ? blockers[0]
                        : 'Approve'
                  }
                >
                  {isApproving ? 'Approving...' : 'Approve'}
                </Button>
              </div>
            )}
          </div>
        )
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

          {/* Pending Approval Requirements Banner */}
          {!isApproved && blockers.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Required Before Approval ({blockers.length})</span>
              </div>
              <ul className="text-[11px] text-amber-700 dark:text-amber-300/90 space-y-0.5 pl-5 list-disc">
                {blockers.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Assessment & Onboarding */}
          <SectionCard title="Assessment & Onboarding">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 flex items-center gap-3 shadow-2xs">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    selectedApp.videoCompleted
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                  }`}
                >
                  {selectedApp.videoCompleted ? (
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
                    {selectedApp.videoCompleted ? 'Completed' : 'Pending'}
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
                      {selectedApp.assessmentTaken
                        ? `${selectedApp.questionnaireScore} / ${selectedApp.maxScore || 10}`
                        : 'Not Taken'}
                    </span>
                    {selectedApp.assessmentTaken && (
                      <BadgePill variant={selectedApp.assessmentPassed ? 'emerald' : 'amber'}>
                        {selectedApp.assessmentPassed ? 'Passed' : 'Failed'}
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
                {(selectedApp.documents || []).filter((d) => d.verified).length} /{' '}
                {(selectedApp.documents || []).length} Verified
              </BadgePill>
            }
          >
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] divide-y divide-slate-100 dark:divide-[#2B3037] overflow-hidden shadow-2xs">
              {(selectedApp.documents || []).map((doc) => (
                <DocumentVerifyRow
                  key={doc.id}
                  doc={doc}
                  disabled={isApproving || isApproved}
                  onToggleVerify={onToggleDocVerify}
                  onViewDoc={onViewDoc}
                />
              ))}
            </div>
          </SectionCard>
        </div>
      )}
    </SlideOverPanel>
  );
};
