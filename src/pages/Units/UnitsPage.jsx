import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Wind,
  Snowflake,
  Flame,
  Cpu,
  Edit,
  Tag,
  ShieldCheck,
  Plus,
  Trash2,
  Eye,
  Wrench,
  Calendar,
  MapPin,
  CheckCircle,
  UserCheck,
  Mail,
} from 'lucide-react';
import { Avatar } from '../../components/common/Avatar';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { BadgePill } from '../../components/common/BadgePill';
import { StatusPill } from '../../components/common/StatusPill';
import { SectionCard } from '../../components/common/SectionCard';
import { useApp } from '../../context/AppContext';
import {
  fetchCompartmentsFromSupabase,
  createCompartmentInSupabase,
  updateCompartmentInSupabase,
  deleteCompartmentInSupabase,
  fetchInstalledUnitsFromSupabase,
  upsertInstalledUnitInSupabase,
  syncReservationStageFromUnit,
  fetchMaintenanceRequestsFromSupabase,
  createMaintenanceRequestInSupabase,
  updateMaintenanceRequestInSupabase,
  fetchUnitsSupportData,
} from '../../lib/unitsSupabase';

const ASSEMBLY_STATUS_OPTIONS = [
  { value: 'Assembling', label: 'Assembling' },
  { value: 'Tagged', label: 'Tagged' },
  { value: 'At Depot', label: 'At Depot' },
  { value: 'Installed', label: 'Installed' },
];

const PRE_INSTALL_STAGE_OPTIONS = [
  { value: 'Assembling', label: 'Assembling' },
  { value: 'Tagged', label: 'Tagged' },
  { value: 'At Depot', label: 'At Depot' },
];

const TIME_SLOTS = [
  '08:00 AM - 11:00 AM',
  '11:00 AM - 02:00 PM',
  '02:00 PM - 05:00 PM',
];

const formatDateShort = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

