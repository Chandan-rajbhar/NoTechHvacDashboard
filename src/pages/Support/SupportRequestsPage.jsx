import React, { useState, useMemo } from 'react';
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

const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved', 'Closed'];

const STATUS_BADGE_MAP = {
  Open: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'In Progress': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  Resolved: 'bg-[#9CB35F]/20 text-[#3F4F3B] dark:text-[#D8E6AF] border-[#9CB35F]/40',
  Closed: 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-slate-300 border-slate-300 dark:border-white/15',
};

export const SupportRequestsPage = () => {
  const { addToast, currentUser } = useApp();
  const [requests, setRequests] = useState(() => MockService.getSupportRequests());
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [replyText, setReplyText] = useState('');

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

  const handleStatusChange = (id, newStatus) => {
    const updated = MockService.updateSupportRequestStatus(id, newStatus);
    setRequests(updated);
    if (selectedRequest?.id === id) {
      setSelectedRequest((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
    addToast(`Request ${id} marked as ${newStatus}`, 'success');
  };

  const handleDelete = (id) => {
    const updated = MockService.deleteSupportRequest(id);
    setRequests(updated);
    if (selectedRequest?.id === id) {
      setSelectedRequest(null);
    }
    addToast(`Support request ${id} deleted`, 'info');
  };

  const handleSendReply = (e) => {
    e.preventDefault();
    if (!selectedRequest || !replyText.trim()) return;
    const updated = MockService.replyToSupportRequest(
      selectedRequest.id,
      replyText.trim(),
      currentUser?.name || 'Admin Operations'
    );
    setRequests(updated);
    const refreshed = updated.find((r) => r.id === selectedRequest.id);
    if (refreshed) setSelectedRequest(refreshed);
    setReplyText('');
    addToast(`Email reply sent to ${selectedRequest.email}`, 'success');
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
        <div className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
          <CustomSelect
            value={row.status}
            onChange={(val) => {
              handleStatusChange(row.id, val);
              closeMenu();
            }}
            options={STATUS_OPTIONS}
            fullWidth
            minWidth={190}
          />
        </div>
      ),
    },
    { divider: true },
    {
      label: 'Delete',
      icon: Trash2,
      variant: 'danger',
      onClick: () => handleDelete(row.id),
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
            {/* Status & Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#15181C] border border-slate-200/80 dark:border-white/10">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Request Status
                </label>
                <CustomSelect
                  value={selectedRequest.status}
                  onChange={(val) => handleStatusChange(selectedRequest.id, val)}
                  options={STATUS_OPTIONS}
                  fullWidth
                  minWidth={200}
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Support Topic
                </label>
                <div className="text-xs font-semibold text-slate-900 dark:text-white py-2">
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

            {/* Original Message */}
            <div>
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Customer Message
              </h4>
              <div className="p-4 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedRequest.message}
              </div>
            </div>

            {/* Reply History */}
            {selectedRequest.replies?.length > 0 && (
              <div>
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Reply History ({selectedRequest.replies.length})
                </h4>
                <div className="space-y-2.5">
                  {selectedRequest.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3.5 rounded-xl bg-[#9CB35F]/10 border border-[#9CB35F]/30 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#555D50] dark:text-[#D8E6AF] font-bold">
                        <span>{rep.sender}</span>
                        <span>{rep.sentAt}</span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{rep.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Email Reply Composer */}
            <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Reply to Mail
                </h4>
                <a
                  href={getMailtoHref(selectedRequest)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#73784F] dark:text-[#A4A77E] hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open in Mail App
                </a>
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                To: <span className="text-slate-900 dark:text-white">{selectedRequest.email}</span>
              </div>
              <textarea
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Write your email reply to ${selectedRequest.fullName}...`}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A4A77E]"
                required
              />
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleDelete(selectedRequest.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Request
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#9CB35F] text-[#121417] hover:bg-[#889C55] transition-colors shadow-sm cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Email Reply
                </button>
              </div>
            </form>
          </div>
        )}
      </SlideOverPanel>
    </div>
  );
};
