import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Save,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { CustomSelect } from '../../components/common/CustomSelect';
import { Button } from '../../components/common/Button';
import { BadgePill } from '../../components/common/BadgePill';
import { SectionCard } from '../../components/common/SectionCard';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { useApp } from '../../context/AppContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const STORAGE_KEY = 'notech_popular_topics_v1';

const DEFAULT_TOPICS = [
  {
    id: 'topic-1',
    title: 'System Installation',
    summary: '4-bay modular chassis with zero brazing and quick-latch serviceability.',
    points: [
      '2×6 wood or steel level platform with 24" clear front access.',
      '208/230V Single-Phase (2.0–3.0T) or 1-Ph/3-Ph (3.5–5.0T), max 80 ft line-set.',
      '4 hot-swappable bays: Blower, Heating, Evaporator Coil, and MERV-13 Filtration.',
    ],
    status: 'Published',
    sortOrder: 1,
  },
  {
    id: 'topic-2',
    title: 'Reservation Help',
    summary: 'Lock your production batch slot with a refundable $200 deposit.',
    points: [
      '$200 refundable reservation fee secures your queue position & batch code.',
      'Track production progress & estimated delivery dates in My Reservations.',
      'Pay remaining balance & schedule a 3-hour installation window once ready.',
    ],
    status: 'Published',
    sortOrder: 2,
  },
  {
    id: 'topic-3',
    title: 'Contractor Onboarding',
    summary: 'Become a certified No-Tech HVAC installation & maintenance partner.',
    points: [
      'Submit EPA Section 608 license & Certificate of Insurance (COI).',
      'Pass the 10-question modular protocol & RFID certification quiz.',
      'Get matched automatically to regional installations & bay swaps.',
    ],
    status: 'Published',
    sortOrder: 3,
  },
  {
    id: 'topic-4',
    title: 'Troubleshooting & RFID',
    summary: 'Rapid diagnostics and compartment verification via onboard RFID.',
    points: [
      'Run a 4-bay continuity & Delta-T airflow test to isolate any fault.',
      'Each compartment carries a unique RFID tag for warranty & swap tracking.',
      'Technicians scan replacement bays on-site to reset the swap cycle.',
    ],
    status: 'Published',
    sortOrder: 4,
  },
  {
    id: 'topic-5',
    title: 'Product Information',
    summary: 'Modular tonnage tiers and flexible airflow configurations.',
    points: [
      'Available in 2.0 to 5.0 Ton capacities for residential & light commercial.',
      'Supports Upflow, Downflow, and Horizontal crawlspace configurations.',
      'Tool-free bay swaps keep downtime under 30 minutes.',
    ],
    status: 'Published',
    sortOrder: 5,
  },
];

const getLocalTopics = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_TOPICS;
  } catch {
    return DEFAULT_TOPICS;
  }
};

const saveLocalTopics = (items) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
};

const mapRow = (row) => ({
  id: row.id,
  title: row.title,
  summary: row.summary || '',
  points: Array.isArray(row.points) ? row.points : [],
  status: row.status || (row.is_published === false ? 'Draft' : 'Published'),
  sortOrder: row.sort_order ?? 0,
});