export const UnitsPage = () => {
  const { addToast } = useApp();
  const [activeTab, setActiveTab] = useState('compartments'); // 'compartments' | 'units' | 'maintenance'
  const [loading, setLoading] = useState(true);

  const [compartments, setCompartments] = useState([]);
  const [installedUnits, setInstalledUnits] = useState([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [approvedContractors, setApprovedContractors] = useState([]);

  // Compartments Drawer / Modals
  const [selectedComp, setSelectedComp] = useState(null);
  const [isEditingComp, setIsEditingComp] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCompData, setNewCompData] = useState({
    name: '',
    shortName: '',
    category: 'Mechanical Subsystem',
    rfidTag: '',
    replacementCycle: '5-7 Years',
    health: 100,
    stockCount: 20,
    price: 850,
    description: '',
    specs: '',
    iconName: 'Box',
  });
  const [editRfidModalOpen, setEditRfidModalOpen] = useState(false);
  const [newRfidTag, setNewRfidTag] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [activeFilters, setActiveFilters] = useState({ category: 'all', status: 'all' });

  // Units Drawer (View & Inline Edit RFIDs)
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [isEditingUnitRfids, setIsEditingUnitRfids] = useState(false);
  const [unitRfidDrafts, setUnitRfidDrafts] = useState([]);
  const [isAssembleModalOpen, setIsAssembleModalOpen] = useState(false);
  const [unitForm, setUnitForm] = useState({
    id: null,
    unitSerial: '',
    reservationId: '',
    assemblyStatus: 'Assembling',
    tonnage: '3.0 Ton',
    airflowConfig: 'Upflow',
    blowerRfid: '',
    coilRfid: '',
    heatingRfid: '',
    filterRfid: '',
  });
  const [unitFilters, setUnitFilters] = useState({ assemblyStatus: 'all' });

  // Maintenance Dispatch Drawer
  const [selectedMaint, setSelectedMaint] = useState(null);
  const [maintAssignForm, setMaintAssignForm] = useState({
    contractorId: '',
    scheduledDate: '',
    timeSlot: TIME_SLOTS[0],
    status: 'Scheduled',
  });
  const [maintFilters, setMaintFilters] = useState({ status: 'all', requestType: 'all' });

  // Schedule Maintenance / Bay Swap from Unit
  const [scheduleUnitTarget, setScheduleUnitTarget] = useState(null);
  const [newMaintForm, setNewMaintForm] = useState({
    requestType: 'Preventive',
    bayType: 'MERV-13 Filtration',
    contractorId: '',
    scheduledDate: '',
    timeSlot: TIME_SLOTS[0],
    issueNotes: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [comps, units, maints, support] = await Promise.all([
        fetchCompartmentsFromSupabase(),
        fetchInstalledUnitsFromSupabase(),
        fetchMaintenanceRequestsFromSupabase(),
        fetchUnitsSupportData(),
      ]);
      setCompartments(comps);
      setInstalledUnits(units);
      setMaintenanceRequests(maints);
      setReservations(support.reservations);
      setApprovedContractors(support.contractors);
    } catch (err) {
      addToast(err?.message || 'Failed to load units & compartments data', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const getIcon = (iconName) => {
    switch (iconName) {
      case 'Wind': return Wind;
      case 'Snowflake': return Snowflake;
      case 'Flame': return Flame;
      case 'Cpu': return Cpu;
      case 'ShieldCheck': return ShieldCheck;
      default: return Box;
    }
  };

  // ==================== COMPARTMENTS HANDLERS ====================
  const handleCreateModule = async (e) => {
    e.preventDefault();
    if (!newCompData.name.trim()) return;
    try {
      const rfidFinal = newCompData.rfidTag.trim() || `RFID-NT-${Math.floor(1000 + Math.random() * 9000)}-MOD`;
      const created = await createCompartmentInSupabase({
        ...newCompData,
        rfidTag: rfidFinal,
        shortName: newCompData.shortName.trim() || newCompData.name.trim(),
      });
      setCompartments((prev) => [...prev, created]);
      setIsAddModalOpen(false);
      setNewCompData({
        name: '',
        shortName: '',
        category: 'Mechanical Subsystem',
        rfidTag: '',
        replacementCycle: '5-7 Years',
        health: 100,
        stockCount: 20,
        price: 850,
        description: '',
        specs: '',
        iconName: 'Box',
      });
      addToast(`Module "${created.shortName}" registered with RFID ${rfidFinal}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to register module', 'error');
    }
  };

  const handleUpdateRfidSubmit = async (e) => {
    e.preventDefault();
    if (!newRfidTag.trim() || !selectedComp) return;
    try {
      const updated = await updateCompartmentInSupabase(selectedComp.id, {
        rfidTag: newRfidTag.trim(),
      });
      setCompartments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedComp(updated);
      setEditRfidModalOpen(false);
      setNewRfidTag('');
      addToast(`RFID tag updated to ${updated.rfidTag}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update RFID tag', 'error');
    }
  };

  const handleSaveCompEdit = async (e) => {
    e.preventDefault();
    if (!editFormData || !selectedComp) return;
    try {
      const updated = await updateCompartmentInSupabase(selectedComp.id, editFormData);
      setCompartments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedComp(updated);
      setIsEditingComp(false);
      addToast(`Specifications for ${updated.shortName} updated`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update module', 'error');
    }
  };

  const confirmDeleteCompartment = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCompartmentInSupabase(deleteTarget.id);
      setCompartments((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (selectedComp?.id === deleteTarget.id) {
        setSelectedComp(null);
        setIsEditingComp(false);
      }
      addToast(`${deleteTarget.shortName} removed from hardware registry`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err?.message || 'Failed to delete module', 'error');
    }
  };

  // ==================== ASSEMBLED & INSTALLED UNITS HANDLERS ====================
  const openAssembleDrawer = (existingUnit = null) => {
    if (existingUnit) {
      const findTag = (bayName) =>
        (existingUnit.bayRfids || []).find((b) =>
          String(b.bay || '').toLowerCase().includes(bayName)
        )?.rfidTag || '';
      setUnitForm({
        id: existingUnit.id,
        unitSerial: existingUnit.unitSerial,
        reservationId: existingUnit.reservationId || '',
        assemblyStatus: existingUnit.assemblyStatus || 'Assembling',
        tonnage: existingUnit.tonnage || '3.0 Ton',
        airflowConfig: existingUnit.airflowConfig || 'Upflow',
        blowerRfid: findTag('blower'),
        coilRfid: findTag('coil'),
        heatingRfid: findTag('heat'),
        filterRfid: findTag('filt') || findTag('merv'),
      });
    } else {
      const codeSuffix = Math.floor(1000 + Math.random() * 9000);
      setUnitForm({
        id: null,
        unitSerial: `NT-${codeSuffix}`,
        reservationId: '',
        assemblyStatus: 'Assembling',
        tonnage: '3.0 Ton',
        airflowConfig: 'Upflow',
        blowerRfid: `RFID-NT-BLW-${codeSuffix}`,
        coilRfid: `RFID-NT-COIL-${codeSuffix}`,
        heatingRfid: `RFID-NT-HEAT-${codeSuffix}`,
        filterRfid: `RFID-NT-FILT-${codeSuffix}`,
      });
    }
    setIsAssembleModalOpen(true);
  };

  const handleSaveUnit = async (e) => {
    e.preventDefault();
    if (!unitForm.unitSerial.trim()) return;
    try {
      const matchedRes = reservations.find((r) => r.id === unitForm.reservationId) || null;
      const existingUnit = unitForm.id
        ? installedUnits.find((u) => u.id === unitForm.id)
        : null;

      const bayRfids = [
        { bay: 'Blower Compartment', rfidTag: unitForm.blowerRfid.trim() || 'Pending', verified: Boolean(unitForm.blowerRfid.trim()) },
        { bay: 'Heating Compartment', rfidTag: unitForm.heatingRfid.trim() || 'Pending', verified: Boolean(unitForm.heatingRfid.trim()) },
        { bay: 'Evaporator Coil Compartment', rfidTag: unitForm.coilRfid.trim() || 'Pending', verified: Boolean(unitForm.coilRfid.trim()) },
        { bay: 'Filtration Compartment', rfidTag: unitForm.filterRfid.trim() || 'Pending', verified: Boolean(unitForm.filterRfid.trim()) },
      ];

      const saved = await upsertInstalledUnitInSupabase({
        id: unitForm.id,
        unitSerial: unitForm.unitSerial.trim(),
        reservationId: unitForm.reservationId || null,
        customerId: matchedRes?.customer_id || existingUnit?.customerId || null,
        customerName: matchedRes?.customer_name || existingUnit?.customerName || 'Unassigned',
        customerEmail: matchedRes?.customer_email || existingUnit?.customerEmail || '',
        installAddress: matchedRes?.address || existingUnit?.installAddress || '',
        region: matchedRes?.region || existingUnit?.region || '',
        contractorId: matchedRes?.assigned_contractor_id || existingUnit?.contractorId || null,
        contractorName: matchedRes?.assigned_contractor_name || existingUnit?.contractorName || '',
        tonnage: unitForm.tonnage || matchedRes?.tonnage || '3.0 Ton',
        airflowConfig: unitForm.airflowConfig || matchedRes?.configuration || 'Upflow',
        assemblyStatus: unitForm.assemblyStatus,
        bayRfids,
        installedAt: existingUnit?.installedAt || (unitForm.assemblyStatus === 'Installed' ? new Date().toISOString() : null),
        warrantyExpiresAt: existingUnit?.warrantyExpiresAt || null,
        lastServiceAt: existingUnit?.lastServiceAt || null,
        nextServiceDue: existingUnit?.nextServiceDue || null,
      });

      setInstalledUnits((prev) => {
        const exists = prev.some((u) => u.id === saved.id);
        return exists ? prev.map((u) => (u.id === saved.id ? saved : u)) : [saved, ...prev];
      });
      if (selectedUnit?.id === saved.id) setSelectedUnit(saved);
      setIsAssembleModalOpen(false);
      addToast(`Unit ${saved.unitSerial} saved (${saved.assemblyStatus})`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to save unit', 'error');
    }
  };

  // ==================== MAINTENANCE HANDLERS ====================
  const openMaintenanceDrawer = (row) => {
    setSelectedMaint(row);
    setMaintAssignForm({
      contractorId: row.contractorId || '',
      scheduledDate: row.scheduledDate || new Date().toISOString().split('T')[0],
      timeSlot: row.timeSlot || TIME_SLOTS[0],
      status: row.status === 'Requested' ? 'Scheduled' : row.status,
    });
  };

  const handleSaveMaintenanceDispatch = async (e) => {
    e.preventDefault();
    if (!selectedMaint) return;
    try {
      const contractor = approvedContractors.find((c) => c.id === maintAssignForm.contractorId);
      const updated = await updateMaintenanceRequestInSupabase(selectedMaint.id, {
        contractorId: maintAssignForm.contractorId || null,
        contractorName: contractor?.contact_name || contractor?.company_name || selectedMaint.contractorName,
        scheduledDate: maintAssignForm.scheduledDate,
        timeSlot: maintAssignForm.timeSlot,
        status: maintAssignForm.status,
      });
      setMaintenanceRequests((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setSelectedMaint(updated);
      addToast(`Maintenance ${updated.requestCode} updated (${updated.status})`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update maintenance request', 'error');
    }
  };

  const openScheduleMaintForUnit = (unit) => {
    if (!unit) return;
    setScheduleUnitTarget(unit);
    setNewMaintForm({
      requestType: 'Preventive',
      bayType: 'MERV-13 Filtration',
      contractorId: unit.contractorId || '',
      scheduledDate: new Date().toISOString().split('T')[0],
      timeSlot: TIME_SLOTS[0],
      issueNotes: '',
    });
  };

  const handleCreateMaintForUnit = async (e) => {
    e.preventDefault();
    if (!scheduleUnitTarget) return;
    try {
      const contractor = approvedContractors.find((c) => c.id === newMaintForm.contractorId);
      const oldTag =
        (scheduleUnitTarget.bayRfids || []).find((b) =>
          String(b.bay || '').toLowerCase().includes(newMaintForm.bayType.toLowerCase().split(' ')[0])
        )?.rfidTag || '';
      const created = await createMaintenanceRequestInSupabase({
        unitId: scheduleUnitTarget.id,
        unitSerial: scheduleUnitTarget.unitSerial,
        customerId: scheduleUnitTarget.customerId,
        customerName: scheduleUnitTarget.customerName,
        installAddress: scheduleUnitTarget.installAddress,
        contractorId: newMaintForm.contractorId || null,
        contractorName: contractor?.contact_name || contractor?.company_name || scheduleUnitTarget.contractorName || '',
        requestType: newMaintForm.requestType,
        bayType: newMaintForm.bayType,
        issueNotes: newMaintForm.issueNotes,
        oldRfidTag: oldTag,
        scheduledDate: newMaintForm.scheduledDate,
        timeSlot: newMaintForm.timeSlot,
      });
      setMaintenanceRequests((prev) => [created, ...prev]);
      setScheduleUnitTarget(null);
      addToast(`Maintenance ${created.requestCode} created for ${scheduleUnitTarget.unitSerial}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to schedule maintenance', 'error');
    }
  };

  const handleQuickUnitStageChange = async (unit, nextStage) => {
    if (!unit || unit.assemblyStatus === nextStage) return;
    try {
      const updated = await upsertInstalledUnitInSupabase({
        ...unit,
        assemblyStatus: nextStage,
        installedAt: unit.installedAt || (nextStage === 'Installed' ? new Date().toISOString() : null),
      });
      if (unit.reservationId) {
        await syncReservationStageFromUnit(unit.reservationId, nextStage);
      }
      setInstalledUnits((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setSelectedUnit(updated);
      addToast(`Unit ${updated.unitSerial} moved to ${nextStage}`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update unit stage', 'error');
    }
  };

  const handleStartInlineUnitRfidEdit = (unit) => {
    if (!unit) return;
    setSelectedUnit(unit);
    setUnitRfidDrafts((unit.bayRfids || []).map((b) => ({ ...b })));
    setIsEditingUnitRfids(true);
  };

  const handleSaveInlineUnitRfids = async () => {
    if (!selectedUnit) return;
    try {
      const cleaned = unitRfidDrafts.map((b) => ({
        ...b,
        rfidTag: String(b.rfidTag || '').trim() || 'Pending',
      }));
      const updated = await upsertInstalledUnitInSupabase({
        ...selectedUnit,
        bayRfids: cleaned,
      });
      setInstalledUnits((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setSelectedUnit(updated);
      setIsEditingUnitRfids(false);
      addToast(`RFID tags for ${updated.unitSerial} updated`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to save RFID tags', 'error');
    }
  };

  // ==================== TABLE COLUMNS & TABS ====================
  const compartmentColumns = [
    {
      key: 'name',
      label: 'Compartment Module',
      sortable: true,
      width: '28%',
      render: (val, row) => {
        const IconComp = getIcon(row.iconName);
        return (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#A4A77E]/15 border border-[#A4A77E]/30 flex items-center justify-center text-[#5A633C] dark:text-[#C5CAB0] flex-shrink-0">
              <IconComp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-white truncate">{row.shortName}</div>
              <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">{row.specs}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'rfidTag',
      label: 'RFID Tag ID',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-[#22262C] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10">
          <Tag className="w-3 h-3 text-[#5A633C]" />
          {val}
        </span>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '17%',
      render: (val) => <span className="text-xs text-slate-600 dark:text-slate-300">{val}</span>,
    },
    {
      key: 'stockCount',
      label: 'Stock & Price',
      sortable: true,
      width: '15%',
      render: (val, row) => {
        const count = Number(val ?? 0);
        return (
          <div className="text-xs font-sans">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">{count} units</span>
              {count === 0 && (
                <span className="text-[10px] font-semibold text-red-600 dark:text-red-400">
                  Out of Stock
                </span>
              )}
              {count > 0 && count <= 10 && (
                <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  Low Stock
                </span>
              )}
            </div>
            <span className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] block">
              ${Number(row.price || 0).toLocaleString()} / bay
            </span>
          </div>
        );
      },
    },
    {
      key: 'health',
      label: 'Health %',
      sortable: true,
      width: '12%',
      render: (val) => (
        <div className="flex items-center gap-2">
          <div className="w-16 bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-1.5 rounded-full ${val > 90 ? 'bg-[#A4A77E]' : 'bg-[#C2B59B]'}`}
              style={{ width: `${val}%` }}
            />
          </div>
          <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">{val}%</span>
        </div>
      ),
    },
    { key: 'status', label: 'Status', sortable: true, width: '10%', isStatus: true },
  ];

  const unitColumns = [
    {
      key: 'unitSerial',
      label: 'Unit Serial',
      sortable: true,
      width: '16%',
      render: (val) => <BadgePill variant="slate" className="font-mono">{val}</BadgePill>,
    },
    {
      key: 'customerName',
      label: 'Customer & Location',
      sortable: true,
      width: '26%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{val}</div>
          <div className="text-[11px] text-slate-500 truncate">{row.installAddress || row.region}</div>
        </div>
      ),
    },
    {
      key: 'tonnage',
      label: 'Config',
      sortable: true,
      width: '16%',
      render: (val, row) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">{val}</span>
          <span className="text-[11px] text-slate-500 block">{row.airflowConfig} · {(row.bayRfids || []).length}/4 RFIDs</span>
        </div>
      ),
    },
    {
      key: 'contractorName',
      label: 'Installer',
      sortable: true,
      width: '16%',
      render: (val) => <span className="text-xs text-slate-700 dark:text-slate-300">{val || 'Unassigned'}</span>,
    },
    {
      key: 'assemblyStatus',
      label: 'Stage',
      sortable: true,
      width: '13%',
      render: (val) => <StatusPill status={val} size="xs" />,
    },
    {
      key: 'nextServiceDue',
      label: 'Next Service',
      sortable: true,
      width: '13%',
      render: (val) => <span className="text-xs text-slate-600 dark:text-slate-400">{formatDateShort(val)}</span>,
    },
  ];

  const maintenanceColumns = [
    {
      key: 'requestCode',
      label: 'Request ID',
      sortable: true,
      width: '14%',
      render: (val) => <BadgePill variant="slate" className="font-mono">{val}</BadgePill>,
    },
    {
      key: 'unitSerial',
      label: 'Unit & Bay',
      sortable: true,
      width: '22%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {val} · {row.bayType}
          </div>
          <div className="text-[11px] text-slate-500 truncate">{row.requestType}</div>
        </div>
      ),
    },
    {
      key: 'customerName',
      label: 'Customer',
      sortable: true,
      width: '22%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{val}</div>
          <div className="text-[11px] text-slate-500 truncate">{row.installAddress}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      label: 'Assigned Tech',
      sortable: true,
      width: '16%',
      render: (val) => <span className="text-xs text-slate-700 dark:text-slate-300">{val || 'Unassigned'}</span>,
    },
    {
      key: 'scheduledDate',
      label: 'Schedule',
      sortable: true,
      width: '14%',
      render: (val, row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {val ? `${val} · ${row.timeSlot || ''}` : 'Not scheduled'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '12%',
      render: (val) => <StatusPill status={val} size="xs" />,
    },
  ];

  const segmentedTabs = (
    <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs flex-shrink-0">
      {[
        { id: 'compartments', label: 'Compartments', count: compartments.length },
        { id: 'units', label: 'Assembled & Installed', count: installedUnits.length },
        { id: 'maintenance', label: 'Maintenance & Swaps', count: maintenanceRequests.length },
      ].map((t) => {
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-[#5A633C] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.count}
            </span>
          </button>
        );
      })}
    </div>
  );

  const IconComp = selectedComp ? getIcon(selectedComp.iconName) : Box;

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={Box}
        title="Units & Compartments"
        subtitle="Modular bay catalog, factory assembly & RFID tagging, installed unit registry, and maintenance."
        actions={
          activeTab === 'compartments' ? (
            <Button size="md" icon={Plus} onClick={() => setIsAddModalOpen(true)}>
              Register Module
            </Button>
          ) : null
        }
      />

      {activeTab === 'compartments' && (
        <DataTable
          compact
          showViewToggle={false}
          loading={loading}
          columns={compartmentColumns}
          data={compartments}
          onRowClick={(row) => {
            setSelectedComp(row);
            setIsEditingComp(false);
          }}
          searchPlaceholder="Search compartment, RFID tag..."
          searchMaxWidthClass="md:max-w-xs"
          alignFiltersLeft
          actions={segmentedTabs}
          filters={[
            {
              key: 'category',
              label: 'All Categories',
              options: Array.from(
                new Set(compartments.map((c) => c.category).filter(Boolean))
              ).map((cat) => ({ label: cat, value: cat })),
            },
            {
              key: 'status',
              label: 'All Statuses',
              options: Array.from(
                new Set(compartments.map((c) => c.status).filter(Boolean))
              ).map((st) => ({ label: st, value: st })),
            },
          ]}
          activeFilters={activeFilters}
          onFilterChange={(k, v) => setActiveFilters((p) => ({ ...p, [k]: v }))}
          pageSize={10}
          rowActions={(row) => [
            {
              label: 'View Specs',
              icon: Eye,
              onClick: () => {
                setSelectedComp(row);
                setIsEditingComp(false);
              },
            },
            {
              label: 'Edit Specs',
              icon: Edit,
              onClick: () => {
                setSelectedComp(row);
                setEditFormData({ ...row });
                setIsEditingComp(true);
              },
            },
            {
              label: row.status === 'Active' ? 'Mark Inactive' : 'Mark Active',
              icon: ShieldCheck,
              onClick: async () => {
                try {
                  const nextStatus = row.status === 'Active' ? 'Inactive' : 'Active';
                  const updated = await updateCompartmentInSupabase(row.id, { status: nextStatus });
                  setCompartments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
                  if (selectedComp?.id === updated.id) setSelectedComp(updated);
                  addToast(`${updated.shortName} marked ${nextStatus}`, 'success');
                } catch (err) {
                  addToast(err?.message || 'Failed to update status', 'error');
                }
              },
            },
            { divider: true },
            {
              label: 'Delete Module',
              icon: Trash2,
              variant: 'danger',
              onClick: () => setDeleteTarget(row),
            },
          ]}
        />
      )}

      {activeTab === 'units' && (
        <DataTable
          compact
          showViewToggle={false}
          loading={loading}
          columns={unitColumns}
          data={installedUnits}
          onRowClick={(row) => {
            setSelectedUnit(row);
            setIsEditingUnitRfids(false);
          }}
          searchPlaceholder="Search serial, customer, address..."
          searchMaxWidthClass="md:max-w-xs"
          alignFiltersLeft
          actions={segmentedTabs}
          filters={[
            {
              key: 'assemblyStatus',
              label: 'All Stages',
              options: ASSEMBLY_STATUS_OPTIONS,
            },
          ]}
          activeFilters={unitFilters}
          onFilterChange={(k, v) => setUnitFilters((p) => ({ ...p, [k]: v }))}
          emptyTitle="No assembled or installed units yet"
          emptyMessage="Reservations automatically appear here once they enter Assembly & Pre-Calibration or pass QC."
          rowActions={(row) => [
            {
              label: 'View Unit Details',
              icon: Eye,
              onClick: () => {
                setSelectedUnit(row);
                setIsEditingUnitRfids(false);
              },
            },
            {
              label: 'Edit RFIDs',
              icon: Edit,
              onClick: () => handleStartInlineUnitRfidEdit(row),
            },
            ...(row.assemblyStatus === 'Installed'
              ? [
                  { divider: true },
                  {
                    label: 'Schedule Maintenance / Swap',
                    icon: Wrench,
                    onClick: () => openScheduleMaintForUnit(row),
                  },
                ]
              : []),
          ]}
        />
      )}

      {activeTab === 'maintenance' && (
        <DataTable
          compact
          showViewToggle={false}
          loading={loading}
          columns={maintenanceColumns}
          data={maintenanceRequests}
          onRowClick={(row) => openMaintenanceDrawer(row)}
          searchPlaceholder="Search request ID, serial, customer..."
          searchMaxWidthClass="md:max-w-xs"
          alignFiltersLeft
          actions={segmentedTabs}
          filters={[
            {
              key: 'requestType',
              label: 'All Types',
              options: [
                { label: 'Preventive', value: 'Preventive' },
                { label: 'Bay Swap', value: 'Bay Swap' },
              ],
            },
            {
              key: 'status',
              label: 'All Statuses',
              options: [
                { label: 'Requested', value: 'Requested' },
                { label: 'Scheduled', value: 'Scheduled' },
                { label: 'In Progress', value: 'In Progress' },
                { label: 'Completed', value: 'Completed' },
              ],
            },
          ]}
          activeFilters={maintFilters}
          onFilterChange={(k, v) => setMaintFilters((p) => ({ ...p, [k]: v }))}
          emptyTitle="No maintenance or bay swap requests"
          emptyMessage="Customer preventive maintenance and modular bay swap requests will appear here."
          rowActions={(row) => [
            {
              label: 'Manage & Dispatch',
              icon: Wrench,
              onClick: () => openMaintenanceDrawer(row),
            },
          ]}
        />
      )}

      {/* SlideOver: View / Edit Compartment Specs */}
      <SlideOverPanel
        isOpen={Boolean(selectedComp)}
        onClose={() => {
          setSelectedComp(null);
          setIsEditingComp(false);
        }}
        title={isEditingComp ? `Edit ${selectedComp?.shortName}` : selectedComp?.name || 'Compartment Details'}
        subtitle={selectedComp ? `${selectedComp.category} · ${selectedComp.rfidTag}` : ''}
        size="md"
        footer={
          selectedComp && (
            <div className="flex items-center justify-between gap-2 w-full">
              <Button
                variant="secondary"
                onClick={() => {
                  if (isEditingComp) setIsEditingComp(false);
                  else setSelectedComp(null);
                }}
              >
                {isEditingComp ? 'Cancel Edit' : 'Close'}
              </Button>
              {isEditingComp ? (
                <Button type="submit" form="edit-comp-form" variant="primary">
                  Save Changes
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    icon={Tag}
                    onClick={() => {
                      setNewRfidTag(selectedComp.rfidTag);
                      setEditRfidModalOpen(true);
                    }}
                  >
                    Update RFID
                  </Button>
                  <Button
                    variant="primary"
                    icon={Edit}
                    onClick={() => {
                      setEditFormData({ ...selectedComp });
                      setIsEditingComp(true);
                    }}
                  >
                    Edit Specs
                  </Button>
                </div>
              )}
            </div>
          )
        }
      >
        {selectedComp && !isEditingComp && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/70 dark:bg-[#1E2228] flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#A4A77E]/20 text-[#5A633C] dark:text-[#C5CAB0] flex items-center justify-center shrink-0">
                <IconComp className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900 dark:text-white truncate">{selectedComp.shortName}</h3>
                  <StatusPill status={selectedComp.status} size="xs" />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{selectedComp.specs}</p>
              </div>
            </div>

            <SectionCard title="Specifications & Inventory">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">RFID Tag</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{selectedComp.rfidTag}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Replacement Cycle</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{selectedComp.replacementCycle}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Stock Count</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedComp.stockCount} units</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Unit Price</span>
                  <span className="font-bold text-slate-900 dark:text-white">${Number(selectedComp.price || 0).toLocaleString()}</span>
                </div>
              </div>
              {selectedComp.description && (
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 pt-3 border-t border-slate-100 dark:border-white/10">
                  {selectedComp.description}
                </p>
              )}
            </SectionCard>
          </div>
        )}

        {selectedComp && isEditingComp && editFormData && (
          <form id="edit-comp-form" onSubmit={handleSaveCompEdit} className="space-y-4">
            <InputField
              label="Module Name"
              value={editFormData.name}
              onChange={(e) => setEditFormData((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <InputField
              label="Short Name"
              value={editFormData.shortName}
              onChange={(e) => setEditFormData((p) => ({ ...p, shortName: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Stock Count"
                type="number"
                value={editFormData.stockCount}
                onChange={(e) => setEditFormData((p) => ({ ...p, stockCount: e.target.value }))}
              />
              <InputField
                label="Price ($)"
                type="number"
                value={editFormData.price}
                onChange={(e) => setEditFormData((p) => ({ ...p, price: e.target.value }))}
              />
            </div>
            <CustomSelect
              label="Catalog Status"
              value={editFormData.status || 'Active'}
              onChange={(val) => setEditFormData((p) => ({ ...p, status: val }))}
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' },
              ]}
            />
            <InputField
              label="Specs"
              value={editFormData.specs}
              onChange={(e) => setEditFormData((p) => ({ ...p, specs: e.target.value }))}
            />
            <InputField
              label="Description"
              value={editFormData.description}
              onChange={(e) => setEditFormData((p) => ({ ...p, description: e.target.value }))}
            />
          </form>
        )}
      </SlideOverPanel>

      {/* SlideOver: Update RFID Tag */}
      <SlideOverPanel
        isOpen={editRfidModalOpen}
        onClose={() => setEditRfidModalOpen(false)}
        title="Update Compartment RFID Tag"
        subtitle={selectedComp?.shortName || ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setEditRfidModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="update-rfid-form" variant="primary">Save RFID</Button>
          </div>
        }
      >
        <form id="update-rfid-form" onSubmit={handleUpdateRfidSubmit} className="space-y-4">
          <InputField
            label="RFID Tag ID"
            value={newRfidTag}
            onChange={(e) => setNewRfidTag(e.target.value)}
            required
          />
        </form>
      </SlideOverPanel>

      {/* SlideOver: Register New Compartment Module */}
      <SlideOverPanel
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Register Modular Subsystem / RFID Tag"
        size="md"
        footer={
          <div className="flex justify-between gap-2 w-full">
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="register-module-form" variant="primary">Register Component</Button>
          </div>
        }
      >
        <form id="register-module-form" onSubmit={handleCreateModule} className="space-y-4 text-xs">
          <InputField
            label="Module Name"
            placeholder="e.g. High-Static Blower Bay"
            value={newCompData.name}
            onChange={(e) => setNewCompData((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <InputField
            label="Short Name"
            placeholder="e.g. Blower Bay"
            value={newCompData.shortName}
            onChange={(e) => setNewCompData((p) => ({ ...p, shortName: e.target.value }))}
          />
          <CustomSelect
            label="Category"
            value={newCompData.category}
            onChange={(val) => setNewCompData((p) => ({ ...p, category: val }))}
            options={[
              { value: 'Mechanical Subsystem', label: 'Mechanical Subsystem' },
              { value: 'Combustion & Thermal', label: 'Combustion & Thermal' },
              { value: 'Thermal & Refrigerant', label: 'Thermal & Refrigerant' },
              { value: 'Filtration & Airflow', label: 'Filtration & Airflow' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Stock Count"
              type="number"
              value={newCompData.stockCount}
              onChange={(e) => setNewCompData((p) => ({ ...p, stockCount: e.target.value }))}
            />
            <InputField
              label="Price ($)"
              type="number"
              value={newCompData.price}
              onChange={(e) => setNewCompData((p) => ({ ...p, price: e.target.value }))}
            />
          </div>
          <InputField
            label="RFID Tag (Optional)"
            placeholder="Auto-generated if left blank"
            value={newCompData.rfidTag}
            onChange={(e) => setNewCompData((p) => ({ ...p, rfidTag: e.target.value }))}
          />
          <InputField
            label="Specs"
            placeholder="e.g. 208/230V · <15 min swap"
            value={newCompData.specs}
            onChange={(e) => setNewCompData((p) => ({ ...p, specs: e.target.value }))}
          />
        </form>
      </SlideOverPanel>

      {/* SlideOver: View Installed Unit Details */}
      <SlideOverPanel
        isOpen={Boolean(selectedUnit)}
        onClose={() => {
          setSelectedUnit(null);
          setIsEditingUnitRfids(false);
        }}
        title={`Unit ${selectedUnit?.unitSerial || ''}`}
        subtitle={selectedUnit ? `${selectedUnit.tonnage} · ${selectedUnit.airflowConfig} · ${selectedUnit.region || 'Regional Hub'}` : ''}
        icon={Box}
        size="md"
        footer={
          selectedUnit && (
            <div className="flex items-center justify-between gap-2 w-full">
              <Button
                variant="secondary"
                onClick={() => {
                  if (isEditingUnitRfids) setIsEditingUnitRfids(false);
                  else setSelectedUnit(null);
                }}
              >
                {isEditingUnitRfids ? 'Cancel' : 'Close'}
              </Button>
              {isEditingUnitRfids ? (
                <Button variant="primary" onClick={handleSaveInlineUnitRfids}>
                  Save RFIDs
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    icon={Edit}
                    onClick={() => handleStartInlineUnitRfidEdit(selectedUnit)}
                  >
                    Edit RFIDs
                  </Button>
                  {selectedUnit.assemblyStatus !== 'Installed' && (
                    <CustomSelect
                      variant="button"
                      size="sm"
                      displayLabel="Change Stage"
                      value={selectedUnit.assemblyStatus}
                      onChange={(e) =>
                        handleQuickUnitStageChange(
                          selectedUnit,
                          e?.target?.value ?? e
                        )
                      }
                      options={PRE_INSTALL_STAGE_OPTIONS}
                      align="right"
                      minWidth={180}
                    />
                  )}
                  {selectedUnit.assemblyStatus === 'Installed' && (
                    <Button
                      variant="primary"
                      icon={Wrench}
                      onClick={() => {
                        const target = selectedUnit;
                        setSelectedUnit(null);
                        openScheduleMaintForUnit(target);
                      }}
                    >
                      Schedule Service
                    </Button>
                  )}
                </div>
              )}
            </div>
          )
        }
      >
        {selectedUnit && (() => {
          const unitMaintHistory = maintenanceRequests.filter((m) => m.unitId === selectedUnit.id);
          const lifecycleSteps = ['Assembling', 'Tagged', 'At Depot', 'Installed'];
          const currentStepIdx = Math.max(
            0,
            lifecycleSteps.indexOf(selectedUnit.assemblyStatus)
          );
          const getBayIcon = (bayName) => {
            const lower = String(bayName || '').toLowerCase();
            if (lower.includes('blower')) return Wind;
            if (lower.includes('coil')) return Snowflake;
            if (lower.includes('heat')) return Flame;
            if (lower.includes('filt') || lower.includes('merv')) return ShieldCheck;
            return Tag;
          };

          return (
            <div className="space-y-4">
              {/* Hero Summary Card */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-[#F8FAF6]/80 dark:bg-[#1E2228] space-y-3.5 shadow-2xs">
                <div className="flex items-center gap-3.5">
                  <Avatar name={selectedUnit.customerName} size="lg" rounded="full" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight truncate">
                        {selectedUnit.customerName || 'Customer'}
                      </h3>
                      <StatusPill
                        status={selectedUnit.assemblyStatus}
                        size="xs"
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <BadgePill variant="slate" className="font-mono">{selectedUnit.unitSerial}</BadgePill>
                      <span className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                        {selectedUnit.tonnage} · {selectedUnit.airflowConfig}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4-Stage Unit Lifecycle Stepper */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-[#30363F]">
                  <div className="grid grid-cols-4 gap-1.5">
                    {lifecycleSteps.map((step, idx) => {
                      const isDone = idx <= currentStepIdx;
                      const isCurrent = idx === currentStepIdx;
                      return (
                        <div key={step} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              isDone
                                ? 'bg-[#5A633C] dark:bg-[#A4A77E]'
                                : 'bg-slate-200 dark:bg-white/10'
                            }`}
                          />
                          <span
                            className={`text-[10px] block truncate ${
                              isCurrent
                                ? 'font-bold text-slate-900 dark:text-white'
                                : isDone
                                  ? 'font-medium text-slate-600 dark:text-slate-300'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {step}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2.5 border-t border-slate-200/70 dark:border-[#30363F] text-xs text-slate-700 dark:text-slate-300">
                  {selectedUnit.customerEmail && (
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Mail className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] shrink-0" />
                      <span className="truncate">{selectedUnit.customerEmail}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] shrink-0" />
                    <span className="truncate">{selectedUnit.installAddress || 'Address pending'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] shrink-0" />
                    <span>Installer: {selectedUnit.contractorName || 'Unassigned'}</span>
                  </span>
                </div>
              </div>

              {/* Warranty & Service Schedule */}
              <SectionCard title="Warranty & Service Schedule">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10">
                    <span className="text-[10.5px] font-medium text-slate-400 block">Installed Date</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{formatDateShort(selectedUnit.installedAt)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10">
                    <span className="text-[10.5px] font-medium text-slate-400 block">Warranty Expires</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{formatDateShort(selectedUnit.warrantyExpiresAt)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10">
                    <span className="text-[10.5px] font-medium text-slate-400 block">Last Service</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{formatDateShort(selectedUnit.lastServiceAt)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#22262C] border border-slate-200/80 dark:border-white/10">
                    <span className="text-[10.5px] font-medium text-slate-400 block">Next Service Due</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">{formatDateShort(selectedUnit.nextServiceDue)}</span>
                  </div>
                </div>
              </SectionCard>

              {/* 4-Bay RFID Registry */}
              <SectionCard
                title={`4-Bay RFID Registry (${(selectedUnit.bayRfids || []).length}/4)`}
              >
                <div className="space-y-2">
                  {(isEditingUnitRfids ? unitRfidDrafts : selectedUnit.bayRfids || []).map((b, i) => {
                    const BayIcon = getBayIcon(b.bay);
                    return (
                      <div
                        key={i}
                        className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] flex items-center justify-between text-xs gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="w-7 h-7 rounded-lg bg-[#A4A77E]/15 text-[#5A633C] dark:text-[#C5CAB0] flex items-center justify-center shrink-0">
                            <BayIcon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-slate-900 dark:text-white block truncate">{b.bay}</span>
                            {isEditingUnitRfids ? (
                              <input
                                type="text"
                                value={b.rfidTag || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setUnitRfidDrafts((prev) =>
                                    prev.map((item, idx) =>
                                      idx === i ? { ...item, rfidTag: val } : item
                                    )
                                  );
                                }}
                                className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#1A1D21] border border-slate-300 dark:border-white/15 font-mono text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-[#A4A77E]"
                              />
                            ) : (
                              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                                {b.rfidTag}
                              </span>
                            )}
                          </div>
                        </div>
                        <BadgePill variant={b.verified ? 'emerald' : 'slate'}>
                          {b.verified ? 'Verified' : 'Tagged'}
                        </BadgePill>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>

              {/* Unit Maintenance & Bay Swap History */}
              <SectionCard title={`Maintenance & Bay Swaps (${unitMaintHistory.length})`}>
                {unitMaintHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No maintenance or bay swap records for this unit yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {unitMaintHistory.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedUnit(null);
                          openMaintenanceDrawer(m);
                        }}
                        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-between text-left text-xs transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-white block truncate">
                            {m.requestCode} · {m.requestType}: {m.bayType}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            {m.scheduledDate || formatDateShort(m.createdAt)} · {m.contractorName || 'Unassigned'}
                          </span>
                        </div>
                        <StatusPill status={m.status} size="xs" />
                      </button>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          );
        })()}
      </SlideOverPanel>

      {/* SlideOver: Schedule Maintenance / Bay Swap for Unit */}
      <SlideOverPanel
        isOpen={Boolean(scheduleUnitTarget)}
        onClose={() => setScheduleUnitTarget(null)}
        title="Schedule Maintenance / Bay Swap"
        subtitle={scheduleUnitTarget ? `${scheduleUnitTarget.unitSerial} · ${scheduleUnitTarget.customerName}` : ''}
        icon={Wrench}
        size="md"
        footer={
          <div className="flex justify-between gap-2 w-full">
            <Button variant="secondary" onClick={() => setScheduleUnitTarget(null)}>Cancel</Button>
            <Button type="submit" form="schedule-unit-maint-form" variant="primary" icon={Calendar}>
              Create &amp; Dispatch
            </Button>
          </div>
        }
      >
        <form id="schedule-unit-maint-form" onSubmit={handleCreateMaintForUnit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <CustomSelect
              label="Request Type"
              value={newMaintForm.requestType}
              onChange={(val) => setNewMaintForm((p) => ({ ...p, requestType: val }))}
              options={[
                { value: 'Preventive', label: 'Preventive' },
                { value: 'Bay Swap', label: 'Bay Swap' },
              ]}
            />
            <CustomSelect
              label="Target Bay"
              value={newMaintForm.bayType}
              onChange={(val) => setNewMaintForm((p) => ({ ...p, bayType: val }))}
              options={[
                { value: 'Filtration Compartment', label: 'Filtration Compartment' },
                { value: 'Blower Compartment', label: 'Blower Compartment' },
                { value: 'Evaporator Coil Compartment', label: 'Evaporator Coil Compartment' },
                { value: 'Heating Compartment', label: 'Heating Compartment' },
              ]}
            />
          </div>

          <CustomSelect
            label="Assign Certified Contractor"
            value={newMaintForm.contractorId}
            onChange={(val) => setNewMaintForm((p) => ({ ...p, contractorId: val }))}
            options={[
              { value: '', label: 'Leave Unassigned (Requested)' },
              ...approvedContractors.map((c) => ({
                value: c.id,
                label: `${c.contact_name} (${c.company_name}) · ${c.region || 'Any'}`,
              })),
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Scheduled Date"
              type="date"
              value={newMaintForm.scheduledDate}
              onChange={(e) => setNewMaintForm((p) => ({ ...p, scheduledDate: e.target.value }))}
            />
            <CustomSelect
              label="3-Hour Window"
              value={newMaintForm.timeSlot}
              onChange={(val) => setNewMaintForm((p) => ({ ...p, timeSlot: val }))}
              options={TIME_SLOTS.map((s) => ({ value: s, label: s }))}
            />
          </div>

          <InputField
            label="Service / Swap Notes"
            placeholder="e.g. Routine 6-month MERV-13 swap & Delta-T check"
            value={newMaintForm.issueNotes}
            onChange={(e) => setNewMaintForm((p) => ({ ...p, issueNotes: e.target.value }))}
          />
        </form>
      </SlideOverPanel>

      {/* SlideOver: Assemble / Tag Unit Form */}
      <SlideOverPanel
        isOpen={isAssembleModalOpen}
        onClose={() => setIsAssembleModalOpen(false)}
        title={unitForm.id ? `Edit Unit ${unitForm.unitSerial}` : 'Assemble & Tag New Unit'}
        subtitle="Bind a unit serial number and 4 bay RFID tags to a customer reservation."
        size="md"
        footer={
          <div className="flex justify-between gap-2 w-full">
            <Button variant="secondary" onClick={() => setIsAssembleModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="assemble-unit-form" variant="primary">Save Unit</Button>
          </div>
        }
      >
        <form id="assemble-unit-form" onSubmit={handleSaveUnit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Unit Serial #"
              value={unitForm.unitSerial}
              onChange={(e) => setUnitForm((p) => ({ ...p, unitSerial: e.target.value }))}
              required
            />
            <CustomSelect
              label="Assembly Stage"
              value={unitForm.assemblyStatus}
              onChange={(val) => setUnitForm((p) => ({ ...p, assemblyStatus: val }))}
              options={ASSEMBLY_STATUS_OPTIONS}
            />
          </div>
          <CustomSelect
            label="Link to Reservation (Optional)"
            value={unitForm.reservationId}
            onChange={(val) => setUnitForm((p) => ({ ...p, reservationId: val }))}
            options={[
              { value: '', label: 'None / Factory Stock' },
              ...reservations.map((r) => ({
                value: r.id,
                label: `${r.batch_code || r.id.slice(0, 8)} · ${r.customer_name || 'Customer'}`,
              })),
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Blower Bay RFID"
              value={unitForm.blowerRfid}
              onChange={(e) => setUnitForm((p) => ({ ...p, blowerRfid: e.target.value }))}
            />
            <InputField
              label="Evaporator Coil RFID"
              value={unitForm.coilRfid}
              onChange={(e) => setUnitForm((p) => ({ ...p, coilRfid: e.target.value }))}
            />
            <InputField
              label="Heating Bay RFID"
              value={unitForm.heatingRfid}
              onChange={(e) => setUnitForm((p) => ({ ...p, heatingRfid: e.target.value }))}
            />
            <InputField
              label="MERV-13 Filtration RFID"
              value={unitForm.filterRfid}
              onChange={(e) => setUnitForm((p) => ({ ...p, filterRfid: e.target.value }))}
            />
          </div>
        </form>
      </SlideOverPanel>

      {/* SlideOver: Manage & Dispatch Maintenance / Bay Swap */}
      <SlideOverPanel
        isOpen={Boolean(selectedMaint)}
        onClose={() => setSelectedMaint(null)}
        title={selectedMaint ? `${selectedMaint.requestCode} · ${selectedMaint.requestType}` : 'Maintenance'}
        subtitle={selectedMaint ? `${selectedMaint.unitSerial} · ${selectedMaint.bayType}` : ''}
        size="md"
        footer={
          selectedMaint && (
            <div className="flex justify-between gap-2 w-full">
              <Button variant="secondary" onClick={() => setSelectedMaint(null)}>Close</Button>
              <Button type="submit" form="maint-dispatch-form" variant="primary" icon={Calendar}>
                Save Dispatch
              </Button>
            </div>
          )
        }
      >
        {selectedMaint && (
          <form id="maint-dispatch-form" onSubmit={handleSaveMaintenanceDispatch} className="space-y-4">
            <SectionCard title="Request Details">
              <div className="text-xs space-y-1.5">
                <p><span className="text-slate-400">Customer:</span> <strong className="text-slate-900 dark:text-white">{selectedMaint.customerName}</strong></p>
                <p><span className="text-slate-400">Address:</span> {selectedMaint.installAddress}</p>
                <p><span className="text-slate-400">Notes:</span> {selectedMaint.issueNotes || 'Routine maintenance / bay swap requested'}</p>
                {selectedMaint.newRfidTag && (
                  <p><span className="text-slate-400">New Bay RFID:</span> <span className="font-mono font-semibold">{selectedMaint.newRfidTag}</span></p>
                )}
              </div>
            </SectionCard>

            <CustomSelect
              label="Assign Certified Contractor"
              value={maintAssignForm.contractorId}
              onChange={(val) => setMaintAssignForm((p) => ({ ...p, contractorId: val }))}
              options={[
                { value: '', label: 'Select Approved Contractor...' },
                ...approvedContractors.map((c) => ({
                  value: c.id,
                  label: `${c.contact_name} (${c.company_name}) · ${c.region || 'Any'}`,
                })),
              ]}
            />

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Scheduled Date"
                type="date"
                value={maintAssignForm.scheduledDate}
                onChange={(e) => setMaintAssignForm((p) => ({ ...p, scheduledDate: e.target.value }))}
              />
              <CustomSelect
                label="3-Hour Time Slot"
                value={maintAssignForm.timeSlot}
                onChange={(val) => setMaintAssignForm((p) => ({ ...p, timeSlot: val }))}
                options={TIME_SLOTS.map((s) => ({ value: s, label: s }))}
              />
            </div>

            <CustomSelect
              label="Status"
              value={maintAssignForm.status}
              onChange={(val) => setMaintAssignForm((p) => ({ ...p, status: val }))}
              options={[
                { value: 'Requested', label: 'Requested' },
                { value: 'Scheduled', label: 'Scheduled' },
                { value: 'In Progress', label: 'In Progress' },
                { value: 'Completed', label: 'Completed' },
                { value: 'Cancelled', label: 'Cancelled' },
              ]}
            />
          </form>
        )}
      </SlideOverPanel>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCompartment}
        title="Delete Compartment Module"
        message={`Are you sure you want to remove "${deleteTarget?.shortName}" from the hardware registry?`}
        confirmText="Delete Module"
      />
    </div>
  );
};
