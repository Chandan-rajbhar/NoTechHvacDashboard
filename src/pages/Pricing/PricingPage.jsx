import React, { useState } from 'react';
import {
  Tags,
  Check,
  Plus,
  Edit2,
  Trash2,
  DollarSign,
  Maximize2,
  ShieldCheck,
  Layers,
  ArrowRight,
  Sun,
  Eye,
  RefreshCw,
  Box,
  Wind,
  Palette,
  CreditCard,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { StatusPill } from '../../components/common/StatusPill';
import { SwatchPicker } from '../../components/common/SwatchPicker';
import { MockService } from '../../data/mockService';
import { useApp } from '../../context/AppContext';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

export const PricingPage = () => {
  const { addToast } = useApp();
  const [activeTab, setActiveTab] = useState('tonnage');

  const [tonnageList, setTonnageList] = useState(() => MockService.getTonnageOptions());
  const configOptions = MockService.getConfigOptions();
  const [colors, setColors] = useState(() => MockService.getColors());

  // Slide-In Panel & Edit State for Pricing Tiers
  const [selectedTier, setSelectedTier] = useState(null);
  const [isEditingTier, setIsEditingTier] = useState(false);
  const [tierEditForm, setTierEditForm] = useState(null);

  // Add New Pricing Tier Modal
  const [isAddTierModalOpen, setIsAddTierModalOpen] = useState(false);
  const [newTierForm, setNewTierForm] = useState({
    tonnage: '3.5',
    basePrice: '6750',
    monthlyPrice: '281',
    coverage: '1,600 – 2,100 sq ft',
    idealFor: 'Custom Multi-Story Residence',
    isPopular: false,
    status: 'Active',
  });

  // Color Spectrum & Personalization State
  const [previewColor, setPreviewColor] = useState(colors[0]);
  const [activeZone, setActiveZone] = useState('exterior'); // 'exterior' | 1 | 2 | 3 | 4
  const [compartmentColors, setCompartmentColors] = useState({});
  const [selectedTexture, setSelectedTexture] = useState('Smooth');
  const [selectedFinish, setSelectedFinish] = useState('Matte');
  const [isLightModeSimulation, setIsLightModeSimulation] = useState(false);
  const [isAddColorModalOpen, setIsAddColorModalOpen] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#4D5656');

  // Compartment Pricing State
  const [compartments, setCompartments] = useState(() => MockService.getCompartments());
  const [editingComp, setEditingComp] = useState(null);
  const [compEditPrice, setCompEditPrice] = useState('');

  // Table Columns for Tonnage Pricing
  const tonnageColumns = [
    {
      key: 'label',
      label: 'Tonnage Model',
      sortable: true,
      width: '18%',
      render: (val, row) => (
        <div className="flex items-center gap-2 truncate">
          <span className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
            {val}
          </span>
          {row.isPopular && (
            <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-[#A4A77E] text-[#121417] font-bold">
              POPULAR
            </span>
          )}
        </div>
      )
    },
    {
      key: 'basePrice',
      label: 'Base System Price',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
          ${Number(val).toLocaleString()}.00
        </span>
      )
    },
    {
      key: 'monthlyPrice',
      label: '0% APR Financing',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="font-mono text-xs font-semibold text-[#555D50] dark:text-[#A4A77E] tabular-nums">
          ${val} / mo <span className="text-[10px] text-slate-500 font-normal">(24 Mo)</span>
        </span>
      )
    },
    {
      key: 'coverage',
      label: 'Home Coverage',
      sortable: true,
      width: '16%',
      render: (val) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate block">
          {val}
        </span>
      )
    },
    {
      key: 'idealFor',
      label: 'Application',
      width: '20%',
      hideBelowXl: true,
      render: (val) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate block">
          {val}
        </span>
      )
    },
    {
      key: 'status',
      label: 'Status',
      width: '10%',
      render: (val, row) => (
        <StatusPill status={row.status || 'Active'} size="xs" />
      )
    }
  ];

  const handleOpenTierEdit = (tier) => {
    setSelectedTier(tier);
    setTierEditForm({
      label: tier.label,
      basePrice: tier.basePrice,
      monthlyPrice: tier.monthlyPrice,
      coverage: tier.coverage,
      idealFor: tier.idealFor,
      isPopular: !!tier.isPopular,
      status: tier.status || 'Active',
    });
    setIsEditingTier(true);
  };

  const handleSaveTierEdit = (e) => {
    e.preventDefault();
    if (!selectedTier || !tierEditForm) return;

    MockService.updateTonnageOption(selectedTier.id, tierEditForm);
    const updated = MockService.getTonnageOptions();
    setTonnageList(updated);
    setSelectedTier(prev => ({ ...prev, ...tierEditForm }));
    setIsEditingTier(false);
    addToast(`Pricing for ${selectedTier.label} updated to $${Number(tierEditForm.basePrice).toLocaleString()}!`, 'success');
  };

  const handleDeleteTier = (id) => {
    if (!window.confirm(`Are you sure you want to remove pricing tier ${id}?`)) return;

    MockService.deleteTonnageOption(id);
    const updated = MockService.getTonnageOptions();
    setTonnageList(updated);
    if (selectedTier?.id === id) {
      setSelectedTier(null);
      setIsEditingTier(false);
    }
    addToast(`Pricing tier removed from catalog`, 'info');
  };

  const handleAddTierSubmit = (e) => {
    e.preventDefault();
    const created = MockService.createTonnageOption({
      tonnage: newTierForm.tonnage,
      label: `${newTierForm.tonnage} Ton`,
      basePrice: Number(newTierForm.basePrice),
      monthlyPrice: Number(newTierForm.monthlyPrice),
      coverage: newTierForm.coverage,
      idealFor: newTierForm.idealFor,
      isPopular: newTierForm.isPopular,
      status: newTierForm.status,
    });

    setTonnageList(MockService.getTonnageOptions());
    setIsAddTierModalOpen(false);
    setNewTierForm({
      tonnage: '3.5',
      basePrice: '6750',
      monthlyPrice: '281',
      coverage: '1,600 – 2,100 sq ft',
      idealFor: 'Custom Multi-Story Residence',
      isPopular: false,
      status: 'Active',
    });
    addToast(`New pricing tier ${created.label} added to matrix!`, 'success');
  };

  const handleAddColor = (e) => {
    e.preventDefault();
    if (!newColorName.trim()) return;

    const newEntry = {
      id: newColorName.toLowerCase().replace(/\s+/g, '-'),
      name: newColorName.trim(),
      hex: newColorHex,
      text: '#FFFFFF',
      code: `RAL-${Math.floor(1000 + Math.random() * 8000)}`,
    };

    const updated = [...colors, newEntry];
    setColors(updated);
    MockService.saveColors(updated);
    setIsAddColorModalOpen(false);
    setNewColorName('');
    addToast(`Added ${newEntry.name} (${newEntry.hex}) to COLOR_SPECTRUM!`, 'success');
  };

  const handleDeleteColor = (id) => {
    const updated = colors.filter(c => c.id !== id);
    setColors(updated);
    MockService.saveColors(updated);
    if (previewColor.id === id && updated.length > 0) {
      setPreviewColor(updated[0]);
    }
    addToast(`Color preset removed from spectrum`, 'info');
  };

  const handleSaveCompPrice = (id) => {
    const newPrice = Number(compEditPrice);
    if (!newPrice) return;

    MockService.updateCompartment(id, { price: newPrice });
    setCompartments(MockService.getCompartments());
    setEditingComp(null);
    addToast(`Compartment price updated to $${newPrice}`, 'success');
  };

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        icon={Tags}
        title="Pricing & Options"
        subtitle="Manage system pricing matrices, financing terms, and airflow configurations."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsAddTierModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold clean-pill-active transition-all shadow-water"
            >
              <span>Add Pricing Tier</span>
            </button>
            <button
              onClick={() => {
                setTonnageList(MockService.getTonnageOptions());
                addToast('Pricing matrices refreshed', 'info');
              }}
              className="p-2.5 rounded-xl water-pill text-slate-600 dark:text-slate-300"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        }
      />

      {/* Premium Segmented Tabs Navigation */}
      <div className="p-1.5 bg-slate-200/70 dark:bg-[#181B1F] border border-slate-300/60 dark:border-white/10 rounded-2xl inline-flex items-center gap-1.5 overflow-x-auto scrollbar-none max-w-full shadow-inner backdrop-blur-md">
        {[
          {
            id: 'tonnage',
            title: 'Tonnage & Base Pricing',
            badge: `${tonnageList.length} Tiers`,
            icon: Layers,
          },
          {
            id: 'config',
            title: 'Airflow Configurations',
            badge: `${configOptions?.length || 3} Modes`,
            icon: Wind,
          },
          {
            id: 'colors',
            title: 'Color Spectrum',
            badge: `${colors.length} Colors`,
            icon: Palette,
          },
          {
            id: 'financing',
            title: 'Compartment Pricing & Financing',
            badge: 'Terms & Quotas',
            icon: CreditCard,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`group relative flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs tracking-tight whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'bg-white dark:bg-[#252A30] text-slate-900 dark:text-white font-semibold shadow-sm border border-slate-200/80 dark:border-white/10'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/5 font-medium'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 transition-colors ${
                  isActive
                    ? 'text-slate-900 dark:text-[#A4A77E]'
                    : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                }`}
              />
              <span className="font-sans">{tab.title}</span>
              {tab.badge && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full transition-all ${
                    isActive
                      ? 'bg-slate-100 text-slate-800 dark:bg-white/15 dark:text-slate-200 border border-slate-200/80 dark:border-white/10'
                      : 'bg-slate-300/50 text-slate-600 dark:bg-white/5 dark:text-slate-400 group-hover:bg-slate-300/70 dark:group-hover:bg-white/10'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Tonnage & Pricing Data Table Form */}
      {activeTab === 'tonnage' && (
        <div className="space-y-4 w-full">
          <DataTable
            columns={tonnageColumns}
            data={tonnageList}
            onRowClick={(row) => {
              setSelectedTier(row);
              setIsEditingTier(false);
            }}
            searchPlaceholder="Search tonnage model, coverage, ideal building type..."
            pageSize={10}
            rowActions={(row) => [
              {
                label: 'View Details',
                icon: Eye,
                onClick: () => {
                  setSelectedTier(row);
                  setIsEditingTier(false);
                },
              },
              {
                label: 'Edit Pricing',
                icon: Edit2,
                onClick: () => handleOpenTierEdit(row),
              },
              { divider: true },
              {
                label: 'Delete Tier',
                icon: Trash2,
                variant: 'danger',
                onClick: () => handleDeleteTier(row.id),
                confirmMessage: `Are you sure you want to delete ${row.label}?`,
              },
            ]}
          />
        </div>
      )}

      {/* Slide-In Details & Edit Drawer for Tonnage Pricing */}
      <SlideOverPanel
        isOpen={!!selectedTier}
        onClose={() => {
          setSelectedTier(null);
          setIsEditingTier(false);
        }}
        title={selectedTier ? `${selectedTier.label} HVAC System` : ''}
        subtitle={selectedTier ? `Catalog Tier · Base Price: $${Number(selectedTier.basePrice).toLocaleString()}` : ''}
        idChip={selectedTier ? `TON-${selectedTier.id}` : ''}
        icon={Tags}
        footer={
          <div className="flex items-center justify-between w-full flex-wrap gap-2">
            {!isEditingTier ? (
              <>
                <button
                  type="button"
                  onClick={() => handleDeleteTier(selectedTier.id)}
                  className="text-xs font-mono text-red-600 dark:text-red-400 hover:underline font-semibold"
                >
                  Delete Tier
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenTierEdit(selectedTier)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold clean-pill-active transition-all"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Pricing & Terms</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="text-xs font-mono text-amber-600 font-semibold">Editing Pricing Tier</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingTier(false)}
                    className="px-4 py-2 rounded-xl water-pill text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTierEdit}
                    className="px-5 py-2 rounded-xl bg-[#A4A77E] text-[#121417] text-xs font-bold font-mono shadow-sm hover:brightness-105"
                  >
                    Save Changes
                  </button>
                </div>
              </>
            )}
          </div>
        }
      >
        {selectedTier && !isEditingTier && (
          <div className="space-y-6">
            {/* Key Pricing Figures */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl water-card">
                <span className="text-[10px] font-mono uppercase text-[#6D6E71]">Base System Price</span>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums font-mono">
                  ${Number(selectedTier.basePrice).toLocaleString()}.00
                </div>
                <span className="text-[10.5px] text-emerald-600 font-semibold block mt-0.5">Includes full chassis assembly</span>
              </div>
              <div className="p-4 rounded-xl water-card">
                <span className="text-[10px] font-mono uppercase text-[#6D6E71]">0% APR Financing</span>
                <div className="text-2xl font-extrabold text-[#555D50] dark:text-[#A4A77E] mt-1 tabular-nums font-mono">
                  ${selectedTier.monthlyPrice} / mo
                </div>
                <span className="text-[10.5px] text-slate-500 block mt-0.5">24 monthly installments</span>
              </div>
            </div>

            {/* Coverage & Architectural Spec */}
            <div className="p-4.5 rounded-2xl water-card space-y-3">
              <span className="text-xs font-mono uppercase text-[#6D6E71] font-bold block">
                Engineering Sizing & Application
              </span>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[10.5px] font-mono text-[#6D6E71]">Floor Coverage</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedTier.coverage}</div>
                </div>
                <div>
                  <span className="text-[10.5px] font-mono text-[#6D6E71]">Recommended Building</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedTier.idealFor}</div>
                </div>
              </div>
            </div>

            {/* Compartment Cost Breakdown */}
            <div className="p-4.5 rounded-2xl water-card space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-[#6D6E71] font-bold">
                  Modular Component Share (4 Modules)
                </span>
                <span className="text-[10.5px] font-mono text-[#A4A77E] font-bold">Factory Calibrated</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">1. Blower Compartment</span>
                  <span className="font-mono font-bold">$1,250</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">2. Heating Compartment</span>
                  <span className="font-mono font-bold">$1,400</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">3. Evaporator Coil Compartment</span>
                  <span className="font-mono font-bold">$1,650</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">4. Filtration Compartment</span>
                  <span className="font-mono font-bold">$650</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Tier Form Mode */}
        {selectedTier && isEditingTier && tierEditForm && (
          <form onSubmit={handleSaveTierEdit} className="space-y-4 text-xs">
            <div className="p-4 rounded-xl water-card space-y-3">
              <h4 className="font-mono font-bold uppercase text-[#6D6E71] text-[11px]">Pricing Figures</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Base System Price ($)
                  </label>
                  <input
                    type="number"
                    required
                    value={tierEditForm.basePrice}
                    onChange={(e) => {
                      const base = Number(e.target.value);
                      setTierEditForm(prev => ({
                        ...prev,
                        basePrice: e.target.value,
                        monthlyPrice: Math.round(base / 24)
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    0% APR Monthly ($/mo)
                  </label>
                  <input
                    type="number"
                    required
                    value={tierEditForm.monthlyPrice}
                    onChange={(e) => setTierEditForm(prev => ({ ...prev, monthlyPrice: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl water-card space-y-3">
              <h4 className="font-mono font-bold uppercase text-[#6D6E71] text-[11px]">Specifications</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Model Label
                </label>
                <input
                  type="text"
                  required
                  value={tierEditForm.label}
                  onChange={(e) => setTierEditForm(prev => ({ ...prev, label: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Floor Coverage Range (sq ft)
                </label>
                <input
                  type="text"
                  required
                  value={tierEditForm.coverage}
                  onChange={(e) => setTierEditForm(prev => ({ ...prev, coverage: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Recommended Application / Ideal For
                </label>
                <input
                  type="text"
                  required
                  value={tierEditForm.idealFor}
                  onChange={(e) => setTierEditForm(prev => ({ ...prev, idealFor: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isPopularCheck"
                  checked={tierEditForm.isPopular}
                  onChange={(e) => setTierEditForm(prev => ({ ...prev, isPopular: e.target.checked }))}
                  className="w-4 h-4 rounded text-[#A4A77E] focus:ring-[#A4A77E]"
                />
                <label htmlFor="isPopularCheck" className="font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  Highlight as Popular Tier (Badge)
                </label>
              </div>
            </div>
          </form>
        )}
      </SlideOverPanel>

      {/* Add New Pricing Tier SlideOverPanel */}
      <SlideOverPanel
        isOpen={isAddTierModalOpen}
        onClose={() => setIsAddTierModalOpen(false)}
        title="Add New Pricing Tier"
        subtitle="Expand the No-Tech HVAC catalog with a new residential tonnage capacity."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAddTierModalOpen(false)}
              className="px-4 py-2 rounded-xl water-pill font-semibold text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-tier-form"
              className="px-5 py-2 rounded-xl clean-pill-active font-semibold shadow-sm"
            >
              Create Pricing Tier
            </button>
          </>
        }
      >
        <form id="add-tier-form" onSubmit={handleAddTierSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tonnage (e.g. 3.5)
              </label>
              <input
                type="number"
                step="0.5"
                required
                value={newTierForm.tonnage}
                onChange={(e) => setNewTierForm(prev => ({ ...prev, tonnage: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Base Price ($)
              </label>
              <input
                type="number"
                required
                value={newTierForm.basePrice}
                onChange={(e) => {
                  const base = Number(e.target.value);
                  setNewTierForm(prev => ({
                    ...prev,
                    basePrice: e.target.value,
                    monthlyPrice: Math.round(base / 24)
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Coverage Range (sq ft)
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 1,600 – 2,100 sq ft"
              value={newTierForm.coverage}
              onChange={(e) => setNewTierForm(prev => ({ ...prev, coverage: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Recommended For
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Multi-level Townhomes, Open Floorplans"
              value={newTierForm.idealFor}
              onChange={(e) => setNewTierForm(prev => ({ ...prev, idealFor: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
            />
          </div>
        </form>
      </SlideOverPanel>

      {/* TAB 2: Airflow Configurations */}
      {activeTab === 'config' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
          {configOptions.map((cfg) => (
            <div
              key={cfg.id}
              className="water-card water-shine rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl water-pill flex items-center justify-center text-[#555D50] dark:text-[#A4A77E] mb-4">
                  <Layers className="w-5 h-5" />
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {cfg.label}
                </h3>
                <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-1.5 leading-relaxed">
                  {cfg.desc}
                </p>

                <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-100/90 dark:border-white/5 text-xs font-mono">
                  <div>
                    <span className="text-[10px] text-[#6D6E71] uppercase block">Clearance Requirement</span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium">{cfg.clearance}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#6D6E71] uppercase block">Line Sizing Standard</span>
                    <span className="text-[#73784F] dark:text-[#A4A77E] font-bold">{cfg.refrigerantSpec}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#6D6E71] uppercase block">Assembly Lead-Time</span>
                    <span className="text-slate-700 dark:text-slate-300">{cfg.leadTime}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100/90 dark:border-white/5 flex items-center justify-between text-xs font-mono">
                <span className="text-emerald-600 font-bold">Standard Offering</span>
                <span className="text-[#6D6E71]">0% Surcharge</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Color Spectrum & Personalization */}
      {activeTab === 'colors' && (() => {
        const TEXTURE_OPTIONS = [
          { id: 'Smooth', label: 'Smooth', bgImage: 'none' },
          {
            id: 'Brushed Metal',
            label: 'Brushed Metal',
            bgImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
          },
          {
            id: 'Powder Coat',
            label: 'Powder Coat',
            bgImage: 'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)',
          },
          {
            id: 'Ribbed',
            label: 'Architectural Ribbed',
            bgImage: 'repeating-linear-gradient(180deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 2px, transparent 2px, transparent 8px)',
          },
        ];

        const FINISH_OPTIONS = [
          { id: 'Matte', label: 'Matte', overlay: 'bg-black/10' },
          { id: 'Satin', label: 'Satin', overlay: 'bg-gradient-to-tr from-black/20 via-transparent to-white/15' },
          { id: 'Semi-Gloss', label: 'Semi-Gloss', overlay: 'bg-gradient-to-br from-white/30 via-transparent to-black/25' },
          { id: 'Anodized', label: 'Anodized', overlay: 'bg-gradient-to-r from-white/20 via-black/10 to-white/20' },
        ];

        const COMPARTMENT_ZONES = [
          { id: 1, label: 'Blower' },
          { id: 2, label: 'Heating' },
          { id: 3, label: 'Evap Coil' },
          { id: 4, label: 'Filtration' },
        ];

        const activeTextureObj = TEXTURE_OPTIONS.find((t) => t.id === selectedTexture) || TEXTURE_OPTIONS[0];
        const activeFinishObj = FINISH_OPTIONS.find((f) => f.id === selectedFinish) || FINISH_OPTIONS[0];

        const applyColorSelection = (colorObj) => {
          if (activeZone === 'exterior') {
            setPreviewColor(colorObj);
          } else {
            setCompartmentColors((prev) => ({
              ...prev,
              [activeZone]: colorObj,
            }));
          }
        };

        const activeZoneColor = activeZone === 'exterior'
          ? previewColor
          : (compartmentColors[activeZone] || previewColor);

        return (
          <div className="space-y-6 w-full">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full items-start">
              {/* Left: Sticky Interactive System Visualizer (7 cols — stays visible while customizing) */}
              <div className="xl:col-span-7 xl:sticky xl:top-6 water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
                        Live System Personalization Preview
                      </h3>
                      <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                        {selectedTexture} Texture · {selectedFinish} Finish · Live updates
                      </p>
                    </div>

                    <button
                      onClick={() => setIsLightModeSimulation(!isLightModeSimulation)}
                      className="p-2 rounded-xl water-pill text-xs font-mono flex items-center gap-1.5"
                      title="Toggle daylight/ambient lighting"
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>{isLightModeSimulation ? 'Daylight 5000K' : 'Warm Ambient'}</span>
                    </button>
                  </div>

                  {/* Simulated HVAC Unit Chassis */}
                  <div
                    className={`w-full min-h-[296px] rounded-2xl p-6 flex flex-col justify-between border shadow-inner transition-all duration-300 ${isLightModeSimulation ? 'bg-[#EAEFF4]' : 'bg-[#1A1E24]'
                      }`}
                    style={{
                      boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.2)'
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-widest uppercase text-slate-400">
                        NO-TECH MODULAR CHASSIS 2.0-5.0 TON
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-black/40 text-white font-bold">
                        {activeZoneColor.code || activeZoneColor.hex}
                      </span>
                    </div>

                    {/* Modular Cabinet Face with exterior + compartment-specific colors, texture & finish */}
                    <div className="my-4 mx-auto w-full max-w-md rounded-xl overflow-hidden border-2 border-slate-700/50 shadow-2xl">
                      <div
                        className="rounded-lg p-4 flex flex-col justify-between gap-4 transition-colors duration-300 relative overflow-hidden"
                        style={{
                          backgroundColor: previewColor.hex,
                          backgroundImage: activeTextureObj.bgImage,
                          backgroundSize: selectedTexture === 'Powder Coat' ? '6px 6px' : undefined,
                        }}
                      >
                        <div className={`absolute inset-0 pointer-events-none transition-all duration-300 ${activeFinishObj.overlay}`} />

                        <div className="flex items-center justify-between relative z-10">
                          <span
                            className="font-mono text-[11px] font-extrabold tracking-wider"
                            style={{ color: previewColor.text || '#FFFFFF' }}
                          >
                            NO-TECH HVAC
                          </span>
                          <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-black/45 text-white">
                            {previewColor.name} · {selectedTexture} · {selectedFinish}
                          </span>
                        </div>

                        {/* 4 Live Compartment Panels */}
                        <div className="grid grid-cols-4 gap-2 relative z-10">
                          {COMPARTMENT_ZONES.map((zone) => {
                            const zoneColor = compartmentColors[zone.id] || previewColor;
                            const isZoneActive = activeZone === zone.id;
                            return (
                              <button
                                key={zone.id}
                                type="button"
                                onClick={() => setActiveZone(zone.id)}
                                style={{
                                  backgroundColor: zoneColor.hex,
                                  backgroundImage: activeTextureObj.bgImage,
                                  backgroundSize: selectedTexture === 'Powder Coat' ? '6px 6px' : undefined,
                                }}
                                className={`rounded-lg p-2 text-center border transition-all relative overflow-hidden ${isZoneActive
                                  ? 'border-white ring-2 ring-white/60 scale-[1.03]'
                                  : 'border-white/25 hover:border-white/60'
                                  }`}
                                title={`Click to customize ${zone.label} color`}
                              >
                                <div className={`absolute inset-0 pointer-events-none ${activeFinishObj.overlay}`} />
                                <div className="relative z-10 bg-black/35 rounded py-1.5 px-1">
                                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 mx-auto mb-1 animate-pulse" />
                                  <span className="font-mono text-[8.5px] font-bold text-white block truncate">
                                    C{zone.id}
                                  </span>
                                  <span className="font-sans text-[8px] text-white/85 block truncate">
                                    {zone.label}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 flex-wrap gap-2">
                      <span>
                        Editing: <strong className="text-white uppercase">{activeZone === 'exterior' ? 'Exterior Housing' : `C${activeZone} ${COMPARTMENT_ZONES.find(z => z.id === activeZone)?.label}`}</strong>
                      </span>
                      <span>
                        Color: <strong className="text-white">{activeZoneColor.name}</strong> ({activeZoneColor.hex})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Target Zone Selector + Color Wheel + Swatch Grid */}
                <div className="mt-5 pt-4 border-t border-slate-100/90 dark:border-white/5 space-y-4">
                  {/* Target Zone Pills */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setActiveZone('exterior')}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold transition-all ${activeZone === 'exterior'
                          ? 'clean-pill-active shadow-sm'
                          : 'water-pill text-slate-600 dark:text-slate-300'
                          }`}
                      >
                        Exterior
                      </button>
                      {COMPARTMENT_ZONES.map((zone) => (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => setActiveZone(zone.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold transition-all flex items-center gap-1.5 ${activeZone === zone.id
                            ? 'clean-pill-active shadow-sm'
                            : 'water-pill text-slate-600 dark:text-slate-300'
                            }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: (compartmentColors[zone.id] || previewColor).hex }}
                          />
                          <span>{zone.label}</span>
                        </button>
                      ))}
                    </div>

                    {Object.keys(compartmentColors).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCompartmentColors({})}
                        className="text-[11px] font-mono text-[#73784F] dark:text-[#A4A77E] hover:underline font-semibold"
                      >
                        Match All to Exterior
                      </button>
                    )}
                  </div>

                  {/* Color Wheel + Swatch Grid */}
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl water-pill cursor-pointer text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
                        <input
                          type="color"
                          value={activeZoneColor.hex}
                          onChange={(e) =>
                            applyColorSelection({
                              id: `wheel-${activeZone}`,
                              name: 'Custom Color',
                              hex: e.target.value.toUpperCase(),
                              code: 'CUSTOM',
                              text: '#FFFFFF',
                            })
                          }
                          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                          title="Open color wheel"
                        />
                        <span>Color Wheel</span>
                      </label>
                      <span className="text-[11px] font-mono text-[#6D6E71]">or choose preset:</span>
                    </div>
                    <span className="text-xs font-mono text-[#A4A77E]">{colors.length} Color Presets</span>
                  </div>

                  <SwatchPicker
                    colors={colors}
                    selectedColor={activeZoneColor.hex}
                    onSelectColor={(c) => applyColorSelection(c)}
                    size="lg"
                  />
                </div>
              </div>

              {/* Right: Texture, Finish & Color Spectrum Controls (5 cols) */}
              <div className="xl:col-span-5 space-y-5">
                {/* Texture & Finish Options Card */}
                <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
                    Texture &amp; Finish Options
                  </h3>

                  <div>
                    <span className="block text-[10.5px] font-mono uppercase font-bold text-[#6D6E71] mb-2">
                      Surface Texture
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {TEXTURE_OPTIONS.map((tex) => (
                        <button
                          key={tex.id}
                          type="button"
                          onClick={() => setSelectedTexture(tex.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all ${selectedTexture === tex.id
                            ? 'border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E251E] text-slate-900 dark:text-white shadow-xs'
                            : 'border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/5'
                            }`}
                        >
                          {tex.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[10.5px] font-mono uppercase font-bold text-[#6D6E71] mb-2">
                      Surface Finish
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {FINISH_OPTIONS.map((fin) => (
                        <button
                          key={fin.id}
                          type="button"
                          onClick={() => setSelectedFinish(fin.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all ${selectedFinish === fin.id
                            ? 'border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E251E] text-slate-900 dark:text-white shadow-xs'
                            : 'border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/5'
                            }`}
                        >
                          {fin.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Color Table Card */}
                <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
                        Prescribed Color Spectrum
                      </h3>
                      <button
                        onClick={() => setIsAddColorModalOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#73784F] dark:text-[#A4A77E] hover:underline"
                      >
                        <span>Add Custom Color</span>
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {colors.map((c) => (
                        <div
                          key={c.id}
                          onMouseEnter={() => applyColorSelection(c)}
                          onClick={() => applyColorSelection(c)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${activeZoneColor.hex === c.hex
                            ? 'border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E251E]'
                            : 'border-slate-100 dark:border-white/5 hover:bg-white/80 dark:hover:bg-[#22262C]'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="w-6 h-6 rounded-lg border border-black/15 dark:border-white/20 flex-shrink-0 shadow-2xs"
                              style={{ backgroundColor: c.hex }}
                            />
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                {c.name}
                              </div>
                              <div className="font-mono text-[10px] text-[#6D6E71] dark:text-[#8D8E92]">
                                {c.hex} • {c.code || 'Standard'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {c.isDefault ? (
                              <span className="font-mono text-[9px] px-2 py-0.5 rounded-full water-pill text-slate-800 dark:text-slate-200 font-bold uppercase">
                                Default
                              </span>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteColor(c.id);
                                }}
                                className="p-1 text-slate-400 hover:text-red-500 rounded"
                                title="Remove Color"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100/90 dark:border-white/5 text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
                    Dark Gray (#373A3C) is the factory default front panel color for No-Tech HVAC chassis.
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 4: Compartment Pricing & Financing */}
      {activeTab === 'financing' && (
        <div className="space-y-6 w-full">
          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 w-full shadow-water">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-slate-900 dark:text-white">
                  Modular Compartment Replacement Pricing Table
                </h3>
                <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                  Individual modular replacement costs with hot-swap zero refrigerant loss guarantee.
                </p>
              </div>
              <span className="font-mono text-xs text-[#A4A77E] font-bold">4 Replaceable Modules</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#383E47] bg-[#F4F6F2]/80 dark:bg-[#1E2227]/80 text-[#6D6E71] dark:text-[#8D8E92] font-mono text-[11px] uppercase tracking-wider">
                    <th className="px-5 py-3.5 font-bold whitespace-nowrap">Compartment Module</th>
                    <th className="px-5 py-3.5 font-bold whitespace-nowrap">Category</th>
                    <th className="px-5 py-3.5 font-bold whitespace-nowrap">Replacement Cycle</th>
                    <th className="px-5 py-3.5 font-bold whitespace-nowrap">List Price</th>
                    <th className="px-5 py-3.5 font-bold whitespace-nowrap text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100/80 dark:divide-[#2B3037]">
                  {compartments.map((comp) => {
                    const isEditing = editingComp === comp.id;

                    return (
                      <tr key={comp.id} className="hover:bg-[#A4A77E]/8 transition-colors">
                        <td className="px-5 py-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {comp.name}
                        </td>
                        <td className="px-5 py-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {comp.category}
                        </td>
                        <td className="px-5 py-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {comp.replacementCycle}
                        </td>
                        <td className="px-5 py-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {!isEditing ? (
                            <span className="text-sm font-extrabold">${comp.price}.00</span>
                          ) : (
                            <div className="flex items-center gap-1">
                              <span>$</span>
                              <input
                                type="number"
                                value={compEditPrice}
                                onChange={(e) => setCompEditPrice(e.target.value)}
                                className="w-24 px-2 py-1 rounded-lg border border-[#A4A77E] bg-white dark:bg-[#22262C] text-xs font-mono"
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {!isEditing ? (
                            <button
                              onClick={() => {
                                setEditingComp(comp.id);
                                setCompEditPrice(comp.price);
                              }}
                              className="px-3 py-1 rounded-lg water-pill text-xs font-semibold text-[#555D50] dark:text-[#BFC399] hover:bg-[#A4A77E]/10"
                            >
                              Update Price
                            </button>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setEditingComp(null)}
                                className="px-2.5 py-1 rounded-lg water-pill text-xs"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleSaveCompPrice(comp.id)}
                                className="px-3 py-1 rounded-lg bg-[#A4A77E] text-[#121417] text-xs font-bold font-mono"
                              >
                                Save
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="pt-3 mt-2 border-t border-slate-200/70 dark:border-white/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#6D6E71] dark:text-[#8D8E92]">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 text-[11.5px] sm:text-xs text-slate-600 dark:text-slate-300 shadow-2xs font-sans backdrop-blur-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#A4A77E] flex-shrink-0 animate-pulse-subtle" />
                <span className="text-slate-400 dark:text-slate-400 font-normal">Showing</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums font-mono">1</span>
                <span className="text-slate-400 dark:text-slate-400 font-normal">to</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums font-mono">{compartments.length}</span>
                <span className="text-slate-400 dark:text-slate-400 font-normal">of</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums font-mono">{compartments.length}</span>
                <span className="text-slate-500 dark:text-slate-400 font-medium">modules</span>
              </div>

              <div className="w-full sm:w-auto flex items-center justify-center sm:justify-end overflow-x-auto py-0.5">
                <Pagination className="mx-0 w-auto justify-center sm:justify-end">
                  <PaginationContent className="gap-1 flex-nowrap items-center">
                    <PaginationItem>
                      <PaginationPrevious disabled={true} />
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationLink isActive={true}>1</PaginationLink>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext disabled={true} />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            </div>
          </div>

          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 bg-[#F8FAF6] dark:bg-[#1E241E] w-full">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider mb-2">
              0% APR Structured Financing Options
            </h3>
            <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
              Transparent financing plans for complete modular HVAC systems with no early payoff penalties.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
              <div className="p-4 rounded-xl water-card">
                <div className="font-bold text-slate-900 dark:text-white text-sm">24-Month Plan</div>
                <div className="text-lg font-extrabold text-[#73784F] dark:text-[#A4A77E] mt-1 tabular-nums">$270 / mo</div>
                <div className="text-[11px] text-slate-500 mt-0.5">0.00% APR ($6,500 total)</div>
              </div>
              <div className="p-4 rounded-xl water-card">
                <div className="font-bold text-slate-900 dark:text-white text-sm">48-Month Plan</div>
                <div className="text-lg font-extrabold text-[#73784F] dark:text-[#A4A77E] mt-1 tabular-nums">$149 / mo</div>
                <div className="text-[11px] text-slate-500 mt-0.5">4.99% APR ($7,152 total)</div>
              </div>
              <div className="p-4 rounded-xl water-card">
                <div className="font-bold text-slate-900 dark:text-white text-sm">Modular Swap Plan</div>
                <div className="text-lg font-extrabold text-[#73784F] dark:text-[#A4A77E] mt-1 tabular-nums">$45 / mo</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Subscription compartment refresh</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Color Modal */}
      {isAddColorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-white/20 shadow-2xl animate-scale-up">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono mb-2">
              Add Spectrum Color
            </h3>
            <form onSubmit={handleAddColor} className="space-y-4 text-xs">
              <div>
                <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Color Display Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tactical Bronze"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-mono font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Hex Color Code
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0"
                  />
                  <input
                    type="text"
                    required
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddColorModalOpen(false)}
                  className="px-4 py-2 rounded-xl water-pill font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl clean-pill-active font-semibold shadow-sm"
                >
                  Save to Spectrum
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