export const PopularTopicsPage = () => {
  const { addToast } = useApp();
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    summary: '',
    points: [],
    status: 'Published',
    sortOrder: 1,
  });
  const [newPointText, setNewPointText] = useState('');

  const fetchTopics = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setTopics(getLocalTopics());
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('popular_topics')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      setTopics((data || []).map(mapRow));
    } catch {
      // Fallback gracefully if popular_topics table isn't created yet
      setTopics(getLocalTopics());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTopics();
  }, [fetchTopics]);

  // Real-time Supabase subscription for instant dashboard sync
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel('popular_topics_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'popular_topics' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const mapped = mapRow(payload.new);
            setTopics((prev) =>
              prev.some((t) => t.id === mapped.id)
                ? prev
                : [...prev, mapped].sort((a, b) => a.sortOrder - b.sortOrder)
            );
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const mapped = mapRow(payload.new);
            setTopics((prev) =>
              prev
                .map((t) => (t.id === mapped.id ? mapped : t))
                .sort((a, b) => a.sortOrder - b.sortOrder)
            );
          } else if (payload.eventType === 'DELETE' && payload.old) {
            setTopics((prev) => prev.filter((t) => t.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.points.some((p) => p.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [topics, statusFilter, searchQuery]);

  const openCreateDrawer = () => {
    setEditingTopic(null);
    setNewPointText('');
    setFormData({
      title: '',
      summary: '',
      points: [],
      status: 'Published',
      sortOrder: topics.length + 1,
    });
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (topic) => {
    setEditingTopic(topic);
    setNewPointText('');
    setFormData({
      title: topic.title,
      summary: topic.summary,
      points: Array.isArray(topic.points) ? [...topic.points] : [],
      status: topic.status || 'Published',
      sortOrder: topic.sortOrder ?? 1,
    });
    setIsDrawerOpen(true);
  };

  const handleAddPoint = () => {
    const trimmed = newPointText.trim();
    if (!trimmed) return;
    setFormData((prev) => ({ ...prev, points: [...prev.points, trimmed] }));
    setNewPointText('');
  };

  const handleMovePoint = (index, direction) => {
    setFormData((prev) => {
      const next = [...prev.points];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= next.length) return prev;
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return { ...prev, points: next };
    });
  };

  const handleRemovePoint = (index) => {
    setFormData((prev) => ({
      ...prev,
      points: prev.points.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    const points = formData.points.map((p) => p.trim()).filter(Boolean);

    const payload = {
      title: formData.title.trim(),
      summary: formData.summary.trim(),
      points,
      status: formData.status,
      sort_order: Number(formData.sortOrder) || 1,
    };

    if (isSupabaseConfigured && supabase) {
      try {
        if (editingTopic) {
          const { data, error } = await supabase
            .from('popular_topics')
            .update(payload)
            .eq('id', editingTopic.id)
            .select()
            .single();
          if (error) throw error;
          const mapped = mapRow(data);
          setTopics((prev) => prev.map((t) => (t.id === mapped.id ? mapped : t)));
          addToast(`Updated "${mapped.title}"`, 'success');
        } else {
          const { data, error } = await supabase
            .from('popular_topics')
            .insert([payload])
            .select()
            .single();
          if (error) throw error;
          const mapped = mapRow(data);
          setTopics((prev) => [...prev, mapped].sort((a, b) => a.sortOrder - b.sortOrder));
          addToast(`Added "${mapped.title}"`, 'success');
        }
        setIsDrawerOpen(false);
        return;
      } catch {
        // Fallback to localStorage if table doesn't exist yet
      }
    }

    if (editingTopic) {
      const updated = topics.map((t) =>
        t.id === editingTopic.id
          ? {
              ...t,
              title: payload.title,
              summary: payload.summary,
              points,
              status: payload.status,
              sortOrder: payload.sort_order,
            }
          : t
      );
      setTopics(updated);
      saveLocalTopics(updated);
      addToast(`Updated "${payload.title}"`, 'success');
    } else {
      const newTopic = {
        id: `topic-${Date.now()}`,
        title: payload.title,
        summary: payload.summary,
        points,
        status: payload.status,
        sortOrder: payload.sort_order,
      };
      const updated = [...topics, newTopic].sort((a, b) => a.sortOrder - b.sortOrder);
      setTopics(updated);
      saveLocalTopics(updated);
      addToast(`Added "${payload.title}"`, 'success');
    }
    setIsDrawerOpen(false);
  };

  const handleDelete = async (topic) => {
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('popular_topics').delete().eq('id', topic.id);
        if (!error) {
          setTopics((prev) => prev.filter((t) => t.id !== topic.id));
          addToast(`Deleted "${topic.title}"`, 'info');
          return;
        }
      } catch {
        // fallback below
      }
    }
    const updated = topics.filter((t) => t.id !== topic.id);
    setTopics(updated);
    saveLocalTopics(updated);
    addToast(`Deleted "${topic.title}"`, 'info');
  };

  const columns = [
    {
      key: 'title',
      label: 'Topic',
      sortable: true,
      width: '26%',
      render: (val, row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#A4A77E]/15 border border-[#A4A77E]/30 flex items-center justify-center text-[#5E633C] dark:text-[#C5CAB0] shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
              {val}
            </span>
            <span className="text-[11px] font-mono text-[#6D6E71] dark:text-[#8D8E92]">
              Order #{row.sortOrder ?? 1}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'summary',
      label: 'Summary',
      width: '40%',
      render: (val) => (
        <span className="text-xs text-[#6D6E71] dark:text-slate-300 line-clamp-1 block">
          {val}
        </span>
      ),
    },
    {
      key: 'points',
      label: 'Checklist',
      width: '14%',
      render: (val) => (
        <BadgePill variant="olive" dot={false}>
          {val?.length || 0} points
        </BadgePill>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '14%',
      render: (val) => (
        <BadgePill variant={val === 'Published' ? 'emerald' : 'slate'}>
          {val}
        </BadgePill>
      ),
    },
  ];

  const getRowActions = (row) => [
    {
      label: 'Edit Topic',
      icon: Edit2,
      onClick: () => openEditDrawer(row),
    },
    { divider: true },
    {
      label: 'Delete',
      icon: Trash2,
      variant: 'danger',
      onClick: () => setDeleteTarget(row),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        title="Popular Topics / FAQ"
        subtitle="Manage technical guides and popular support topics shown on the website"
        icon={BookOpen}
        actions={
          <Button icon={Plus} onClick={openCreateDrawer}>
            Add Topic
          </Button>
        }
      />

      <DataTable
        compact
        data={filteredTopics}
        columns={columns}
        loading={loading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search topics..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        pageSize={10}
        filters={[
          {
            key: 'status',
            label: 'All Statuses',
            exact: true,
            options: [
              { label: 'Published', value: 'Published' },
              { label: 'Draft', value: 'Draft' },
            ],
          },
        ]}
        activeFilters={{ status: statusFilter }}
        onFilterChange={(key, val) => {
          if (key === 'status') setStatusFilter(val);
        }}
        onRowClick={openEditDrawer}
        rowActions={getRowActions}
      />

      <SlideOverPanel
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        icon={editingTopic ? Edit2 : Plus}
        title={editingTopic ? `Edit Topic · ${editingTopic.title}` : 'Add Popular Topic / FAQ'}
        subtitle="Configure the guide title, summary, and bullet points displayed on the website"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" onClick={() => setIsDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="popular-topic-form" icon={Save}>
              {editingTopic ? 'Save Changes' : 'Create Topic'}
            </Button>
          </div>
        }
      >
        <form id="popular-topic-form" onSubmit={handleSave} className="space-y-4">
          <SectionCard title="Topic Details">
            <InputField
              label="Topic Title"
              required
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. System Installation"
            />
            <InputField
              label="Short Summary"
              required
              value={formData.summary}
              onChange={(e) => setFormData((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="e.g. 4-bay modular chassis with zero brazing..."
            />
          </SectionCard>

          <SectionCard title={`Checklist Points (${formData.points.length})`}>
            {/* Add new point input + button */}
            <div className="flex items-center gap-2">
              <InputField
                containerClassName="flex-1"
                value={newPointText}
                onChange={(e) => setNewPointText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPoint();
                  }
                }}
                placeholder="Write a checklist point and click Add..."
              />
              <Button type="button" size="sm" icon={Plus} onClick={handleAddPoint}>
                Add
              </Button>
            </div>

            {/* Added points list with Up/Down swap and Delete */}
            {formData.points.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-center text-xs text-slate-400">
                No checklist points added yet. Type a point above and click Add.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {formData.points.map((pt, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10 shadow-2xs"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#A4A77E]/20 text-[#5E633C] dark:text-[#C5CAB0] text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={pt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((prev) => {
                          const next = [...prev.points];
                          next[idx] = val;
                          return { ...prev, points: next };
                        });
                      }}
                      className="flex-1 bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMovePoint(idx, -1)}
                        disabled={idx === 0}
                        title="Move Up"
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMovePoint(idx, 1)}
                        disabled={idx === formData.points.length - 1}
                        title="Move Down"
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemovePoint(idx)}
                        title="Remove Point"
                        className="p-1 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Visibility & Ordering">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Status
                </label>
                <CustomSelect
                  value={formData.status}
                  onChange={(raw) => {
                    const val = typeof raw === 'string' ? raw : (raw?.target?.value ?? raw?.value ?? 'Published');
                    setFormData((prev) => ({ ...prev, status: val }));
                  }}
                  options={['Published', 'Draft']}
                  fullWidth
                />
              </div>

              <InputField
                label="Display Order"
                type="number"
                min={1}
                value={formData.sortOrder}
                onChange={(e) => setFormData((prev) => ({ ...prev, sortOrder: e.target.value }))}
              />
            </div>
          </SectionCard>
        </form>
      </SlideOverPanel>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setIsDeleting(true);
          await handleDelete(deleteTarget);
          setIsDeleting(false);
          setDeleteTarget(null);
        }}
        isLoading={isDeleting}
        title="Delete Popular Topic"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.`
            : 'Are you sure you want to delete this topic?'
        }
        confirmLabel="Delete Topic"
        loadingLabel="Deleting..."
        variant="danger"
      />
    </div>
  );
};
