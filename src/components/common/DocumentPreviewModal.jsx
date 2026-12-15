import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  X,
  ExternalLink,
  Download,
  ShieldCheck,
  File,
} from 'lucide-react';
import { Button } from './Button';
import { LoadingSpinner } from './LoadingSpinner';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const getFileExtension = (fileName = '', mimeType = '') => {
  const fromName = String(fileName).split('?')[0].split('.').pop()?.toLowerCase();
  if (fromName && fromName !== String(fileName).toLowerCase()) return fromName;
  if (mimeType.includes('/')) return mimeType.split('/').pop().toLowerCase();
  return '';
};

const classifyFile = (fileName = '', mimeType = '') => {
  const mime = String(mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName, mime);

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'ogg'].includes(ext)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'aac'].includes(ext)) {
    return 'audio';
  }
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    ['txt', 'csv', 'json', 'md', 'log', 'xml'].includes(ext)
  ) {
    return 'text';
  }
  return 'other';
};

/**
 * Reusable popup modal for previewing any uploaded document/file type
 * using the browser's built-in PDF viewer and native media/image elements.
 */
export const DocumentPreviewModal = ({ doc, onClose }) => {
  const [resolvedUrl, setResolvedUrl] = useState('');
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [textContent, setTextContent] = useState('');
  const [loadingText, setLoadingText] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!resolvedUrl || downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(resolvedUrl);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = doc?.file || 'document';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      if (doc?.storagePath && isSupabaseConfigured && supabase) {
        const { data } = await supabase.storage
          .from(doc.bucket || 'contractor-documents')
          .createSignedUrl(doc.storagePath, 60, { download: doc.file || true });
        if (data?.signedUrl) {
          window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      }
      window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (!doc) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  useEffect(() => {
    let cancelled = false;
    if (!doc) {
      setResolvedUrl('');
      setTextContent('');
      return undefined;
    }

    const resolve = async () => {
      setLoadingUrl(true);
      try {
        if (doc.storagePath && isSupabaseConfigured && supabase) {
          const { data, error } = await supabase.storage
            .from(doc.bucket || 'contractor-documents')
            .createSignedUrl(doc.storagePath, 300);
          if (!cancelled && !error && data?.signedUrl) {
            setResolvedUrl(data.signedUrl);
            return;
          }
        }
        if (!cancelled) {
          setResolvedUrl(doc.fileUrl || '');
        }
      } finally {
        if (!cancelled) setLoadingUrl(false);
      }
    };

    resolve();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  const kind = doc ? classifyFile(doc.file, doc.mimeType) : 'other';

  useEffect(() => {
    let cancelled = false;
    if (!resolvedUrl || kind !== 'text') {
      setTextContent('');
      return undefined;
    }

    setLoadingText(true);
    fetch(resolvedUrl)
      .then((res) => res.text())
      .then((txt) => {
        if (!cancelled) setTextContent(txt.slice(0, 50000));
      })
      .catch(() => {
        if (!cancelled) setTextContent('Unable to load text preview. Use Download or Open in New Tab.');
      })
      .finally(() => {
        if (!cancelled) setLoadingText(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resolvedUrl, kind]);

  if (!doc) return null;

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-5xl rounded-2xl bg-white dark:bg-[#1A1D21] border border-slate-200 dark:border-[#383E47] shadow-2xl overflow-hidden animate-scale-up font-sans flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/90 dark:bg-[#1E2227]/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#A4A77E]/20 text-[#555D50] dark:text-[#C5CAB0] border border-[#A4A77E]/30 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {doc.name || doc.file || 'Document Preview'}
              </h3>
              <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                {doc.file || '—'}
                {doc.type ? ` · ${doc.type}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => onClose?.()}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2B3037] transition-colors cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="h-[74vh] overflow-hidden flex flex-col">
          {doc.notes && (
            <div className="m-4 mb-0 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 text-xs text-amber-700 dark:text-amber-300 flex-shrink-0">
              <strong>Note:</strong> {doc.notes}
            </div>
          )}

          {loadingUrl ? (
            <div className="flex-1 min-h-0 bg-slate-50 dark:bg-[#22262C] flex items-center justify-center">
              <LoadingSpinner size="md" label="Loading preview..." centered />
            </div>
          ) : !resolvedUrl ? (
            <div className="flex-1 min-h-0 bg-slate-50/70 dark:bg-[#22262C] flex flex-col items-center justify-center text-center p-6">
              <ShieldCheck className="w-8 h-8 text-[#A4A77E] mb-2" />
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                No File Uploaded Yet
              </p>
              <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] mt-1 max-w-sm">
                Upload this document from Contractor Management or Contractor Onboarding to preview it here.
              </p>
            </div>
          ) : kind === 'image' ? (
            <div className="flex-1 min-h-0 bg-slate-50 dark:bg-[#14171B] flex items-center justify-center overflow-hidden">
              <img
                src={resolvedUrl}
                alt={doc.name || doc.file}
                className="w-full h-full object-contain"
              />
            </div>
          ) : kind === 'pdf' ? (
            <iframe
              src={resolvedUrl}
              title={doc.name || doc.file}
              className="w-full flex-1 min-h-0 border-0 bg-white"
            />
          ) : kind === 'video' ? (
            <video
              src={resolvedUrl}
              controls
              className="w-full flex-1 min-h-0 bg-black"
            />
          ) : kind === 'audio' ? (
            <div className="flex-1 min-h-0 p-6 bg-slate-50 dark:bg-[#22262C] flex flex-col items-center justify-center gap-3">
              <File className="w-8 h-8 text-[#5A633C] dark:text-[#A4A77E]" />
              <audio src={resolvedUrl} controls className="w-full max-w-md" />
            </div>
          ) : kind === 'text' ? (
            <div className="flex-1 min-h-0 bg-slate-50 dark:bg-[#14171B] p-4 overflow-auto">
              {loadingText ? (
                <LoadingSpinner size="sm" label="Reading file contents..." />
              ) : (
                <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                  {textContent}
                </pre>
              )}
            </div>
          ) : (
            <div className="flex-1 min-h-0 bg-slate-50 dark:bg-[#22262C] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <File className="w-9 h-9 text-[#5A633C] dark:text-[#A4A77E]" />
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {doc.file}
              </p>
              <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                Inline preview is not supported for this file format. You can open or download it below.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/90 dark:bg-[#1E2227]/90 flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            {resolvedUrl && (
              <>
                {kind !== 'image' && (
                  <a
                    href={resolvedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#252A30] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </a>
                )}
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#252A30] disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloading ? 'Downloading...' : 'Download'}</span>
                </button>
              </>
            )}
          </div>
          <Button variant="primary" size="sm" onClick={() => onClose?.()}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};
