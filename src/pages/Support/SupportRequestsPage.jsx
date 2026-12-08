import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Headphones,
  Mail,
  Send,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  ExternalLink,
  Tag,
  Package,
  Eye,
  RotateCcw,
  ChevronDown,
  Check,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { KpiCard } from '../../components/common/KpiCard';
import { DataTable } from '../../components/common/DataTable';
import { StatusPill } from '../../components/common/StatusPill';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { CustomSelect } from '../../components/common/CustomSelect';
import { RowActionsMenu } from '../../components/common/RowActionsMenu';
import { MockService } from '../../data/mockService';
import { useApp } from '../../context/AppContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const mapSupabaseRow = (row) => ({
  dbId: row.id,
  id: row.request_code || row.id,
  fullName: row.full_name,
  email: row.email,
  supportTopic: row.support_topic,
  batchOrderId: row.batch_order_id || '',
  message: row.message,
  status: row.status,
  replies: Array.isArray(row.replies) ? row.replies : [],
  createdAt: row.created_at ? new Date(row.created_at).toLocaleString() : '',
});

const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved', 'Closed'];

const InlineStatusSelect = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative w-full"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl border border-[#A4A77E] bg-white dark:bg-[#22262C] text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-xs hover:bg-slate-50 dark:hover:bg-[#282D34] transition-colors cursor-pointer"
      >
        <span>{value}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#A4A77E] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1 w-full rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1E2227] shadow-lg p-1 space-y-0.5">
          {STATUS_OPTIONS.map((opt) => {
            const active = opt === value;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChange(opt);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#A4A77E]/20 text-[#4E5434] dark:text-[#D7DBB0] font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-[#A4A77E]/10 dark:hover:bg-white/5'
                }`}
              >
                <span>{opt}</span>
                {active && <Check className="w-3.5 h-3.5 text-[#A4A77E]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const STATUS_BADGE_MAP = {
  Open: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'In Progress': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  Resolved: 'bg-[#9CB35F]/20 text-[#3F4F3B] dark:text-[#D8E6AF] border-[#9CB35F]/40',
  Closed: 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-slate-300 border-slate-300 dark:border-white/15',
};

export const SupportRequestsPage = () => {
  const { addToast, currentUser } = useApp();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyMode, setReplyMode] = useState('chat'); // 'chat' | 'email'

  const fetchRequests = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setRequests(MockService.getSupportRequests());
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('support_requests')
        .select('id, request_code, full_name, email, support_topic, batch_order_id, message, status, replies, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setRequests((data || []).map(mapSupabaseRow));
    } catch (err) {
      addToast(err?.message || 'Failed to load support requests from Supabase', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // Real-time Supabase subscription for live chat & status updates
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel('support_requests_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_requests' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const mapped = mapSupabaseRow(payload.new);
            setRequests((prev) =>
              prev.some((r) => r.dbId === mapped.dbId) ? prev : [mapped, ...prev]
            );
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const mapped = mapSupabaseRow(payload.new);
            setRequests((prev) =>
              prev.map((r) => (r.dbId === mapped.dbId ? mapped : r))
            );
            setSelectedRequest((prev) =>
              prev && prev.dbId === mapped.dbId ? mapped : prev
            );
          } else if (payload.eventType === 'DELETE' && payload.old) {
            setRequests((prev) => prev.filter((r) => r.dbId !== payload.old.id));
            setSelectedRequest((prev) =>
              prev && prev.dbId === payload.old.id ? null : prev
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        req.id.toLowerCase().includes(q) ||
        req.fullName.toLowerCase().includes(q) ||
        req.email.toLowerCase().includes(q) ||
        req.supportTopic.toLowerCase().includes(q) ||
        (req.batchOrderId && req.batchOrderId.toLowerCase().includes(q)) ||
        req.message.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [requests, statusFilter, searchQuery]);

  const kpis = useMemo(() => {
    const total = requests.length;
    const open = requests.filter((r) => r.status === 'Open').length;
    const inProgress = requests.filter((r) => r.status === 'In Progress').length;
    const resolved = requests.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length;
    return { total, open, inProgress, resolved };
  }, [requests]);

  const handleStatusChange = async (id, rawStatus, explicitDbId = null) => {
    const newStatus =
      typeof rawStatus === 'string'
        ? rawStatus
        : (rawStatus?.target?.value ?? rawStatus?.value ?? '');
    if (!newStatus) return;

    const target = requests.find((r) => r.id === id);
    const dbId = explicitDbId || target?.dbId;
    if (isSupabaseConfigured && supabase && dbId) {
      const { data, error } = await supabase
        .from('support_requests')
        .update({ status: newStatus })
        .eq('id', dbId)
        .select();
      if (error) {
        addToast(error.message || 'Failed to update status', 'error');
        return;
      }
      if (!data || data.length === 0) {
        addToast('Status update blocked by database permissions (0 rows updated).', 'error');
        return;
      }
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r)));
    } else {
      const updated = MockService.updateSupportRequestStatus(id, newStatus);
      setRequests(updated);
    }
    if (selectedRequest?.id === id) {
      setSelectedRequest((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
    addToast(`Request ${id} marked as ${newStatus}`, 'success');
  };

  const handleDelete = async (id, explicitDbId = null) => {
    const target = requests.find((r) => r.id === id);
    const dbId = explicitDbId || target?.dbId;
    if (isSupabaseConfigured && supabase && dbId) {
      const { error } = await supabase
        .from('support_requests')
        .delete()
        .eq('id', dbId);
      if (error) {
        addToast(error.message || 'Failed to delete request', 'error');
        return;
      }
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } else {
      const updated = MockService.deleteSupportRequest(id);
      setRequests(updated);
    }
    if (selectedRequest?.id === id) {
      setSelectedRequest(null);
    }
    addToast(`Support request ${id} deleted`, 'info');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selectedRequest || !replyText.trim()) return;
    const sender = currentUser?.name || 'Admin Operations';
    const body = replyText.trim();

    if (isSupabaseConfigured && supabase && selectedRequest.dbId) {
      const newReply = {
        id: `rep-${Date.now()}`,
        sender,
        body,
        channel: replyMode,
        sentAt: new Date().toLocaleString(),
      };
      const nextReplies = [...(selectedRequest.replies || []), newReply];
      const nextStatus = selectedRequest.status === 'Open' ? 'In Progress' : selectedRequest.status;
      const { error } = await supabase
        .from('support_requests')
        .update({ replies: nextReplies, status: nextStatus })
        .eq('id', selectedRequest.dbId);
      if (error) {
        addToast(error.message || 'Failed to save reply', 'error');
        return;
      }
      const updatedRow = { ...selectedRequest, replies: nextReplies, status: nextStatus };
      setRequests((prev) => prev.map((r) => (r.id === selectedRequest.id ? updatedRow : r)));
      setSelectedRequest(updatedRow);
    } else {
      const updated = MockService.replyToSupportRequest(selectedRequest.id, body, sender);
      setRequests(updated);
      const refreshed = updated.find((r) => r.id === selectedRequest.id);
      if (refreshed) setSelectedRequest(refreshed);
    }
    setReplyText('');
    addToast(
      replyMode === 'chat'
        ? `Live chat message sent to ${selectedRequest.fullName}`
        : `Email reply sent to ${selectedRequest.email}`,
      'success'
    );
  };

  const getMailtoHref = (req) => {
    const subject = encodeURIComponent(`Re: [${req.id}] ${req.supportTopic}`);
    const body = encodeURIComponent(
      `Hi ${req.fullName},\n\nRegarding your support request (${req.id}${req.batchOrderId ? ` - ${req.batchOrderId}` : ''}):\n\n`
    );
    return `mailto:${req.email}?subject=${subject}&body=${body}`;
  };

  const columns = [
    {
      key: 'id',
      label: 'Request ID',
      sortable: true,
      render: (val, row) => (
        <div>
          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{val}</span>
          <div className="text-[11px] text-slate-400 font-mono mt-0.5">{row.createdAt}</div>
        </div>
      ),
    },
    {
      key: 'fullName',
      label: 'Sender',
      sortable: true,
      render: (val) => (
        <div className="min-w-[140px]">
          <div className="text-xs font-bold text-slate-900 dark:text-white">{val}</div>
        </div>
      ),
    },
    {
      key: 'supportTopic',
      label: 'Topic',
      sortable: true,
      render: (val) => (
        <div className="min-w-[160px]">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">{val}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (val) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
            STATUS_BADGE_MAP[val] || STATUS_BADGE_MAP.Open
          }`}
        >
          {val}
        </span>
      ),
    },
  ];

  const getSupportRowActions = (row) => [
    {
      label: 'View Details',
      icon: Eye,
      onClick: () => {
        setSelectedRequest(row);
        setReplyText('');
      },
    },
    {
      label: 'Reply to Mail',
      icon: Mail,
      onClick: () => {
        setSelectedRequest(row);
        setReplyText('');
      },
    },
    { divider: true },
    {
      header: 'CHANGE STATUS',
      icon: RotateCcw,
    },
    {
      custom: (closeMenu) => (
        <div className="px-2 py-1">
          <InlineStatusSelect
            value={row.status}
            onChange={(val) => {
              handleStatusChange(row.id, val, row.dbId);
              closeMenu();
            }}
          />
        </div>
      ),
    },
    { divider: true },
    {
      label: 'Delete',
      icon: Trash2,
      variant: 'danger',
      onClick: () => handleDelete(row.id, row.dbId),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Support Requests"
        subtitle="Website contact form submissions, status tracking, and direct email replies"
        icon={Headphones}
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Requests"
          value={kpis.total}
          subtitle="All website submissions"
          icon={Headphones}
        />
        <KpiCard
          title="Open"
          value={kpis.open}
          subtitle="Awaiting initial response"
          icon={AlertCircle}
        />
        <KpiCard
          title="In Progress"
          value={kpis.inProgress}
          subtitle="Currently being handled"
          icon={Clock}
        />
        <KpiCard
          title="Resolved"
          value={kpis.resolved}
          subtitle="Completed & closed"
          icon={CheckCircle2}
        />
      </div>

      {/* Data Table with integrated Status Filter */}
      <DataTable
        data={filteredRequests}
        columns={columns}
        loading={loading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by name, email, batch ID, or message..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: STATUS_OPTIONS.map((s) => ({ label: s, value: s })),
          },
        ]}
        activeFilters={{
          status: statusFilter,
        }}
        onFilterChange={(key, val) => {
          if (key === 'status') setStatusFilter(val);
        }}
        onRowClick={(row) => {
          setSelectedRequest(row);
          setReplyText('');
        }}
        rowActions={getSupportRowActions}
      />

      {/* Detail & Email Reply Slide-Over */}
      <SlideOverPanel
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest ? `Support Request ${selectedRequest.id}` : ''}
        subtitle={selectedRequest ? `${selectedRequest.fullName} · ${selectedRequest.email}` : ''}
        badge={selectedRequest?.status}
      >
        {selectedRequest && (
          <div className="space-y-6">
            {/* Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#15181C] border border-slate-200/80 dark:border-white/10">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Support Topic
                </label>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {selectedRequest.supportTopic}
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Batch / Order ID
                </label>
                <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                  {selectedRequest.batchOrderId || 'Not provided'}
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Submitted At
                </label>
                <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                  {selectedRequest.createdAt}
                </div>
              </div>
            </div>

            {/* Live Conversation Thread */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Conversation
                </h4>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold text-[#555D50] dark:text-[#D8E6AF]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9CB35F] animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div className="space-y-3 max-h-64 overflow-y-auto p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#15181C]/80 border border-slate-200/80 dark:border-white/10">
                {/* Customer Initial Message */}
                <div className="flex flex-col items-start">
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 shadow-2xs">
                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 mb-1">
                      <span className="font-bold text-slate-700 dark:text-slate-200">{selectedRequest.fullName}</span>
                      <span>·</span>
                      <span>{selectedRequest.createdAt}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {selectedRequest.message}
                    </p>
                  </div>
                </div>

                {/* Replies */}
                {selectedRequest.replies?.map((rep, idx) => {
                  const senderName = rep.sender || rep.author || rep.name || selectedRequest.fullName;
                  const msgText = rep.body || rep.message || rep.text || rep.content || '';
                  const msgTime = rep.sentAt || rep.createdAt || rep.timestamp || rep.date || '';
                  const isCustomer =
                    rep.role === 'customer' ||
                    rep.senderType === 'customer' ||
                    senderName === selectedRequest.fullName;
                  return (
                    <div
                      key={rep.id || idx}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                          isCustomer
                            ? 'rounded-tl-sm bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
                            : 'rounded-tr-sm bg-[#9CB35F]/20 border border-[#9CB35F]/40 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-[#555D50] dark:text-[#D8E6AF] font-bold mb-1">
                          <span>{senderName} {rep.channel === 'email' ? '(Email)' : ''}</span>
                          <span className="font-normal opacity-80">{msgTime}</span>
                        </div>
                        <p>{msgText}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Chat & Email Reply Composer */}
            <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#15181C] border border-slate-200/80 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setReplyMode('chat')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      replyMode === 'chat'
                        ? 'bg-white dark:bg-[#262B32] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#9CB35F]" />
                    Live Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyMode('email')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      replyMode === 'email'
                        ? 'bg-white dark:bg-[#262B32] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5 text-[#9CB35F]" />
                    Reply to Mail
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setReplyText(
                        `Hello ${selectedRequest.fullName?.split(' ')[0] || 'there'}, thank you for reaching out to No-Tech HVAC Support. Our technical team has received your request and is committed to resolving your HVAC issue promptly.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#9CB35F]/15 text-[#4E5434] dark:text-[#D8E6AF] border border-[#9CB35F]/35 hover:bg-[#9CB35F]/25 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Quick Greeting
                  </button>
                  <a
                    href={getMailtoHref(selectedRequest)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#73784F] dark:text-[#A4A77E] hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Open in Mail App
                  </a>
                </div>
              </div>

              {replyMode === 'email' && (
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  To: <span className="text-slate-900 dark:text-white">{selectedRequest.email}</span>
                </div>
              )}

              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (replyMode === 'chat' && e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (replyText.trim()) handleSendReply(e);
                  }
                }}
                placeholder={
                  replyMode === 'chat'
                    ? `Send a live chat message to ${selectedRequest.fullName}... (Enter to send)`
                    : `Write your email reply to ${selectedRequest.fullName}...`
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleDelete(selectedRequest.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Request
                </button>
                <div className="flex items-center gap-2.5 ml-auto">
                  <div className="w-36">
                    <CustomSelect
                      value={selectedRequest.status}
                      onChange={(val) => handleStatusChange(selectedRequest.id, val, selectedRequest.dbId)}
                      options={STATUS_OPTIONS}
                      placement="bottom"
                      fullWidth
                      minWidth={160}
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#9CB35F] text-[#121417] hover:bg-[#889C55] transition-colors shadow-sm cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {replyMode === 'chat' ? 'Send Message' : 'Send Email Reply'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </SlideOverPanel>
    </div>
  );
};
