import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Plus,
  HelpCircle,
  Copy,
  Edit,
  Trash2,
  Check,
  Eye,
  Award,
  Layers,
  Upload,
  Video,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { Button } from '../../components/common/Button';
import { SectionCard } from '../../components/common/SectionCard';
import { BadgePill } from '../../components/common/BadgePill';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { KpiCard } from '../../components/common/KpiCard';
import {
  fetchTrainingAssessments,
  upsertTrainingAssessment,
  deleteTrainingAssessment,
  uploadTrainingVideoFile,
} from '../../lib/trainingSupabase';
import { useApp } from '../../context/AppContext';
import { AssessmentDetailView } from './AssessmentDetailView';

export const TrainingQuestionnairePage = () => {
  const { addToast } = useApp();

  // Assessments Collection State (from Supabase — no mock data)
  const [assessments, setAssessments] = useState([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(null);
  const [directoryFilters, setDirectoryFilters] = useState({ status: 'all' });

  useEffect(() => {
    let active = true;
    (async () => {
      const remote = await fetchTrainingAssessments();
      if (active && Array.isArray(remote)) {
        setAssessments(remote);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedAssessment = useMemo(
    () => assessments.find((a) => a.id === selectedAssessmentId) || null,
    [assessments, selectedAssessmentId]
  );

  // Add / Edit Assessment SlideOver State
  const videoFileInputRef = useRef(null);
  const [videoSourceMode, setVideoSourceMode] = useState('upload'); // 'upload' | 'url'
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [assessmentErrors, setAssessmentErrors] = useState({});
  const [isSavingAssessment, setIsSavingAssessment] = useState(false);
  const [assessmentForm, setAssessmentForm] = useState({
    title: '',
    category: 'Onboarding',
    description: '',
    status: 'Active',
    questionLayout: 'flat',
    totalQuestions: 10,
    totalMarks: 10,
    passMark: 8,
    videoTitle: '',
    videoUrl: '',
    videoFileName: '',
  });

  // Delete Assessment Confirm State
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Aggregate Directory Metrics
  const directoryMetrics = useMemo(() => {
    const activeCount = assessments.filter((a) => a.status === 'Active').length;
    const draftCount = assessments.length - activeCount;
    const totalQuestions = assessments.reduce((sum, a) => sum + (a.questions?.length || 0), 0);
    const allResults = assessments.flatMap((a) => a.results || []);
    const passedCount = allResults.filter((r) => r.passed).length;
    const passRate = allResults.length > 0 ? Math.round((passedCount / allResults.length) * 100) : 0;

    return {
      activeCount,
      draftCount,
      totalQuestions,
      totalSubmissions: allResults.length,
      passedCount,
      passRate,
    };
  }, [assessments]);

  // Assessment CRUD Handlers
  const handleOpenNewAssessment = () => {
    setEditingAssessment(null);
    setAssessmentErrors({});
    setAssessmentForm({
      title: '',
      category: 'Onboarding',
      description: '',
      status: 'Active',
      questionLayout: 'flat',
      totalQuestions: 10,
      totalMarks: 10,
      passMark: 8,
      videoTitle: '',
      videoUrl: '',
      videoFileName: '',
    });
    setVideoSourceMode('upload');
    setIsAssessmentModalOpen(true);
  };

  const handleOpenEditAssessment = (asm) => {
    setEditingAssessment(asm);
    setAssessmentErrors({});
    const defaultCount = asm.questions?.length || 10;
    setAssessmentForm({
      title: asm.title,
      category: asm.category || 'Onboarding',
      description: asm.description || '',
      status: asm.status || 'Active',
      questionLayout: asm.questionLayout || 'flat',
      totalQuestions: asm.totalQuestions ?? defaultCount,
      totalMarks: asm.totalMarks ?? defaultCount,
      passMark: asm.passMark || 1,
      videoTitle: asm.videoTitle || '',
      videoUrl: asm.videoUrl || '',
      videoFileName: asm.videoFileName || '',
    });
    setVideoSourceMode(asm.videoUrl && !asm.videoFileName ? 'url' : 'upload');
    setIsAssessmentModalOpen(true);
  };

  const handleVideoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      addToast('Please select a valid video file (MP4, WebM, MOV)', 'error');
      e.target.value = '';
      return;
    }
    const maxBytes = 200 * 1024 * 1024;
    if (file.size > maxBytes) {
      addToast('Video file size must be under 200 MB', 'error');
      e.target.value = '';
      return;
    }
    const uploaded = await uploadTrainingVideoFile(file, editingAssessment?.id || 'draft');
    setAssessmentForm((prev) => ({
      ...prev,
      videoFileName: file.name,
      videoUrl: uploaded.url,
    }));
    setAssessmentErrors((prev) => ({ ...prev, videoUrl: undefined }));
    addToast(`Selected video "${file.name}"`, 'success');
    e.target.value = '';
  };

  const isValidHttpUrl = (value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const validateAssessmentForm = () => {
    const errors = {};
    const trimmedTitle = assessmentForm.title.trim();
    if (!trimmedTitle) {
      errors.title = 'Assessment title is required';
    } else if (trimmedTitle.length < 3) {
      errors.title = 'Title must be at least 3 characters';
    } else if (
      assessments.some(
        (a) =>
          a.title.trim().toLowerCase() === trimmedTitle.toLowerCase() &&
          a.id !== editingAssessment?.id
      )
    ) {
      errors.title = 'An assessment with this title already exists';
    }

    if (assessmentForm.description.trim().length > 300) {
      errors.description = 'Description must be 300 characters or fewer';
    }

    const totalQuestions = Number(assessmentForm.totalQuestions);
    if (!Number.isInteger(totalQuestions) || totalQuestions < 1) {
      errors.totalQuestions = 'Must be at least 1';
    } else if (totalQuestions > 200) {
      errors.totalQuestions = 'Cannot exceed 200';
    }

    const totalMarks = Number(assessmentForm.totalMarks);
    if (!Number.isInteger(totalMarks) || totalMarks < 1) {
      errors.totalMarks = 'Must be at least 1';
    }

    const passMark = Number(assessmentForm.passMark);
    if (!Number.isInteger(passMark) || passMark < 1) {
      errors.passMark = 'Must be at least 1';
    } else if (Number.isInteger(totalMarks) && passMark > totalMarks) {
      errors.passMark = `Cannot exceed ${totalMarks}`;
    }

    const trimmedVideoUrl = assessmentForm.videoUrl.trim();
    if (videoSourceMode === 'url' && trimmedVideoUrl && !isValidHttpUrl(trimmedVideoUrl)) {
      errors.videoUrl = 'Enter a valid http:// or https:// video URL';
    } else if (assessmentForm.status === 'Active' && !trimmedVideoUrl && !assessmentForm.videoFileName) {
      errors.videoUrl = 'Training video is required for Active assessments';
    }

    setAssessmentErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    if (!validateAssessmentForm()) {
      addToast('Please fix the highlighted fields', 'error');
      return;
    }

    const totalQuestions = Number(assessmentForm.totalQuestions);
    const totalMarks = Number(assessmentForm.totalMarks);
    const passMark = Number(assessmentForm.passMark);

    setIsSavingAssessment(true);
    try {
      if (editingAssessment) {
        const updated = {
          ...editingAssessment,
          title: assessmentForm.title.trim(),
          category: assessmentForm.category,
          description: assessmentForm.description.trim(),
          status: assessmentForm.status,
          questionLayout: assessmentForm.questionLayout || 'flat',
          totalQuestions,
          totalMarks,
          passMark,
          videoTitle: assessmentForm.title.trim(),
          videoUrl: assessmentForm.videoUrl.trim(),
          videoFileName: assessmentForm.videoFileName || '',
        };
        setAssessments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        await upsertTrainingAssessment(updated);
        addToast('Assessment details updated', 'success');
      } else {
        const newAsm = {
          id: `asm-${Date.now()}`,
          title: assessmentForm.title.trim(),
          category: assessmentForm.category,
          description: assessmentForm.description.trim(),
          status: assessmentForm.status,
          questionLayout: assessmentForm.questionLayout || 'flat',
          totalQuestions,
          totalMarks,
          passMark,
          videoTitle: assessmentForm.title.trim(),
          videoUrl: assessmentForm.videoUrl.trim(),
          videoFileName: assessmentForm.videoFileName || '',
          videoStatus: 'Active',
          sections: [],
          questions: [],
          results: [],
        };
        setAssessments((prev) => [newAsm, ...prev]);
        await upsertTrainingAssessment(newAsm);
        addToast(`Created assessment "${newAsm.title}"`, 'success');
      }
      setIsAssessmentModalOpen(false);
    } finally {
      setIsSavingAssessment(false);
    }
  };

  const handleDuplicateAssessment = async (asm) => {
    const duplicated = {
      ...asm,
      id: `asm-${Date.now()}`,
      title: `${asm.title} (Copy)`,
      status: 'Draft',
      questions: (asm.questions || []).map((q, idx) => ({
        ...q,
        id: idx + 1,
        options: (q.options || []).map((o, oIdx) => ({
          ...o,
          id: `opt-${Date.now()}-${idx}-${oIdx}`,
        })),
      })),
      results: [],
    };
    setAssessments((prev) => [...prev, duplicated]);
    await upsertTrainingAssessment(duplicated);
    addToast(`Duplicated "${asm.title}" as Draft`, 'success');
  };

  const handleConfirmDeleteAssessment = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const targetTitle = deleteTarget.title;
    setAssessments((prev) => prev.filter((a) => a.id !== targetId));
    if (selectedAssessmentId === targetId) {
      setSelectedAssessmentId(null);
    }
    setDeleteTarget(null);
    await deleteTrainingAssessment(targetId);
    addToast(`Deleted assessment "${targetTitle}"`, 'info');
  };

  // Directory Table Columns
  const assessmentColumns = [
    {
      key: 'title',
      label: 'Assessment Module',
      sortable: true,
      width: '30%',
      render: (val, row) => (
        <div className="min-w-0 py-0.5">
          <button
            type="button"
            onClick={() => setSelectedAssessmentId(row.id)}
            className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-[#5A633C] dark:hover:text-[#A4A77E] transition-colors text-left cursor-pointer truncate block max-w-full"
          >
            {val}
          </button>
          <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate mt-0.5">
            {row.description}
          </p>
        </div>
      ),
    },
    {
      key: 'questionLayout',
      label: 'Question Organization',
      sortable: true,
      width: '15%',
      render: (val) => {
        const label =
          val === 'sections' ? 'With Sections' : val === 'mixed' ? 'Mixed' : 'No Sections';
        return (
          <span className="font-sans text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
            {label}
          </span>
        );
      },
    },
    {
      key: 'questions',
      label: 'Questions',
      sortable: false,
      width: '13%',
      render: (val, row) => {
        const added = (val || []).length;
        const target = row.totalQuestions;
        return (
          <span className="font-sans text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            {target ? `${added} / ${target} Items` : `${added} Items`}
          </span>
        );
      },
    },
    {
      key: 'passMark',
      label: 'Pass Mark',
      sortable: true,
      width: '12%',
      render: (val, row) => (
        <span className="font-sans text-xs font-bold text-slate-900 dark:text-white tabular-nums">
          {val} / {row.totalMarks || (row.questions || []).length || 1}
        </span>
      ),
    },
    {
      key: 'results',
      label: 'Submissions',
      sortable: false,
      width: '16%',
      render: (val) => {
        const list = val || [];
        const passed = list.filter((r) => r.passed).length;
        return (
          <div className="text-xs font-sans tabular-nums">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {list.length} {list.length === 1 ? 'Contractor' : 'Contractors'}
            </span>
            {list.length > 0 && (
              <span className="block text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                {passed} passed
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '14%',
      render: (val) => <StatusPill status={val || 'Active'} size="xs" />,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in w-full">
      {!selectedAssessment ? (
        <>
          {/* VIEW 1: ASSESSMENTS DIRECTORY */}
          <PageHeader
            compact
            icon={GraduationCap}
            title="Training & Assessments"
            subtitle="Manage training assessments, video modules, passing criteria, and contractor results."
            actions={
              <Button
                variant="primary"
                size="md"
                icon={Plus}
                onClick={handleOpenNewAssessment}
              >
                New Assessment
              </Button>
            }
          />

          {/* Directory KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            <KpiCard
              compact
              accent="olive"
              title="Total Assessments"
              value={assessments.length}
              subtext={`${directoryMetrics.activeCount} active · ${directoryMetrics.draftCount} draft`}
              icon={Layers}
            />
            <KpiCard
              compact
              accent="blue"
              title="Total Questions"
              value={directoryMetrics.totalQuestions}
              subtext="Across all training modules"
              icon={HelpCircle}
            />
            <KpiCard
              compact
              accent="emerald"
              title="Overall Pass Rate"
              value={`${directoryMetrics.passRate}%`}
              subtext={`${directoryMetrics.passedCount} of ${directoryMetrics.totalSubmissions} submissions`}
              icon={Award}
            />
          </div>

          {/* Assessments Table */}
          <DataTable
            compact
            alignFiltersLeft
            searchMaxWidthClass="md:max-w-xs"
            columns={assessmentColumns}
            data={assessments}
            onRowClick={(row) => setSelectedAssessmentId(row.id)}
            searchPlaceholder="Search assessment title or category..."
            activeFilters={directoryFilters}
            onFilterChange={(key, value) =>
              setDirectoryFilters((prev) => ({ ...prev, [key]: value }))
            }
            filters={[
              {
                key: 'status',
                label: 'Status',
                options: [
                  { value: 'Active', label: 'Active' },
                  { value: 'Draft', label: 'Draft' },
                ],
              },
            ]}
            emptyTitle="No assessments created yet"
            emptyMessage="Click New Assessment to create your first training video and quiz module."
            rowActions={(row) => [
              {
                label: 'Manage Questions & Results',
                icon: Eye,
                onClick: () => setSelectedAssessmentId(row.id),
              },
              {
                label: 'Edit Details',
                icon: Edit,
                onClick: () => handleOpenEditAssessment(row),
              },
              { divider: true },
              {
                label: 'Delete',
                icon: Trash2,
                variant: 'danger',
                onClick: () => setDeleteTarget(row),
              },
            ]}
          />
        </>
      ) : (
        <AssessmentDetailView
          assessment={selectedAssessment}
          onBack={() => setSelectedAssessmentId(null)}
          onEditAssessment={handleOpenEditAssessment}
          onUpdateAssessment={(updater) => {
            setAssessments((prev) =>
              prev.map((a) => {
                if (a.id !== selectedAssessment.id) return a;
                const updated = updater(a);
                upsertTrainingAssessment(updated);
                return updated;
              })
            );
          }}
          addToast={addToast}
        />
      )}

      {/* SlideOver: Create / Edit Assessment */}
      <SlideOverPanel
        isOpen={isAssessmentModalOpen}
        onClose={() => setIsAssessmentModalOpen(false)}
        title={editingAssessment ? 'Edit Assessment Details' : 'Create New Assessment'}
        subtitle="Configure the training video, passing criteria, and status for this module."
        size="md"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsAssessmentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="assessment-form"
              variant="primary"
              size="md"
              icon={Check}
              loading={isSavingAssessment}
            >
              {editingAssessment ? 'Update Assessment' : 'Create Assessment'}
            </Button>
          </div>
        }
      >
        <form id="assessment-form" noValidate onSubmit={handleSaveAssessment} className="space-y-4">
          <SectionCard title="General Information">
            <InputField
              label="Assessment Title"
              required
              error={assessmentErrors.title}
              placeholder="e.g. Safety & EPA 608 Refrigerant Handling"
              value={assessmentForm.title}
              onChange={(e) => {
                setAssessmentForm({ ...assessmentForm, title: e.target.value });
                if (assessmentErrors.title) {
                  setAssessmentErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Category
                </label>
                <CustomSelect
                  value={assessmentForm.category}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, category: e.target.value })}
                  className="w-full"
                  size="lg"
                >
                  <option value="Onboarding">Onboarding</option>
                  <option value="Compliance">Compliance</option>
                  <option value="Technical">Technical</option>
                  <option value="Safety">Safety</option>
                </CustomSelect>
              </div>

              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Status
                </label>
                <CustomSelect
                  value={assessmentForm.status}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, status: e.target.value })}
                  className="w-full"
                  size="lg"
                >
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                </CustomSelect>
              </div>
            </div>

            <InputField
              label="Description"
              multiline
              rows={2}
              error={assessmentErrors.description}
              placeholder="Briefly describe what this assessment covers..."
              value={assessmentForm.description}
              onChange={(e) => {
                setAssessmentForm({ ...assessmentForm, description: e.target.value });
                if (assessmentErrors.description) {
                  setAssessmentErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
            />
          </SectionCard>

          <SectionCard
            title="Scoring & Passing Criteria"
            action={
              <BadgePill variant="olive" dot={false}>
                {assessmentForm.totalMarks > 0
                  ? Math.min(100, Math.round(((assessmentForm.passMark || 0) / assessmentForm.totalMarks) * 100))
                  : 0}
                % required
              </BadgePill>
            }
          >
            <div className="grid grid-cols-3 gap-3">
              <InputField
                label="Total Questions"
                type="number"
                min="1"
                error={assessmentErrors.totalQuestions}
                value={assessmentForm.totalQuestions}
                onChange={(e) => {
                  setAssessmentForm({ ...assessmentForm, totalQuestions: Number(e.target.value) });
                  if (assessmentErrors.totalQuestions) {
                    setAssessmentErrors((prev) => ({ ...prev, totalQuestions: undefined }));
                  }
                }}
              />

              <InputField
                label="Total Marks"
                type="number"
                min="1"
                error={assessmentErrors.totalMarks}
                value={assessmentForm.totalMarks}
                onChange={(e) => {
                  setAssessmentForm({ ...assessmentForm, totalMarks: Number(e.target.value) });
                  if (assessmentErrors.totalMarks) {
                    setAssessmentErrors((prev) => ({ ...prev, totalMarks: undefined }));
                  }
                }}
              />

              <InputField
                label="Passing Marks"
                type="number"
                min="1"
                error={assessmentErrors.passMark}
                value={assessmentForm.passMark}
                onChange={(e) => {
                  setAssessmentForm({ ...assessmentForm, passMark: Number(e.target.value) });
                  if (assessmentErrors.passMark) {
                    setAssessmentErrors((prev) => ({ ...prev, passMark: undefined }));
                  }
                }}
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Question Organization
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  {
                    value: 'flat',
                    label: 'No Sections',
                    hint: 'Flat table',
                  },
                  {
                    value: 'sections',
                    label: 'With Sections',
                    hint: 'By topic',
                  },
                  {
                    value: 'mixed',
                    label: 'Mixed',
                    hint: 'Both modes',
                  },
                ].map((opt) => {
                  const isChecked = (assessmentForm.questionLayout || 'flat') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={isChecked}
                      onClick={() =>
                        setAssessmentForm({ ...assessmentForm, questionLayout: opt.value })
                      }
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        isChecked
                          ? 'bg-[#F3F5EC] border-[#A4A77E]/70 dark:bg-[#A4A77E]/15 dark:border-[#A4A77E]/50'
                          : 'bg-white dark:bg-[#22262C] border-slate-200 dark:border-[#383E47] hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center border flex-shrink-0 transition-colors ${
                          isChecked
                            ? 'border-[#5A633C] dark:border-[#A4A77E] bg-white dark:bg-[#1A1D21]'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1A1D21]'
                        }`}
                      >
                        {isChecked && (
                          <span className="w-2 h-2 rounded-full bg-[#5A633C] dark:bg-[#A4A77E]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                          {opt.label}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                          {opt.hint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Training Video"
            action={
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-[#14171A] border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setVideoSourceMode('upload')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${videoSourceMode === 'upload'
                    ? 'bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setVideoSourceMode('url')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${videoSourceMode === 'url'
                    ? 'bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  Video URL
                </button>
              </div>
            }
          >
            <input
              ref={videoFileInputRef}
              type="file"
              accept="video/*"
              onChange={handleVideoFileChange}
              className="hidden"
            />

            {videoSourceMode === 'url' && (
              <InputField
                label="Stream URL"
                type="url"
                error={assessmentErrors.videoUrl}
                placeholder="https://cdn.notech-hvac.com/training/safety-v1.mp4"
                value={assessmentForm.videoFileName ? '' : assessmentForm.videoUrl}
                onChange={(e) => {
                  setAssessmentForm({
                    ...assessmentForm,
                    videoUrl: e.target.value,
                    videoFileName: '',
                  });
                  if (assessmentErrors.videoUrl) {
                    setAssessmentErrors((prev) => ({ ...prev, videoUrl: undefined }));
                  }
                }}
              />
            )}

            {/* Consistent Media Preview / Dropzone Frame */}
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C]">
              {assessmentForm.videoUrl ? (
                <>
                  <div className="bg-black h-44 w-full">
                    <video
                      key={assessmentForm.videoUrl}
                      src={assessmentForm.videoUrl}
                      controls
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-[#383E47]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Video className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0" />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">
                        {assessmentForm.videoFileName || assessmentForm.videoUrl}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {videoSourceMode === 'upload' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => videoFileInputRef.current?.click()}
                        >
                          Replace
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setAssessmentForm((prev) => ({
                            ...prev,
                            videoFileName: '',
                            videoUrl: '',
                          }))
                        }
                        className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    videoSourceMode === 'upload' ? videoFileInputRef.current?.click() : undefined
                  }
                  className={`w-full h-44 p-4 flex flex-col items-center justify-center text-center gap-2 ${videoSourceMode === 'upload'
                    ? 'cursor-pointer hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors'
                    : 'cursor-default'
                    }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F3F5EC] dark:bg-[#A4A77E]/15 text-[#5A633C] dark:text-[#A4A77E] border border-[#A4A77E]/40 flex items-center justify-center">
                    {videoSourceMode === 'upload' ? (
                      <Upload className="w-4 h-4" />
                    ) : (
                      <Video className="w-4 h-4" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-slate-800 dark:text-white">
                      {videoSourceMode === 'upload'
                        ? 'Click to upload training video'
                        : 'Paste a video stream URL above to preview'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      MP4, WebM, or MOV video formats supported
                    </p>
                  </div>
                </button>
              )}
            </div>

            {assessmentErrors.videoUrl && videoSourceMode === 'upload' && (
              <p className="text-[11px] font-medium text-red-500 mt-1">
                {assessmentErrors.videoUrl}
              </p>
            )}
          </SectionCard>
        </form>
      </SlideOverPanel>

      {/* Delete Assessment Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteAssessment}
        title="Delete Assessment?"
        message={`This will permanently remove "${deleteTarget?.title || 'this assessment'}" and all its questions.`}
        confirmLabel="Delete Assessment"
        variant="danger"
      />
    </div>
  );
};
