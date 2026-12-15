export const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved', 'Closed'];
export const ROLE_OPTIONS = ['Customer', 'Contractor', 'Investor'];

export const STATUS_BADGE_MAP = {
  Open: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'In Progress': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  Resolved: 'bg-[#9CB35F]/20 text-[#3F4F3B] dark:text-[#D8E6AF] border-[#9CB35F]/40',
  Closed: 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-slate-300 border-slate-300 dark:border-white/15',
};

export const normalizeRole = (rawRole, fullName = '') => {
  if (rawRole && typeof rawRole === 'string') {
    const lower = rawRole.trim().toLowerCase();
    if (lower.includes('contractor')) return 'Contractor';
    if (lower.includes('investor')) return 'Investor';
    if (lower.includes('customer')) return 'Customer';
    if (lower.includes('super admin') || lower.includes('admin')) return 'Super Admin';
    if (lower.includes('guest')) return 'Guest';
    return rawRole.trim();
  }
  const nameLower = (fullName || '').toLowerCase();
  if (nameLower.includes('contractor')) return 'Contractor';
  if (nameLower.includes('investor')) return 'Investor';
  return 'Customer';
};

export const mapSupabaseRow = (row) => ({
  dbId: row.id,
  id: row.request_code || row.id,
  fullName: row.full_name,
  email: row.email,
  role: normalizeRole(row.user_role || row.role || row.sender_role, row.full_name),
  subject: row.subject || '',
  supportTopic: row.support_topic,
  priority: row.priority || 'Normal',
  batchOrderId: row.batch_order_id || '',
  message: row.message,
  attachments: Array.isArray(row.attachments) ? row.attachments : [],
  status: row.status,
  replies: Array.isArray(row.replies) ? row.replies : [],
  createdAtRaw: row.created_at || '',
  createdAt: row.created_at ? new Date(row.created_at).toLocaleString() : '',
});

export const getMailtoHref = (req) => {
  const subject = encodeURIComponent(`Re: [${req.id}] ${req.supportTopic}`);
  const body = encodeURIComponent(
    `Hi ${req.fullName},\n\nRegarding your support request (${req.id}${req.batchOrderId ? ` - ${req.batchOrderId}` : ''}):\n\n`
  );
  return `mailto:${req.email}?subject=${subject}&body=${body}`;
};
