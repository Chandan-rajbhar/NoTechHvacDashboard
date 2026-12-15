import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Headphones,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { KpiCard } from '../../components/common/KpiCard';
import { DataTable } from '../../components/common/DataTable';
import { Avatar } from '../../components/common/Avatar';
import { BadgePill } from '../../components/common/BadgePill';
import { useApp } from '../../context/AppContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  STATUS_OPTIONS,
  ROLE_OPTIONS,
  mapSupabaseRow,
} from './supportUtils';
import { SupportRequestDrawer } from './SupportRequestDrawer';

export const SupportRequestsPage = () => {
  const { addToast, currentUser } = useApp();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [sheetMode, setSheetMode] = useState('detail'); // 'detail' | 'chat'
  const [replyText, setReplyText] = useState('');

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

      const rows = (data || []).map(mapSupabaseRow);
      const emails = Array.from(
        new Set(rows.map((r) => String(r.email || '').trim().toLowerCase()).filter(Boolean))
      );

      let avatarByEmail = {};
      if (emails.length > 0) {
        const { data: userRows } = await supabase
          .from('users')
          .select('email, avatar_url')
          .in('email', emails);
        if (Array.isArray(userRows)) {
          avatarByEmail = userRows.reduce((acc, u) => {
            const key = String(u.email || '').trim().toLowerCase();
            if (key && u.avatar_url) acc[key] = u.avatar_url;
            return acc;
          }, {});
        }
      }

      setRequests(
        rows.map((r) => ({
          ...r,
          avatar: avatarByEmail[String(r.email || '').trim().toLowerCase()] || '',
        }))
      );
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
              prev.map((r) =>
                r.dbId === mapped.dbId ? { ...mapped, avatar: r.avatar || '' } : r
              )
            );
            setSelectedRequest((prev) =>
              prev && prev.dbId === mapped.dbId ? { ...mapped, avatar: prev.avatar || '' } : prev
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
    if (!newStatus || !STATUS_OPTIONS.includes(newStatus)) {
      addToast('Invalid support ticket status.', 'error');
      return;
    }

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

  const handleSendReply = async (e, { files = [], replyTo = null } = {}) => {
    e?.preventDefault?.();
    const body = replyText.trim();
    const fileList = Array.from(files || []).filter(Boolean);
    if (!selectedRequest || (!body && fileList.length === 0)) {
      addToast('Please enter a message or attach a file.', 'warning');
      return false;
    }
    if (body.length > 2000) {
      addToast('Reply cannot exceed 2000 characters.', 'error');
      return false;
    }
    if (fileList.length > 3) {
      addToast('You can attach up to 3 files per message.', 'error');
      return false;
    }
    const sender = currentUser?.name || 'Admin Operations';

    if (!isSupabaseConfigured || !supabase || !selectedRequest.dbId) {
      addToast('Supabase is not configured.', 'error');
      return false;
    }

    const uploadedAttachments = [];
    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList[i];
      const safeName = String(file.name || `attachment-${i + 1}`)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(-80);
      const path = `${selectedRequest.id}/chat-${Date.now()}-${i}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from('support-attachments')
        .upload(path, file, {
          upsert: false,
          contentType: file.type || 'application/octet-stream',
        });
      if (uploadError) {
        addToast(uploadError.message || `Failed to upload ${file.name}`, 'error');
        return false;
      }
      const { data: publicUrlData } = supabase.storage
        .from('support-attachments')
        .getPublicUrl(path);
      uploadedAttachments.push({
        name: file.name,
        path,
        url: publicUrlData?.publicUrl || '',
        type: file.type || 'application/octet-stream',
        size: file.size || 0,
      });
    }

    const now = new Date();
    const newReply = {
      id: `rep-${Date.now()}`,
      sender,
      body,
      attachments: uploadedAttachments,
      replyTo: replyTo || null,
      channel: 'chat',
      sentAt: now.toLocaleString(),
      created_at: now.toISOString(),
    };
    const nextReplies = [...(selectedRequest.replies || []), newReply];
    const nextStatus = selectedRequest.status === 'Open' ? 'In Progress' : selectedRequest.status;
    const { error } = await supabase
      .from('support_requests')
      .update({ replies: nextReplies, status: nextStatus })
      .eq('id', selectedRequest.dbId);
    if (error) {
      addToast(error.message || 'Failed to save reply', 'error');
      return false;
    }
    const updatedRow = { ...selectedRequest, replies: nextReplies, status: nextStatus };
    setRequests((prev) => prev.map((r) => (r.id === selectedRequest.id ? updatedRow : r)));
    setSelectedRequest(updatedRow);

    setReplyText('');
    return true;
  };

  const columns = [
    {
      key: 'id',
      label: 'Ticket ID',
      sortable: true,
      width: '11%',
      render: (val) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white block truncate">
          {val}
        </span>
      ),
    },
    {
      key: 'supportTopic',
      label: 'Subject & Category',
      sortable: true,
      width: '27%',
      render: (val, row) => {
        const attachmentCount = Array.isArray(row.attachments) ? row.attachments.length : 0;
        return (
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {row.subject || val}
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
              <span className="truncate">{val}</span>
              {attachmentCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5E633C] dark:text-[#C5CAB0] shrink-0">
                  <Paperclip className="w-3 h-3" />
                  {attachmentCount}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'fullName',
      label: 'Sender',
      sortable: true,
      width: '28%',
      render: (val, row) => {
        const roleVariants = {
          Customer: 'blue',
          Contractor: 'amber',
          Investor: 'purple',
        };
        const roleLabel = row.role || 'Customer';
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar src={row.avatar} name={val} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {val}
                </span>
                <BadgePill
                  variant={roleVariants[roleLabel] || 'slate'}
                  dot={false}
                  className="!text-[10px] !px-1.5 !py-0.5 shrink-0"
                >
                  {roleLabel}
                </BadgePill>
              </div>
              <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                {row.email}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '11%',
      render: (val) => {
        const statusVariants = {
          Open: 'amber',
          'In Progress': 'blue',
          Resolved: 'emerald',
          Closed: 'slate',
        };
        return <BadgePill variant={statusVariants[val] || 'amber'}>{val || 'Open'}</BadgePill>;
      },
    },
    {
      key: 'createdAt',
      label: 'Created At',
      sortable: true,
      width: '17%',
      render: (val) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">{val || '—'}</span>
        </div>
      ),
    },
  ];

  const getSupportRowActions = (row) => [
    {
      label: 'View Details',
      icon: Eye,
      onClick: () => {
        setSelectedRequest(row);
        setSheetMode('detail');
        setReplyText('');
      },
    },
    {
      label: 'Live Chat',
      icon: MessageSquare,
      onClick: () => {
        setSelectedRequest(row);
        setSheetMode('chat');
        setReplyText('');
      },
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        title="Support"
        subtitle="Website contact form submissions, status tracking, and direct email replies"
        icon={Headphones}
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Total Requests"
          value={kpis.total}
          subtext="All support submissions"
          icon={Headphones}
        />
        <KpiCard
          compact
          accent="amber"
          title="Open"
          value={kpis.open}
          subtext="Awaiting initial response"
          icon={AlertCircle}
        />
        <KpiCard
          compact
          accent="blue"
          title="In Progress"
          value={kpis.inProgress}
          subtext="Currently being handled"
          icon={Clock}
        />
        <KpiCard
          compact
          accent="emerald"
          title="Resolved"
          value={kpis.resolved}
          subtext="Completed & closed"
          icon={CheckCircle2}
        />
      </div>

      {/* Data Table with integrated Status & Role Filters */}
      <DataTable
        compact
        data={filteredRequests}
        columns={columns}
        loading={loading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by ID, name, email, or message..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        pageSize={10}
        filters={[
          {
            key: 'status',
            label: 'All Statuses',
            exact: true,
            options: STATUS_OPTIONS.map((s) => ({ label: s, value: s })),
          },
          {
            key: 'role',
            label: 'All Roles',
            exact: true,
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
          setSheetMode('detail');
          setReplyText('');
        }}
        rowActions={getSupportRowActions}
      />

      {/* Dedicated Detail Sheet & Live Chat Sheet */}
      <SupportRequestDrawer
        selectedRequest={selectedRequest}
        sheetMode={sheetMode}
        onSwitchMode={setSheetMode}
        onClose={() => setSelectedRequest(null)}
        replyText={replyText}
        setReplyText={setReplyText}
        onSendReply={handleSendReply}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
};
