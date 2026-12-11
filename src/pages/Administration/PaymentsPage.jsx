import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  DollarSign,
  Download,
  RotateCcw,
  Clock,
  Eye,
  ExternalLink,
  AlertTriangle,
  Filter,
  X,
  Layers,
  Wrench,
  FileText,
  ShieldCheck,
  Calendar,
  Hash,
  Copy,
  Check,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { HeaderIconBox } from '../../components/common/HeaderIconBox';
import { Avatar } from '../../components/common/Avatar';
import { DataTable } from '../../components/common/DataTable';
import { StatusPill } from '../../components/common/StatusPill';
import { BadgePill } from '../../components/common/BadgePill';
import { Button } from '../../components/common/Button';
import { SectionCard } from '../../components/common/SectionCard';
import { SegmentedTabs } from '../../components/common/SegmentedTabs';
import { KpiCard } from '../../components/common/KpiCard';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { MockService } from '../../data/mockService';
import { useApp } from '../../context/AppContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchAllPayments,
  refundPaymentViaStripe,
  formatPaymentMoney,
} from '../../lib/paymentsService';

const getTypeBadgeVariant = (type = '') => {
  const t = String(type).toLowerCase();
  if (t.includes('balance')) return 'blue';
  if (t.includes('maint') || t.includes('swap') || t.includes('service')) return 'purple';
  if (t.includes('deposit')) return 'olive';
  return 'slate';
};

const getOriginBadgeVariant = (origin = '') => {
  const o = String(origin).toLowerCase();
  if (o === 'website') return 'amber';
  if (o === 'stripe') return 'blue';
  if (o === 'admin') return 'slate';
  return 'emerald';
};

const TYPE_TABS = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'deposit', label: 'Deposits', icon: DollarSign },
  { id: 'balance', label: 'Balance Payments', icon: CreditCard },
  { id: 'maintenance', label: 'Service / Swaps', icon: Wrench },
  { id: 'failed', label: 'Failed', icon: AlertTriangle },
  { id: 'refunded', label: 'Refunded', icon: RotateCcw },
];

