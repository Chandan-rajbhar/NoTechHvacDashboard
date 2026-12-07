import React, { useState } from 'react';
import { Upload, FileText, Trash2, Eye, CheckCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { LoadingSpinner } from './LoadingSpinner';

const BUCKET_NAME = 'contractor-documents';
const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

const sanitizePathSegment = (val, fallback = 'unassigned') => {
  const cleaned = String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
};

/**
 * Reusable compliance document uploader backed by Supabase Storage.
 * Stores files cleanly under:
 *   contractor-documents/contractors/<contractorFolder>/<docFolder>/<timestamp>-<filename>
 */
export const DocumentUploadField = ({
  label,
  docId,
  docType,
  docFolder,
  contractorFolder,
  value,
  onChange,
  onError,
}) => {
  const [uploading, setUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isAllowed =
      ALLOWED_TYPES.includes(file.type) ||
      /\.(pdf|png|jpe?g|webp)$/i.test(file.name);
    if (!isAllowed) {
      onError?.('Please upload a PDF, PNG, JPG, or WebP file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError?.('File must be smaller than 10 MB.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      onError?.('Supabase is not configured for file uploads.');
      return;
    }

    setUploading(true);
    try {
      const safeFolder = sanitizePathSegment(contractorFolder, 'draft');
      const safeDocFolder = sanitizePathSegment(docFolder || docId, 'document');
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
      const storagePath = `contractors/${safeFolder}/${safeDocFolder}/${Date.now()}-${safeFileName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, file, {
          upsert: true,
          contentType: file.type || undefined,
        });

      if (uploadError) throw uploadError;

      const { data: pubData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(storagePath);

      onChange?.({
        id: docId,
        name: label,
        type: docType,
        file: file.name,
        storagePath,
        bucket: BUCKET_NAME,
        fileUrl: pubData?.publicUrl || '',
        mimeType: file.type || '',
        uploadedAt: new Date().toISOString(),
        verified: false,
      });
    } catch (err) {
      onError?.(err?.message || 'Failed to upload document to storage.');
    } finally {
      setUploading(false);
    }
  };

  const hasFile = Boolean(value?.storagePath || value?.fileUrl || (value?.file && !value.file.startsWith('Pending')));

  return (
    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-[#A4A77E]/15 text-[#5A633C] dark:text-[#C5CAB0] flex items-center justify-center flex-shrink-0 mt-0.5">
          <FileText className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {label}
            </span>
            {value?.verified && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="w-3 h-3" />
                Verified
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate mt-0.5">
            {hasFile ? value.file : 'PDF, PNG, JPG or WebP (max 10 MB)'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        {(value?.storagePath || value?.fileUrl) && (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2B3037] transition-colors cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>View</span>
          </button>
        )}

        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#2B3037] hover:bg-slate-200/80 dark:hover:bg-[#343A43] text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors">
          {uploading ? (
            <LoadingSpinner size="sm" className="w-3.5 h-3.5" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{uploading ? 'Uploading...' : hasFile ? 'Replace' : 'Upload'}</span>
          <input
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={handleFileSelect}
            className="hidden"
          />
        </label>

        {hasFile && (
          <button
            type="button"
            onClick={() => onChange?.(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            title="Remove document"
            aria-label={`Remove ${label}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <DocumentPreviewModal
        doc={previewOpen ? value : null}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
};
