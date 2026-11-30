import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const resizeImageToDataUrl = (file, maxSize = 256) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

/**
 * Reusable avatar photo uploader with preview, Supabase Storage upload, and resized data-URL fallback.
 */
export const AvatarUploadField = ({ value, name, onChange, onError }) => {
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onError?.('Please select a valid image file (PNG, JPG, WebP)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onError?.('Image must be smaller than 5 MB');
      return;
    }

    setUploading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const ext = file.name.split('.').pop() || 'jpg';
        const path = `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(path, file, { upsert: true });

        if (!uploadError) {
          const { data } = supabase.storage.from('avatars').getPublicUrl(path);
          if (data?.publicUrl) {
            onChange(data.publicUrl);
            return;
          }
        }
      }

      const dataUrl = await resizeImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      onError?.(err?.message || 'Failed to process avatar image');
    } finally {
      setUploading(false);
    }
  };

  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="flex items-center gap-5 p-5 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228]">
      {value ? (
        <img
          src={value}
          alt={name || 'Avatar'}
          className="w-24 h-24 rounded-full object-cover border-2 border-[#A4A77E]/60 shadow-sm flex-shrink-0"
        />
      ) : (
        <div className="w-24 h-24 rounded-full bg-[#A4A77E]/20 border-2 border-dashed border-[#A4A77E]/60 flex items-center justify-center font-mono font-bold text-lg text-[#4E5637] dark:text-[#C5CAB0] flex-shrink-0">
          {initials}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
          Avatar Photo
        </p>
        <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-1 mb-3">
          PNG, JPG or WebP (max 5 MB)
        </p>
        <div className="flex items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#252A30] border border-slate-200 dark:border-[#383E47] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2D333B] cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : value ? 'Change Photo' : 'Upload Photo'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
