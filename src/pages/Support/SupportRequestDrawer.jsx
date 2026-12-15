import React from 'react';
import {
  Mail,
  Send,
  Trash2,
  MessageSquare,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { CustomSelect } from '../../components/common/CustomSelect';
import { STATUS_OPTIONS, getMailtoHref } from './supportUtils';

export const SupportRequestDrawer = ({
  selectedRequest,
  onClose,
  replyMode,
  setReplyMode,
  replyText,
  setReplyText,
  onSendReply,
  onStatusChange,
  onDelete,
}) => {
  return (
    <SlideOverPanel
      isOpen={!!selectedRequest}
      onClose={onClose}
      title={selectedRequest ? `Support Request ${selectedRequest.id}` : ''}
      subtitle={
        selectedRequest
          ? `${selectedRequest.fullName} (${selectedRequest.role || 'Customer'}) · ${selectedRequest.email}`
          : ''
      }
      badge={selectedRequest?.status}
    >
      {selectedRequest && (
        <div className="space-y-6">
          {/* Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#15181C] border border-slate-200/80 dark:border-white/10">
            {selectedRequest.subject && (
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Subject
                </label>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {selectedRequest.subject}
                </div>
              </div>
            )}
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                Category
              </label>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                {selectedRequest.supportTopic}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                Priority
              </label>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                {selectedRequest.priority || 'Normal'}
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
          <form onSubmit={onSendReply} className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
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
                  if (replyText.trim()) onSendReply(e);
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
                onClick={() => onDelete(selectedRequest.id, selectedRequest.dbId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Request
              </button>
              <div className="flex items-center gap-2.5 ml-auto">
                <div className="w-36">
                  <CustomSelect
                    value={selectedRequest.status}
                    onChange={(val) => onStatusChange(selectedRequest.id, val, selectedRequest.dbId)}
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
  );
};
