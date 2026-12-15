import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  Send,
  MessageSquare,
  ExternalLink,
  Paperclip,
  Headphones,
  Eye,
  CheckCheck,
  Tag,
  Calendar,
  Hash,
  CheckCircle2,
  Search,
  X,
  CornerUpLeft,
  Loader2,
} from 'lucide-react';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { Button } from '../../components/common/Button';
import { BadgePill } from '../../components/common/BadgePill';
import { Avatar } from '../../components/common/Avatar';
import { SectionCard } from '../../components/common/SectionCard';

const WHATSAPP_WALLPAPER_STYLE = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.07'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
};

const formatChatTime = (raw) => {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    const str = String(raw);
    const match = str.match(/\d{1,2}:\d{2}(\s?[AP]M)?/i);
    return match ? match[0] : str;
  }
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const formatChatDateLabel = (raw) => {
  if (!raw) return 'Earlier';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Earlier';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

export const SupportRequestDrawer = ({
  selectedRequest,
  sheetMode = 'detail',
  onSwitchMode,
  onClose,
  replyText,
  setReplyText,
  onSendReply,
  onStatusChange,
}) => {
  const isChat = sheetMode === 'chat';
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const [chatFiles, setChatFiles] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState('');
  const [chatError, setChatError] = useState('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    setChatFiles([]);
    setReplyingTo(null);
    setShowSearch(false);
    setChatSearch('');
    setChatError('');
  }, [selectedRequest?.id, isChat]);

  useEffect(() => {
    if (selectedRequest && isChat && !chatSearch.trim()) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedRequest?.id, selectedRequest?.replies?.length, isChat, chatSearch]);

  const chatMessages = useMemo(() => {
    if (!selectedRequest) return [];
    const initial = {
      id: `init-${selectedRequest.id}`,
      sender: selectedRequest.fullName,
      text: selectedRequest.message,
      attachments: selectedRequest.attachments || [],
      replyTo: null,
      isCustomer: true,
      rawTime: selectedRequest.createdAtRaw || selectedRequest.createdAt,
    };
    const replyItems = (Array.isArray(selectedRequest.replies) ? selectedRequest.replies : []).map(
      (rep, idx) => {
        const senderName = rep.sender || rep.author || rep.name || selectedRequest.fullName;
        const isCustomer =
          rep.role === 'customer' ||
          rep.senderType === 'customer' ||
          senderName === selectedRequest.fullName;
        return {
          id: rep.id || `rep-${idx}`,
          sender: senderName,
          text: rep.body || rep.message || rep.text || rep.content || '',
          attachments: Array.isArray(rep.attachments) ? rep.attachments : [],
          replyTo: rep.replyTo || null,
          isCustomer,
          rawTime: rep.created_at || rep.sentAt || rep.createdAt || rep.timestamp || '',
        };
      }
    );
    return [initial, ...replyItems];
  }, [selectedRequest]);

  const visibleMessages = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return chatMessages;
    return chatMessages.filter(
      (m) =>
        String(m.text || '').toLowerCase().includes(q) ||
        String(m.sender || '').toLowerCase().includes(q)
    );
  }, [chatMessages, chatSearch]);

  const handleChatFileSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;
    setChatError('');
    const allowedExts = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'pdf', 'doc', 'docx', 'txt'];
    setChatFiles((prev) => {
      const next = [...prev];
      for (const file of selected) {
        if (next.length >= 3) {
          setChatError('You can attach up to 3 files.');
          break;
        }
        if (file.size > 5 * 1024 * 1024) {
          setChatError(`${file.name} exceeds the 5 MB file size limit.`);
          continue;
        }
        const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
        const isAllowedMime =
          String(file.type || '').startsWith('image/') ||
          file.type === 'application/pdf' ||
          file.type === 'text/plain' ||
          file.type === 'application/msword' ||
          file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        if (!isAllowedMime && !allowedExts.includes(ext)) {
          setChatError(`${file.name} is not a supported file type.`);
          continue;
        }
        next.push(file);
      }
      return next;
    });
  };

  const handleComposerSubmit = async (e) => {
    e.preventDefault();
    setChatError('');
    if (isSending) return;
    const trimmed = replyText.trim();
    if (!trimmed && chatFiles.length === 0) {
      setChatError('Please type a message or attach a file.');
      return;
    }
    if (trimmed.length > 2000) {
      setChatError('Reply cannot exceed 2000 characters.');
      return;
    }
    setIsSending(true);
    const ok = await onSendReply(e, { files: chatFiles, replyTo: replyingTo });
    setIsSending(false);
    if (ok !== false) {
      setChatFiles([]);
      setReplyingTo(null);
      setChatError('');
    }
  };

  const roleVariants = {
    Customer: 'blue',
    Contractor: 'amber',
    Investor: 'purple',
  };
  const statusVariants = {
    Open: 'amber',
    'In Progress': 'blue',
    Resolved: 'emerald',
    Closed: 'slate',
  };

  const sharedFooter = selectedRequest ? (
    <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
      {/* Segmented Toggle: Details <-> Live Chat */}
      <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#15181C] border border-slate-200/80 dark:border-white/10">
        <button
          type="button"
          onClick={() => onSwitchMode?.('detail')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            !isChat
              ? 'bg-white dark:bg-[#262B32] text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Eye className="w-3.5 h-3.5 text-[#5E633C] dark:text-[#C5CAB0]" />
          <span>Details</span>
        </button>
        <button
          type="button"
          onClick={() => onSwitchMode?.('chat')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            isChat
              ? 'bg-white dark:bg-[#262B32] text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 text-[#00A884]" />
          <span>Live Chat</span>
        </button>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {isChat &&
          (selectedRequest.status !== 'Resolved' && selectedRequest.status !== 'Closed' ? (
            <Button
              type="button"
              size="sm"
              icon={CheckCircle2}
              onClick={() => onStatusChange(selectedRequest.id, 'Resolved', selectedRequest.dbId)}
            >
              Mark Resolved
            </Button>
          ) : (
            <BadgePill variant="emerald">{selectedRequest.status}</BadgePill>
          ))}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onClose}
        >
          Close
        </Button>
      </div>
    </div>
  ) : null;

  const headerActions = selectedRequest ? (
    <div className="flex items-center gap-2">
      {isChat && (
        <button
          type="button"
          onClick={() => {
            setShowSearch((prev) => !prev);
            if (showSearch) setChatSearch('');
          }}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            showSearch
              ? 'bg-[#A4A77E]/20 text-[#555A38] dark:text-[#C5CAB0]'
              : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#2B3037]'
          }`}
          aria-label="Search messages"
          title="Search in chat"
        >
          <Search className="w-4 h-4" />
        </button>
      )}
      <BadgePill variant={statusVariants[selectedRequest.status] || 'amber'}>
        {selectedRequest.status || 'Open'}
      </BadgePill>
    </div>
  ) : null;

  const chatHeaderBottom =
    selectedRequest && isChat && showSearch ? (
      <div className="flex items-center gap-2">
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          type="text"
          value={chatSearch}
          onChange={(e) => setChatSearch(e.target.value)}
          placeholder="Search messages in this chat..."
          autoFocus
          className="flex-1 bg-transparent text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
        />
        {chatSearch && (
          <button
            type="button"
            onClick={() => setChatSearch('')}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    ) : null;

  return (
    <SlideOverPanel
      isOpen={!!selectedRequest}
      onClose={onClose}
      headerAvatar={
        selectedRequest ? (
          <Avatar
            src={selectedRequest.avatar}
            name={selectedRequest.fullName}
            size="md"
            rounded="full"
          />
        ) : null
      }
      title={selectedRequest ? selectedRequest.fullName : ''}
      subtitle={
        selectedRequest
          ? isChat
            ? `${selectedRequest.id} · ${selectedRequest.role || 'Customer'} · Live Sync`
            : `${selectedRequest.id} · ${selectedRequest.role || 'Customer'} · ${selectedRequest.email}`
          : ''
      }
      headerActions={headerActions}
      headerBottom={chatHeaderBottom}
      bodyClassName={
        isChat
          ? 'p-0 !overflow-hidden flex flex-col bg-[#F6F7F2] dark:bg-[#121417]'
          : 'px-4 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6'
      }
      footer={sharedFooter}
    >
      {selectedRequest && !isChat && (
        <div className="space-y-4 text-sm font-sans">
          {/* Hero Requester Card (matches User Management) */}
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/70 dark:bg-[#1E2228] shadow-2xs">
            <div className="flex items-center gap-4">
              <Avatar
                src={selectedRequest.avatar}
                name={selectedRequest.fullName}
                size="lg"
                rounded="full"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight truncate">
                    {selectedRequest.fullName}
                  </h3>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <BadgePill variant={roleVariants[selectedRequest.role] || 'slate'}>
                      {selectedRequest.role || 'Customer'}
                    </BadgePill>
                    <BadgePill variant={statusVariants[selectedRequest.status] || 'amber'}>
                      {selectedRequest.status || 'Open'}
                    </BadgePill>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-[#6D6E71] dark:text-[#8D8E92] truncate mt-1">
                  {selectedRequest.email}
                </p>
              </div>
            </div>
          </div>

          {/* Ticket Information SectionCard */}
          <SectionCard title="Ticket Information">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedRequest.subject && (
                <div className="sm:col-span-2 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-start gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-[#A4A77E]/15 text-[#5E633C] dark:text-[#C5CAB0] flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Subject
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white block mt-0.5">
                      {selectedRequest.subject}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Tag className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                    Category
                  </span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                    {selectedRequest.supportTopic}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                    Submitted At
                  </span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                    {selectedRequest.createdAt || '—'}
                  </span>
                </div>
              </div>

              {selectedRequest.batchOrderId && (
                <div className="sm:col-span-2 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <Hash className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      Batch / Order Reference
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                      {selectedRequest.batchOrderId}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Description SectionCard */}
          <SectionCard title="Description">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap shadow-2xs">
              {selectedRequest.message}
            </div>
          </SectionCard>

          {/* Attachments SectionCard */}
          {Array.isArray(selectedRequest.attachments) && selectedRequest.attachments.length > 0 && (
            <SectionCard title={`Attachments (${selectedRequest.attachments.length})`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedRequest.attachments.map((att, idx) =>
                  String(att.type || '').startsWith('image/') && att.url ? (
                    <a
                      key={`${att.path || att.name || 'att'}-${idx}`}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group rounded-xl overflow-hidden bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 hover:border-[#9CB35F] transition-colors shadow-2xs"
                    >
                      <img
                        src={att.url}
                        alt={att.name || `Attachment ${idx + 1}`}
                        className="h-36 w-full object-cover"
                      />
                      <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <span className="truncate">{att.name || `Image ${idx + 1}`}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-[#5E633C] shrink-0" />
                      </div>
                    </a>
                  ) : (
                    <a
                      key={`${att.path || att.name || 'att'}-${idx}`}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#9CB35F] transition-colors shadow-2xs"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Paperclip className="w-3.5 h-3.5 text-[#5E633C] dark:text-[#C5CAB0] shrink-0" />
                        <span className="truncate">{att.name || `Attachment ${idx + 1}`}</span>
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                    </a>
                  )
                )}
              </div>
            </SectionCard>
          )}
        </div>
      )}

      {selectedRequest && isChat && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            style={WHATSAPP_WALLPAPER_STYLE}
            className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-1.5 bg-[#F6F7F2] dark:bg-[#121417]"
          >
          {/* Ticket Context Pill */}
          <div className="flex justify-center pb-1.5">
            <span className="px-3 py-1 rounded-lg bg-white/90 dark:bg-[#182229] text-[10.5px] font-medium text-slate-600 dark:text-slate-300 shadow-2xs border border-black/5 dark:border-white/5">
              {selectedRequest.id} · {selectedRequest.supportTopic}
            </span>
          </div>

          {visibleMessages.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
              No messages match "{chatSearch}"
            </div>
          ) : (
            visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : null;
              const dateLabel = formatChatDateLabel(msg.rawTime);
              const prevDateLabel = prev ? formatChatDateLabel(prev.rawTime) : null;
              const showDateDivider = !prev || dateLabel !== prevDateLabel;
              const isFirstInGroup =
                showDateDivider ||
                prev?.isCustomer !== msg.isCustomer ||
                prev?.sender !== msg.sender;

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && (
                    <div className="flex justify-center py-1.5">
                      <span className="px-2.5 py-0.5 rounded-lg bg-white/90 dark:bg-[#182229] text-[10.5px] font-semibold text-slate-500 dark:text-slate-300 shadow-2xs">
                        {dateLabel}
                      </span>
                    </div>
                  )}

                  <div
                    className={`group flex items-center gap-1.5 ${
                      msg.isCustomer ? 'justify-start' : 'justify-end'
                    } ${isFirstInGroup ? 'mt-2' : 'mt-0.5'}`}
                  >
                    {!msg.isCustomer && (
                      <button
                        type="button"
                        onClick={() =>
                          setReplyingTo({
                            id: msg.id,
                            sender: msg.sender,
                            text: msg.text,
                          })
                        }
                        className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-full bg-white/80 dark:bg-[#202C33] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center shadow-2xs transition-opacity cursor-pointer shrink-0"
                        title="Reply"
                        aria-label="Reply to message"
                      >
                        <CornerUpLeft className="w-3 h-3" />
                      </button>
                    )}

                    <div
                      className={`max-w-[80%] rounded-xl px-3 py-1.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.08)] ${
                        msg.isCustomer
                          ? `${isFirstInGroup ? 'rounded-tl-none' : ''} bg-white dark:bg-[#1E2227] border border-slate-200/70 dark:border-white/10 text-slate-900 dark:text-slate-100`
                          : `${isFirstInGroup ? 'rounded-tr-none' : ''} bg-[#EEF1EB] dark:bg-[#2A2F22] border border-[#CCD6C0]/70 dark:border-[#A4A77E]/30 text-[#1E2227] dark:text-slate-100`
                      }`}
                    >
                      {msg.isCustomer && isFirstInGroup && (
                        <div className="text-[11px] font-bold text-[#555A38] dark:text-[#C5CAB0] mb-0.5">
                          {msg.sender}
                        </div>
                      )}

                      {msg.replyTo?.text && (
                        <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-black/20 border-l-4 border-[#A4A77E] text-[11px]">
                          <span className="block font-bold text-[#555A38] dark:text-[#C5CAB0] text-[10px]">
                            {msg.replyTo.sender || 'Message'}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300 line-clamp-2">
                            {msg.replyTo.text}
                          </span>
                        </div>
                      )}

                      {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                        <div className="mb-1.5 space-y-1.5">
                          {msg.attachments.map((att, attIdx) =>
                            String(att.type || '').startsWith('image/') && att.url ? (
                              <a
                                key={`${att.path || att.name || 'att'}-${attIdx}`}
                                href={att.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block rounded-lg overflow-hidden border border-black/10"
                              >
                                <img
                                  src={att.url}
                                  alt={att.name || 'Attachment'}
                                  className="max-h-48 w-full object-cover"
                                />
                              </a>
                            ) : (
                              <a
                                key={`${att.path || att.name || 'att'}-${attIdx}`}
                                href={att.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-black/5 dark:bg-black/20 text-xs font-medium text-slate-800 dark:text-slate-100 hover:underline"
                              >
                                <Paperclip className="w-3.5 h-3.5 text-[#555A38] dark:text-[#C5CAB0] shrink-0" />
                                <span className="truncate max-w-[180px]">
                                  {att.name || `Attachment ${attIdx + 1}`}
                                </span>
                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                              </a>
                            )
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-end gap-x-2">
                        {msg.text && (
                          <p className="text-[13px] leading-snug whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        )}
                        <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-300/75 leading-none pt-1">
                          <span>{formatChatTime(msg.rawTime)}</span>
                          {!msg.isCustomer && (
                            <CheckCheck className="w-3.5 h-3.5 text-[#555A38] dark:text-[#A4A77E] shrink-0" />
                          )}
                        </span>
                      </div>
                    </div>

                    {msg.isCustomer && (
                      <button
                        type="button"
                        onClick={() =>
                          setReplyingTo({
                            id: msg.id,
                            sender: msg.sender,
                            text: msg.text,
                          })
                        }
                        className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-full bg-white/80 dark:bg-[#202C33] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center shadow-2xs transition-opacity cursor-pointer shrink-0"
                        title="Reply"
                        aria-label="Reply to message"
                      >
                        <CornerUpLeft className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </React.Fragment>
              );
            })
          )}
            <div ref={chatEndRef} />
          </div>

          {/* Docked Chat Composer */}
          <form
            onSubmit={handleComposerSubmit}
            className="shrink-0 bg-[#F8FAF6] dark:bg-[#1A1D21] border-t border-slate-200 dark:border-[#383E47] px-4 py-2.5 space-y-2"
          >
            {chatError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 px-1">
                {chatError}
              </p>
            )}
            {replyingTo && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#22262C] border-l-4 border-[#A4A77E]">
                <div className="min-w-0">
                  <span className="block text-[11px] font-bold text-[#555A38] dark:text-[#C5CAB0] truncate">
                    {replyingTo.sender}
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-300 truncate">
                    {replyingTo.text || 'Attachment'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 cursor-pointer shrink-0"
                  aria-label="Cancel reply"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {chatFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {chatFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 text-xs"
                  >
                    <Paperclip className="w-3 h-3 text-[#555A38] dark:text-[#C5CAB0] shrink-0" />
                    <span className="max-w-[140px] truncate text-slate-800 dark:text-slate-200 font-medium">
                      {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setChatFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.txt"
              onChange={handleChatFileSelect}
              className="hidden"
            />

            <div className="flex items-end gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={chatFiles.length >= 3 || isSending}
                className="w-10 h-10 rounded-full text-slate-500 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Attach file"
                title="Attach image or document (max 3)"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <textarea
                rows={1}
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  if (chatError) setChatError('');
                }}
                maxLength={2000}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (replyText.trim() || chatFiles.length > 0) handleComposerSubmit(e);
                  }
                }}
                placeholder="Type a message"
                className="flex-1 min-h-[42px] max-h-28 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A4A77E]/50 resize-none transition-colors"
              />
              <button
                type="submit"
                disabled={isSending || (!replyText.trim() && chatFiles.length === 0)}
                className="w-10 h-10 rounded-full bg-[#555A38] hover:bg-[#464B2E] disabled:opacity-45 text-white flex items-center justify-center shadow-sm transition-all active:scale-95 cursor-pointer shrink-0"
                aria-label="Send message"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
          </form>
        </div>
      )}
    </SlideOverPanel>
  );
};
