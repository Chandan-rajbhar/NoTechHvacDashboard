import { supabase, isSupabaseConfigured } from './supabase';

const mapRowToAssessment = (row, resultsRows = []) => ({
  id: row.id,
  title: row.title,
  category: row.category || 'Onboarding',
  description: row.description || '',
  status: row.status || 'Active',
  questionLayout: row.question_layout || 'flat',
  totalQuestions: row.total_questions ?? (row.questions?.length || 10),
  totalMarks: row.total_marks ?? (row.questions?.length || 10),
  passMark: row.pass_mark ?? 8,
  videoTitle: row.video_title || row.title,
  videoUrl: row.video_url || '',
  videoFileName: row.video_file_name || '',
  videoStatus: row.video_status || 'Active',
  sections: Array.isArray(row.sections) ? row.sections : [],
  questions: Array.isArray(row.questions) ? row.questions : [],
  results: resultsRows
    .filter((r) => r.assessment_id === row.id)
    .map((r) => ({
      contractorId: r.contractor_id,
      contractorName: r.contractor_name,
      company: r.company || '',
      avatar: r.avatar || '',
      videoCompleted: Boolean(r.video_completed),
      videoProgress: r.video_progress ?? 0,
      score: r.score ?? 0,
      maxScore: r.max_score ?? (row.total_marks || 10),
      passed: Boolean(r.passed),
      completedAt: r.completed_at || 'In Progress',
      breakdown: Array.isArray(r.breakdown) ? r.breakdown : [],
    })),
});

const mapAssessmentToRow = (asm) => ({
  id: asm.id,
  title: asm.title,
  category: asm.category || 'Onboarding',
  description: asm.description || '',
  status: asm.status || 'Active',
  question_layout: asm.questionLayout || 'flat',
  total_questions: Number(asm.totalQuestions) || (asm.questions?.length || 10),
  total_marks: Number(asm.totalMarks) || (asm.questions?.length || 10),
  pass_mark: Number(asm.passMark) || 1,
  video_title: asm.videoTitle || asm.title,
  video_url: asm.videoUrl || '',
  video_file_name: asm.videoFileName || '',
  video_status: asm.videoStatus || 'Active',
  sections: Array.isArray(asm.sections) ? asm.sections : [],
  questions: Array.isArray(asm.questions) ? asm.questions : [],
  updated_at: new Date().toISOString(),
});

/**
 * Fetch all training assessments and their contractor results from Supabase.
 * Returns null if Supabase is not configured or tables are not yet migrated.
 */
export async function fetchTrainingAssessments() {
  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const { data: assessmentRows, error: asmError } = await supabase
      .from('training_assessments')
      .select('*')
      .order('created_at', { ascending: false });

    if (asmError) {
      console.warn('[TrainingSupabase] Fetch assessments failed:', asmError.message);
      return null;
    }

    const { data: resultRows, error: resError } = await supabase
      .from('contractor_assessment_results')
      .select('*');

    if (resError) {
      console.warn('[TrainingSupabase] Fetch results failed:', resError.message);
    }

    return (assessmentRows || []).map((row) => mapRowToAssessment(row, resultRows || []));
  } catch (err) {
    console.warn('[TrainingSupabase] Fetch error:', err?.message || err);
    return null;
  }
}

/**
 * Upsert an assessment record (including its sections and questions) to Supabase.
 */
export async function upsertTrainingAssessment(assessment) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' };

  try {
    const { error } = await supabase
      .from('training_assessments')
      .upsert(mapAssessmentToRow(assessment), { onConflict: 'id' });

    if (error) {
      console.warn('[TrainingSupabase] Upsert failed:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

/**
 * Delete an assessment record from Supabase.
 */
export async function deleteTrainingAssessment(id) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' };

  try {
    const { error } = await supabase
      .from('training_assessments')
      .delete()
      .eq('id', id);

    if (error) {
      console.warn('[TrainingSupabase] Delete failed:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

/**
 * Reset a contractor's assessment attempt in Supabase.
 */
export async function resetContractorAssessmentAttempt(assessmentId, contractorId) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' };

  try {
    const { error } = await supabase
      .from('contractor_assessment_results')
      .update({
        score: 0,
        passed: false,
        completed_at: 'In Progress',
        video_progress: 0,
        video_completed: false,
        breakdown: [],
        updated_at: new Date().toISOString(),
      })
      .eq('assessment_id', assessmentId)
      .eq('contractor_id', contractorId);

    if (error) {
      console.warn('[TrainingSupabase] Reset attempt failed:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

/**
 * Upload a training video file to Supabase Storage (`training-videos` bucket).
 * Falls back to a local object URL if Supabase is not configured or upload fails.
 */
export async function uploadTrainingVideoFile(file, assessmentId = 'general') {
  const localUrl = URL.createObjectURL(file);
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, url: localUrl, isLocal: true };
  }

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${assessmentId}/${Date.now()}-${safeName}`;
    const { error } = await supabase.storage
      .from('training-videos')
      .upload(path, file, { upsert: true });

    if (error) {
      console.warn('[TrainingSupabase] Video upload failed, using local preview:', error.message);
      return { ok: true, url: localUrl, isLocal: true };
    }

    const { data } = supabase.storage.from('training-videos').getPublicUrl(path);
    return { ok: true, url: data?.publicUrl || localUrl, isLocal: false };
  } catch (err) {
    console.warn('[TrainingSupabase] Video upload error:', err?.message || err);
    return { ok: true, url: localUrl, isLocal: true };
  }
}
