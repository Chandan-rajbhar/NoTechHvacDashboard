import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  GraduationCap,
  Plus,
  Video,
  CheckCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Copy,
  Edit,
  Trash2,
  X,
  Check,
  CheckCircle2,
  Eye,
  RotateCcw,
  Play,
  BookOpen,
  Upload,
  Maximize2,
  Layers,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { StatusPill } from '../../components/common/StatusPill';
import { RowActionsMenu } from '../../components/common/RowActionsMenu';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { Button } from '../../components/common/Button';
import { SectionCard } from '../../components/common/SectionCard';
import { BadgePill } from '../../components/common/BadgePill';
import { Avatar } from '../../components/common/Avatar';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { IconButton } from '../../components/common/IconButton';
import {
  resetContractorAssessmentAttempt,
  uploadTrainingVideoFile,
} from '../../lib/trainingSupabase';

export const AssessmentDetailView = ({
  assessment,
  onBack,
  onEditAssessment,
  onUpdateAssessment,
  addToast,
}) => {
  const [activeTab, setActiveTab] = useState('questions'); // 'questions' | 'results'
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionTypeFilter, setQuestionTypeFilter] = useState('all');
  const [flatQuestionFilters, setFlatQuestionFilters] = useState({ type: 'all' });
  const [sectionFilter, setSectionFilter] = useState('all');
  const [collapsedSections, setCollapsedSections] = useState({});
  const [resultFilters, setResultFilters] = useState({ resultStatus: 'all' });
  const [selectedQuestion, setSelectedQuestion] = useState(null);

  // Add / Edit Section SlideOver State
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState({ title: '', description: '' });
  const [sectionErrors, setSectionErrors] = useState({});
  const [questionErrors, setQuestionErrors] = useState({});
  const [videoErrors, setVideoErrors] = useState({});

  // Pass mark inline edit
  const [isEditingPassMark, setIsEditingPassMark] = useState(false);
  const [tempPassMark, setTempPassMark] = useState(assessment?.passMark || 1);

  // Video player & replace slide-over
  const replaceVideoFileRef = useRef(null);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isReplaceVideoOpen, setIsReplaceVideoOpen] = useState(false);
  const [videoForm, setVideoForm] = useState({ url: '', fileName: '' });

  const playableVideoUrl = (assessment?.videoUrl || '').trim();

  // Selected contractor result for scorecard drawer
  const [selectedResult, setSelectedResult] = useState(null);
  const [selectedAttemptIdx, setSelectedAttemptIdx] = useState(0);

  // Add / Edit Question SlideOver State
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [hideSectionSelect, setHideSectionSelect] = useState(false);
  const [questionFormData, setQuestionFormData] = useState({ 
    section: '',
    title: '',
    question: '',
    type: 'Single Choice',
    options: [
      { id: 'opt-1', text: '', isCorrect: true },
      { id: 'opt-2', text: '', isCorrect: false },
      { id: 'opt-3', text: '', isCorrect: false },
      { id: 'opt-4', text: '', isCorrect: false },
    ],
    explanation: '',
  });

  // Confirm Modal State
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    type: null, // 'deleteQuestion' | 'resetAttempt'
    payload: null,
  });

  const questionLayout = assessment?.questionLayout || 'flat'; // 'flat' | 'sections' | 'mixed'
  const questionLayoutLabel =
    questionLayout === 'sections'
      ? 'With Sections'
      : questionLayout === 'mixed'
        ? 'Mixed'
        : 'No Sections';
  const activeQuestions = assessment?.questions || [];
  const formatAttemptTimestamp = (val) => {
    if (!val || val === 'In Progress' || val === 'Not attempted') return val || 'Not attempted';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const activeResults = useMemo(
    () =>
      (assessment?.results || []).map((r) => ({
        ...r,
        attemptCount:
          r.attemptCount ??
          (r.completedAt && r.completedAt !== 'In Progress' ? 1 : 0),
        attempts:
          Array.isArray(r.attempts) && r.attempts.length > 0
            ? r.attempts
            : [
                {
                  id: `${r.contractorId || r.contractorName}-0`,
                  score: r.score ?? 0,
                  maxScore: r.maxScore || 10,
                  passed: Boolean(r.passed),
                  completedAt: r.completedAt || 'In Progress',
                  breakdown: Array.isArray(r.breakdown) ? r.breakdown : [],
                },
              ],
        resultStatus: r.passed ? 'Passed' : r.score === 0 ? 'In Progress' : 'Failed',
      })),
    [assessment?.results]
  );

  const getQuestionSection = (q) => {
    if (q.section === '') return '';
    if (q.section) return q.section;
    if (questionLayout === 'mixed') return '';
    return q.title?.includes(': ') ? q.title.split(': ')[1] : '';
  };

  const sectionsList = useMemo(() => {
    const map = new Map();
    (assessment?.sections || []).forEach((sec) => {
      if (sec?.title) {
        map.set(sec.title, {
          id: sec.id || sec.title,
          title: sec.title,
          description: sec.description || '',
        });
      }
    });
    activeQuestions.forEach((q) => {
      const secTitle = getQuestionSection(q);
      if (secTitle && !map.has(secTitle)) {
        map.set(secTitle, {
          id: secTitle,
          title: secTitle,
          description: '',
        });
      }
    });
    return Array.from(map.values());
  }, [assessment?.sections, activeQuestions, questionLayout]);

  const formattedQuestions = useMemo(
    () =>
      activeQuestions.map((q, idx) => ({
        ...q,
        orderIndex: idx,
        type: q.type || 'Single Choice',
        sectionName: getQuestionSection(q),
      })),
    [activeQuestions, questionLayout]
  );

  const standaloneQuestions = useMemo(() => {
    if (questionLayout !== 'mixed') return [];
    if (sectionFilter !== 'all' && sectionFilter !== '__standalone__') return [];
    const query = questionSearch.trim().toLowerCase();
    return formattedQuestions.filter((q) => {
      if (q.sectionName) return false;
      if (questionTypeFilter !== 'all' && q.type !== questionTypeFilter) return false;
      if (query) {
        return (
          (q.title || '').toLowerCase().includes(query) ||
          (q.question || '').toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [formattedQuestions, questionLayout, sectionFilter, questionTypeFilter, questionSearch]);

  const groupedSections = useMemo(() => {
    const query = questionSearch.trim().toLowerCase();
    return sectionsList
      .filter((sec) => sectionFilter === 'all' || sec.title === sectionFilter)
      .map((sec) => {
        const items = formattedQuestions.filter((q) => {
          if (q.sectionName !== sec.title) return false;
          if (questionTypeFilter !== 'all' && q.type !== questionTypeFilter) return false;
          if (query) {
            const matches =
              (q.title || '').toLowerCase().includes(query) ||
              (q.question || '').toLowerCase().includes(query);
            if (!matches) return false;
          }
          return true;
        });
        return { ...sec, questions: items };
      })
      .filter((sec) => {
        if (!query && questionTypeFilter === 'all') return true;
        return sec.questions.length > 0;
      });
  }, [sectionsList, formattedQuestions, sectionFilter, questionTypeFilter, questionSearch]);

  const detailMetrics = useMemo(() => {
    const totalQ = activeQuestions.length || 0;
    const totalMarks = assessment?.totalMarks || totalQ || 0;
    const passMark = assessment?.passMark || 1;
    const passPct = totalMarks > 0 ? Math.min(100, Math.round((passMark / totalMarks) * 100)) : 0;
    const passedCount = activeResults.filter((r) => r.passed).length;
    const passRate =
      activeResults.length > 0 ? Math.round((passedCount / activeResults.length) * 100) : 0;

    return { totalQ, totalMarks, passMark, passPct, passedCount, passRate };
  }, [activeQuestions, activeResults, assessment?.passMark, assessment?.totalMarks]);

  const toggleSection = (secTitle) => {
    setCollapsedSections((prev) => ({ ...prev, [secTitle]: !prev[secTitle] }));
  };

  // Section CRUD Handlers
  const handleOpenAddSection = () => {
    setEditingSection(null);
    setSectionErrors({});
    setSectionForm({ title: '', description: '' });
    setIsSectionModalOpen(true);
  };

  const handleOpenEditSection = (sec) => {
    setEditingSection(sec);
    setSectionErrors({});
    setSectionForm({ title: sec.title, description: sec.description || '' });
    setIsSectionModalOpen(true);
  };

  const handleSaveSection = (e) => {
    e.preventDefault();
    const trimmedTitle = sectionForm.title.trim();
    if (!trimmedTitle) {
      setSectionErrors({ title: 'Section title is required' });
      addToast('Please enter a section title', 'error');
      return;
    }
    if (trimmedTitle.length < 2) {
      setSectionErrors({ title: 'Section title must be at least 2 characters' });
      addToast('Section title must be at least 2 characters', 'error');
      return;
    }

    const isDuplicate = sectionsList.some(
      (s) =>
        s.title.toLowerCase() === trimmedTitle.toLowerCase() &&
        (!editingSection || s.title !== editingSection.title)
    );
    if (isDuplicate) {
      setSectionErrors({ title: 'A section with this title already exists' });
      addToast('A section with this title already exists', 'warning');
      return;
    }
    setSectionErrors({});

    if (editingSection) {
      const oldTitle = editingSection.title;
      onUpdateAssessment((a) => {
        const baseSections =
          a.sections && a.sections.length > 0
            ? a.sections
            : sectionsList.map((s) => ({ id: s.id, title: s.title, description: s.description }));
        const updatedSections = baseSections.map((s) =>
          s.title === oldTitle
            ? { ...s, title: trimmedTitle, description: sectionForm.description.trim() }
            : s
        );
        const updatedQuestions = (a.questions || []).map((q) =>
          getQuestionSection(q) === oldTitle ? { ...q, section: trimmedTitle } : q
        );
        return { ...a, sections: updatedSections, questions: updatedQuestions };
      });
      addToast(`Updated section "${trimmedTitle}"`, 'success');
    } else {
      if (sectionsList.some((s) => s.title.toLowerCase() === trimmedTitle.toLowerCase())) {
        addToast('A section with this title already exists', 'warning');
        return;
      }
      onUpdateAssessment((a) => {
        const baseSections =
          a.sections && a.sections.length > 0
            ? a.sections
            : sectionsList.map((s) => ({ id: s.id, title: s.title, description: s.description }));
        return {
          ...a,
          sections: [
            ...baseSections,
            {
              id: `sec-${Date.now()}`,
              title: trimmedTitle,
              description: sectionForm.description.trim(),
            },
          ],
        };
      });
      addToast(`Created section "${trimmedTitle}"`, 'success');
    }

    setIsSectionModalOpen(false);
  };

  const handleDeleteSection = (sec) => {
    if (sec.questions && sec.questions.length > 0) {
      addToast(
        `Move or delete the ${sec.questions.length} question(s) in "${sec.title}" before deleting this section`,
        'warning'
      );
      return;
    }
    setConfirmState({
      isOpen: true,
      type: 'deleteSection',
      payload: { title: sec.title },
    });
  };

  const moveQuestion = (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= activeQuestions.length) return;

    const copy = [...activeQuestions];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    onUpdateAssessment((a) => ({ ...a, questions: copy }));
    addToast('Question order updated', 'info');
  };

  const handleOpenAddQuestionModal = (defaultSection) => {
    if (assessment?.totalQuestions && activeQuestions.length >= assessment.totalQuestions) {
      addToast(
        `Target of ${assessment.totalQuestions} questions reached. Increase Total Questions in Edit Details to add more.`,
        'warning'
      );
      return;
    }
    setEditingQuestion(null);
    setHideSectionSelect(defaultSection !== undefined);
    setQuestionErrors({});
    const fallbackSection =
      defaultSection !== undefined
        ? defaultSection
        : questionLayout === 'mixed'
          ? ''
          : sectionsList[0]?.title || '';
    setQuestionFormData({
      section: fallbackSection,
      title: '',
      question: '',
      type: 'Single Choice',
      options: [
        { id: `opt-${Date.now()}-1`, text: '', isCorrect: true },
        { id: `opt-${Date.now()}-2`, text: '', isCorrect: false },
        { id: `opt-${Date.now()}-3`, text: '', isCorrect: false },
        { id: `opt-${Date.now()}-4`, text: '', isCorrect: false },
      ],
      explanation: '',
    });
    setIsQuestionModalOpen(true);
  };

  const handleOpenEditQuestionModal = (q) => {
    setEditingQuestion(q);
    setHideSectionSelect(false);
    setQuestionErrors({});
    setQuestionFormData({
      section: getQuestionSection(q),
      title: q.title || '',
      question: q.question || '',
      type: q.type || 'Single Choice',
      options:
        q.options && q.options.length > 0
          ? q.options.map((o) => ({ ...o }))
          : [
            { id: `opt-${Date.now()}-1`, text: '', isCorrect: true },
            { id: `opt-${Date.now()}-2`, text: '', isCorrect: false },
          ],
      explanation: q.explanation || '',
    });
    setIsQuestionModalOpen(true);
  };

  const handleDuplicateQuestion = (q) => {
    if (assessment?.totalQuestions && activeQuestions.length >= assessment.totalQuestions) {
      addToast(
        `Target of ${assessment.totalQuestions} questions reached. Increase Total Questions in Edit Details to add more.`,
        'warning'
      );
      return;
    }
    const nextId =
      activeQuestions.length > 0 ? Math.max(...activeQuestions.map((item) => item.id)) + 1 : 1;
    const duplicated = {
      ...q,
      id: nextId,
      title: `${q.title} (Copy)`,
      options: (q.options || []).map((o, idx) => ({ ...o, id: `opt-${Date.now()}-${idx}` })),
    };
    onUpdateAssessment((a) => ({
      ...a,
      questions: [...(a.questions || []), duplicated],
    }));
    addToast(`Duplicated question as #${duplicated.id}`, 'success');
  };

  const handleDeleteQuestion = (qId) => {
    setConfirmState({
      isOpen: true,
      type: 'deleteQuestion',
      payload: { qId },
    });
  };

  const validateQuestionForm = () => {
    const errors = {};
    const trimmedTitle = questionFormData.title.trim();
    const trimmedQuestion = questionFormData.question.trim();

    if (!trimmedTitle) {
      errors.title = 'Question title is required';
    }

    if (!trimmedQuestion) {
      errors.question = 'Full question text is required';
    }

    if (questionLayout === 'sections' && !questionFormData.section) {
      errors.section = 'Please select a section';
    }

    const filledOptions = questionFormData.options.filter((o) => o.text.trim());
    if (filledOptions.length < 2) {
      errors.options = 'Provide at least 2 answer options';
    } else if (questionFormData.options.some((o) => !o.text.trim())) {
      errors.options = 'Fill in all answer options or remove blank ones';
    } else {
      const normalized = filledOptions.map((o) => o.text.trim().toLowerCase());
      if (new Set(normalized).size !== normalized.length) {
        errors.options = 'Answer options must be unique';
      } else {
        const correctCount = filledOptions.filter((o) => o.isCorrect).length;
        if (questionFormData.type === 'Single Choice') {
          if (correctCount !== 1) {
            errors.options = 'Single Choice questions must have exactly 1 correct answer';
          }
        } else {
          if (correctCount < 2) {
            errors.options = 'Multiple Choice questions require at least 2 correct answers';
          } else if (correctCount >= filledOptions.length) {
            errors.options = 'Multiple Choice questions must have at least 1 incorrect option';
          }
        }
      }
    }

    setQuestionErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveQuestion = (e) => {
    e.preventDefault();
    if (!validateQuestionForm()) {
      addToast('Please fix the highlighted question fields', 'error');
      return;
    }

    if (editingQuestion) {
      onUpdateAssessment((a) => ({
        ...a,
        questions: (a.questions || []).map((q) =>
          q.id === editingQuestion.id
            ? {
              ...q,
              ...questionFormData,
              options: questionFormData.options.filter((o) => o.text.trim()),
            }
            : q
        ),
      }));
      addToast('Question updated successfully', 'success');
    } else {
      const newId =
        activeQuestions.length > 0 ? Math.max(...activeQuestions.map((q) => q.id)) + 1 : 1;
      const created = {
        id: newId,
        ...questionFormData,
        options: questionFormData.options.filter((o) => o.text.trim()),
      };
      onUpdateAssessment((a) => ({
        ...a,
        questions: [...(a.questions || []), created],
      }));
      addToast(`New question #${newId} added to assessment`, 'success');
    }

    setIsQuestionModalOpen(false);
  };

  // Option management inside question modal
  const handleOptionTextChange = (idx, text) => {
    const updated = [...questionFormData.options];
    updated[idx].text = text;
    setQuestionFormData({ ...questionFormData, options: updated });
  };

  const handleOptionToggleCorrect = (idx) => {
    const isSingle = questionFormData.type === 'Single Choice';
    if (!isSingle) {
      const target = questionFormData.options[idx];
      const currentCorrectCount = questionFormData.options.filter((o) => o.isCorrect).length;
      if (!target.isCorrect && currentCorrectCount + 1 >= questionFormData.options.length) {
        addToast('Multiple Choice questions must leave at least 1 option incorrect', 'warning');
        return;
      }
    }
    const updated = questionFormData.options.map((opt, i) => {
      if (i === idx) {
        return { ...opt, isCorrect: isSingle ? true : !opt.isCorrect };
      }
      return isSingle ? { ...opt, isCorrect: false } : opt;
    });
    setQuestionFormData({ ...questionFormData, options: updated });
  };

  const handleAddOption = () => {
    setQuestionFormData({
      ...questionFormData,
      options: [
        ...questionFormData.options,
        { id: `opt-${Date.now()}`, text: '', isCorrect: false },
      ],
    });
  };

  const minOptionsCount = questionFormData.type === 'Multiple Choice' ? 3 : 2;

  const handleRemoveOption = (idx) => {
    if (questionFormData.options.length <= minOptionsCount) {
      addToast(
        `${questionFormData.type} questions must have at least ${minOptionsCount} options`,
        'warning'
      );
      return;
    }
    const updated = questionFormData.options.filter((_, i) => i !== idx);
    setQuestionFormData({ ...questionFormData, options: updated });
  };

  // Reset Contractor Result
  const handleResetAttempt = (contractorId, contractorName) => {
    setConfirmState({
      isOpen: true,
      type: 'resetAttempt',
      payload: { contractorId, contractorName },
    });
  };

  const handleConfirmAction = async () => {
    if (confirmState.type === 'deleteSection' && confirmState.payload?.title) {
      const targetTitle = confirmState.payload.title;
      onUpdateAssessment((a) => ({
        ...a,
        sections: (a.sections || sectionsList).filter((s) => s.title !== targetTitle),
        questions: (a.questions || []).filter((q) => getQuestionSection(q) !== targetTitle),
      }));
      if (selectedQuestion && getQuestionSection(selectedQuestion) === targetTitle) {
        setSelectedQuestion(null);
      }
      addToast(`Deleted section "${targetTitle}"`, 'info');
    } else if (confirmState.type === 'deleteQuestion' && confirmState.payload?.qId != null) {
      const { qId } = confirmState.payload;
      onUpdateAssessment((a) => ({
        ...a,
        questions: (a.questions || []).filter((q) => q.id !== qId),
      }));
      if (selectedQuestion?.id === qId) setSelectedQuestion(null);
      addToast('Question removed from assessment', 'info');
    } else if (confirmState.type === 'resetAttempt' && confirmState.payload) {
      const { contractorId, contractorName } = confirmState.payload;
      onUpdateAssessment((a) => ({
        ...a,
        results: (a.results || []).map((c) =>
          c.contractorId === contractorId
            ? {
              ...c,
              score: 0,
              passed: false,
              status: 'In Progress',
              completedAt: 'In Progress',
              videoProgress: 0,
              videoCompleted: false,
            }
            : c
        ),
      }));
      await resetContractorAssessmentAttempt(assessment.id, contractorId);
      addToast(`Attempt reset for ${contractorName}`, 'info');
    }
    setConfirmState({ isOpen: false, type: null, payload: null });
  };

  // Flat Questions Table Columns (used when questionLayout === 'flat')
  const flatQuestionColumns = [
    {
      key: 'orderIndex',
      label: '#',
      sortable: true,
      width: '7%',
      render: (val) => (
        <span className="w-7 h-7 rounded-lg bg-[#F3F5EC] text-[#4E5637] border border-[#A4A77E]/40 dark:bg-[#A4A77E]/15 dark:text-[#C5CAB0] inline-flex items-center justify-center font-sans font-bold text-[11px] tabular-nums">
          {String(val + 1).padStart(2, '0')}
        </span>
      ),
    },
    {
      key: 'title',
      label: 'Question',
      sortable: true,
      width: '45%',
      render: (val, row) => {
        const qTitle = (val || '').includes(': ') ? val.split(': ')[1] : val;
        return (
          <div className="min-w-0 py-0.5">
            <button
              type="button"
              onClick={() => setSelectedQuestion(row)}
              className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-[#5A633C] dark:hover:text-[#A4A77E] transition-colors text-left cursor-pointer truncate block max-w-full"
            >
              {qTitle}
            </button>
            <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate mt-0.5">
              {row.question}
            </p>
          </div>
        );
      },
    },
    {
      key: 'type',
      label: 'Type',
      sortable: true,
      width: '18%',
      render: (val) => (
        <BadgePill variant="olive" dot={false}>
          {val || 'Single Choice'}
        </BadgePill>
      ),
    },
    {
      key: 'options',
      label: 'Options',
      sortable: false,
      width: '16%',
      render: (val) => {
        const opts = val || [];
        const correctCount = opts.filter((o) => o.isCorrect).length;
        return (
          <span className="text-xs font-sans text-slate-700 dark:text-slate-300 tabular-nums">
            {opts.length} options · {correctCount} correct
          </span>
        );
      },
    },
    {
      key: 'id',
      label: 'Order',
      sortable: false,
      width: '14%',
      render: (_, row) => (
        <div
          className="inline-flex items-center border border-slate-200 dark:border-[#383E47] rounded-lg overflow-hidden bg-white dark:bg-[#22262C]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => moveQuestion(row.orderIndex, 'up')}
            disabled={row.orderIndex === 0}
            aria-label="Move question up"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2B3037] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => moveQuestion(row.orderIndex, 'down')}
            disabled={row.orderIndex === activeQuestions.length - 1}
            aria-label="Move question down"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2B3037] disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-l border-slate-200 dark:border-[#383E47] cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // Shared table renderer for section and standalone question groups
  const renderQuestionsTable = (rows) => (
    <div className="overflow-x-auto bg-white dark:bg-[#1A1D21]">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
            <th className="py-2.5 pl-4 pr-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-14">
              #
            </th>
            <th className="py-2.5 px-3 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Question
            </th>
            <th className="py-2.5 px-3 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-36">
              Type
            </th>
            <th className="py-2.5 px-3 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-36">
              Options
            </th>
            <th className="py-2.5 px-3 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-24">
              Order
            </th>
            <th className="py-2.5 pl-2 pr-4 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right w-16">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
          {rows.map((row) => {
            const qTitle = (row.title || '').includes(': ')
              ? row.title.split(': ')[1]
              : row.title;
            const opts = row.options || [];
            const correctCount = opts.filter((o) => o.isCorrect).length;
            return (
              <tr
                key={row.id}
                className="hover:bg-[#F7F9F4] dark:hover:bg-white/[0.03] transition-colors"
              >
                <td className="py-3 pl-4 pr-2 align-middle">
                  <span className="w-7 h-7 rounded-lg bg-[#F3F5EC] text-[#4E5637] border border-[#A4A77E]/40 dark:bg-[#A4A77E]/15 dark:text-[#C5CAB0] inline-flex items-center justify-center font-sans font-bold text-[11px] tabular-nums">
                    {String(row.orderIndex + 1).padStart(2, '0')}
                  </span>
                </td>
                <td className="py-3 px-3 align-middle min-w-[220px] max-w-md">
                  <button
                    type="button"
                    onClick={() => setSelectedQuestion(row)}
                    className="font-bold text-xs text-slate-900 dark:text-white hover:text-[#5A633C] dark:hover:text-[#A4A77E] transition-colors text-left cursor-pointer truncate block max-w-full"
                  >
                    {qTitle}
                  </button>
                  <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate mt-0.5">
                    {row.question}
                  </p>
                </td>
                <td className="py-3 px-3 align-middle">
                  <BadgePill variant="olive" dot={false}>
                    {row.type}
                  </BadgePill>
                </td>
                <td className="py-3 px-3 align-middle">
                  <span className="text-xs font-sans text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {opts.length} options · {correctCount} correct
                  </span>
                </td>
                <td className="py-3 px-3 align-middle">
                  <div className="inline-flex items-center border border-slate-200 dark:border-[#383E47] rounded-lg overflow-hidden bg-white dark:bg-[#22262C]">
                    <button
                      type="button"
                      onClick={() => moveQuestion(row.orderIndex, 'up')}
                      disabled={row.orderIndex === 0}
                      aria-label="Move question up"
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2B3037] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQuestion(row.orderIndex, 'down')}
                      disabled={row.orderIndex === activeQuestions.length - 1}
                      aria-label="Move question down"
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2B3037] disabled:opacity-30 disabled:cursor-not-allowed transition-colors border-l border-slate-200 dark:border-[#383E47] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
                <td className="py-3 pl-2 pr-4 align-middle text-right">
                  <RowActionsMenu
                    items={[
                      {
                        label: 'View Question',
                        icon: Eye,
                        onClick: () => setSelectedQuestion(row),
                      },
                      {
                        label: 'Edit Question',
                        icon: Edit,
                        onClick: () => handleOpenEditQuestionModal(row),
                      },
                      { divider: true },
                      {
                        label: 'Delete',
                        icon: Trash2,
                        variant: 'danger',
                        onClick: () => handleDeleteQuestion(row.id),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  // Contractor Results Table Columns
  const contractorColumns = [
    {
      key: 'contractorName',
      label: 'Contractor',
      sortable: true,
      width: '26%',
      render: (val, row) => (
        <div className="flex items-center gap-3">
          <Avatar src={row.avatar} name={val} size="sm" rounded="full" />
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white truncate text-xs">
              {val}
            </div>
            <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
              {row.company || 'Certified HVAC Technician'}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'videoProgress',
      label: 'Video Progress',
      sortable: true,
      width: '18%',
      render: (val, row) => {
        const pct = row.videoCompleted ? 100 : val || 0;
        return (
          <div className="space-y-1.5 max-w-[160px]">
            <div className="flex items-center justify-between text-xs font-sans tabular-nums">
              <span className="font-medium text-slate-700 dark:text-slate-300">{pct}% Complete</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all ${pct === 100 ? 'bg-[#A4A77E]' : 'bg-[#C2B59B]'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'score',
      label: 'Score',
      sortable: true,
      width: '13%',
      render: (val, row) => (
        <span className="font-sans text-xs font-bold text-slate-900 dark:text-white tabular-nums">
          {val} / {row.maxScore || activeQuestions.length || 10}
        </span>
      ),
    },
    {
      key: 'attemptCount',
      label: 'Attempts',
      sortable: true,
      width: '12%',
      render: (val) => {
        const count = Number(val) || 0;
        return (
          <BadgePill variant="slate" className="tabular-nums">
            {count} {count === 1 ? 'Attempt' : 'Attempts'}
          </BadgePill>
        );
      },
    },
    {
      key: 'resultStatus',
      label: 'Result',
      sortable: true,
      width: '13%',
      render: (val) => <StatusPill status={val} size="xs" />,
    },
    {
      key: 'completedAt',
      label: 'Last Attempt',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-sans">
          {formatAttemptTimestamp(val)}
        </span>
      ),
    },
  ];

  const segmentedTabs = (
    <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs flex-shrink-0">
      {[
        {
          id: 'questions',
          title: 'Questions',
          icon: HelpCircle,
          badge: activeQuestions.length,
        },
        {
          id: 'results',
          title: 'Results',
          icon: CheckCircle,
          badge: activeResults.length,
        },
      ].map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`group relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold tracking-tight whitespace-nowrap border transition-colors duration-150 cursor-pointer ${isActive
              ? 'bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] border-[#5A633C] dark:border-[#A4A77E] shadow-xs'
              : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-[#F3F5F0] dark:hover:bg-[#232721]'
              }`}
          >
            <Icon
              className={`w-3.5 h-3.5 flex-shrink-0 transition-colors ${isActive
                ? 'text-white dark:text-[#121417]'
                : 'text-slate-400 dark:text-slate-500 group-hover:text-[#5A633C] dark:group-hover:text-[#A4A77E]'
                }`}
            />
            <span className="font-sans">{tab.title}</span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-transparent leading-none transition-colors tabular-nums ${isActive
                ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#121417]'
                : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                }`}
            >
              {tab.badge}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in w-full">
      {/* Header with Back Arrow in Icon Box */}
      <PageHeader
        compact
        leading={
          <IconButton
            icon={ArrowLeft}
            variant="olive"
            size="lg"
            iconClassName="w-5 h-5"
            onClick={onBack}
            title="Back to Assessments"
            aria-label="Back to Assessments"
          />
        }
        title={
          <span className="inline-flex items-center gap-2.5 flex-wrap">
            <span>{assessment.title}</span>
            <StatusPill
              status={assessment.status || 'Active'}
              size="xs"
              className="leading-none py-1"
            />
          </span>
        }
        subtitle={assessment.description}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="secondary"
              size="md"
              icon={Edit}
              onClick={() => onEditAssessment(assessment)}
            >
              Edit Details
            </Button>
            {questionLayout !== 'flat' && !hideSectionSelect && (
              <Button
                variant="secondary"
                size="md"
                icon={Layers}
                onClick={handleOpenAddSection}
              >
                Add Section
              </Button>
            )}
            {questionLayout !== 'sections' && (
              <Button
                variant="primary"
                size="md"
                icon={Plus}
                onClick={() => handleOpenAddQuestionModal()}
              >
                Add Question
              </Button>
            )}
          </div>
        }
      />

      {/* Executive Overview & Media Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full items-stretch">
        {/* Left: Training Video Module Card */}
        <SectionCard
          variant="elevated"
          className="lg:col-span-7 !p-4 sm:!p-5 border-t-2 border-t-emerald-500/80 flex flex-col sm:flex-row sm:items-center gap-4"
        >
          {/* Interactive Video Player / Poster (Balanced 16:9) */}
          <div className="relative w-full sm:w-72 md:w-[320px] aspect-video rounded-xl bg-slate-950 border border-slate-200/80 dark:border-white/15 flex items-center justify-center overflow-hidden flex-shrink-0 shadow-sm group">
            {isPlayingVideo && playableVideoUrl ? (
              <video
                key={playableVideoUrl}
                src={playableVideoUrl}
                controls
                autoPlay
                playsInline
                onEnded={() => setIsPlayingVideo(false)}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <>
                {playableVideoUrl ? (
                  <video
                    key={`thumb-${playableVideoUrl}`}
                    src={`${playableVideoUrl}#t=0.5`}
                    preload="metadata"
                    muted
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover bg-black"
                  />
                ) : (
                  <div className="absolute inset-0 bg-slate-900" />
                )}
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors" />
                <button
                  type="button"
                  onClick={() => {
                    if (!playableVideoUrl) {
                      setVideoForm({
                        url: assessment.videoUrl || '',
                        fileName: assessment.videoFileName || '',
                      });
                      setIsReplaceVideoOpen(true);
                      return;
                    }
                    setIsPlayingVideo(true);
                  }}
                  className="relative z-10 w-11 h-11 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform cursor-pointer"
                  title={playableVideoUrl ? 'Play training video' : 'Upload or add training video'}
                  aria-label={playableVideoUrl ? 'Play training video' : 'Upload or add training video'}
                >
                  <Play className="w-5 h-5 ml-0.5 fill-current" />
                </button>
                <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-semibold text-white/90 tracking-wide backdrop-blur-xs">
                  {playableVideoUrl ? 'TRAINING VIDEO' : 'NO VIDEO SET'}
                </span>
              </>
            )}

            {playableVideoUrl && (
              <button
                type="button"
                onClick={() => {
                  setIsPlayingVideo(false);
                  setIsVideoModalOpen(true);
                }}
                className="absolute top-2 right-2 z-20 p-1.5 rounded-lg bg-black/50 hover:bg-black/75 text-white/90 backdrop-blur-xs transition-colors cursor-pointer"
                title="Open full video player"
                aria-label="Open full video player"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Video Metadata & Actions */}
          <div className="min-w-0 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Required Video Module
                </span>
                <StatusPill status={assessment.videoStatus || 'Active'} size="xs" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                {assessment.videoTitle || assessment.title}
              </h3>
              <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                {assessment.videoFileName || assessment.videoUrl || 'No stream URL configured yet'}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/10 flex-wrap">
              {playableVideoUrl && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={Play}
                  onClick={() => setIsVideoModalOpen(true)}
                >
                  Watch
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                icon={Video}
                onClick={() => {
                  setVideoForm({
                    url: assessment.videoUrl || '',
                    fileName: assessment.videoFileName || '',
                  });
                  setIsReplaceVideoOpen(true);
                }}
              >
                Replace Video
              </Button>
            </div>
          </div>
        </SectionCard>

        {/* Right: Assessment Summary & Passing Criteria Card */}
        <SectionCard
          variant="elevated"
          className="lg:col-span-5 !p-4 sm:!p-5 border-t-2 border-t-[#A4A77E] flex flex-col justify-between gap-4"
        >
          {/* Top 2-Column Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#14171A] border border-slate-200/80 dark:border-white/10">
              <span className="text-[10.5px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Question Bank
              </span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white font-sans tabular-nums mt-0.5">
                {activeQuestions.length}
                {assessment.totalQuestions ? ` / ${assessment.totalQuestions}` : ''}
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1">
                  Items
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                {assessment.totalMarks || activeQuestions.length} marks · {questionLayoutLabel}
                {questionLayout !== 'flat' ? ` (${sectionsList.length} sec)` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#14171A] border border-slate-200/80 dark:border-white/10">
              <span className="text-[10.5px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Pass Rate
              </span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white font-sans tabular-nums mt-0.5">
                {detailMetrics.passRate}%
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {detailMetrics.passedCount} of {activeResults.length} passed
              </p>
            </div>
          </div>

          {/* Bottom Row: Passing Mark Threshold */}
          <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[10.5px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Passing Mark Threshold
              </span>
              {isEditingPassMark ? (
                <div className="flex items-center gap-1.5 mt-1.5">
                  <input
                    type="number"
                    min="1"
                    max={assessment.totalMarks || activeQuestions.length || 10}
                    value={tempPassMark}
                    onChange={(e) => setTempPassMark(Number(e.target.value))}
                    className="w-16 h-8 px-2 text-sm font-sans font-bold tabular-nums rounded-xl border border-[#A4A77E] bg-white dark:bg-[#1A1D21] text-slate-900 dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Check}
                    onClick={() => {
                      const maxQ = assessment.totalMarks || activeQuestions.length || 10;
                      const parsed = Number(tempPassMark);
                      if (!Number.isInteger(parsed) || parsed < 1 || parsed > maxQ) {
                        addToast(`Passing threshold must be a whole number between 1 and ${maxQ}`, 'error');
                        return;
                      }
                      onUpdateAssessment((a) => ({ ...a, passMark: parsed }));
                      setIsEditingPassMark(false);
                      addToast(`Passing threshold updated to ${parsed} / ${maxQ}`, 'success');
                    }}
                    aria-label="Save passing mark"
                    className="!px-2.5"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={X}
                    onClick={() => setIsEditingPassMark(false)}
                    aria-label="Cancel editing passing mark"
                    className="!px-2"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xl font-extrabold text-slate-900 dark:text-white font-sans tabular-nums">
                    {assessment.passMark} / {assessment.totalMarks || activeQuestions.length || 1}
                  </span>
                  <BadgePill variant="amber" dot={false}>
                    {detailMetrics.passPct}% to pass
                  </BadgePill>
                  <button
                    type="button"
                    onClick={() => {
                      setTempPassMark(assessment.passMark);
                      setIsEditingPassMark(true);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title="Edit passing mark"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50 flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
        </SectionCard>
      </div>

      {/* TAB 1: Questions (Flat DataTable OR Sections / Mixed View) */}
      {activeTab === 'questions' && questionLayout === 'flat' && (
        <DataTable
          compact
          alignFiltersLeft
          showViewToggle={false}
          searchMaxWidthClass="md:max-w-xs"
          columns={flatQuestionColumns}
          data={formattedQuestions}
          searchPlaceholder="Search questions..."
          activeFilters={flatQuestionFilters}
          onFilterChange={(key, value) =>
            setFlatQuestionFilters((prev) => ({ ...prev, [key]: value }))
          }
          actions={segmentedTabs}
          filters={[
            {
              key: 'type',
              label: 'All Types',
              options: [
                { value: 'Single Choice', label: 'Single Choice' },
                { value: 'Multiple Choice', label: 'Multiple Choice' },
              ],
            },
          ]}
          emptyTitle="No questions in this assessment"
          emptyMessage="Add your first assessment question based on the training video to evaluate contractors."
          onRowClick={(row) => setSelectedQuestion(row)}
          rowActions={(row) => [
            {
              label: 'View Question',
              icon: Eye,
              onClick: () => setSelectedQuestion(row),
            },
            {
              label: 'Edit Question',
              icon: Edit,
              onClick: () => handleOpenEditQuestionModal(row),
            },
            { divider: true },
            {
              label: 'Delete',
              icon: Trash2,
              variant: 'danger',
              onClick: () => handleDeleteQuestion(row.id),
            },
          ]}
        />
      )}

      {activeTab === 'questions' && questionLayout !== 'flat' && (
        <div className="space-y-4 w-full">
          {/* Toolbar Row: Search & Filters on Left, Segmented Sub-Tabs on Right */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
              <InputField
                isSearch
                size="sm"
                placeholder="Search questions..."
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                onClear={() => setQuestionSearch('')}
                containerClassName="w-full sm:flex-1 md:max-w-xs"
              />
              <div className="relative flex-1 sm:flex-initial min-w-[140px]">
                <CustomSelect
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Sections' },
                    ...(questionLayout === 'mixed'
                      ? [{ value: '__standalone__', label: 'Standalone Questions' }]
                      : []),
                    ...sectionsList.map((s) => ({ value: s.title, label: s.title })),
                  ]}
                  size="sm"
                  className="w-full !h-9 text-xs font-medium shadow-2xs"
                  minWidth={145}
                />
              </div>
              <div className="relative flex-1 sm:flex-initial min-w-[130px]">
                <CustomSelect
                  value={questionTypeFilter}
                  onChange={(e) => setQuestionTypeFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Types' },
                    { value: 'Single Choice', label: 'Single Choice' },
                    { value: 'Multiple Choice', label: 'Multiple Choice' },
                  ]}
                  size="sm"
                  className="w-full !h-9 text-xs font-medium shadow-2xs"
                  minWidth={130}
                />
              </div>
              {(sectionFilter !== 'all' || questionTypeFilter !== 'all') && (
                <IconButton
                  icon={X}
                  variant="danger"
                  size="md"
                  onClick={() => {
                    setSectionFilter('all');
                    setQuestionTypeFilter('all');
                  }}
                  title="Clear filters"
                  iconClassName="w-3.5 h-3.5"
                />
              )}
            </div>

            <div className="self-start lg:self-auto lg:ml-auto flex-shrink-0">
              {segmentedTabs}
            </div>
          </div>

          {/* Standalone Questions Card (Mixed Mode) */}
          {standaloneQuestions.length > 0 && (
            <SectionCard variant="elevated" className="!p-0 overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 bg-[#F7F8F5] dark:bg-[#1E2228] border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200 inline-flex items-center justify-center font-sans font-bold text-xs flex-shrink-0">
                    Q
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Standalone Questions
                    </h3>
                    <BadgePill variant="slate" dot={false}>
                      {standaloneQuestions.length}{' '}
                      {standaloneQuestions.length === 1 ? 'Question' : 'Questions'}
                    </BadgePill>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Plus}
                  onClick={() => handleOpenAddQuestionModal('')}
                >
                  Add Question
                </Button>
              </div>
              {renderQuestionsTable(standaloneQuestions)}
            </SectionCard>
          )}

          {/* Sections List */}
          {groupedSections.length === 0 && standaloneQuestions.length === 0 ? (
            <SectionCard variant="elevated" className="text-center py-10">
              <div className="w-12 h-12 rounded-2xl bg-[#F3F5EC] dark:bg-[#A4A77E]/15 text-[#4E5637] dark:text-[#C5CAB0] border border-[#A4A77E]/40 flex items-center justify-center mx-auto mb-3">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {activeQuestions.length === 0
                  ? 'No sections or questions yet'
                  : 'No questions match your filters'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {activeQuestions.length === 0
                  ? 'Create a topic section (such as Structural Requirements) or add standalone questions.'
                  : 'Try clearing the search term or section/type filters.'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {activeQuestions.length === 0 ? (
                  <Button variant="primary" size="md" icon={Plus} onClick={handleOpenAddSection}>
                    Add Section
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuestionSearch('');
                      setSectionFilter('all');
                      setQuestionTypeFilter('all');
                    }}
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
            </SectionCard>
          ) : (
            <div className="space-y-4">
              {groupedSections.map((sec, secIdx) => {
                const isCollapsed = Boolean(collapsedSections[sec.title]);
                return (
                  <SectionCard
                    key={sec.id || sec.title}
                    variant="elevated"
                    className="!p-0 overflow-hidden"
                  >
                    {/* Section Header */}
                    <div
                      onClick={() => toggleSection(sec.title)}
                      className="px-4 sm:px-5 py-3.5 bg-[#F7F8F5] dark:bg-[#1E2228] border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F1F3ED] dark:hover:bg-[#232830] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-[#5A633C] text-white dark:bg-[#A4A77E] dark:text-[#121417] inline-flex items-center justify-center font-sans font-bold text-xs tabular-nums flex-shrink-0">
                          S{secIdx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {sec.title}
                            </h3>
                            <BadgePill variant="olive" dot={false}>
                              {sec.questions.length} {sec.questions.length === 1 ? 'Question' : 'Questions'}
                            </BadgePill>
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1.5 flex-shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Plus}
                          onClick={() => handleOpenAddQuestionModal(sec.title)}
                          className="hidden sm:inline-flex"
                        >
                          Add Question
                        </Button>
                        <RowActionsMenu
                          items={[
                            {
                              label: 'Add Question',
                              icon: Plus,
                              onClick: () => handleOpenAddQuestionModal(sec.title),
                            },
                            {
                              label: 'Edit Section',
                              icon: Edit,
                              onClick: () => handleOpenEditSection(sec),
                            },
                            { divider: true },
                            {
                              label: 'Delete Section',
                              icon: Trash2,
                              variant: 'danger',
                              onClick: () => handleDeleteSection(sec),
                            },
                          ]}
                        />
                        <button
                          type="button"
                          onClick={() => toggleSection(sec.title)}
                          aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {isCollapsed ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronUp className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Section Questions Table */}
                    {!isCollapsed && (
                      sec.questions.length === 0 ? (
                        <div className="px-5 py-7 text-center bg-white dark:bg-[#1A1D21]">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            No questions in this section yet.
                          </p>
                          <div className="mt-3">
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Plus}
                              onClick={() => handleOpenAddQuestionModal(sec.title)}
                            >
                              Add Question to {sec.title}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        renderQuestionsTable(sec.questions)
                      )
                    )}
                  </SectionCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Contractor Results (DataTable with Segmented Tabs in Toolbar) */}
      {activeTab === 'results' && (
        <DataTable
          compact
          alignFiltersLeft
          showViewToggle={false}
          searchMaxWidthClass="md:max-w-xs"
          columns={contractorColumns}
          data={activeResults}
          searchPlaceholder="Search contractor or company..."
          activeFilters={resultFilters}
          onFilterChange={(key, value) =>
            setResultFilters((prev) => ({ ...prev, [key]: value }))
          }
          actions={segmentedTabs}
          filters={[
            {
              key: 'resultStatus',
              label: 'Result',
              options: [
                { value: 'Passed', label: 'Passed' },
                { value: 'Failed', label: 'Failed' },
                { value: 'In Progress', label: 'In Progress' },
              ],
            },
          ]}
          onRowClick={(row) => {
            setSelectedAttemptIdx(0);
            setSelectedResult(row);
          }}
          rowActions={(row) => [
            {
              label: 'View Details',
              icon: Eye,
              onClick: () => {
                setSelectedAttemptIdx(0);
                setSelectedResult(row);
              },
            },
            { divider: true },
            {
              label: 'Reset Attempt',
              icon: RotateCcw,
              variant: 'danger',
              onClick: () => handleResetAttempt(row.contractorId, row.contractorName),
            },
          ]}
        />
      )}

      {/* SlideOver: View Question Details */}
      <SlideOverPanel
        isOpen={Boolean(selectedQuestion)}
        onClose={() => setSelectedQuestion(null)}
        title={
          selectedQuestion
            ? (selectedQuestion.title || '').includes(': ')
              ? selectedQuestion.title.split(': ')[1]
              : selectedQuestion.title
            : 'Question Details'
        }
        subtitle={selectedQuestion ? `${selectedQuestion.type || 'Single Choice'} · Question #${(selectedQuestion.orderIndex ?? 0) + 1}` : ''}
        size="md"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setSelectedQuestion(null)}
            >
              Close
            </Button>
            {selectedQuestion && (
              <Button
                variant="primary"
                size="md"
                icon={Edit}
                onClick={() => {
                  const q = selectedQuestion;
                  setSelectedQuestion(null);
                  handleOpenEditQuestionModal(q);
                }}
              >
                Edit Question
              </Button>
            )}
          </div>
        }
      >
        {selectedQuestion && (
          <div className="space-y-4">
            <SectionCard title="Question Prompt">
              <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedQuestion.question}
              </p>
            </SectionCard>

            <SectionCard title={`Answer Options (${(selectedQuestion.options || []).length})`}>
              <div className="space-y-2">
                {(selectedQuestion.options || []).map((opt, optIdx) => {
                  const letter = String.fromCharCode(65 + optIdx);
                  return (
                    <div
                      key={opt.id || optIdx}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${opt.isCorrect
                        ? 'bg-[#F3F5EC] border-[#A4A77E]/60 text-[#3F4F3B] font-semibold dark:bg-[#1E271E] dark:text-[#C5CAB0] dark:border-[#4E5E4B]'
                        : 'bg-white dark:bg-[#1E2227] border-slate-200 dark:border-[#383E47] text-slate-700 dark:text-slate-300'
                        }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center flex-shrink-0 ${opt.isCorrect
                            ? 'bg-[#5A633C] text-white dark:bg-[#A4A77E] dark:text-[#121417]'
                            : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                            }`}
                        >
                          {letter}
                        </span>
                        <span className="break-words">{opt.text}</span>
                      </div>

                      {opt.isCorrect && (
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <CheckCircle2 className="w-4 h-4 text-[#5A633C] dark:text-[#A4A77E]" />
                          <BadgePill variant="olive" dot={false}>
                            Correct
                          </BadgePill>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </SectionCard>

            {selectedQuestion.explanation && (
              <SectionCard title="Technical Explanation">
                <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <BookOpen className="w-4 h-4 text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{selectedQuestion.explanation}</p>
                </div>
              </SectionCard>
            )}
          </div>
        )}
      </SlideOverPanel>

      {/* SlideOver: Add / Edit Question */}
      <SlideOverPanel
        isOpen={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        title={editingQuestion ? 'Edit Question' : 'Add New Question'}
        subtitle="Configure question text, multiple choice options, and correct answers."
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsQuestionModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="question-form"
              variant="primary"
              size="md"
              icon={Check}
            >
              {editingQuestion ? 'Update Question' : 'Save Question'}
            </Button>
          </div>
        }
      >
        <form id="question-form" noValidate onSubmit={handleSaveQuestion} className="space-y-4 text-xs">
          {questionLayout !== 'flat' && !hideSectionSelect && (
            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Section
              </label>
              <CustomSelect
                value={questionFormData.section}
                onChange={(e) => {
                  setQuestionFormData({ ...questionFormData, section: e.target.value });
                  if (questionErrors.section) {
                    setQuestionErrors((prev) => ({ ...prev, section: undefined }));
                  }
                }}
                className="w-full"
                size="lg"
              >
                {questionLayout === 'mixed' && (
                  <option value="">No Section (Standalone Question)</option>
                )}
                {questionLayout === 'sections' && sectionsList.length === 0 && (
                  <option value="">Select a section...</option>
                )}
                {sectionsList.map((sec) => (
                  <option key={sec.id || sec.title} value={sec.title}>
                    {sec.title}
                  </option>
                ))}
                {!sectionsList.some((s) => s.title === questionFormData.section) &&
                  questionFormData.section && (
                    <option value={questionFormData.section}>{questionFormData.section}</option>
                  )}
              </CustomSelect>
              {questionErrors.section && (
                <p className="text-[11px] font-medium text-red-500 mt-1">{questionErrors.section}</p>
              )}
            </div>
          )}

          <InputField
            label="Question Title / Topic"
            required
            error={questionErrors.title}
            placeholder="e.g. Refrigerant Line Sizing Standards"
            value={questionFormData.title}
            onChange={(e) => {
              setQuestionFormData({ ...questionFormData, title: e.target.value });
              if (questionErrors.title) {
                setQuestionErrors((prev) => ({ ...prev, title: undefined }));
              }
            }}
          />

          <InputField
            label="Full Question Text"
            required
            error={questionErrors.question}
            multiline
            rows={2}
            placeholder="Enter the complete question prompt shown to technicians..."
            value={questionFormData.question}
            onChange={(e) => {
              setQuestionFormData({ ...questionFormData, question: e.target.value });
              if (questionErrors.question) {
                setQuestionErrors((prev) => ({ ...prev, question: undefined }));
              }
            }}
          />

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Question Type
            </label>
            <CustomSelect
              value={questionFormData.type}
              onChange={(e) => {
                const nextType = e.target.value;
                setQuestionFormData((prev) => {
                  if (nextType === 'Single Choice') {
                    let seenCorrect = false;
                    return {
                      ...prev,
                      type: nextType,
                      options: prev.options.map((opt) => {
                        if (opt.isCorrect && !seenCorrect) {
                          seenCorrect = true;
                          return opt;
                        }
                        return { ...opt, isCorrect: false };
                      }),
                    };
                  }
                  const nextOptions = [...prev.options];
                  while (nextOptions.length < 3) {
                    nextOptions.push({
                      id: `opt-${Date.now()}-${nextOptions.length + 1}`,
                      text: '',
                      isCorrect: false,
                    });
                  }
                  return { ...prev, type: nextType, options: nextOptions };
                });
                if (questionErrors.options) {
                  setQuestionErrors((prev) => ({ ...prev, options: undefined }));
                }
              }}
              className="w-full"
              size="lg"
            >
              <option value="Single Choice">Single Choice (1 Correct Answer)</option>
              <option value="Multiple Choice">Multiple Choice (Multiple Correct)</option>
            </CustomSelect>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <div>
                <label className="font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Answer Options <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {questionFormData.type === 'Single Choice'
                    ? 'Select the circle next to the 1 correct answer'
                    : 'Check the boxes next to correct answers (leave at least 1 unchecked)'}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon={Plus}
                onClick={handleAddOption}
              >
                Add Option
              </Button>
            </div>

            <div className="space-y-2">
              {questionErrors.options && (
                <p className="text-[11px] font-medium text-red-500">{questionErrors.options}</p>
              )}
              {questionFormData.options.map((opt, idx) => {
                const isBlankErr = Boolean(questionErrors.options) && !opt.text.trim();
                const isMultiple = questionFormData.type !== 'Single Choice';
                const currentCorrectCount = questionFormData.options.filter((o) => o.isCorrect).length;
                const isToggleDisabled = isMultiple && !opt.isCorrect && currentCorrectCount + 1 >= questionFormData.options.length;
                return (
                  <div
                    key={opt.id || idx}
                    className="flex items-center gap-2.5"
                  >
                    <button
                      type="button"
                      aria-disabled={isToggleDisabled}
                      onClick={() => {
                        handleOptionToggleCorrect(idx);
                        if (questionErrors.options) {
                          setQuestionErrors((prev) => ({ ...prev, options: undefined }));
                        }
                      }}
                      className={`w-5 h-5 ${questionFormData.type === 'Single Choice' ? 'rounded-full' : 'rounded-md'
                        } flex items-center justify-center border transition-colors flex-shrink-0 ${isToggleDisabled
                          ? 'opacity-40 cursor-not-allowed border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-[#1A1D21]'
                          : opt.isCorrect
                            ? 'cursor-pointer bg-[#5A633C] dark:bg-[#A4A77E] border-[#5A633C] dark:border-[#A4A77E] text-white dark:text-[#121417]'
                            : 'cursor-pointer border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1A1D21]'
                        }`}
                      title={
                        isToggleDisabled
                          ? 'At least 1 option must remain incorrect'
                          : opt.isCorrect
                            ? 'Marked as correct'
                            : 'Click to mark as correct'
                      }
                    >
                      {opt.isCorrect && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <div className="relative flex-1">
                      <input
                        type="text"
                        required
                        placeholder={`Enter option ${idx + 1} text...`}
                        value={opt.text}
                        onChange={(e) => {
                          handleOptionTextChange(idx, e.target.value);
                          if (questionErrors.options) {
                            setQuestionErrors((prev) => ({ ...prev, options: undefined }));
                          }
                        }}
                        className={`w-full pl-3 ${opt.isCorrect ? 'pr-20' : 'pr-3'} py-2 text-xs sm:text-sm rounded-xl border text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:outline-none focus:ring-2 focus:ring-[#5A633C]/20 focus:border-[#5A633C] dark:focus:border-[#A4A77E] ${isBlankErr
                          ? 'border-red-500 bg-red-50/40 dark:bg-red-950/20'
                          : opt.isCorrect
                            ? 'border-[#A4A77E] bg-[#A4A77E]/10 dark:bg-[#A4A77E]/15'
                            : 'border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21]'
                          }`}
                      />
                      {opt.isCorrect && (
                        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                          <BadgePill variant="olive" dot={false}>
                            Correct
                          </BadgePill>
                        </div>
                      )}
                    </div>

                    {questionFormData.options.length > minOptionsCount && (
                      <button
                        type="button"
                        onClick={() => {
                          handleRemoveOption(idx);
                          if (questionErrors.options) {
                            setQuestionErrors((prev) => ({ ...prev, options: undefined }));
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        title="Remove option"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <InputField
            label="Optional Explanation"
            multiline
            rows={2}
            placeholder="Provide technical reference or why this answer is correct..."
            value={questionFormData.explanation}
            onChange={(e) => setQuestionFormData({ ...questionFormData, explanation: e.target.value })}
          />
        </form>
      </SlideOverPanel>

      {/* SlideOver: Replace Training Video */}
      <SlideOverPanel
        isOpen={isReplaceVideoOpen}
        onClose={() => setIsReplaceVideoOpen(false)}
        title="Replace Training Video"
        subtitle="Upload a new training video or paste a stream URL for this assessment."
        size="md"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsReplaceVideoOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={Check}
              onClick={() => {
                const trimmedUrl = videoForm.url.trim();
                if (!trimmedUrl && !videoForm.fileName) {
                  setVideoErrors({ url: 'Upload a video file or enter a valid stream URL' });
                  addToast('Please upload a video or enter a valid URL', 'error');
                  return;
                }
                if (!videoForm.fileName && trimmedUrl) {
                  try {
                    const parsed = new URL(trimmedUrl);
                    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                      throw new Error('Invalid protocol');
                    }
                  } catch {
                    setVideoErrors({ url: 'Enter a valid http:// or https:// video URL' });
                    addToast('Please enter a valid video URL', 'error');
                    return;
                  }
                }
                setVideoErrors({});
                onUpdateAssessment((a) => ({
                  ...a,
                  videoUrl: trimmedUrl,
                  videoFileName: videoForm.fileName || '',
                  videoStatus: 'Updated',
                }));
                setIsPlayingVideo(false);
                setIsReplaceVideoOpen(false);
                addToast('Training video updated successfully', 'success');
              }}
            >
              Save Video
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <SectionCard title="Training Video Source">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Upload Video File or Paste URL
              </span>
              <input
                ref={replaceVideoFileRef}
                type="file"
                accept="video/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!file.type.startsWith('video/')) {
                    addToast('Please select a valid video file (MP4, WebM, MOV)', 'error');
                    e.target.value = '';
                    return;
                  }
                  if (file.size > 200 * 1024 * 1024) {
                    addToast('Video file size must be under 200 MB', 'error');
                    e.target.value = '';
                    return;
                  }
                  const uploaded = await uploadTrainingVideoFile(file, assessment.id);
                  setVideoForm({ url: uploaded.url, fileName: file.name });
                  setVideoErrors({});
                  addToast(`Selected video "${file.name}"`, 'success');
                  e.target.value = '';
                }}
                className="hidden"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Upload}
                onClick={() => replaceVideoFileRef.current?.click()}
              >
                Upload Video
              </Button>
            </div>

            {videoForm.fileName && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#F3F5EC] dark:bg-[#A4A77E]/15 border border-[#A4A77E]/40 text-[11px] font-medium text-[#4E5637] dark:text-[#C5CAB0]">
                <span className="truncate">Uploaded: {videoForm.fileName}</span>
                <button
                  type="button"
                  onClick={() => setVideoForm({ url: '', fileName: '' })}
                  className="text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer flex-shrink-0"
                >
                  Remove
                </button>
              </div>
            )}

            <InputField
              label="Asset Stream URL"
              type="url"
              error={videoErrors.url}
              placeholder="https://cdn.notech-hvac.com/training/v2-2026.mp4"
              value={videoForm.fileName ? '' : videoForm.url}
              onChange={(e) => {
                setVideoForm({ url: e.target.value, fileName: '' });
                if (videoErrors.url) setVideoErrors({});
              }}
            />

            {videoForm.url && (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#383E47] bg-black aspect-video w-full">
                <video
                  key={videoForm.url}
                  src={videoForm.url}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </SectionCard>
        </div>
      </SlideOverPanel>

      {/* Full Video Player Modal */}
      {isVideoModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            />
            <div
              role="dialog"
              aria-modal="true"
              className="relative z-10 w-full max-w-3xl rounded-2xl bg-white dark:bg-[#1A1D21] border border-slate-200 dark:border-[#383E47] shadow-2xl overflow-hidden animate-fade-in"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-[#2B3037] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {assessment.title} — Training Video
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {assessment.videoFileName || assessment.videoUrl || 'Training module preview'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsVideoModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close video player"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-black aspect-video w-full">
                <video
                  key={`modal-${playableVideoUrl}`}
                  src={playableVideoUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* SlideOver: Contractor Scorecard Details */}
      {(() => {
        const attemptsList = selectedResult?.attempts?.length
          ? selectedResult.attempts
          : selectedResult
            ? [selectedResult]
            : [];
        const safeAttemptIdx =
          selectedAttemptIdx >= 0 && selectedAttemptIdx < attemptsList.length
            ? selectedAttemptIdx
            : 0;
        const activeAttempt = attemptsList[safeAttemptIdx] || selectedResult;
        const totalAttemptCount =
          selectedResult?.attemptCount ?? attemptsList.length;

        return (
          <SlideOverPanel
            isOpen={Boolean(selectedResult)}
            onClose={() => {
              setSelectedResult(null);
              setSelectedAttemptIdx(0);
            }}
            title={selectedResult?.contractorName || 'Scorecard Details'}
            subtitle={
              selectedResult
                ? `${selectedResult.company || 'Certified HVAC Technician'} · Completed: ${formatAttemptTimestamp(activeAttempt?.completedAt || selectedResult.completedAt)}`
                : ''
            }
            size="md"
            footer={
              <div className="flex items-center justify-between gap-3 w-full">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setSelectedResult(null);
                    setSelectedAttemptIdx(0);
                  }}
                >
                  Close
                </Button>
                {selectedResult && (
                  <Button
                    variant="danger"
                    size="md"
                    icon={RotateCcw}
                    onClick={() => {
                      const target = selectedResult;
                      setSelectedResult(null);
                      setSelectedAttemptIdx(0);
                      handleResetAttempt(target.contractorId, target.contractorName);
                    }}
                  >
                    Reset Attempt
                  </Button>
                )}
              </div>
            }
          >
            {selectedResult && activeAttempt && (
              <div className="space-y-4">
                <SectionCard
                  title="Assessment Summary"
                  action={
                    <BadgePill variant="slate" className="tabular-nums">
                      {totalAttemptCount} {totalAttemptCount === 1 ? 'Attempt' : 'Attempts'}
                    </BadgePill>
                  }
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={selectedResult.avatar}
                        name={selectedResult.contractorName}
                        size="md"
                        rounded="xl"
                      />
                      <div className="min-w-0">
                        <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                          {attemptsList.length > 1
                            ? `Attempt ${attemptsList.length - safeAttemptIdx} of ${attemptsList.length}`
                            : 'Final Assessment Score'}
                        </span>
                        <span
                          className={`text-xl font-extrabold font-sans tabular-nums ${activeAttempt.passed
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                            }`}
                        >
                          {activeAttempt.score} / {activeAttempt.maxScore || activeQuestions.length || 10}
                        </span>
                      </div>
                    </div>
                    <StatusPill status={activeAttempt.passed ? 'Passed' : 'Failed'} size="md" />
                  </div>
                </SectionCard>

                {attemptsList.length > 1 && (
                  <SectionCard title={`Attempt History (${attemptsList.length})`}>
                    <div className="space-y-2">
                      {attemptsList.map((attempt, idx) => {
                        const isSelected = idx === safeAttemptIdx;
                        const attemptNum = attemptsList.length - idx;
                        return (
                          <button
                            key={attempt.id || idx}
                            type="button"
                            onClick={() => setSelectedAttemptIdx(idx)}
                            className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${isSelected
                              ? 'bg-[#F3F5EC] border-[#A4A77E] dark:bg-[#1E271E] dark:border-[#A4A77E]/60'
                              : 'bg-white border-slate-200/80 hover:bg-slate-50 dark:bg-[#22262C] dark:border-white/10 dark:hover:bg-white/5'
                              }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900 dark:text-white">
                                  Attempt #{attemptNum}
                                </span>
                                {idx === 0 && (
                                  <BadgePill variant="slate">Latest</BadgePill>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                                {formatAttemptTimestamp(attempt.completedAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                                {attempt.score} / {attempt.maxScore || activeQuestions.length || 10}
                              </span>
                              <StatusPill status={attempt.passed ? 'Passed' : 'Failed'} size="xs" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </SectionCard>
                )}

                <SectionCard title={`Question Responses (${(activeAttempt.breakdown || []).length} Items)`}>
                  {(activeAttempt.breakdown || []).length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No question responses recorded yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {(activeAttempt.breakdown || []).map((b) => (
                        <div
                          key={b.qId}
                          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${b.correct
                            ? 'bg-[#F3F5EC] border-[#A4A77E]/60 text-[#3F4F3B] dark:bg-[#1E271E] dark:text-[#C5CAB0] dark:border-[#4E5E4B]'
                            : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/50'
                            }`}
                        >
                          <span className="font-sans font-bold tabular-nums">Q{b.qId}</span>
                          <span className="font-semibold">{b.correct ? '✓ Correct' : '✗ Incorrect'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </SectionCard>
              </div>
            )}
          </SlideOverPanel>
        );
      })()}

      {/* SlideOver: Add / Edit Section */}
      <SlideOverPanel
        isOpen={isSectionModalOpen}
        onClose={() => setIsSectionModalOpen(false)}
        title={editingSection ? 'Edit Section' : 'Create New Section'}
        subtitle="Group related assessment questions into a dedicated topic section."
        size="md"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsSectionModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="section-form"
              variant="primary"
              size="md"
              icon={Check}
            >
              {editingSection ? 'Update Section' : 'Create Section'}
            </Button>
          </div>
        }
      >
        <form id="section-form" noValidate onSubmit={handleSaveSection} className="space-y-4">
          <SectionCard title="Section Details">
            <InputField
              label="Section Title"
              required
              error={sectionErrors.title}
              placeholder="e.g. Structural Requirements"
              value={sectionForm.title}
              onChange={(e) => {
                setSectionForm({ ...sectionForm, title: e.target.value });
                if (sectionErrors.title) setSectionErrors({});
              }}
            />
          </SectionCard>
        </form>
      </SlideOverPanel>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState({ isOpen: false, type: null, payload: null })}
        onConfirm={handleConfirmAction}
        title={
          confirmState.type === 'deleteSection'
            ? 'Delete Section?'
            : confirmState.type === 'deleteQuestion'
              ? 'Delete Question?'
              : 'Reset Assessment Attempt?'
        }
        message={
          confirmState.type === 'deleteSection'
            ? `This will remove "${confirmState.payload?.title || 'this section'}" and all questions inside it.`
            : confirmState.type === 'deleteQuestion'
              ? 'This question will be removed from this assessment.'
              : `This will reset the score and video progress for ${confirmState.payload?.contractorName || 'this contractor'}.`
        }
        confirmLabel={
          confirmState.type === 'deleteSection'
            ? 'Delete Section'
            : confirmState.type === 'deleteQuestion'
              ? 'Delete Question'
              : 'Reset Attempt'
        }
        variant="danger"
      />
    </div>
  );
};
