import React from 'react';
import { FileText, CheckCircle2, Eye } from 'lucide-react';
import { ToggleSwitch } from './ToggleSwitch';

/**
 * DocumentVerifyRow
 * Clean divided list row used in Contractor Approvals slide-in panel.
 */
export const DocumentVerifyRow = ({
  doc,
  onToggleVerify,
  onViewDoc,
  disabled = false,
}) => {
  const isFileDoc = ['epa', 'state_license', 'coi'].includes(doc.id);
  const isReadyToVerify = isFileDoc
    ? Boolean(doc.storagePath || doc.fileUrl)
    : Boolean(doc.file && !/pending/i.test(doc.file) && doc.file !== '—');
  const toggleDisabled = disabled || (!doc.verified && !isReadyToVerify);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/70 dark:hover:bg-[#272C33]/60 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
            doc.verified
              ? 'bg-[#EBF1E8] text-[#465B43] dark:bg-[#1E271E] dark:text-[#BFC399]'
              : 'bg-slate-100 text-slate-500 dark:bg-[#2B3037] dark:text-slate-400'
          }`}
        >
          <FileText className="w-4 h-4" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {doc.name}
            </span>
            {doc.verified && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            )}
          </div>
          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate mt-0.5 font-sans">
            {doc.file}
          </p>
          {doc.notes && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded border border-amber-200/50">
              {doc.notes}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0 ml-3">
        {onViewDoc && (doc.storagePath || doc.fileUrl) && (
          <button
            type="button"
            onClick={() => onViewDoc(doc)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2B3037] transition-colors cursor-pointer"
            title="Preview Document"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        )}

        <ToggleSwitch
          size="sm"
          checked={Boolean(doc.verified)}
          disabled={toggleDisabled}
          onChange={() => onToggleVerify && onToggleVerify(doc.id)}
          ariaLabel={`Toggle verification for ${doc.name}`}
        />
      </div>
    </div>
  );
};
