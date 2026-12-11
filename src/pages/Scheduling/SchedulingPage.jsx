import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  User,
  Plus,
  Trash2,
  Edit,
  X,
  Check,
  Eye,
  RotateCcw,
  Ban,
  Layers,
  Send,
  Truck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { DatePicker } from '../../components/common/DatePicker';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { InputField } from '../../components/common/InputField';
import { StatusPill } from '../../components/common/StatusPill';
import { RowActionsMenu } from '../../components/common/RowActionsMenu';
import { KpiCard } from '../../components/common/KpiCard';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';

const formatTime12h = (time24) => {
  if (!time24 || !String(time24).includes(':')) return '';
  const [hStr, mStr] = String(time24).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return '';
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
};

const buildTimeWindowLabel = (startTime, endTime) => {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  return s && e ? `${s} - ${e}` : '';
};

const getLocalTodayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const timeToMinutes = (time24) => {
  if (!time24 || !String(time24).includes(':')) return NaN;
  const [hStr, mStr] = String(time24).split(':');
  return Number(hStr) * 60 + Number(mStr);
};

const mapSlotRow = (row) => ({
  id: row.id,
  timeWindow: row.time_window,
  region: row.region || 'All Regions',
  capacity: Number(row.capacity) || 0,
  bookedJobs: Number(row.booked_jobs) || 0,
  status: row.status || 'Open',
  startTime: row.start_time || '08:00',
  endTime: row.end_time || '11:00',
});

const mapReservationToDispatchJob = (row) => ({
  id: row.batch_code || `RES-${String(row.id).slice(0, 6).toUpperCase()}`,
  reservationId: row.id,
  customerId: row.customer_id || null,
  customer: row.customer_name || 'Customer',
  customerAddress: row.address || 'Address pending',
  tech: row.assigned_contractor_name || 'Unassigned',
  assignedContractorId: row.assigned_contractor_id || '',
  date: row.scheduled_date || '',
  timeWindow: row.installation_time_slot || '',
  region: row.region || 'Unassigned',
  tonnage: row.tonnage || '3.0 Ton',
  status: row.status || 'Scheduled',
});

