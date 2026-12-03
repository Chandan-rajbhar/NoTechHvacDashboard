import React, { useState } from 'react';
import {
  Box,
  Wind,
  Snowflake,
  Flame,
  Cpu,
  Edit,
  CheckCircle,
  Tag,
  AlertCircle,
  History,
  ShieldCheck,
  ExternalLink,
  Plus,
  Trash2,
  Check,
  Eye,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { DataTable } from '../../components/common/DataTable';
import { CustomSelect } from '../../components/common/CustomSelect';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { InputField } from '../../components/common/InputField';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { MockService } from '../../data/mockService';
import { useApp } from '../../context/AppContext';

export const UnitsPage = () => {
  const { addToast } = useApp();
  const [compartments, setCompartments] = useState(() => MockService.getCompartments());
  const [selectedComp, setSelectedComp] = useState(null);

  // Edit State
  const [isEditingComp, setIsEditingComp] = useState(false);
  const [editFormData, setEditFormData] = useState(null);

  // Add Module Modal State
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

  // Edit RFID Modal State
  const [editRfidModalOpen, setEditRfidModalOpen] = useState(false);
  const [newRfidTag, setNewRfidTag] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [activeFilters, setActiveFilters] = useState({
    category: 'all',
    status: 'all',
  });

  const handleFilterChange = (key, value) => {
    setActiveFilters((prev) => ({ ...prev, [key]: value }));
  };

  const filterOptions = [
    {
      key: 'category',
      label: 'All Categories',
      options: [
        { label: 'Mechanical Subsystem', value: 'Mechanical Subsystem' },
        { label: 'Thermal & Refrigerant', value: 'Thermal & Refrigerant' },
        { label: 'Combustion & Thermal', value: 'Combustion & Thermal' },
        { label: 'Electrical & Smart Control', value: 'Electrical & Smart Control' },
        { label: 'Filtration & Airflow', value: 'Filtration & Airflow' },
      ],
    },
    {
      key: 'status',
      label: 'All Statuses',
      options: [
        { label: 'Active', value: 'Active' },
        { label: 'In Stock', value: 'In Stock' },
        { label: 'Low Stock', value: 'Low Stock' },
      ],
    },
  ];

  // Icon mapping
  const getIcon = (iconName) => {
    switch (iconName) {
      case 'Wind': return Wind;
      case 'Snowflake': return Snowflake;
      case 'Flame': return Flame;
      case 'Cpu': return Cpu;
      default: return Box;
    }
  };

  const columns = [
    {
      key: 'shortName',
      label: 'Compartment Module',
      sortable: true,
      width: '22%',
      render: (val, row) => {
        const Icon = getIcon(row.iconName);
        return (
          <div className="flex items-center gap-3 truncate">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border water-pill"
              style={{
                color: row.colorAccent || '#A4A77E'
              }}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-white text-xs truncate">
                {val}
              </div>
              <div className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] truncate">
                Compartment {row.id}
              </div>
            </div>
          </div>
        );
      }
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '16%',
      render: (val) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 truncate block font-medium">
          {val}
        </span>
      )
    },
    {
      key: 'rfidTag',
      label: 'RFID Tag Registry',
      sortable: true,
      isMono: true,
      width: '18%',
      render: (val) => (
        <div className="flex items-center gap-1.5 truncate">
          <Tag className="w-3.5 h-3.5 text-[#73784F] dark:text-[#A4A77E] flex-shrink-0" />
          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
            {val}
          </span>
        </div>
      )
    },
    {
      key: 'replacementCycle',
      label: 'Replacement Cycle',
      sortable: true,
      width: '14%',
      hideBelowXl: true,
      render: (val) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 truncate block">
          {val}
        </span>
      )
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
          <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            {val}%
          </span>
        </div>
      )
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '10%',
      isStatus: true,
    }
  ];

  const handleUpdateRfidSubmit = (e) => {
    e.preventDefault();
    if (!newRfidTag.trim() || !selectedComp) return;

    MockService.updateCompartment(selectedComp.id, {
      rfidTag: newRfidTag.trim(),
    });

    const updated = MockService.getCompartments();
    setCompartments(updated);
    setSelectedComp(prev => ({ ...prev, rfidTag: newRfidTag.trim() }));
    setEditRfidModalOpen(false);
    setNewRfidTag('');
    addToast(`RFID tag for Compartment ${selectedComp.id} updated to ${newRfidTag.trim()}`, 'success');
  };

  const handleSaveCompEdit = (e) => {
    e.preventDefault();
    if (!editFormData || !selectedComp) return;

    MockService.updateCompartment(selectedComp.id, editFormData);
    const updated = MockService.getCompartments();
    setCompartments(updated);
    setSelectedComp(editFormData);
    setIsEditingComp(false);
    addToast(`Specifications for ${editFormData.shortName} updated successfully`, 'success');
  };

  const confirmDeleteCompartment = () => {
    if (!deleteTarget) return;
    const updated = MockService.deleteCompartment(deleteTarget.id);
    setCompartments(updated);
    if (selectedComp?.id === deleteTarget.id) {
      setSelectedComp(null);
      setIsEditingComp(false);
    }
    addToast(`${deleteTarget.shortName} removed from hardware registry`, 'info');
    setDeleteTarget(null);
  };

  const handleCreateModule = (e) => {
    e.preventDefault();
    if (!newCompData.name.trim()) return;

    const rfidFinal = newCompData.rfidTag.trim() || `RFID-NT-${Math.floor(1000 + Math.random() * 9000)}-MOD`;
    const created = MockService.createCompartment({
      ...newCompData,
      rfidTag: rfidFinal,
      shortName: newCompData.shortName.trim() || newCompData.name.trim()
    });

    setCompartments(MockService.getCompartments());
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
    addToast(`New module "${created.shortName}" registered with RFID ${rfidFinal}`, 'success');
  };

  const IconComp = selectedComp ? getIcon(selectedComp.iconName) : Box;

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={Box}
        title="Units & Compartments"
        subtitle="Modular slide-out hardware registries, RFID tracking, and component replacement cycles."
        actions={
          <Button
            size="md"
            icon={Plus}
            onClick={() => setIsAddModalOpen(true)}
          >
            Register Module
          </Button>
        }
      />

      {/* Compartments Data Table */}
      <DataTable
        compact
        columns={columns}
        data={compartments}
        onRowClick={(row) => {
          setSelectedComp(row);
          setIsEditingComp(false);
        }}
        searchPlaceholder="Search compartment, RFID tag..."
        searchMaxWidthClass="md:max-w-xs"
        alignFiltersLeft
        filters={filterOptions}
        activeFilters={activeFilters}
        onFilterChange={handleFilterChange}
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
          { divider: true },
          {
            label: 'Delete Module',
            icon: Trash2,
            variant: 'danger',
            onClick: () => setDeleteTarget(row),
          },
        ]}
      />

      {/* Slide-In Details Panel */}
      <SlideOverPanel
        isOpen={!!selectedComp}
        onClose={() => {
          setSelectedComp(null);
          setIsEditingComp(false);
        }}
        title={selectedComp ? selectedComp.shortName : ''}
        subtitle={selectedComp ? `Compartment #${selectedComp.id} · ${selectedComp.category}` : ''}
        idChip={selectedComp?.rfidTag}
        icon={IconComp}
        footer={
          <div className="flex items-center justify-between w-full">
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => setDeleteTarget(selectedComp)}
            >
              Delete Module
            </Button>
            <div className="flex items-center gap-2">
              {!isEditingComp ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Tag}
                    onClick={() => {
                      setNewRfidTag(selectedComp?.rfidTag || '');
                      setEditRfidModalOpen(true);
                    }}
                  >
                    Quick RFID
                  </Button>
                  <Button
                    size="sm"
                    icon={Edit}
                    onClick={() => {
                      setIsEditingComp(true);
                      setEditFormData({ ...selectedComp });
                    }}
                  >
                    Edit Specs
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsEditingComp(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    icon={Check}
                    onClick={handleSaveCompEdit}
                  >
                    Save Changes
                  </Button>
                </>
              )}
            </div>
          </div>
        }
      >
        {selectedComp && (
          <div className="space-y-6">
            {isEditingComp && editFormData ? (
              <form onSubmit={handleSaveCompEdit} className="space-y-4 text-xs">
                <div className="p-4 rounded-xl border border-[#A4A77E]/40 bg-[#A4A77E]/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold uppercase text-slate-900 dark:text-white">
                      Edit Module Specifications
                    </span>
                    <span className="font-mono text-[10px] text-[#6D6E71]">No-Tech HVAC Compliance Team</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <InputField
                      label="Module Name"
                      type="text"
                      size="sm"
                      value={editFormData.shortName}
                      onChange={(e) => setEditFormData({ ...editFormData, shortName: e.target.value })}
                    />
                    <InputField
                      label="RFID Tag"
                      type="text"
                      size="sm"
                      className="font-mono"
                      value={editFormData.rfidTag}
                      onChange={(e) => setEditFormData({ ...editFormData, rfidTag: e.target.value })}
                    />
                    <InputField
                      label="Replacement Cycle"
                      type="text"
                      size="sm"
                      value={editFormData.replacementCycle}
                      onChange={(e) => setEditFormData({ ...editFormData, replacementCycle: e.target.value })}
                    />
                    <InputField
                      label="Warehouse Stock Units"
                      type="number"
                      size="sm"
                      className="font-mono"
                      value={editFormData.stockCount}
                      onChange={(e) => setEditFormData({ ...editFormData, stockCount: Number(e.target.value) })}
                    />
                    <InputField
                      label="Component Health %"
                      type="number"
                      min="0"
                      max="100"
                      size="sm"
                      className="font-mono"
                      value={editFormData.health}
                      onChange={(e) => setEditFormData({ ...editFormData, health: Number(e.target.value) })}
                    />
                    <InputField
                      label="List Price ($)"
                      type="number"
                      size="sm"
                      className="font-mono"
                      value={editFormData.price}
                      onChange={(e) => setEditFormData({ ...editFormData, price: Number(e.target.value) })}
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[10.5px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Engineering Description
                    </label>
                    <textarea
                      rows={2}
                      value={editFormData.description}
                      onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-slate-900 dark:text-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[10.5px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Hardware Specifications
                    </label>
                    <textarea
                      rows={2}
                      value={editFormData.specs}
                      onChange={(e) => setEditFormData({ ...editFormData, specs: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                </div>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl water-card">
                    <div className="text-[10px] font-mono uppercase text-[#6D6E71]">Health Rating</div>
                    <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                      {selectedComp.health}%
                    </div>
                    <span className="text-[10.5px] text-[#6D6E71]">Zero Defect</span>
                  </div>
                  <div className="p-3.5 rounded-xl water-card">
                    <div className="text-[10px] font-mono uppercase text-[#6D6E71]">Warehouse Stock</div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                      {selectedComp.stockCount}
                    </div>
                    <span className="text-[10.5px] text-slate-500 font-mono">Sacramento Hub</span>
                  </div>
                  <div className="p-3.5 rounded-xl water-card">
                    <div className="text-[10px] font-mono uppercase text-[#6D6E71]">Module Cost</div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                      ${selectedComp.price}
                    </div>
                    <span className="text-[10.5px] text-[#6D6E71]">Modular Unit</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl water-card space-y-2">
                  <span className="text-xs font-mono uppercase text-[#6D6E71] font-bold">
                    Engineering Description
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedComp.description}
                  </p>
                  <div className="pt-2 border-t border-slate-100 dark:border-white/5">
                    <span className="text-[11px] font-mono font-bold text-slate-900 dark:text-white block mb-0.5">
                      Hardware Specifications:
                    </span>
                    <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                      {selectedComp.specs}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl water-card flex flex-col justify-between space-y-2">
                  <span className="text-xs font-mono uppercase text-[#465B43] dark:text-[#BFC399] font-bold">
                    Maintenance Cycle & Conductor Protocol
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200">
                    <span className="font-bold">Cycle:</span> {selectedComp.replacementCycle}
                  </p>
                  <p className="text-[11px] text-[#6D6E71] dark:text-[#8D8E92] leading-relaxed">
                    Requires visual and resistance check of male and female conductor terminal blocks on both module and chassis before reactivation.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" />
                      <span>Module Swap & Diagnostic Log</span>
                    </h4>
                    <span className="text-[10px] font-mono text-[#6D6E71]">No-Tech Compliance Audited</span>
                  </div>

                  <div className="space-y-2">
                    {(selectedComp.swapHistory || []).map((hist, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl water-card text-xs"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] mb-1">
                          <span className="font-bold text-slate-900 dark:text-white">{hist.batch}</span>
                          <span className="text-[#6D6E71]">{hist.date}</span>
                        </div>
                        <div className="text-slate-700 dark:text-slate-300">
                          {hist.note}
                        </div>
                        <div className="text-[10px] text-[#73784F] dark:text-[#A4A77E] font-mono mt-1">
                          Technician: {hist.tech}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </SlideOverPanel>

      {/* Register New Module / RFID SlideOverPanel */}
      <SlideOverPanel
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Register Modular Subsystem / RFID Tag"
        subtitle="Add a new modular component into the No-Tech zero-refrigerant-loss hardware catalog."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setIsAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="register-module-form"
            >
              Register Component
            </Button>
          </>
        }
      >
        <form id="register-module-form" onSubmit={handleCreateModule} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Full Module Name"
              required
              type="text"
              size="sm"
              placeholder="e.g. MERV-13 HEPA Filtration Cartridge"
              value={newCompData.name}
              onChange={(e) => setNewCompData({ ...newCompData, name: e.target.value })}
            />
            <InputField
              label="Short Tag / Code"
              type="text"
              size="sm"
              placeholder="e.g. Filtration Compartment"
              value={newCompData.shortName}
              onChange={(e) => setNewCompData({ ...newCompData, shortName: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Category Subsystem
              </label>
              <CustomSelect
                value={newCompData.category}
                onChange={(e) => setNewCompData({ ...newCompData, category: e.target.value })}
                className="w-full"
                size="sm"
              >
                <option value="Mechanical Subsystem">Mechanical Subsystem</option>
                <option value="Thermal & Refrigerant">Thermal & Refrigerant</option>
                <option value="Combustion & Thermal">Combustion & Thermal</option>
                <option value="Electrical & Smart Control">Electrical & Smart Control</option>
                <option value="Filtration & Airflow">Filtration & Airflow</option>
              </CustomSelect>
            </div>
            <InputField
              label="RFID Tracking Identifier"
              type="text"
              size="sm"
              className="font-mono"
              placeholder="Auto-generated if blank (RFID-NT-...)"
              value={newCompData.rfidTag}
              onChange={(e) => setNewCompData({ ...newCompData, rfidTag: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <InputField
              label="Cycle (Years)"
              type="text"
              size="sm"
              value={newCompData.replacementCycle}
              onChange={(e) => setNewCompData({ ...newCompData, replacementCycle: e.target.value })}
            />
            <InputField
              label="Stock Units"
              type="number"
              size="sm"
              className="font-mono"
              value={newCompData.stockCount}
              onChange={(e) => setNewCompData({ ...newCompData, stockCount: e.target.value })}
            />
            <InputField
              label="Price ($)"
              type="number"
              size="sm"
              className="font-mono"
              value={newCompData.price}
              onChange={(e) => setNewCompData({ ...newCompData, price: e.target.value })}
            />
          </div>

          <div>
            <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
              Engineering Description
            </label>
            <textarea
              rows={2}
              placeholder="Describe module role, quick-disconnect valves, and chassis interface..."
              value={newCompData.description}
              onChange={(e) => setNewCompData({ ...newCompData, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/90 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
              Hardware Specifications
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Conductor terminal bus interface; auto-isolation sealing."
              value={newCompData.specs}
              onChange={(e) => setNewCompData({ ...newCompData, specs: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/90 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>
        </form>
      </SlideOverPanel>

      {/* Edit RFID Modal */}
      {editRfidModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-white/20 shadow-2xl animate-scale-up">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono mb-2">
              Update Compartment RFID
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
              Assign or update the unique RFID tracking chip for Compartment {selectedComp?.id}.
            </p>

            <form onSubmit={handleUpdateRfidSubmit} className="space-y-4 text-xs">
              <InputField
                label="RFID Tag Identifier"
                required
                type="text"
                size="sm"
                className="font-mono"
                value={newRfidTag}
                onChange={(e) => setNewRfidTag(e.target.value)}
                placeholder="RFID-NT-XXXX-XXX"
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setEditRfidModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  Save Tag
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Module Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCompartment}
        title="Delete Module"
        message={`Are you sure you want to remove "${deleteTarget?.shortName || 'this module'}" from the hardware registry?`}
        confirmLabel="Delete Module"
        variant="danger"
      />
    </div>
  );
};
