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

export const UnitsPage = ({ mode = 'all', initialTab, onCountsChange } = {}) => {
  const { addToast } = useApp();
  const [activeTab, setActiveTab] = useState(
    initialTab || (mode === 'operations' ? 'assembly' : 'compartments')
  ); // 'compartments' | 'assembly' | 'installed' | 'units' | 'maintenance'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveTab(initialTab || (mode === 'operations' ? 'assembly' : 'compartments'));
    setSelectedComp(null);
    setIsEditingComp(false);
    setEditFromDetails(false);
    setIsAddModalOpen(false);
    setSelectedUnit(null);
    setIsEditingUnitRfids(false);
    setIsAssembleModalOpen(false);
    setSelectedMaint(null);
    setScheduleUnitTarget(null);
    setDeleteTarget(null);
  }, [mode, initialTab]);

  const [compartments, setCompartments] = useState([]);
  const [installedUnits, setInstalledUnits] = useState([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [approvedContractors, setApprovedContractors] = useState([]);

  // Compartments Drawer / Modals
  const [selectedComp, setSelectedComp] = useState(null);
  const [isEditingComp, setIsEditingComp] = useState(false);
  const [editFromDetails, setEditFromDetails] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCompData, setNewCompData] = useState({
    name: '',
    category: '',
    replacementCycle: '',
    health: 100,
    stockCount: '',
    price: '',
    description: '',
    specs: '',
    iconName: 'Box',
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [compErrors, setCompErrors] = useState({});
  const [isSavingComp, setIsSavingComp] = useState(false);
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
    bayType: 'Filtration Compartment',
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

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (onCountsChange) {
      onCountsChange({
        compartments: compartments.length,
        units: installedUnits.length,
        maintenance: maintenanceRequests.length,
      });
    }
  }, [onCountsChange, compartments.length, installedUnits.length, maintenanceRequests.length]);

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
  const validateCompartmentForm = (form, excludeId = null) => {
    const errors = {};
    const trimmedName = String(form.name || '').trim();
    const trimmedSpecs = String(form.specs || '').trim();
    const trimmedDesc = String(form.description || '').trim();

    if (!trimmedName) {
      errors.name = 'Compartment name is required.';
    } else if (trimmedName.length < 3) {
      errors.name = 'Compartment name must be at least 3 characters.';
    } else if (trimmedName.length > 80) {
      errors.name = 'Compartment name cannot exceed 80 characters.';
    } else {
      const isDuplicate = compartments.some(
        (c) => c.id !== excludeId && String(c.name || '').trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (isDuplicate) {
        errors.name = 'A compartment with this name already exists.';
      }
    }

    if (!form.category) {
      errors.category = 'Please select a category.';
    }

    const stockRaw = form.stockCount;
    const stockNum = Number(stockRaw);
    if (stockRaw === '' || stockRaw === null || stockRaw === undefined) {
      errors.stockCount = 'Stock count is required.';
    } else if (Number.isNaN(stockNum) || !Number.isInteger(stockNum) || stockNum < 0) {
      errors.stockCount = 'Must be a whole number (0 or more).';
    } else if (stockNum > 100000) {
      errors.stockCount = 'Stock count cannot exceed 100,000 units.';
    }

    const priceRaw = form.price;
    const priceNum = Number(priceRaw);
    if (priceRaw === '' || priceRaw === null || priceRaw === undefined) {
      errors.price = 'Price is required.';
    } else if (Number.isNaN(priceNum) || priceNum <= 0) {
      errors.price = 'Price must be greater than $0.';
    } else if (priceNum > 1000000) {
      errors.price = 'Price cannot exceed $1,000,000.';
    }

    if (trimmedSpecs.length > 150) {
      errors.specs = 'Technical specs cannot exceed 150 characters.';
    }

    if (trimmedDesc.length > 500) {
      errors.description = 'Description cannot exceed 500 characters.';
    }

    return errors;
  };

  const handleCreateModule = async (e) => {
    e.preventDefault();
    if (isSavingComp) return;
    const errors = validateCompartmentForm(newCompData);
    if (Object.keys(errors).length > 0) {
      setCompErrors(errors);
      return;
    }
    setIsSavingComp(true);
    try {
      const created = await createCompartmentInSupabase({
        ...newCompData,
        name: newCompData.name.trim(),
        specs: (newCompData.specs || '').trim(),
        description: (newCompData.description || '').trim(),
        stockCount: Number(newCompData.stockCount),
        price: Number(newCompData.price),
      });
      setCompartments((prev) => [...prev, created]);
      setIsAddModalOpen(false);
      setCompErrors({});
      setNewCompData({
        name: '',
        category: '',
        replacementCycle: '',
        health: 100,
        stockCount: '',
        price: '',
        description: '',
        specs: '',
        iconName: 'Box',
      });
      addToast(`Compartment "${created.name}" added`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to add compartment', 'error');
    } finally {
      setIsSavingComp(false);
    }
  };

  const handleSaveCompEdit = async (e) => {
    e.preventDefault();
    if (!editFormData || !selectedComp || isSavingComp) return;
    const errors = validateCompartmentForm(editFormData, selectedComp.id);
    if (Object.keys(errors).length > 0) {
      setCompErrors(errors);
      return;
    }
    setIsSavingComp(true);
    try {
      const updated = await updateCompartmentInSupabase(selectedComp.id, {
        ...editFormData,
        name: editFormData.name.trim(),
        specs: (editFormData.specs || '').trim(),
        description: (editFormData.description || '').trim(),
        stockCount: Number(editFormData.stockCount),
        price: Number(editFormData.price),
      });
      setCompartments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedComp(editFromDetails ? updated : null);
      setIsEditingComp(false);
      setEditFromDetails(false);
      setCompErrors({});
      addToast(`Specifications for ${updated.name} updated`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update module', 'error');
    } finally {
      setIsSavingComp(false);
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
      addToast(`${deleteTarget.name} removed from hardware registry`, 'info');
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

  const handleAssignMaintContractor = async (selectedId) => {
    if (!selectedMaint || !selectedId) return;
    const chosen = approvedContractors.find((c) => String(c.id) === String(selectedId));
    if (!chosen) {
      addToast('Select an approved contractor.', 'error');
      return;
    }
    const displayName = chosen.contact_name || chosen.company_name;
    try {
      if (supabase && selectedMaint.scheduledDate && selectedMaint.timeSlot) {
        const { data: conflicts } = await supabase
          .from('maintenance_requests')
          .select('id, request_code, customer_name')
          .eq('contractor_id', chosen.id)
          .eq('scheduled_date', selectedMaint.scheduledDate)
          .eq('time_slot', selectedMaint.timeSlot)
          .neq('id', selectedMaint.id)
          .not('status', 'in', '(Cancelled,Completed)')
          .limit(1);
        if (Array.isArray(conflicts) && conflicts.length > 0) {
          addToast(
            `${displayName} is already booked on ${selectedMaint.scheduledDate} (${selectedMaint.timeSlot}) for ${conflicts[0].request_code || conflicts[0].customer_name}.`,
            'error'
          );
          return;
        }
      }
      const nextStatus =
        selectedMaint.status === 'Requested' ? 'Scheduled' : selectedMaint.status;
      const updated = await updateMaintenanceRequestInSupabase(selectedMaint.id, {
        contractorId: chosen.id,
        contractorName: displayName,
        scheduledDate: selectedMaint.scheduledDate || null,
        timeSlot: selectedMaint.timeSlot || null,
        status: nextStatus,
      });
      setMaintenanceRequests((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setMaintAssignForm((p) => ({ ...p, contractorId: chosen.id, status: updated.status }));
      setSelectedMaint(updated);
      addToast(`Assigned ${displayName} · ${updated.requestCode} (${updated.status})`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to assign contractor', 'error');
    }
  };

  const handleCancelMaintenanceRequest = async () => {
    if (!selectedMaint) return;
    try {
      const updated = await updateMaintenanceRequestInSupabase(selectedMaint.id, {
        status: 'Cancelled',
      });
      setMaintenanceRequests((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setSelectedMaint(updated);
      addToast(`Maintenance ${updated.requestCode} cancelled`, 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to cancel maintenance request', 'error');
    }
  };

  const openScheduleMaintForUnit = (unit) => {
    if (!unit) return;
    setScheduleUnitTarget(unit);
    setNewMaintForm({
      requestType: 'Preventive',
      bayType: 'Filtration Compartment',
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

  const countTaggedRfids = (bayRfids) =>
    (bayRfids || []).filter((b) => b.rfidTag && b.rfidTag !== 'Pending').length;

  const handleStartInlineUnitRfidEdit = (unit) => {
    if (!unit) return;
    setSelectedUnit(unit);
    setUnitRfidDrafts(
      (unit.bayRfids || []).map((b) => ({
        ...b,
        rfidTag: b.rfidTag === 'Pending' ? '' : b.rfidTag || '',
      }))
    );
    setIsEditingUnitRfids(true);
  };

  const handleSaveInlineUnitRfids = async () => {
    if (!selectedUnit) return;
    try {
      const cleaned = unitRfidDrafts.map((b) => ({
        ...b,
        rfidTag: String(b.rfidTag || '').trim() || 'Pending',
      }));
      const allTagged = cleaned.length === 4 && cleaned.every((b) => b.rfidTag && b.rfidTag !== 'Pending');
      const shouldPromoteToTagged = allTagged && selectedUnit.assemblyStatus === 'Assembling';
      const nextStatus = shouldPromoteToTagged ? 'Tagged' : selectedUnit.assemblyStatus;

      const updated = await upsertInstalledUnitInSupabase({
        ...selectedUnit,
        assemblyStatus: nextStatus,
        bayRfids: cleaned,
      });
      if (shouldPromoteToTagged && updated.reservationId) {
        await syncReservationStageFromUnit(updated.reservationId, 'Tagged');
      }
      setInstalledUnits((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setSelectedUnit(updated);
      setIsEditingUnitRfids(false);
      addToast(
        shouldPromoteToTagged
          ? `All 4 RFIDs saved — ${updated.unitSerial} moved to Tagged`
          : `RFID tags for ${updated.unitSerial} updated`,
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'Failed to save RFID tags', 'error');
    }
  };

  // ==================== TABLE COLUMNS & TABS ====================
  const compartmentColumns = [
    {
      key: 'name',
      label: 'Compartment',
      sortable: true,
      width: '22%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 dark:text-white truncate">{row.name}</div>
        </div>
      ),
    },
    {
      key: 'specs',
      label: 'Specs',
      sortable: true,
      width: '24%',
      render: (val) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 truncate block">{val || '—'}</span>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '18%',
      render: (val) => <span className="text-xs text-slate-600 dark:text-slate-300">{val}</span>,
    },
    {
      key: 'stockCount',
      label: 'Stock',
      sortable: true,
      width: '13%',
      render: (val) => {
        const count = Number(val ?? 0);
        return (
          <div className="text-xs font-sans flex items-center gap-1.5 flex-wrap">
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
        );
      },
    },
    {
      key: 'price',
      label: 'Price / Unit',
      sortable: true,
      width: '12%',
      render: (val) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
          ${Number(val || 0).toLocaleString()}
        </span>
      ),
    },
    { key: 'status', label: 'Status', sortable: true, width: '12%', isStatus: true },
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
      width: '17%',
      render: (val, row) => {
        const tonnageLabel = /ton/i.test(String(val || '')) ? val : `${val || '3.0'} Ton`;
        return (
          <div className="text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">{tonnageLabel}</span>
            <span className="text-[11px] text-slate-500 block">{row.airflowConfig} · {countTaggedRfids(row.bayRfids)}/4 RFIDs</span>
          </div>
        );
      },
    },
    {
      key: 'warrantyExpiresAt',
      label: 'Warranty',
      sortable: true,
      width: '15%',
      render: (val, row) => (
        <div className="text-xs">
          {val ? (
            <>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 block">Active</span>
              <span className="text-[11px] text-slate-500">Until {formatDateShort(val)}</span>
            </>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              {row.assemblyStatus === 'Installed' ? 'Pending Sync' : 'Pending Install'}
            </span>
          )}
        </div>
      ),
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

  const assemblingUnits = installedUnits.filter((u) => u.assemblyStatus !== 'Installed');
  const liveInstalledUnits = installedUnits.filter((u) => u.assemblyStatus === 'Installed');

  const assemblyColumns = [
    {
      key: 'unitSerial',
      label: 'Unit Serial',
      sortable: true,
      width: '16%',
      render: (val) => <BadgePill variant="slate" className="font-mono">{val}</BadgePill>,
    },
    {
      key: 'customerName',
      label: 'Customer & Region',
      sortable: true,
      width: '28%',
      render: (val, row) => (
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{val}</div>
          <div className="text-[11px] text-slate-500 truncate">{row.region || row.installAddress}</div>
        </div>
      ),
    },
    {
      key: 'tonnage',
      label: 'Config',
      sortable: true,
      width: '22%',
      render: (val, row) => {
        const tonnageLabel = /ton/i.test(String(val || '')) ? val : `${val || '3.0'} Ton`;
        return (
          <div className="text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">{tonnageLabel}</span>
            <span className="text-[11px] text-slate-500 block">{row.airflowConfig} · {countTaggedRfids(row.bayRfids)}/4 RFIDs</span>
          </div>
        );
      },
    },
    {
      key: 'assemblyStatus',
      label: 'Stage',
      sortable: true,
      width: '16%',
      render: (val) => <StatusPill status={val} size="xs" />,
    },
    {
      key: 'updatedAt',
      label: 'Last Updated',
      sortable: true,
      width: '18%',
      render: (val, row) => <span className="text-xs text-slate-600 dark:text-slate-400">{formatDateShort(val || row.createdAt)}</span>,
    },
  ];

  const tabItems =
    mode === 'operations'
      ? [
          { id: 'assembly', label: 'Assembly', count: assemblingUnits.length },
          { id: 'installed', label: 'Installed', count: liveInstalledUnits.length },
          { id: 'maintenance', label: 'Maintenance', count: maintenanceRequests.length },
        ]
      : [
          { id: 'compartments', label: 'Compartments', count: compartments.length },
          { id: 'units', label: 'Assembled & Installed', count: installedUnits.length },
          { id: 'maintenance', label: 'Maintenance & Swaps', count: maintenanceRequests.length },
        ];

  const segmentedTabs = (
    <div className="p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs flex-shrink-0">
      {tabItems.map((t) => {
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
        title={
          mode === 'operations'
            ? 'Unit Management'
            : mode === 'compartments'
              ? 'Compartments & Inventory'
              : 'Units & Compartments'
        }
        subtitle={
          mode === 'operations'
            ? 'Assembly, depot tracking, warranty, and post-install maintenance.'
            : mode === 'compartments'
              ? 'Modular bay catalog, warehouse stock levels, and per-bay pricing.'
              : 'Modular bay catalog, factory assembly & RFID tagging, installed unit registry, and maintenance.'
        }
        actions={
          mode !== 'operations' && activeTab === 'compartments' ? (
            <Button size="md" icon={Plus} onClick={() => setIsAddModalOpen(true)}>
              Add Compartment
            </Button>
          ) : null
        }
      />

      {mode !== 'operations' && activeTab === 'compartments' && (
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
          searchPlaceholder="Search compartment, category..."
          searchMaxWidthClass="md:max-w-xs"
          alignFiltersLeft
          actions={mode === 'all' ? segmentedTabs : null}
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
              label: 'View Details',
              icon: Eye,
              onClick: () => {
                setSelectedComp(row);
                setIsEditingComp(false);
              },
            },
            {
              label: 'Edit',
              icon: Edit,
              onClick: () => {
                setSelectedComp(row);
                setEditFormData({ ...row });
                setCompErrors({});
                setEditFromDetails(false);
                setIsEditingComp(true);
              },
            },
            { divider: true },
            {
              label: 'Delete',
              icon: Trash2,
              variant: 'danger',
              onClick: () => setDeleteTarget(row),
            },
          ]}
        />
      )}

      {mode !== 'compartments' && (activeTab === 'assembly' || activeTab === 'installed' || activeTab === 'units') && (
        <DataTable
          compact
          showViewToggle={false}
          loading={loading}
          columns={activeTab === 'assembly' ? assemblyColumns : unitColumns}
          data={
            activeTab === 'assembly'
              ? assemblingUnits
              : activeTab === 'installed'
                ? liveInstalledUnits
                : installedUnits
          }
          onRowClick={(row) => {
            setSelectedUnit(row);
            setIsEditingUnitRfids(false);
          }}
          searchPlaceholder="Search serial, customer, address..."
          searchMaxWidthClass="md:max-w-xs"
          alignFiltersLeft
          actions={segmentedTabs}
          filters={
            activeTab === 'installed'
              ? []
              : [
                  {
                    key: 'assemblyStatus',
                    label: 'All Stages',
                    options:
                      activeTab === 'assembly'
                        ? ASSEMBLY_STATUS_OPTIONS.filter((o) => o.value !== 'Installed')
                        : ASSEMBLY_STATUS_OPTIONS,
                  },
                ]
          }
          activeFilters={unitFilters}
          onFilterChange={(k, v) => setUnitFilters((p) => ({ ...p, [k]: v }))}
          emptyTitle={
            activeTab === 'assembly'
              ? 'No units in assembly or depot'
              : activeTab === 'installed'
                ? 'No installed units yet'
                : 'No assembled or installed units yet'
          }
          emptyMessage={
            activeTab === 'assembly'
              ? 'Reservations appear here once they enter Assembly & Pre-Calibration.'
              : 'Units appear here once QC Inspections are approved.'
          }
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

      {mode !== 'compartments' && activeTab === 'maintenance' && (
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
                { label: 'Completed', value: 'Completed' },
                { label: 'Cancelled', value: 'Cancelled' },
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

      {/* SlideOver: View Compartment Specs */}
      <SlideOverPanel
        isOpen={Boolean(selectedComp) && !isEditingComp}
        onClose={() => {
          setSelectedComp(null);
          setIsEditingComp(false);
        }}
        title="Compartment Details"
        subtitle="Inventory stock, pricing, and technical specifications."
        icon={Eye}
        size="lg"
        footer={
          selectedComp && (
            <div className="flex items-center justify-between gap-2 w-full flex-wrap">
              <Button variant="secondary" onClick={() => setSelectedComp(null)}>
                Close
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  icon={ShieldCheck}
                  onClick={async () => {
                    try {
                      const nextStatus = selectedComp.status === 'Active' ? 'Inactive' : 'Active';
                      const updated = await updateCompartmentInSupabase(selectedComp.id, {
                        status: nextStatus,
                      });
                      setCompartments((prev) =>
                        prev.map((c) => (c.id === updated.id ? updated : c))
                      );
                      setSelectedComp(updated);
                      addToast(`${updated.name} marked ${nextStatus}`, 'success');
                    } catch (err) {
                      addToast(err?.message || 'Failed to update status', 'error');
                    }
                  }}
                >
                  {selectedComp.status === 'Active' ? 'Mark Inactive' : 'Mark Active'}
                </Button>
                <Button
                  variant="primary"
                  icon={Edit}
                  onClick={() => {
                    setEditFormData({ ...selectedComp });
                    setCompErrors({});
                    setEditFromDetails(true);
                    setIsEditingComp(true);
                  }}
                >
                  Edit Compartment
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedComp && (() => {
          const stockCount = Number(selectedComp.stockCount ?? 0);
          const unitPrice = Number(selectedComp.price ?? 0);
          const totalValue = stockCount * unitPrice;
          const stockBadge =
            stockCount === 0
              ? { label: 'Out of Stock', cls: 'text-red-600 dark:text-red-400' }
              : stockCount <= 10
                ? { label: 'Low Stock', cls: 'text-amber-600 dark:text-amber-400' }
                : { label: 'In Stock', cls: 'text-emerald-700 dark:text-emerald-400' };

          return (
            <div className="space-y-4">
              {/* Top Hero Header Card */}
              <div className="rounded-2xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/80 dark:border-white/10 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#A4A77E]/15 border border-[#A4A77E]/30 text-[#5A633C] dark:text-[#C5CAB0] flex items-center justify-center shrink-0">
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {selectedComp.name}
                      </h4>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {selectedComp.category}
                        </span>
                      </div>
                    </div>
                  </div>
                  <StatusPill status={selectedComp.status} size="xs" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-white/5 text-[11px]">
                  <span className={`font-semibold ${stockBadge.cls}`}>
                    {stockBadge.label} · {stockCount} units available
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Updated {formatDateShort(selectedComp.updatedAt || selectedComp.createdAt)}
                  </span>
                </div>
              </div>

              {/* Inventory & Pricing */}
              <SectionCard title="Inventory & Pricing">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Warehouse Stock</span>
                    <span className={`font-bold mt-0.5 block tabular-nums ${stockBadge.cls}`}>
                      {stockCount} units
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Price / Unit</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                      ${unitPrice.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Total Stock Value</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                      ${totalValue.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Replacement Cycle</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {selectedComp.replacementCycle || '—'}
                    </span>
                  </div>
                </div>
              </SectionCard>

              {/* Technical Specifications */}
              <SectionCard title="Technical Specifications">
                <div className="space-y-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Category</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block truncate">
                      {selectedComp.category || '—'}
                    </span>
                  </div>
                  {selectedComp.specs && (
                    <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                      <span className="text-[10.5px] text-slate-400 block mb-0.5">Specs</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        {selectedComp.specs}
                      </span>
                    </div>
                  )}
                  {selectedComp.description && (
                    <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                      <span className="text-[10.5px] text-slate-400 block mb-0.5">Description</span>
                      <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {selectedComp.description}
                      </span>
                    </div>
                  )}
                </div>
              </SectionCard>
            </div>
          );
        })()}
      </SlideOverPanel>

      {/* SlideOver: Unified Add / Edit Compartment */}
      {(() => {
        const isEdit = Boolean(isEditingComp && editFormData);
        const compForm = isEdit ? editFormData : newCompData;
        const setCompForm = isEdit ? setEditFormData : setNewCompData;
        const closeCompSheet = () => {
          setIsAddModalOpen(false);
          setIsEditingComp(false);
          if (!editFromDetails) {
            setSelectedComp(null);
          }
          setEditFromDetails(false);
          setNewCompData({
            name: '',
            category: '',
            replacementCycle: '',
            health: 100,
            stockCount: '',
            price: '',
            description: '',
            specs: '',
            iconName: 'Box',
          });
          setCompErrors({});
        };
        const updateCompField = (field, value) => {
          setCompForm((p) => ({ ...p, [field]: value }));
          if (compErrors[field]) {
            setCompErrors((prev) => ({ ...prev, [field]: undefined }));
          }
        };
        return (
          <SlideOverPanel
            isOpen={isAddModalOpen || isEdit}
            onClose={closeCompSheet}
            title={isEdit ? `Edit ${editFormData?.name || 'Compartment'}` : 'New Compartment'}
            subtitle={
              isEdit
                ? `${editFormData?.category || ''} · Update compartment stock, price, and specs.`
                : 'Add a modular compartment, warehouse stock count, and specs.'
            }
            icon={isEdit ? Edit : Plus}
            footer={
              <div className="flex items-center justify-end gap-2.5 w-full">
                <Button variant="secondary" onClick={closeCompSheet} disabled={isSavingComp}>
                  Cancel
                </Button>
                <Button type="submit" form="compartment-form" variant="primary" disabled={isSavingComp}>
                  {isSavingComp ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Compartment'}
                </Button>
              </div>
            }
          >
            <form
              id="compartment-form"
              noValidate
              onSubmit={isEdit ? handleSaveCompEdit : handleCreateModule}
              className="space-y-4 text-xs"
            >
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
                <p className="font-sans text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Compartment Details
                </p>

                <InputField
                  label="Compartment Name"
                  placeholder="e.g. High-Static Blower Compartment"
                  maxLength={80}
                  value={compForm.name}
                  error={compErrors.name}
                  onChange={(e) => updateCompField('name', e.target.value)}
                  required
                />

                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <CustomSelect
                    className={`w-full ${compErrors.category ? 'border-red-500 focus:ring-red-500/20' : ''}`}
                    placeholder="Select category..."
                    value={compForm.category || ''}
                    onChange={(e, val) => updateCompField('category', val ?? e?.target?.value)}
                    options={[
                      { value: 'Mechanical Subsystem', label: 'Mechanical Subsystem' },
                      { value: 'Combustion & Thermal', label: 'Combustion & Thermal' },
                      { value: 'Thermal & Refrigerant', label: 'Thermal & Refrigerant' },
                      { value: 'Filtration & Airflow', label: 'Filtration & Airflow' },
                    ]}
                  />
                  {compErrors.category && (
                    <p className="mt-1 text-xs text-red-500">{compErrors.category}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <InputField
                    label="Stock Count"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="e.g. 20"
                    required
                    value={compForm.stockCount ?? ''}
                    error={compErrors.stockCount}
                    onChange={(e) => updateCompField('stockCount', e.target.value)}
                  />
                  <InputField
                    label="Price ($)"
                    type="number"
                    min="1"
                    step="any"
                    placeholder="e.g. 850"
                    required
                    value={compForm.price ?? ''}
                    error={compErrors.price}
                    onChange={(e) => updateCompField('price', e.target.value)}
                  />
                </div>

                {isEdit && (
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Catalog Status
                    </label>
                    <CustomSelect
                      className="w-full"
                      value={compForm.status || 'Active'}
                      onChange={(e, val) =>
                        setCompForm((p) => ({ ...p, status: val ?? e?.target?.value }))
                      }
                      options={[
                        { value: 'Active', label: 'Active' },
                        { value: 'Inactive', label: 'Inactive' },
                      ]}
                    />
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4">
                <p className="font-sans text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Identification &amp; Specs
                </p>

                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Replacement Cycle
                  </label>
                  <CustomSelect
                    className="w-full"
                    placeholder="Select replacement cycle..."
                    value={compForm.replacementCycle || ''}
                    onChange={(e, val) =>
                      setCompForm((p) => ({ ...p, replacementCycle: val ?? e?.target?.value }))
                    }
                    options={[
                      { value: '6-12 Months', label: '6-12 Months' },
                      { value: '1-2 Years', label: '1-2 Years' },
                      { value: '3-5 Years', label: '3-5 Years' },
                      { value: '5-7 Years', label: '5-7 Years' },
                      { value: '8-10 Years', label: '8-10 Years' },
                      { value: '10-12+ Years', label: '10-12+ Years' },
                      { value: 'As Needed / On Failure', label: 'As Needed / On Failure' },
                    ]}
                  />
                </div>

                <InputField
                  label="Technical Specs"
                  placeholder="e.g. 208/230V · 400–2000 CFM · <15 min swap"
                  maxLength={150}
                  value={compForm.specs || ''}
                  error={compErrors.specs}
                  onChange={(e) => updateCompField('specs', e.target.value)}
                />

                <InputField
                  label="Description"
                  multiline
                  rows={2}
                  maxLength={500}
                  placeholder="Short summary of what this compartment does..."
                  value={compForm.description || ''}
                  error={compErrors.description}
                  onChange={(e) => updateCompField('description', e.target.value)}
                />
              </div>
            </form>
          </SlideOverPanel>
        );
      })()}

      {/* SlideOver: View Assembly / Installed Unit Details */}
      <SlideOverPanel
        isOpen={Boolean(selectedUnit)}
        onClose={() => {
          setSelectedUnit(null);
          setIsEditingUnitRfids(false);
        }}
        title={
          selectedUnit?.assemblyStatus !== 'Installed'
            ? 'Assembly Details'
            : `Unit ${selectedUnit?.unitSerial || ''}`
        }
        subtitle={
          selectedUnit
            ? selectedUnit.assemblyStatus !== 'Installed'
              ? `${selectedUnit.unitSerial} · ${selectedUnit.tonnage} · ${selectedUnit.airflowConfig} · ${selectedUnit.region || 'Regional Hub'}`
              : `${selectedUnit.tonnage} · ${selectedUnit.airflowConfig} · ${selectedUnit.region || 'Regional Hub'}`
            : ''
        }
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
                    icon={countTaggedRfids(selectedUnit.bayRfids) === 0 ? Plus : Edit}
                    onClick={() => handleStartInlineUnitRfidEdit(selectedUnit)}
                  >
                    {countTaggedRfids(selectedUnit.bayRfids) === 0 ? 'Add RFIDs' : 'Edit RFIDs'}
                  </Button>
                  {selectedUnit.assemblyStatus === 'Tagged' && (
                    <Button
                      variant="primary"
                      icon={CheckCircle}
                      onClick={() => handleQuickUnitStageChange(selectedUnit, 'At Depot')}
                    >
                      Mark At Depot
                    </Button>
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
          const isAssemblyUnit = selectedUnit.assemblyStatus !== 'Installed';
          const unitMaintHistory = maintenanceRequests.filter((m) => m.unitId === selectedUnit.id);
          const lifecycleSteps = isAssemblyUnit
            ? ['Assembling', 'Tagged', 'At Depot']
            : ['Assembling', 'Tagged', 'At Depot', 'Installed'];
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

                {/* Unit Lifecycle Stepper */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-[#30363F]">
                  <div className={`grid ${isAssemblyUnit ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5`}>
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
                  {(!isAssemblyUnit ||
                    (selectedUnit.contractorName &&
                      selectedUnit.contractorName.toLowerCase() !== 'unassigned')) && (
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] shrink-0" />
                      <span>Installer: {selectedUnit.contractorName || 'Unassigned'}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Warranty & Service Schedule (Installed units only) */}
              {!isAssemblyUnit && (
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
              )}

              {/* 4-Bay RFID Registry */}
              <SectionCard
                title={`4-Bay RFID Registry (${countTaggedRfids(selectedUnit.bayRfids)}/4)`}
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
                                placeholder="Scan or enter RFID tag..."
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
                        <BadgePill
                          variant={
                            b.verified
                              ? 'emerald'
                              : b.rfidTag && b.rfidTag !== 'Pending'
                                ? 'slate'
                                : 'amber'
                          }
                        >
                          {b.verified
                            ? 'Verified'
                            : b.rfidTag && b.rfidTag !== 'Pending'
                              ? 'Tagged'
                              : 'Pending'}
                        </BadgePill>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>

              {/* Unit Maintenance & Bay Swap History (Installed units only) */}
              {!isAssemblyUnit && (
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
              )}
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
        title={selectedMaint ? `Service ${selectedMaint.requestCode}` : 'Maintenance'}
        subtitle={selectedMaint ? `${selectedMaint.unitSerial} · ${selectedMaint.requestType} · ${selectedMaint.bayType}` : ''}
        icon={Wrench}
        size="lg"
        footer={
          selectedMaint && (
            <div className="flex items-center justify-between gap-2 w-full flex-wrap">
              <Button variant="secondary" onClick={() => setSelectedMaint(null)}>
                Close
              </Button>
              {selectedMaint.status !== 'Completed' && selectedMaint.status !== 'Cancelled' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="danger" onClick={handleCancelMaintenanceRequest}>
                    Cancel Request
                  </Button>
                  <CustomSelect
                    variant="button"
                    size="sm"
                    searchable
                    searchPlaceholder="Search approved contractor..."
                    displayLabel={
                      selectedMaint.contractorName && selectedMaint.contractorName !== 'Unassigned'
                        ? 'Change Contractor'
                        : 'Assign Contractor'
                    }
                    value={selectedMaint.contractorId || ''}
                    align="right"
                    dropUp
                    minWidth={240}
                    onChange={(e, val) => handleAssignMaintContractor(val ?? e?.target?.value)}
                    options={approvedContractors.map((c) => ({
                      value: c.id,
                      label: c.contact_name || c.company_name,
                      sublabel: c.company_name
                        ? `${c.company_name}${c.region ? ` · ${c.region}` : ''}`
                        : c.region || '',
                    }))}
                  />
                </div>
              )}
            </div>
          )
        }
      >
        {selectedMaint && (() => {
          const maintStages = ['Requested', 'Scheduled', 'Completed'];
          const currentStepIdx = Math.max(0, maintStages.indexOf(selectedMaint.status));
          return (
            <div className="space-y-4">
              {/* Top Customer, Unit & Progress Header Card */}
              <div className="rounded-2xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/80 dark:border-white/10 p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={selectedMaint.customerName} size="md" />
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {selectedMaint.customerName}
                      </h4>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <BadgePill variant="slate" className="font-mono text-[10.5px]">
                          {selectedMaint.unitSerial}
                        </BadgePill>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {selectedMaint.requestType} · {selectedMaint.bayType}
                        </span>
                      </div>
                    </div>
                  </div>
                  <StatusPill status={selectedMaint.status} size="xs" />
                </div>

                {/* 3-Step Service Progress Bar */}
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {maintStages.map((stage, idx) => {
                    const reached = idx <= currentStepIdx && selectedMaint.status !== 'Cancelled';
                    const isCurrent = idx === currentStepIdx && selectedMaint.status !== 'Cancelled';
                    return (
                      <div key={stage} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            reached ? 'bg-[#A4A77E]' : 'bg-slate-200 dark:bg-white/10'
                          }`}
                        />
                        <span
                          className={`block text-[10px] truncate ${
                            isCurrent
                              ? 'font-bold text-slate-900 dark:text-white'
                              : reached
                                ? 'font-medium text-slate-600 dark:text-slate-300'
                                : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {stage}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-200/70 dark:border-white/5 text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{selectedMaint.installAddress || 'Address pending'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Tech: {selectedMaint.contractorName || 'Unassigned'}</span>
                  </span>
                </div>
              </div>

              {/* Request & Unit Details */}
              <SectionCard title="Request & Unit Summary">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Service Type</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {selectedMaint.requestType}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Target Compartment</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block truncate">
                      {selectedMaint.bayType}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                    <span className="text-[10.5px] text-slate-400 block">Customer Schedule</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block truncate">
                      {selectedMaint.scheduledDate
                        ? `${selectedMaint.scheduledDate}${selectedMaint.timeSlot ? ` · ${selectedMaint.timeSlot}` : ''}`
                        : 'Pending'}
                    </span>
                  </div>
                  {selectedMaint.oldRfidTag && (
                    <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                      <span className="text-[10.5px] text-slate-400 block">Current Bay RFID</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                        {selectedMaint.oldRfidTag}
                      </span>
                    </div>
                  )}
                  {selectedMaint.newRfidTag && (
                    <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                      <span className="text-[10.5px] text-slate-400 block">New Bay RFID</span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 block">
                        {selectedMaint.newRfidTag}
                      </span>
                    </div>
                  )}
                  {selectedMaint.deltaT != null && (
                    <div className="p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5">
                      <span className="text-[10.5px] text-slate-400 block">Post-Service ΔT</span>
                      <span
                        className={`font-mono font-semibold mt-0.5 block ${
                          selectedMaint.deltaT < 14 || selectedMaint.deltaT > 22
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {selectedMaint.deltaT}°F{' '}
                        {selectedMaint.deltaT < 14 || selectedMaint.deltaT > 22
                          ? '(Out of Range)'
                          : '(Optimal)'}
                      </span>
                    </div>
                  )}
                </div>
                {selectedMaint.issueNotes && (
                  <div className="mt-3 p-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#16191D] border border-slate-200/70 dark:border-white/5 text-xs">
                    <span className="text-[10.5px] text-slate-400 block mb-0.5">Customer Notes</span>
                    <span className="text-slate-700 dark:text-slate-200">
                      {selectedMaint.issueNotes}
                    </span>
                  </div>
                )}
              </SectionCard>
            </div>
          );
        })()}
      </SlideOverPanel>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCompartment}
        title="Delete Compartment Module"
        message={`Are you sure you want to remove "${deleteTarget?.name}" from the hardware registry?`}
        confirmText="Delete Module"
      />
    </div>
  );
};