export const PaymentsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useApp();
  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const reservationFilter = searchParams.get('reservation') || '';
  const customerFilter = searchParams.get('customer') || '';
  const typeParam = (searchParams.get('type') || 'all').toLowerCase();
  const activeTab = TYPE_TABS.some((t) => t.id === typeParam) ? typeParam : 'all';

  const [activeFilters, setActiveFilters] = useState({});

  // SlideOver panel state
  const [viewingPayment, setViewingPayment] = useState(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const loadPayments = useCallback(async ({ showToast = false } = {}) => {
    setIsLoading(true);
    try {
      if (isSupabaseConfigured) {
        const rows = await fetchAllPayments();
        setPayments(rows);
      } else {
        setPayments(MockService.getPayments());
      }
      if (showToast) {
        addToast('Payments ledger refreshed', 'info');
      }
    } catch (err) {
      addToast(err?.message || 'Unable to load payment records', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleSelectTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    if (tabId === 'all') {
      next.delete('type');
    } else {
      next.set('type', tabId);
    }
    setSearchParams(next, { replace: true });
  };

  const handleClearDeepLinkFilters = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('reservation');
    next.delete('customer');
    setSearchParams(next, { replace: true });
  };

  const basePayments = useMemo(() => {
    return payments.filter((p) => {
      if (reservationFilter) {
        const resId = String(p.reservationId || '').toLowerCase();
        const needle = reservationFilter.toLowerCase().trim();
        if (!resId || (resId !== needle && !resId.startsWith(needle))) {
          return false;
        }
      }
      if (customerFilter) {
        const custName = String(p.customer || '').toLowerCase();
        const custId = String(p.customerId || '').toLowerCase();
        const needle = customerFilter.toLowerCase().trim();
        if (!custName.includes(needle) && custId !== needle) {
          return false;
        }
      }
      return true;
    });
  }, [payments, reservationFilter, customerFilter]);

  const matchesTab = useCallback((row, tabId) => {
    const pType = String(row?.paymentType || '').toLowerCase();
    const status = String(row?.status || '').toLowerCase();
    switch (tabId) {
      case 'deposit':
        return pType.includes('deposit');
      case 'balance':
        return pType.includes('balance') || pType.includes('final') || pType.includes('remaining');
      case 'maintenance':
        return pType.includes('maint') || pType.includes('swap') || pType.includes('service') || pType.includes('repair');
      case 'failed':
        return status === 'failed';
      case 'refunded':
        return status === 'refunded';
      default:
        return true;
    }
  }, []);

  const displayedPayments = useMemo(() => {
    if (activeTab === 'all') return basePayments;
    return basePayments.filter((row) => matchesTab(row, activeTab));
  }, [basePayments, activeTab, matchesTab]);

  const columns = [
    {
      key: 'transactionCode',
      label: 'Transaction',
      sortable: true,
      width: '14%',
      render: (val, row) => (
        <span className="font-sans text-xs font-semibold text-slate-900 dark:text-white truncate block">
          {val || row.id}
        </span>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      sortable: true,
      width: '18%',
      render: (val, row) => (
        <div className="min-w-0">
          <span className="font-semibold text-slate-900 dark:text-white text-xs truncate block">
            {val}
          </span>
          {row.customerEmail && (
            <span className="text-[10px] text-[#6D6E71] truncate block">
              {row.customerEmail}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'paymentType',
      label: 'Type & Origin',
      sortable: true,
      width: '15%',
      render: (val, row) => (
        <div className="flex flex-wrap items-center gap-1">
          <BadgePill variant={getTypeBadgeVariant(val)}>
            {val || 'Deposit'}
          </BadgePill>
          <BadgePill variant={getOriginBadgeVariant(row.origin)} dot={false}>
            {row.origin || 'App'}
          </BadgePill>
        </div>
      ),
    },
    {
      key: 'batch',
      label: 'Reservation / Batch',
      sortable: true,
      width: '15%',
      render: (val, row) => (
        <div className="min-w-0">
          {row.reservationId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/reservations/${row.reservationId}`);
              }}
              className="font-sans text-xs font-semibold text-[#73784F] dark:text-[#A4A77E] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{row.reservationCode || `#${String(row.reservationId).slice(0, 8).toUpperCase()}`}</span>
              <ExternalLink className="w-3 h-3 flex-shrink-0" />
            </button>
          ) : (
            <span className="font-sans text-xs text-slate-500">—</span>
          )}
          <span className="font-sans text-[10px] text-[#6D6E71] truncate block">
            {val || '—'}
          </span>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      width: '14%',
      render: (val) => (
        <span className="font-sans text-xs font-bold tabular-nums text-slate-900 dark:text-white block">
          {formatPaymentMoney(val)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '10%',
      isStatus: true,
    },
    {
      key: 'date',
      label: 'Date',
      sortable: true,
      width: '14%',
    },
  ];

  const paymentFilterOptions = [
    {
      key: 'origin',
      label: 'All Origins',
      exact: true,
      options: [
        { label: 'App', value: 'App' },
        { label: 'Website', value: 'Website' },
      ],
    },
    {
      key: 'status',
      label: 'All Statuses',
      exact: true,
      options: [
        { label: 'Paid', value: 'Paid' },
        { label: 'Pending', value: 'Pending' },
        { label: 'Failed', value: 'Failed' },
        { label: 'Refunded', value: 'Refunded' },
      ],
    },
  ];

  const handleViewCustomerProfile = (row) => {
    if (row.customerId) {
      navigate(`/customers?profile=${row.customerId}`);
      return;
    }
    const customers = MockService.getCustomers();
    const matched = customers.find(
      (c) => c.name.toLowerCase().trim() === String(row.customer || '').toLowerCase().trim()
    );
    if (matched) {
      navigate(`/customers?profile=${matched.id}`);
    } else {
      navigate('/customers');
      addToast(`Opened customer records for ${row.customer}`, 'info');
    }
  };

  const handleRefund = async (row) => {
    try {
      let refundRes = null;
      if (isSupabaseConfigured) {
        refundRes = await refundPaymentViaStripe(row);
        await loadPayments();
      } else {
        MockService.refundPayment(row.id);
        setPayments(MockService.getPayments());
      }
      if (viewingPayment?.id === row.id) {
        setViewingPayment({ ...viewingPayment, status: 'Refunded' });
      }
      const suffix = refundRes?.stripeRefundId ? ` · Stripe ${refundRes.stripeRefundId}` : '';
      addToast(`Transaction ${row.transactionCode || row.id} refunded (${formatPaymentMoney(row.amount)})${suffix}`, 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to refund payment', 'error');
    }
  };

  const handleDownloadReceipt = async (payment) => {
    if (!payment) return;
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 44;
      const contentWidth = pageWidth - margin * 2;

      // Header band
      doc.setFillColor(248, 250, 246);
      doc.rect(0, 0, pageWidth, 108, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.line(0, 108, pageWidth, 108);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(30, 34, 39);
      doc.text('NO-TECH HVAC SYSTEMS', margin, 48);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Official Payment Receipt', margin, 68);

      // Status pill
      const statusText = String(payment.status || 'Paid').toUpperCase();
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
      doc.roundedRect(pageWidth - margin - 84, 36, 84, 24, 12, 12, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(4, 120, 87);
      doc.text(statusText, pageWidth - margin - 42, 51, { align: 'center' });

      // Amount section
      let y = 148;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${String(payment.paymentType || 'Deposit').toUpperCase()} · ${String(payment.currency || 'USD').toUpperCase()}`,
        margin,
        y
      );

      y += 28;
      doc.setFontSize(28);
      doc.setTextColor(30, 34, 39);
      doc.text(formatPaymentMoney(payment.amount), margin, y);

      y += 22;
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, pageWidth - margin, y);

      // Detail rows
      const rows = [
        ['Receipt Number', payment.receiptNumber || '—'],
        ['Transaction ID', payment.transactionCode || payment.id || '—'],
        ['Stripe Reference', payment.stripeRef || '—'],
        [
          'Customer',
          `${payment.customer || 'Customer'}${payment.customerEmail ? ` (${payment.customerEmail})` : ''}`,
        ],
        [
          'Reservation & Batch',
          `${payment.reservationCode || (payment.reservationId ? `#${String(payment.reservationId).slice(0, 8).toUpperCase()}` : 'Unlinked')} · ${payment.batch || 'Pending Assignment'}`,
        ],
        ['Payment Method', payment.method || 'Credit Card'],
        ['Origin', payment.origin || 'App'],
        ['Payment Date', payment.paidAt || payment.date || '—'],
      ];

      y += 26;
      rows.forEach(([label, value], idx) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(100, 116, 139);
        doc.text(label, margin, y);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 34, 39);
        const wrapped = doc.splitTextToSize(String(value), contentWidth * 0.58);
        doc.text(wrapped, pageWidth - margin, y, { align: 'right' });

        const rowHeight = Math.max(1, wrapped.length) * 14 + 14;
        if (idx < rows.length - 1) {
          doc.setDrawColor(241, 245, 249);
          doc.line(margin, y + rowHeight - 16, pageWidth - margin, y + rowHeight - 16);
        }
        y += rowHeight;
      });

      // Footer
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 12, pageWidth - margin, y + 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `No-Tech HVAC Systems · Generated ${new Date().toLocaleDateString('en-US')}`,
        pageWidth / 2,
        y + 34,
        { align: 'center' }
      );

      const safeRef = String(payment.receiptNumber || payment.transactionCode || payment.id || 'receipt')
        .replace(/[^a-zA-Z0-9_-]/g, '-');
      doc.save(`NoTech-Receipt-${safeRef}.pdf`);
      addToast('Receipt PDF downloaded', 'success');
    } catch (err) {
      addToast(err?.message || 'Unable to generate receipt PDF', 'error');
    }
  };

  const handleExportCsv = () => {
    if (payments.length === 0) {
      addToast('No payment records to export', 'info');
      return;
    }
    const headers = ['Transaction ID', 'Timestamp', 'Customer', 'Reservation/Batch', 'Type', 'Origin', 'Amount', 'Method', 'Stripe Reference', 'Status'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = displayedPayments.map((p) =>
      [
        p.transactionCode || p.id,
        p.date,
        p.customer,
        p.batch,
        p.paymentType || 'Deposit',
        p.origin || 'App',
        p.amount,
        p.method,
        p.stripeRef,
        p.status,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `notech-payments-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast('Downloaded payments ledger CSV', 'success');
  };

  const paidPayments = basePayments.filter((p) => p.status === 'Paid');
  const pendingPayments = basePayments.filter((p) => p.status === 'Pending');
  const refundedPayments = basePayments.filter((p) => p.status === 'Refunded');
  const failedPayments = basePayments.filter((p) => p.status === 'Failed');

  const paidTotal = paidPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const pendingTotal = pendingPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const refundedTotal = refundedPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const failedTotal = failedPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in w-full font-sans">
      <PageHeader
        compact
        icon={CreditCard}
        title="Transactions"
        subtitle="Unified ledger for deposits, balance settlements, service/swap charges, and Stripe reconciliation."
        actions={
          <Button
            variant="secondary"
            size="md"
            icon={Download}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        }
      />

      {/* Deep-link active filter banner */}
      {(reservationFilter || customerFilter) && (
        <SectionCard variant="section" className="py-3 px-4 flex flex-wrap items-center justify-between gap-3 space-y-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E]" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Filtered View:
            </span>
            {reservationFilter && (
              <BadgePill variant="olive">
                Reservation #{reservationFilter.slice(0, 8).toUpperCase()}
              </BadgePill>
            )}
            {customerFilter && (
              <BadgePill variant="blue">
                Customer: {customerFilter}
              </BadgePill>
            )}
            <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
              ({basePayments.length} {basePayments.length === 1 ? 'record' : 'records'})
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={X}
            onClick={handleClearDeepLinkFilters}
          >
            Clear Filter
          </Button>
        </SectionCard>
      )}

      {/* 4 Standard KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Collected Payments"
          value={formatPaymentMoney(paidTotal)}
          icon={DollarSign}
          subtext={`${paidPayments.length} settled transaction${paidPayments.length === 1 ? '' : 's'}`}
        />
        <KpiCard
          compact
          accent="amber"
          title="Pending / Processing"
          value={formatPaymentMoney(pendingTotal)}
          icon={Clock}
          subtext={`${pendingPayments.length} awaiting confirmation`}
        />
        <KpiCard
          compact
          accent="blue"
          title="Refunded"
          value={formatPaymentMoney(refundedTotal)}
          icon={RotateCcw}
          subtext={`${refundedPayments.length} refunded transaction${refundedPayments.length === 1 ? '' : 's'}`}
        />
        <KpiCard
          compact
          accent="purple"
          title="Failed Attempts"
          value={formatPaymentMoney(failedTotal)}
          icon={AlertTriangle}
          subtext={`${failedPayments.length} failed attempt${failedPayments.length === 1 ? '' : 's'}`}
        />
      </div>

      {isLoading ? (
        <div className="water-card rounded-2xl border border-white/80 dark:border-white/10 p-6 space-y-3 animate-pulse">
          <div className="h-9 bg-slate-200/70 dark:bg-white/10 rounded-xl w-full" />
          <div className="h-14 bg-slate-200/50 dark:bg-white/5 rounded-xl w-full" />
          <div className="h-14 bg-slate-200/50 dark:bg-white/5 rounded-xl w-full" />
          <div className="h-14 bg-slate-200/50 dark:bg-white/5 rounded-xl w-full" />
        </div>
      ) : (
        <DataTable
          compact
          showViewToggle={false}
          columns={columns}
          data={displayedPayments}
          onRowClick={(row) => setViewingPayment(row)}
          searchPlaceholder="Search transactions..."
          searchMaxWidthClass="md:max-w-xs"
          alignFiltersLeft
          filters={paymentFilterOptions}
          activeFilters={activeFilters}
          onFilterChange={(k, v) => setActiveFilters((prev) => ({ ...prev, [k]: v }))}
          actions={
            <SegmentedTabs
              tabs={TYPE_TABS}
              activeTab={activeTab}
              onChange={handleSelectTab}
            />
          }
          pageSize={10}
          emptyTitle="No Matching Transactions"
          emptyMessage="No transactions match the active filter. Switch tabs or clear filters to view all activity."
          rowActions={(row) => [
            {
              label: 'View Details',
              icon: Eye,
              onClick: () => setViewingPayment(row),
            },
            ...(row.status === 'Paid'
              ? [
                  {
                    label: 'Refund Payment',
                    icon: RotateCcw,
                    variant: 'danger',
                    confirmMessage: `Mark payment ${row.transactionCode || row.id} (${formatPaymentMoney(row.amount)}) as Refunded?`,
                    onClick: () => handleRefund(row),
                  },
                ]
              : []),
          ]}
        />
      )}

      {/* SlideOver Panel: View Payment Details */}
      <SlideOverPanel
        isOpen={!!viewingPayment}
        onClose={() => {
          setViewingPayment(null);
          setCopiedRef(false);
        }}
        title="Transaction Details"
        subtitle="Stripe settlement, payment breakdown, customer & reservation linkage."
        icon={CreditCard}
        footer={
          <div className="flex items-center justify-between gap-2.5 w-full">
            <div className="flex items-center gap-2">
              {viewingPayment?.status === 'Paid' && (
                <Button
                  variant="secondary"
                  size="md"
                  icon={RotateCcw}
                  onClick={() => handleRefund(viewingPayment)}
                  className="!text-red-600/80 dark:!text-red-400/80 !border-slate-200 dark:!border-[#383E47] hover:!border-red-200 dark:hover:!border-red-900/50 hover:!bg-red-50/60 dark:hover:!bg-red-950/30 font-medium shadow-none"
                >
                  Refund Payment
                </Button>
              )}
              {(viewingPayment?.status === 'Paid' || viewingPayment?.status === 'Refunded') && (
                <Button
                  variant="secondary"
                  size="md"
                  icon={Download}
                  onClick={() => handleDownloadReceipt(viewingPayment)}
                >
                  Download Receipt
                </Button>
              )}
            </div>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setViewingPayment(null);
                setCopiedRef(false);
              }}
            >
              Close
            </Button>
          </div>
        }
      >
        {viewingPayment && (
          <div className="space-y-4 text-sm font-sans">
            {/* Hero Transaction Summary Card */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-gradient-to-br from-[#F8FAF6] to-white dark:from-[#1E2228] dark:to-[#22262C] shadow-2xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <HeaderIconBox icon={CreditCard} size="lg" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      {viewingPayment.paymentType || 'Deposit'} · {viewingPayment.currency || 'USD'}
                    </span>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight mt-0.5">
                      {formatPaymentMoney(viewingPayment.amount)}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                  <StatusPill status={viewingPayment.status} size="xs" />
                  <BadgePill variant={getOriginBadgeVariant(viewingPayment.origin)} dot={false}>
                    {viewingPayment.origin || 'App'}
                  </BadgePill>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewingPayment.transactionCode || viewingPayment.id}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {viewingPayment.date}
                </span>
              </div>
            </div>

            {/* Payment & Gateway Settlement */}
            <div className="rounded-2xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1E2228] overflow-hidden shadow-2xs">
              <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-[#22262C] border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Payment &amp; Gateway
                </span>
                <BadgePill variant={getTypeBadgeVariant(viewingPayment.paymentType)}>
                  {viewingPayment.paymentType || 'Deposit'}
                </BadgePill>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <CreditCard className="w-3.5 h-3.5 text-[#5E633C] dark:text-[#C5CAB0]" />
                    <span>Payment Method</span>
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white text-right">
                    {viewingPayment.method || 'Credit Card'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span>Receipt Number</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white text-right">
                      {viewingPayment.receiptNumber || '—'}
                    </span>
                    {viewingPayment.receiptUrl && (
                      <a
                        href={viewingPayment.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5E633C] dark:text-[#C5CAB0] hover:underline"
                      >
                        <span>Stripe</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#5E633C] dark:text-[#C5CAB0]" />
                    <span>Stripe Reference{viewingPayment.gateway ? ` (${viewingPayment.gateway})` : ''}</span>
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[190px]">
                      {viewingPayment.stripeRef || '—'}
                    </span>
                    {viewingPayment.stripeRef && viewingPayment.stripeRef !== '—' && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(String(viewingPayment.stripeRef));
                          setCopiedRef(true);
                          addToast('Reference copied', 'info');
                          setTimeout(() => setCopiedRef(false), 1800);
                        }}
                        title="Copy reference"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 transition-colors flex-shrink-0 cursor-pointer"
                      >
                        {copiedRef ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Associated Customer & Reservation */}
            <div className="rounded-2xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1E2228] overflow-hidden shadow-2xs">
              <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-[#22262C] border-b border-slate-200/70 dark:border-white/10">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Customer &amp; Reservation
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-white/5">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={viewingPayment.customer} size="sm" rounded="full" />
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate block">
                        {viewingPayment.customer}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block">
                        {viewingPayment.customerEmail || 'Customer profile'}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setViewingPayment(null);
                      handleViewCustomerProfile(viewingPayment);
                    }}
                    className="flex-shrink-0"
                  >
                    <span>Profile</span>
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#2B3037] text-slate-500 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
                      <Hash className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Reservation &amp; Batch
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                        {viewingPayment.reservationCode ||
                          (viewingPayment.reservationId
                            ? `#${String(viewingPayment.reservationId).slice(0, 8).toUpperCase()}`
                            : 'Unlinked')}{' '}
                        · {viewingPayment.batch || 'Pending Assignment'}
                      </span>
                    </div>
                  </div>
                  {viewingPayment.reservationId && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setViewingPayment(null);
                        navigate(`/reservations/${viewingPayment.reservationId}`);
                      }}
                      className="flex-shrink-0"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Lifecycle Timestamps */}
            {(viewingPayment.createdAt || viewingPayment.paidAt || viewingPayment.refundedAt) && (
              <div className="rounded-2xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1E2228] overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-[#22262C] border-b border-slate-200/70 dark:border-white/10">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Timeline
                  </span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                  {viewingPayment.createdAt && (
                    <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Created</span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right">
                        {viewingPayment.createdAt}
                      </span>
                    </div>
                  )}

                  {viewingPayment.paidAt && (
                    <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Paid</span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right">
                        {viewingPayment.paidAt}
                      </span>
                    </div>
                  )}

                  {viewingPayment.refundedAt && (
                    <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                        <span>Refunded</span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right">
                        {viewingPayment.refundedAt}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {viewingPayment.failureReason && (
              <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/20 text-xs text-red-700 dark:text-red-300 leading-relaxed">
                <span className="font-bold block mb-1">Failure Reason</span>
                {viewingPayment.failureReason}
              </div>
            )}

            {viewingPayment.note && !viewingPayment.failureReason && (
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1">Gateway Notes</span>
                {viewingPayment.note}
              </div>
            )}
          </div>
        )}
      </SlideOverPanel>
    </div>
  );
};