export const SchedulingPage = () => {
  const { addToast } = useApp();
  const [activeTab, setActiveTab] = useState('time-slots'); // 'time-slots' | 'dispatch'
  const [loading, setLoading] = useState(true);
  const [regionNames, setRegionNames] = useState([]);
  const [slotsData, setSlotsData] = useState([]);
  const [dispatchJobs, setDispatchJobs] = useState([]);
  const [contractorsList, setContractorsList] = useState([]);
  const [slotFilters, setSlotFilters] = useState({ status: 'all', region: 'all' });
  const [dispatchFilters, setDispatchFilters] = useState({ status: 'all', region: 'all' });
  const [selectedSlotDate, setSelectedSlotDate] = useState(getLocalTodayIso);
  const [dateReservations, setDateReservations] = useState(null);
  const availabilityRequestId = useRef(0);

  const fetchSchedulingData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setSlotsData([]);
      setDispatchJobs([]);
      setContractorsList([]);
      setRegionNames([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [slotsRes, regionsRes, reservationsRes, contractorsRes] = await Promise.all([
        supabase.from('scheduling_slots').select('*').order('start_time', { ascending: true }),
        supabase.from('regions').select('name').eq('is_active', true).order('name', { ascending: true }),
        supabase
          .from('reservations')
          .select('*')
          .or('production_stage.in.(Ready,Installed),status.in.(Scheduled,Completed),scheduled_date.not.is.null')
          .order('scheduled_date', { ascending: true }),
        supabase
          .from('contractors')
          .select('*')
          .eq('approval_status', 'Approved')
          .order('contact_name', { ascending: true }),
      ]);

      if (slotsRes.error) throw slotsRes.error;
      if (regionsRes.error) throw regionsRes.error;
      if (reservationsRes.error) throw reservationsRes.error;
      if (contractorsRes.error) throw contractorsRes.error;

      setRegionNames((regionsRes.data || []).map((r) => r.name).filter(Boolean));
      setSlotsData((slotsRes.data || []).map(mapSlotRow));
      setDispatchJobs((reservationsRes.data || []).map(mapReservationToDispatchJob));
      setContractorsList(contractorsRes.data || []);
    } catch (err) {
      addToast(err?.message || 'Failed to load scheduling data', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchSchedulingData();
  }, [fetchSchedulingData]);

  const fetchSelectedDateReservations = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !selectedSlotDate) return;

    const requestId = ++availabilityRequestId.current;
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('scheduled_date, installation_time_slot, region, status')
        .eq('scheduled_date', selectedSlotDate)
        .not('installation_time_slot', 'is', null);

      if (requestId !== availabilityRequestId.current) return;
      if (error) {
        setDateReservations(null);
        addToast(error.message || 'Failed to refresh time-slot capacity', 'error');
        return;
      }

      setDateReservations(
        (data || []).map((row) => ({
          date: row.scheduled_date || '',
          timeWindow: row.installation_time_slot || '',
          region: row.region || '',
          status: row.status || 'Scheduled',
        }))
      );
    } catch (err) {
      if (requestId !== availabilityRequestId.current) return;
      setDateReservations(null);
      addToast(err?.message || 'Failed to refresh time-slot capacity', 'error');
    }
  }, [selectedSlotDate, addToast]);

  useEffect(() => {
    setDateReservations(null);
    fetchSelectedDateReservations();

    return () => {
      availabilityRequestId.current += 1;
    };
  }, [fetchSelectedDateReservations]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    const channel = supabase
      .channel('scheduling_reservation_capacity_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        () => fetchSelectedDateReservations()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchSelectedDateReservations]);

  // Dispatch Filters
  const [filterDate, setFilterDate] = useState('');
  const [filterRegion, setFilterRegion] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Add / Edit / View Slot Modal State
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [slotFormData, setSlotFormData] = useState({
    timeWindow: '',
    startTime: '08:00',
    endTime: '11:00',
    region: 'Northern California (Sacramento)',
    capacity: 200,
    status: 'Open',
  });

  // Reschedule Modal State
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleJob, setRescheduleJob] = useState(null);
  const [targetDate, setTargetDate] = useState('2026-10-25');
  const [targetTimeWindow, setTargetTimeWindow] = useState('10 AM – 1 PM');

  // Job Details Modal
  const [selectedJob, setSelectedJob] = useState(null);

  // Compute daily booked jobs and auto-status per selected date
  const slotsWithDailyUsage = useMemo(() => {
    const norm = (v) => String(v || '').trim().toLowerCase();
    return slotsData.map((slot) => {
      const slotWindow = norm(slot.timeWindow);
      const slotRegion = norm(slot.region);
      const jobsForDate = dateReservations ?? dispatchJobs;
      const dailyBooked = jobsForDate.filter((job) => {
        if (job.date !== selectedSlotDate) return false;
        if (norm(job.status) === 'cancelled') return false;
        if (norm(job.timeWindow) !== slotWindow) return false;
        if (slotRegion && slotRegion !== 'all regions' && norm(job.region) !== slotRegion) {
          return false;
        }
        return true;
      }).length;

      let effectiveStatus = slot.status || 'Open';
      if (effectiveStatus !== 'Disabled') {
        const cap = Number(slot.capacity) || 0;
        if (cap > 0 && dailyBooked >= cap) {
          effectiveStatus = 'Full';
        } else if (cap > 0 && dailyBooked / cap >= 0.8) {
          effectiveStatus = 'Almost Full';
        } else {
          effectiveStatus = 'Open';
        }
      }

      return {
        ...slot,
        baseStatus: slot.status || 'Open',
        bookedJobs: dailyBooked,
        status: effectiveStatus,
      };
    });
  }, [slotsData, dispatchJobs, dateReservations, selectedSlotDate]);

  // 4 Compact Numbers
  const totalSlots = slotsWithDailyUsage.length;
  const totalBooked = useMemo(
    () => slotsWithDailyUsage.reduce((acc, s) => acc + (s.bookedJobs || 0), 0),
    [slotsWithDailyUsage]
  );
  const totalCapacity = useMemo(
    () => slotsWithDailyUsage.reduce((acc, s) => acc + (s.capacity || 0), 0),
    [slotsWithDailyUsage]
  );
  const totalAvailable = Math.max(0, totalCapacity - totalBooked);
  const fullSlotsCount = useMemo(
    () => slotsWithDailyUsage.filter((s) => s.status === 'Full' || s.status === 'Almost Full').length,
    [slotsWithDailyUsage]
  );

  const [slotFormError, setSlotFormError] = useState('');

  // Handle Add/Edit Slot
  const handleOpenAddSlot = () => {
    setEditingSlot(null);
    setSlotFormError('');
    setSlotFormData({
      timeWindow: '',
      startTime: '',
      endTime: '',
      region: '',
      capacity: '',
      status: 'Open',
    });
    setIsSlotModalOpen(true);
  };

  const handleOpenEditSlot = (slot) => {
    setEditingSlot(slot);
    setSlotFormError('');
    const startVal = slot.startTime || '08:00';
    const endVal = slot.endTime || '11:00';
    setSlotFormData({
      timeWindow: buildTimeWindowLabel(startVal, endVal) || slot.timeWindow,
      startTime: startVal,
      endTime: endVal,
      region: slot.region || 'All Regions',
      capacity: slot.capacity,
      status: slot.baseStatus === 'Disabled' ? 'Disabled' : 'Open',
    });
    setIsSlotModalOpen(true);
  };

  const handleSaveSlot = async (e) => {
    e.preventDefault();
    setSlotFormError('');

    const startVal = (slotFormData.startTime || '').trim();
    const endVal = (slotFormData.endTime || '').trim();
    const startMins = timeToMinutes(startVal);
    const endMins = timeToMinutes(endVal);
    const generatedLabel = buildTimeWindowLabel(startVal, endVal);
    const selectedRegion = (slotFormData.region || '').trim();
    const parsedCapacity = Number(slotFormData.capacity);

    if (!startVal || !endVal || Number.isNaN(startMins) || Number.isNaN(endMins)) {
      const msg = 'Please select both a valid Start Time and End Time.';
      setSlotFormError(msg);
      addToast(msg, 'error');
      return;
    }

    if (endMins <= startMins) {
      const msg = 'End Time must be later than Start Time.';
      setSlotFormError(msg);
      addToast(msg, 'error');
      return;
    }

    if (!selectedRegion) {
      const msg = 'Please select a Geographic Region / Hub.';
      setSlotFormError(msg);
      addToast(msg, 'error');
      return;
    }

    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 10000) {
      const msg = 'Slot Capacity must be a whole number between 1 and 10,000.';
      setSlotFormError(msg);
      addToast(msg, 'error');
      return;
    }

    if (editingSlot && parsedCapacity < Number(editingSlot.bookedJobs || 0)) {
      const msg = `Capacity cannot be less than already booked jobs (${editingSlot.bookedJobs}).`;
      setSlotFormError(msg);
      addToast(msg, 'error');
      return;
    }

    const duplicate = slotsData.find(
      (s) =>
        s.id !== editingSlot?.id &&
        (s.timeWindow || '').trim().toLowerCase() === generatedLabel.toLowerCase() &&
        (s.region || '').trim().toLowerCase() === selectedRegion.toLowerCase()
    );
    if (duplicate) {
      const msg = `A time window "${generatedLabel}" for "${selectedRegion}" already exists.`;
      setSlotFormError(msg);
      addToast(msg, 'error');
      return;
    }

    if (!supabase) return;

    const payload = {
      time_window: generatedLabel,
      start_time: startVal,
      end_time: endVal,
      region: selectedRegion,
      capacity: parsedCapacity,
      status: editingSlot ? slotFormData.status || 'Open' : 'Open',
    };

    try {
      if (editingSlot) {
        const { data, error } = await supabase
          .from('scheduling_slots')
          .update(payload)
          .eq('id', editingSlot.id)
          .select()
          .single();
        if (error) throw error;
        const mapped = mapSlotRow(data);
        setSlotsData((prev) => prev.map((s) => (s.id === mapped.id ? mapped : s)));
        addToast(`Time window ${mapped.timeWindow} updated`, 'success');
      } else {
        const { data, error } = await supabase
          .from('scheduling_slots')
          .insert({ ...payload, booked_jobs: 0 })
          .select()
          .single();
        if (error) throw error;
        const mapped = mapSlotRow(data);
        setSlotsData((prev) => [...prev, mapped]);
        addToast(`New time window ${mapped.timeWindow} added`, 'success');
      }
      setIsSlotModalOpen(false);
    } catch (err) {
      addToast(err?.message || 'Failed to save time window', 'error');
    }
  };

  const handleUpdateSlotAvailability = async (slot, nextStatus) => {
    if (!supabase || !slot) return;
    if (nextStatus === (slot.baseStatus || slot.status)) return;
    if (nextStatus === 'Disabled' && slot.bookedJobs > 0) {
      const confirm = window.confirm(
        `This slot currently has ${slot.bookedJobs} booked jobs. Are you sure you want to disable it?`
      );
      if (!confirm) return;
    }

    try {
      const { error } = await supabase
        .from('scheduling_slots')
        .update({ status: nextStatus })
        .eq('id', slot.id);
      if (error) throw error;
      setSlotsData((prev) =>
        prev.map((s) => (s.id === slot.id ? { ...s, status: nextStatus } : s))
      );
      setSelectedSlot((prev) =>
        prev && prev.id === slot.id
          ? { ...prev, baseStatus: nextStatus, status: nextStatus }
          : prev
      );
      addToast(`Slot ${slot.timeWindow} marked as ${nextStatus}`, 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to update slot status', 'error');
    }
  };

  const handleToggleSlotStatus = async (slot) => {
    const newStatus = slot.status === 'Disabled' ? 'Open' : 'Disabled';
    await handleUpdateSlotAvailability(slot, newStatus);
  };

  const handleDeleteSlot = async (slot) => {
    if (!supabase) return;
    if (slot.bookedJobs > 0) {
      const confirm = window.confirm(
        `Warning: This slot has ${slot.bookedJobs} active booked job(s). Are you sure you want to remove it?`
      );
      if (!confirm) return;
    } else if (!window.confirm(`Delete time slot window ${slot.timeWindow}?`)) {
      return;
    }

    try {
      const { error } = await supabase.from('scheduling_slots').delete().eq('id', slot.id);
      if (error) throw error;
      setSlotsData((prev) => prev.filter((s) => s.id !== slot.id));
      addToast(`Time window ${slot.timeWindow} deleted`, 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to delete time window', 'error');
    }
  };

  // Reschedule Action
  const handleOpenReschedule = (job) => {
    setRescheduleJob(job);
    setTargetDate(job.date || new Date().toISOString().split('T')[0]);
    setTargetTimeWindow(job.timeWindow || slotsData[0]?.timeWindow || '10 AM – 1 PM');
    setIsRescheduleOpen(true);
  };

  const handleSaveReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleJob || !supabase) return;

    try {
      const { error } = await supabase
        .from('reservations')
        .update({
          scheduled_date: targetDate,
          installation_time_slot: targetTimeWindow,
          status: 'Scheduled',
        })
        .eq('id', rescheduleJob.reservationId);
      if (error) throw error;

      setDispatchJobs((prev) =>
        prev.map((j) =>
          j.id === rescheduleJob.id
            ? {
                ...j,
                date: targetDate,
                timeWindow: targetTimeWindow,
                status: 'Scheduled',
              }
            : j
        )
      );
      await fetchSelectedDateReservations();

      setIsRescheduleOpen(false);
      addToast(`Job ${rescheduleJob.id} rescheduled to ${targetDate} (${targetTimeWindow})`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to reschedule job', 'error');
    }
  };

  const handleCancelJob = async (jobId) => {
    const job = dispatchJobs.find((j) => j.id === jobId);
    if (!job || !supabase) return;
    if (!window.confirm(`Are you sure you want to cancel dispatch ${jobId}?`)) return;

    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: 'Cancelled' })
        .eq('id', job.reservationId);
      if (error) throw error;
      setDispatchJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, status: 'Cancelled' } : j))
      );
      await fetchSelectedDateReservations();
      addToast(`Job ${jobId} has been cancelled`, 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to cancel dispatch', 'error');
    }
  };

  // Manual Platform Assignment (ranked by Qualifications + Availability + Geography)
  const [assignModalJob, setAssignModalJob] = useState(null);

  const getRankedContractors = (job) => {
    if (!job) return [];
    const eligible = contractorsList.filter(
      (c) => c.availability_status !== 'Inactive' && c.approval_status === 'Approved'
    );

    const scored = eligible.map((c) => {
      const name = c.contact_name || c.company_name;
      const hasSlotConflict = dispatchJobs.some(
        (j) =>
          j.id !== job.id &&
          j.status !== 'Cancelled' &&
          j.tech === name &&
          j.date === job.date &&
          j.timeWindow === job.timeWindow
      );
      const isAvailable = c.availability_status === 'Available' && !hasSlotConflict;
      const radiusMiles = Number(c.distance_miles) || 10;
      const regionMatch =
        job.region && c.region
          ? job.region.toLowerCase().includes(c.region.toLowerCase()) ||
            c.region.toLowerCase().includes(job.region.toLowerCase())
          : false;

      const qualificationScore = c.epa_certified && c.coi_verified ? 40 : 25;
      const availabilityScore = isAvailable ? 35 : hasSlotConflict ? 0 : 15;
      const geographyScore = (regionMatch ? 15 : 5) + Math.max(0, 15 - radiusMiles);
      const ratingBonus = (Number(c.rating) || 4.5) * 2;

      return {
        contractor: {
          ...c,
          name,
          company: c.company_name,
        },
        isAvailable,
        hasSlotConflict,
        radiusMiles,
        regionMatch,
        totalScore: qualificationScore + availabilityScore + geographyScore + ratingBonus,
      };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);
    return scored;
  };

  const handleManualAssignContractor = async (job, entry) => {
    if (!supabase) return;
    const { contractor, isAvailable, radiusMiles } = entry;
    const reason = `Assigned: Qualified · ${isAvailable ? 'Available' : 'Schedule Override'} · ${radiusMiles} mi`;

    try {
      const { error } = await supabase
        .from('reservations')
        .update({
          assigned_contractor_id: contractor.id,
          assigned_contractor_name: contractor.name,
        })
        .eq('id', job.reservationId);
      if (error) throw error;

      if (job.customerId) {
        await supabase
          .from('customers')
          .update({
            assigned_contractor_id: contractor.id,
            assigned_contractor_name: contractor.name,
          })
          .eq('id', job.customerId);
      }

      setDispatchJobs((prev) =>
        prev.map((j) =>
          j.id === job.id
            ? {
                ...j,
                tech: contractor.name,
                assignedContractorId: contractor.id,
                assignmentReason: reason,
              }
            : j
        )
      );
      if (selectedJob?.id === job.id) {
        setSelectedJob((prev) => ({
          ...prev,
          tech: contractor.name,
          assignedContractorId: contractor.id,
          assignmentReason: reason,
        }));
      }
      setAssignModalJob(null);
      addToast(`Assigned ${contractor.name} to ${job.id}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to assign contractor', 'error');
    }
  };

  // Table 1: Time Slots Columns
  const slotColumns = [
    {
      key: 'timeWindow',
      label: 'Time Window',
      sortable: true,
      width: '24%',
      render: (val) => (
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#73784F] dark:text-[#A4A77E] flex-shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-white text-xs truncate">
            {val}
          </span>
        </div>
      ),
    },
    {
      key: 'region',
      label: 'Region / Hub',
      sortable: true,
      width: '32%',
      render: (val) => (
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          <span className="text-slate-800 dark:text-slate-200 text-xs truncate font-medium">
            {val}
          </span>
        </div>
      ),
    },
    {
      key: 'capacity',
      label: 'Capacity',
      sortable: true,
      width: '24%',
      render: (val, row) => {
        const pct = row.capacity > 0 ? Math.round((row.bookedJobs / row.capacity) * 100) : 0;
        return (
          <div className="space-y-1.5 max-w-[200px]">
            <div className="flex items-center justify-between text-xs font-sans">
              <span className="text-slate-700 dark:text-slate-300 font-bold tabular-nums">
                {row.bookedJobs} / {val}
              </span>
              <span className="text-slate-500 tabular-nums">{pct}%</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-1.5 rounded-full ${
                  pct >= 90 ? 'bg-[#B4443C]' : pct >= 70 ? 'bg-[#C2B59B]' : 'bg-[#A4A77E]'
                }`}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '12%',
      isStatus: true,
    },
  ];

  // Table 2: Dispatch Filtered Data
  const filteredDispatch = useMemo(() => {
    return dispatchJobs.filter((job) => {
      if (filterDate && job.date !== filterDate) return false;
      if (filterRegion !== 'all' && job.region !== filterRegion) return false;
      if (filterStatus !== 'all' && job.status.toLowerCase() !== filterStatus.toLowerCase()) return false;
      return true;
    });
  }, [dispatchJobs, filterDate, filterRegion, filterStatus]);

  // Table 2: Dispatch Schedule Columns
  const dispatchColumns = [
    {
      key: 'id',
      label: 'Job ID',
      sortable: true,
      isMono: true,
      width: '11%',
    },
    {
      key: 'customer',
      label: 'Customer',
      sortable: true,
      width: '19%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 dark:text-white truncate text-xs">
            {val}
          </div>
          <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
            {row.customerAddress}
          </div>
        </div>
      ),
    },
    {
      key: 'tech',
      label: 'Technician',
      sortable: true,
      width: '15%',
      render: (val) => (
        <div className="flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          <span className="text-slate-800 dark:text-slate-200 text-xs truncate font-medium">
            {val}
          </span>
        </div>
      ),
    },
    {
      key: 'date',
      label: 'Date',
      sortable: true,
      width: '11%',
      render: (val) => (
        <span className="font-sans tabular-nums text-xs text-slate-700 dark:text-slate-300">
          {val}
        </span>
      ),
    },
    {
      key: 'timeWindow',
      label: 'Time Window',
      sortable: true,
      width: '14%',
      render: (val) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate block">
          {val}
        </span>
      ),
    },
    {
      key: 'region',
      label: 'Region',
      sortable: true,
      width: '12%',
      render: (val) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate block">
          {val}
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
  ];

  const slotFilterOptions = useMemo(
    () => [
      {
        key: 'status',
        label: 'All Statuses',
        exact: true,
        options: [
          { label: 'Open', value: 'Open' },
          { label: 'Almost Full', value: 'Almost Full' },
          { label: 'Full', value: 'Full' },
          { label: 'Disabled', value: 'Disabled' },
        ],
      },
      {
        key: 'region',
        label: 'All Regions',
        exact: true,
        options: [
          { label: 'All Regions', value: 'All Regions' },
          ...regionNames.map((r) => ({ label: r, value: r })),
        ],
      },
    ],
    [regionNames]
  );

  const dispatchFilterOptions = useMemo(
    () => [
      {
        key: 'status',
        label: 'All Statuses',
        exact: true,
        options: [
          { label: 'Scheduled', value: 'Scheduled' },
          { label: 'Upcoming', value: 'Upcoming' },
          { label: 'In Progress', value: 'In Progress' },
          { label: 'Completed', value: 'Completed' },
          { label: 'Cancelled', value: 'Cancelled' },
        ],
      },
      {
        key: 'region',
        label: 'All Regions',
        exact: true,
        options: regionNames.map((r) => ({ label: r, value: r })),
      },
    ],
    [regionNames]
  );

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={CalendarIcon}
        title="Time Slots"
        subtitle="Manage daily service windows and per-day regional hub booking capacity."
        actions={
          <Button icon={Plus} onClick={handleOpenAddSlot}>
            Add Time Slot
          </Button>
        }
      />

      {/* 4 Standard KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 w-full">
        <KpiCard
          compact
          accent="olive"
          title="Total Time Slots"
          value={totalSlots}
          subtext="Designated 3-hr service windows"
          icon={Clock}
        />

        <KpiCard
          compact
          accent="blue"
          title="Booked Jobs"
          value={totalBooked}
          subtext={`${totalCapacity} slots total capacity`}
          icon={CalendarIcon}
        />

        <KpiCard
          compact
          accent="purple"
          title="Available Capacity"
          value={totalAvailable}
          subtext="Open booking capacity across hubs"
          icon={Layers}
        />

        <KpiCard
          compact
          accent="amber"
          title="Full Slots"
          value={fullSlotsCount}
          subtext={fullSlotsCount > 0 ? 'Requires capacity rebalance' : 'All windows within capacity'}
          icon={fullSlotsCount > 0 ? Ban : Check}
        />
      </div>

      {/* Time Slots Table */}
      <DataTable
        compact
        showViewToggle={false}
        columns={slotColumns}
        data={slotsWithDailyUsage}
        onRowClick={(row) => setSelectedSlot(row)}
        searchPlaceholder="Search time window or regional hub..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={slotFilterOptions}
        activeFilters={slotFilters}
        onFilterChange={(k, v) => setSlotFilters((prev) => ({ ...prev, [k]: v }))}
        actions={
          <DatePicker
            value={selectedSlotDate}
            onChange={setSelectedSlotDate}
            showArrows
          />
        }
        pageSize={10}
        rowActions={(row) => [
          {
            label: 'View Details',
            icon: Eye,
            onClick: () => setSelectedSlot(row),
          },
          {
            label: 'Edit',
            icon: Edit,
            onClick: () => handleOpenEditSlot(row),
          },
          { divider: true },
          {
            label: 'Delete',
            icon: Trash2,
            variant: 'danger',
            onClick: () => handleDeleteSlot(row),
          },
        ]}
      />

      {/* Slide-In Panel 1: Add / Edit Time Slot Window */}
      <SlideOverPanel
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        title={editingSlot ? 'Edit Time Slot Window' : 'Add New Service Window'}
        subtitle="Set installation window hours, target regional hub, and technician quotas."
        icon={Clock}
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" onClick={() => setIsSlotModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="slot-form">
              Save Slot
            </Button>
          </div>
        }
      >
        <form id="slot-form" onSubmit={handleSaveSlot} className="space-y-4 text-xs">
          {slotFormError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 font-medium">
              {slotFormError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Start Time"
              required
              type="time"
              placeholder="Select start time"
              value={slotFormData.startTime}
              onChange={(e) => {
                const nextStart = e.target.value;
                setSlotFormError('');
                setSlotFormData((prev) => ({
                  ...prev,
                  startTime: nextStart,
                  timeWindow: buildTimeWindowLabel(nextStart, prev.endTime),
                }));
              }}
            />
            <InputField
              label="End Time"
              required
              type="time"
              placeholder="Select end time"
              value={slotFormData.endTime}
              onChange={(e) => {
                const nextEnd = e.target.value;
                setSlotFormError('');
                setSlotFormData((prev) => ({
                  ...prev,
                  endTime: nextEnd,
                  timeWindow: buildTimeWindowLabel(prev.startTime, nextEnd),
                }));
              }}
            />
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#22262C]/70 border border-slate-200/80 dark:border-[#383E47] flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Time Window Label (Auto)
            </span>
            <span className="font-sans font-bold text-slate-800 dark:text-slate-100">
              {buildTimeWindowLabel(slotFormData.startTime, slotFormData.endTime) || 'Select Start & End Time'}
            </span>
          </div>

          <div>
            <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Geographic Region / Hub<span className="text-red-500 ml-0.5">*</span>
            </label>
            <CustomSelect
              value={slotFormData.region}
              placeholder="Select Region / Hub"
              onChange={(e) => {
                setSlotFormError('');
                setSlotFormData({ ...slotFormData, region: e.target.value });
              }}
              className="w-full"
              size="md"
            >
              <option value="">Select Region / Hub</option>
              <option value="All Regions">All Regions</option>
              {regionNames.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </CustomSelect>
          </div>

          <div className={editingSlot ? 'grid grid-cols-2 gap-3' : ''}>
            <InputField
              label="Slot Capacity"
              required
              type="number"
              placeholder="e.g. 10"
              min={editingSlot ? Math.max(1, Number(editingSlot.bookedJobs || 0)) : 1}
              max={10000}
              step={1}
              value={slotFormData.capacity}
              onChange={(e) => {
                setSlotFormError('');
                setSlotFormData({ ...slotFormData, capacity: e.target.value });
              }}
              className="font-sans tabular-nums"
            />
            {editingSlot && (
              <div>
                <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Window Availability
                </label>
                <CustomSelect
                  value={slotFormData.status === 'Disabled' ? 'Disabled' : 'Open'}
                  onChange={(e) => setSlotFormData({ ...slotFormData, status: e.target.value })}
                  className="w-full"
                  size="md"
                >
                  <option value="Open">Open</option>
                  <option value="Disabled">Disabled</option>
                </CustomSelect>
              </div>
            )}
          </div>
        </form>
      </SlideOverPanel>

      {/* Slide-In Panel: Time Slot Details */}
      <SlideOverPanel
        isOpen={!!selectedSlot}
        onClose={() => setSelectedSlot(null)}
        title={selectedSlot ? selectedSlot.timeWindow : 'Time Slot Details'}
        subtitle={selectedSlot ? `Geographic Hub: ${selectedSlot.region}` : ''}
        icon={Eye}
        footer={
          <div className="flex items-center justify-between gap-2.5 w-full flex-wrap">
            <div>
              {selectedSlot && (() => {
                const liveSlot = slotsWithDailyUsage.find((s) => s.id === selectedSlot.id) || selectedSlot;
                const isDisabled = liveSlot.baseStatus === 'Disabled' || liveSlot.status === 'Disabled';
                return (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={isDisabled ? Check : Ban}
                    onClick={() =>
                      handleUpdateSlotAvailability(liveSlot, isDisabled ? 'Open' : 'Disabled')
                    }
                  >
                    {isDisabled ? 'Enable Window' : 'Disable Window'}
                  </Button>
                );
              })()}
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="secondary" onClick={() => setSelectedSlot(null)}>
                Close
              </Button>
              {selectedSlot && (
                <Button
                  icon={Edit}
                  onClick={() => {
                    const target = selectedSlot;
                    setSelectedSlot(null);
                    handleOpenEditSlot(target);
                  }}
                >
                  Edit
                </Button>
              )}
            </div>
          </div>
        }
      >
        {selectedSlot && (() => {
          const liveSlot = slotsWithDailyUsage.find((s) => s.id === selectedSlot.id) || selectedSlot;
          return (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200/80 dark:border-[#383E47] flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
                  Time Window
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">
                  {liveSlot.timeWindow}
                </span>
              </div>
              <StatusPill status={liveSlot.status} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-400 block">Start Time</span>
                <span className="font-sans tabular-nums font-bold text-slate-900 dark:text-white mt-0.5 block">
                  {liveSlot.startTime || '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-400 block">End Time</span>
                <span className="font-sans tabular-nums font-bold text-slate-900 dark:text-white mt-0.5 block">
                  {liveSlot.endTime || '—'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-[#383E47]">
              <span className="text-[11px] text-slate-400 block">Geographic Region / Hub</span>
              <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                {liveSlot.region || 'All Regions'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-400 block">Daily Capacity</span>
                <span className="font-sans tabular-nums font-bold text-slate-900 dark:text-white mt-0.5 block">
                  {liveSlot.capacity}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-400 block">Booked ({selectedSlotDate})</span>
                <span className="font-sans tabular-nums font-bold text-slate-900 dark:text-white mt-0.5 block">
                  {liveSlot.bookedJobs}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-[#383E47]">
                <span className="text-[11px] text-slate-400 block">Available</span>
                <span className="font-sans tabular-nums font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                  {Math.max(0, Number(liveSlot.capacity || 0) - Number(liveSlot.bookedJobs || 0))}
                </span>
              </div>
            </div>
          </div>
          );
        })()}
      </SlideOverPanel>

      {/* Slide-In Panel 2: Reschedule Job Panel */}
      <SlideOverPanel
        isOpen={isRescheduleOpen && !!rescheduleJob}
        onClose={() => setIsRescheduleOpen(false)}
        title={rescheduleJob ? `Reschedule Job #${rescheduleJob.id}` : ''}
        subtitle={rescheduleJob ? `Customer: ${rescheduleJob.customer} · Technician: ${rescheduleJob.tech}` : ''}
        icon={RotateCcw}
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setIsRescheduleOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] font-semibold text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reschedule-form"
              className="px-5 py-2 rounded-xl clean-pill-active font-semibold shadow-sm text-xs"
            >
              Confirm Reschedule
            </button>
          </div>
        }
      >
        {rescheduleJob && (
          <form id="reschedule-form" onSubmit={handleSaveReschedule} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                New Installation Date *
              </label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white font-sans tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                New 3-Hour Service Window *
              </label>
              <CustomSelect
                value={targetTimeWindow}
                onChange={(e) => setTargetTimeWindow(e.target.value)}
                className="w-full font-semibold"
                size="lg"
              >
                {slotsData
                  .filter((s) => s.status !== 'Disabled')
                  .map((s) => (
                    <option key={s.id} value={s.timeWindow}>
                      {s.timeWindow} — {s.region} ({s.status})
                    </option>
                  ))}
              </CustomSelect>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C] border border-slate-200 dark:border-[#383E47] space-y-1">
              <span className="font-bold text-slate-900 dark:text-white block">
                Installation Details:
              </span>
              <p className="text-slate-600 dark:text-slate-400">
                Address: {rescheduleJob.customerAddress}
              </p>
              <p className="text-slate-600 dark:text-slate-400">
                System: {rescheduleJob.tonnage} HVAC Unit
              </p>
            </div>
          </form>
        )}
      </SlideOverPanel>

      {/* Slide-In Panel 3: View Job Details Panel */}
      <SlideOverPanel
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        title={selectedJob ? `Job Dispatch ${selectedJob.id}` : ''}
        subtitle={selectedJob ? `${selectedJob.customer} · ${selectedJob.tonnage}` : ''}
        idChip={selectedJob?.timeWindow}
        icon={CalendarIcon}
        footer={
          <div className="flex items-center justify-between w-full">
            {selectedJob && (
              <button
                type="button"
                onClick={() => setAssignModalJob(selectedJob)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl water-pill text-xs font-semibold text-[#555D50] dark:text-[#C5CAB0]"
              >
                <User className="w-3.5 h-3.5" />
                <span>Assign Contractor</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const job = selectedJob;
                setSelectedJob(null);
                handleOpenReschedule(job);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#2B3037] text-slate-700 dark:text-slate-200"
            >
              Reschedule Job
            </button>
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              className="px-4 py-2 rounded-xl clean-pill-active text-xs font-semibold"
            >
              Close
            </button>
          </div>
        }
      >
        {selectedJob && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
              <div>
                <span className="text-slate-400 block text-[11px]">Date & Time</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedJob.date} · {selectedJob.timeWindow}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Status</span>
                <StatusPill status={selectedJob.status} size="xs" />
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Assigned Technician</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedJob.tech}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Regional Hub</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedJob.region}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[#A4A77E]/30 bg-[#F8FAF6] dark:bg-[#1E251E] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-sans uppercase font-bold text-[#465B43] dark:text-[#BFC399] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Platform Assignment Criteria</span>
                </span>
                <span className="text-[10px] font-sans text-emerald-600 dark:text-emerald-400 font-bold">
                  Platform Assigned
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {selectedJob.assignmentReason ||
                  'Assigned by platform based on verified qualifications, slot availability, and depot proximity.'}
              </p>
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200">
                  Qualifications ✓
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200">
                  Availability ✓
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200">
                  Geography ✓
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#383E47]">
              <span className="text-slate-400 block text-[11px] mb-0.5">Service Address</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {selectedJob.customerAddress}
              </span>
            </div>
          </div>
        )}
      </SlideOverPanel>

      {/* Slide-In Panel 4: Manual Contractor Assignment (Qualifications, Availability & Geography) */}
      <SlideOverPanel
        isOpen={!!assignModalJob}
        onClose={() => setAssignModalJob(null)}
        title={assignModalJob ? `Assign Contractor · ${assignModalJob.id}` : ''}
        subtitle={assignModalJob ? `${assignModalJob.customer} · ${assignModalJob.date} (${assignModalJob.timeWindow})` : ''}
        icon={User}
        footer={
          <div className="flex items-center justify-end w-full">
            <button
              type="button"
              onClick={() => setAssignModalJob(null)}
              className="px-4 py-2 rounded-xl water-pill text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        }
      >
        {assignModalJob && (
          <div className="space-y-3 text-xs">
            <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
              Select a certified contractor below. Candidates are ranked by qualifications, schedule availability, and depot proximity.
            </p>
            {getRankedContractors(assignModalJob).map((entry, idx) => {
              const { contractor, isAvailable, hasSlotConflict, radiusMiles, regionMatch } = entry;
              const isCurrent = assignModalJob.tech === contractor.name;
              return (
                <div
                  key={contractor.id}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E251E]'
                      : 'border-slate-200/80 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {contractor.name}
                      </span>
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-sans font-bold bg-[#A4A77E]/20 text-[#4E5637] dark:text-[#C5CAB0]">
                          Recommended
                        </span>
                      )}
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-sans font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                          Currently Assigned
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                      {contractor.company} · ★ {contractor.rating}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-sans bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                        EPA &amp; Certified ✓
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-sans ${
                          isAvailable
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                        }`}
                      >
                        {isAvailable ? 'Available' : hasSlotConflict ? 'Slot Conflict' : contractor.status}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-sans bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        {radiusMiles} mi {regionMatch ? '· Same Hub' : ''}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleManualAssignContractor(assignModalJob, entry)}
                    className="px-3.5 py-2 rounded-xl clean-pill-active text-xs font-semibold flex-shrink-0"
                  >
                    {isCurrent ? 'Re-Assign' : 'Assign'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SlideOverPanel>
    </div>
  );
};
