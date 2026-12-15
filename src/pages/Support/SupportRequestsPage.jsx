import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Headphones,
  Mail,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { KpiCard } from '../../components/common/KpiCard';
import { DataTable } from '../../components/common/DataTable';
import { useApp } from '../../context/AppContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { sendSupportEmail } from '../../lib/emailService';
import {
  STATUS_OPTIONS,
  ROLE_OPTIONS,
  STATUS_BADGE_MAP,
  mapSupabaseRow,
} from './supportUtils';
import { InlineStatusSelect } from './SupportStatusSelect';
import { SupportRequestDrawer } from './SupportRequestDrawer';

export const SupportRequestsPage = () => {
  const { addToast, currentUser } = useApp();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyMode, setReplyMode] = useState('chat'); // 'chat' | 'email'

  const fetchRequests = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setRequests([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('support_requests')
        .select('*')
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
      const matchesRole = roleFilter === 'all' || req.role === roleFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        req.id.toLowerCase().includes(q) ||
        req.fullName.toLowerCase().includes(q) ||
        req.email.toLowerCase().includes(q) ||
        (req.role && req.role.toLowerCase().includes(q)) ||
        (req.subject && req.subject.toLowerCase().includes(q)) ||
        req.supportTopic.toLowerCase().includes(q) ||
        (req.batchOrderId && req.batchOrderId.toLowerCase().includes(q)) ||
        req.message.toLowerCase().includes(q);
      return matchesStatus && matchesRole && matchesSearch;
    });
  }, [requests, statusFilter, roleFilter, searchQuery]);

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
    if (!isSupabaseConfigured || !supabase || !dbId) {
      addToast('Supabase is not configured.', 'error');
      return;
    }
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
    if (selectedRequest?.id === id) {
      setSelectedRequest((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
    addToast(`Request ${id} marked as ${newStatus}`, 'success');
  };

  const handleDelete = async (id, explicitDbId = null) => {
    const target = requests.find((r) => r.id === id);
    const dbId = explicitDbId || target?.dbId;
    if (!isSupabaseConfigured || !supabase || !dbId) {
      addToast('Supabase is not configured.', 'error');
      return;
    }
    const { error } = await supabase
      .from('support_requests')
      .delete()
      .eq('id', dbId);
    if (error) {
      addToast(error.message || 'Failed to delete request', 'error');
      return;
    }
    setRequests((prev) => prev.filter((r) => r.id !== id));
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

    if (!isSupabaseConfigured || !supabase || !selectedRequest.dbId) {
      addToast('Supabase is not configured.', 'error');
      return;
    }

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

    if (replyMode === 'email') {
      const emailResult = await sendSupportEmail({
        to: selectedRequest.email,
        subject: `Re: [${selectedRequest.id}] ${selectedRequest.supportTopic}`,
        message: body,
        customerName: selectedRequest.fullName,
      });
      if (!emailResult.ok) {
        addToast(
          `Reply saved, but SMTP email failed: ${emailResult.error || 'Deploy send-support-email function'}`,
          'warning'
        );
        setReplyText('');
        return;
      }
    }
    setReplyText('');
    addToast(
      replyMode === 'chat'
        ? `Live chat message sent to ${selectedRequest.fullName}`
        : `Email reply sent to ${selectedRequest.email}`,
      'success'
    );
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
      render: (val, row) => {
        const roleLabel = row.role || 'Customer';
        return (
          <div className="min-w-[140px]">
            <div className="text-xs font-bold text-slate-900 dark:text-white">{val}</div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">{roleLabel}</div>
          </div>
        );
      },
    },
    {
      key: 'supportTopic',
      label: 'Subject & Topic',
      sortable: true,
      render: (val, row) => (
        <div className="min-w-[180px]">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
            {row.subject || val}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
            <span>{val}</span>
            {row.priority && row.priority !== 'Normal' && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold text-[10px]">
                {row.priority}
              </span>
            )}
          </div>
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
        setReplyMode('email');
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
        title="Support"
        subtitle="Website contact form submissions, status tracking, and direct email replies"
        icon={Headphones}
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Requests" value={kpis.total} subtitle="All website submissions" icon={Headphones} />
        <KpiCard title="Open" value={kpis.open} subtitle="Awaiting initial response" icon={AlertCircle} />
        <KpiCard title="In Progress" value={kpis.inProgress} subtitle="Currently being handled" icon={Clock} />
        <KpiCard title="Resolved" value={kpis.resolved} subtitle="Completed & closed" icon={CheckCircle2} />
      </div>

      {/* Data Table with integrated Status & Role Filters */}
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
          {
            key: 'role',
            label: 'Role',
            options: ROLE_OPTIONS.map((r) => ({ label: r, value: r })),
          },
        ]}
        activeFilters={{
          status: statusFilter,
          role: roleFilter,
        }}
        onFilterChange={(key, val) => {
          if (key === 'status') setStatusFilter(val);
          if (key === 'role') setRoleFilter(val);
        }}
        onRowClick={(row) => {
          setSelectedRequest(row);
          setReplyText('');
        }}
        rowActions={getSupportRowActions}
      />

      {/* Detail, Live Chat & Email Reply Drawer */}
      <SupportRequestDrawer
        selectedRequest={selectedRequest}
        onClose={() => setSelectedRequest(null)}
        replyMode={replyMode}
        setReplyMode={setReplyMode}
        replyText={replyText}
        setReplyText={setReplyText}
        onSendReply={handleSendReply}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
      />
    </div>
  );
};
