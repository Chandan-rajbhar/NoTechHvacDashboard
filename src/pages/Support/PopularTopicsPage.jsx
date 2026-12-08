import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  EyeOff,
  ListChecks,
  Save,
  X,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { KpiCard } from '../../components/common/KpiCard';
import { DataTable } from '../../components/common/DataTable';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { CustomSelect } from '../../components/common/CustomSelect';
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

  const kpis = useMemo(() => {
    const total = topics.length;
    const published = topics.filter((t) => t.status === 'Published').length;
    const draft = topics.filter((t) => t.status === 'Draft').length;
    const totalPoints = topics.reduce((acc, t) => acc + (t.points?.length || 0), 0);
    return { total, published, draft, totalPoints };
  }, [topics]);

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
      key: 'sortOrder',
      label: '#',
      sortable: true,
      render: (val) => <span className="font-mono text-xs font-bold text-slate-500">{val}</span>,
    },
    {
      key: 'title',
      label: 'Topic / Guide',
      sortable: true,
      render: (val, row) => (
        <div className="min-w-[200px]">
          <div className="text-xs font-bold text-slate-900 dark:text-white">{val}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
            {row.summary}
          </div>
        </div>
      ),
    },
    {
      key: 'points',
      label: 'Checklist Points',
      render: (val) => (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300">
          <ListChecks className="w-3 h-3 text-[#9CB35F]" />
          {val?.length || 0} points
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (val) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
            val === 'Published'
              ? 'bg-[#9CB35F]/20 text-[#3F4F3B] dark:text-[#D8E6AF] border-[#9CB35F]/40'
              : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-slate-300 border-slate-300 dark:border-white/15'
          }`}
        >
          {val}
        </span>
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
      onClick: () => handleDelete(row),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Popular Topics / FAQ"
        subtitle="Manage technical guides and popular support topics shown on the website"
        icon={BookOpen}
        actions={
          <button
            onClick={openCreateDrawer}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#9CB35F] text-[#121417] hover:bg-[#889C55] transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Topic
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Guides" value={kpis.total} subtitle="Popular topics configured" icon={BookOpen} />
        <KpiCard title="Published" value={kpis.published} subtitle="Visible on website" icon={CheckCircle2} />
        <KpiCard title="Drafts" value={kpis.draft} subtitle="Hidden from website" icon={EyeOff} />
        <KpiCard title="Total Points" value={kpis.totalPoints} subtitle="Checklist items across guides" icon={ListChecks} />
      </div>

      <DataTable
        data={filteredTopics}
        columns={columns}
        loading={loading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search topic title, summary, or checklist points..."
        filters={[
          {
            key: 'status',
            label: 'Status',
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
        title={editingTopic ? `Edit Topic: ${editingTopic.title}` : 'Add Popular Topic / FAQ'}
        subtitle="Configure the guide title, summary, and bullet points displayed on the website"
        badge={formData.status}
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Topic Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. System Installation"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Short Summary *
            </label>
            <input
              type="text"
              required
              value={formData.summary}
              onChange={(e) => setFormData((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="e.g. 4-bay modular chassis with zero brazing..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Checklist Points ({formData.points.length})
            </label>

            {/* Add new point input + button */}
            <div className="flex items-center gap-2 mb-3">
              <input
                type="text"
                value={newPointText}
                onChange={(e) => setNewPointText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPoint();
                  }
                }}
                placeholder="Write a checklist point and click Add..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
              />
              <button
                type="button"
                onClick={handleAddPoint}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#9CB35F] text-[#121417] hover:bg-[#889C55] transition-colors shadow-xs cursor-pointer flex-shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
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
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#15181C] border border-slate-200/80 dark:border-white/10"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#9CB35F]/20 text-[#4E5434] dark:text-[#D8E6AF] text-[10px] font-mono font-bold flex items-center justify-center flex-shrink-0">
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
                    <div className="flex items-center gap-1 flex-shrink-0">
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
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

            <div>
              <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Display Order
              </label>
              <input
                type="number"
                min={1}
                value={formData.sortOrder}
                onChange={(e) => setFormData((prev) => ({ ...prev, sortOrder: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#9CB35F] text-[#121417] hover:bg-[#889C55] transition-colors shadow-sm cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {editingTopic ? 'Save Changes' : 'Create Topic'}
            </button>
          </div>
        </form>
      </SlideOverPanel>
    </div>
  );
};
