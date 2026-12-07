import React, { useState, useRef, useEffect } from 'react';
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
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { SlideOverPanel } from '../../components/common/SlideOverPanel';
import { StatusPill } from '../../components/common/StatusPill';
import { SwatchPicker } from '../../components/common/SwatchPicker';
import { MockService } from '../../data/mockService';
import { PRICING_KEYS, fetchAllPricingOptions, upsertPricingOption } from '../../lib/pricingSupabase';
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
  const tabsScrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateTabScrollState = () => {
    const el = tabsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    updateTabScrollState();
    window.addEventListener('resize', updateTabScrollState);
    return () => window.removeEventListener('resize', updateTabScrollState);
  }, []);

  const tabsScrollAnimRef = useRef(null);

  const scrollTabsBy = (offset) => {
    const el = tabsScrollRef.current;
    if (!el) return;
    if (tabsScrollAnimRef.current) {
      cancelAnimationFrame(tabsScrollAnimRef.current);
    }
    const start = el.scrollLeft;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const target = Math.max(0, Math.min(maxScroll, start + offset));
    const distance = target - start;
    if (Math.abs(distance) < 1) return;

    const duration = 280;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.scrollLeft = start + distance * eased;
      updateTabScrollState();
      if (progress < 1) {
        tabsScrollAnimRef.current = requestAnimationFrame(step);
      } else {
        tabsScrollAnimRef.current = null;
      }
    };

    tabsScrollAnimRef.current = requestAnimationFrame(step);
  };

  const [tonnageList, setTonnageList] = useState(() => MockService.getTonnageOptions());
  const [configOptions, setConfigOptions] = useState(() => MockService.getConfigOptions());
  const [editingConfigId, setEditingConfigId] = useState(null);
  const [configEditForm, setConfigEditForm] = useState(null);
  const [colors, setColors] = useState(() => MockService.getColors());
  const [surfaceFinishes, setSurfaceFinishes] = useState(() => MockService.getSurfaceFinishes());
  const [panelTextures, setPanelTextures] = useState(() => MockService.getPanelTextures());
  const [newFinishLabel, setNewFinishLabel] = useState('');
  const [newTextureLabel, setNewTextureLabel] = useState('');
  const [infoSources, setInfoSources] = useState(() => MockService.getInformationSources());
  const [installEnvs, setInstallEnvs] = useState(() => MockService.getInstallationEnvironments());
  const [newInfoSource, setNewInfoSource] = useState('');
  const [newInstallEnv, setNewInstallEnv] = useState('');
  const [compatibilityQuestions, setCompatibilityQuestions] = useState(() => MockService.getCompatibilityQuestions());
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [questionEditForm, setQuestionEditForm] = useState(null);
  const [isAddQuestionOpen, setIsAddQuestionOpen] = useState(false);
  const [newQuestionForm, setNewQuestionForm] = useState({
    stepLabel: '',
    question: '',
    optionsText: '',
    optional: false,
    active: true,
  });

  // Slide-In Panel & Edit State for Pricing Tiers
  const [selectedTier, setSelectedTier] = useState(null);
  const [isEditingTier, setIsEditingTier] = useState(false);
  const [tierEditForm, setTierEditForm] = useState(null);

  // Add New Pricing Tier Modal
  const [isAddTierModalOpen, setIsAddTierModalOpen] = useState(false);
  const [newTierForm, setNewTierForm] = useState({
    tonnage: '',
    basePrice: '',
    monthlyPrice: '',
    coverage: '',
    idealFor: '',
    isPopular: false,
    status: 'Active',
  });

  // Color Spectrum & Personalization State
  const [previewColor, setPreviewColor] = useState(colors[0]);
  const [activeZone, setActiveZone] = useState('exterior'); // 'exterior' | 'compartments' | 1 | 2 | 3 | 4
  const [compartmentColors, setCompartmentColors] = useState({});
  const [selectedTexture, setSelectedTexture] = useState('Smooth');
  const [selectedFinish, setSelectedFinish] = useState('Matte Powder-Coat');
  const [isLightModeSimulation, setIsLightModeSimulation] = useState(false);
  const [isAddColorModalOpen, setIsAddColorModalOpen] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#616E71');
  const [newColorPalette, setNewColorPalette] = useState('Tactical');

  // Compartment Pricing State
  const [compartments, setCompartments] = useState(() => MockService.getCompartments());
  const [editingComp, setEditingComp] = useState(null);
  const [compEditPrice, setCompEditPrice] = useState('');

  const syncKey = async (key, data) => {
    const res = await upsertPricingOption(key, data);
    if (!res.ok && res.error) {
      addToast(`Supabase sync: ${res.error}`, 'info');
    }
  };

  const loadFromSupabase = async (showToast = false) => {
    const remote = await fetchAllPricingOptions();
    if (!remote) return;

    const pairs = [
      [PRICING_KEYS.TONNAGE, tonnageList, (v) => { setTonnageList(v); MockService.saveTonnageOptions(v); }],
      [PRICING_KEYS.CONFIG, configOptions, (v) => { setConfigOptions(v); MockService.saveConfigOptions(v); }],
      [PRICING_KEYS.COLORS, colors, (v) => { setColors(v); MockService.saveColors(v); }],
      [PRICING_KEYS.FINISHES, surfaceFinishes, (v) => { setSurfaceFinishes(v); MockService.saveSurfaceFinishes(v); }],
      [PRICING_KEYS.TEXTURES, panelTextures, (v) => { setPanelTextures(v); MockService.savePanelTextures(v); }],
      [PRICING_KEYS.COMPATIBILITY, compatibilityQuestions, (v) => { setCompatibilityQuestions(v); MockService.saveCompatibilityQuestions(v); }],
      [PRICING_KEYS.INFO_SOURCES, infoSources, (v) => { setInfoSources(v); MockService.saveInformationSources(v); }],
      [PRICING_KEYS.INSTALL_ENVS, installEnvs, (v) => { setInstallEnvs(v); MockService.saveInstallationEnvironments(v); }],
      [PRICING_KEYS.SWAPPABLE_MODULES, compartments, (v) => { setCompartments(v); }],
    ];

    for (const [key, localVal, applyFn] of pairs) {
      if (Array.isArray(remote[key]) && remote[key].length > 0) {
        applyFn(remote[key]);
      } else if (Array.isArray(localVal) && localVal.length > 0) {
        await upsertPricingOption(key, localVal);
      }
    }

    if (showToast) {
      addToast('Synced Pricing & Options with Supabase', 'success');
    }
  };

  useEffect(() => {
    loadFromSupabase(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Table Columns for Tonnage Pricing
  const tonnageColumns = [
    {
      key: 'label',
      label: 'Tonnage Model',
      sortable: true,
      width: '18%',
      render: (val) => (
        <div className="flex items-center gap-2 truncate">
          <span className="font-sans text-sm font-extrabold text-slate-900 dark:text-white">
            {val}
          </span>
        </div>
      )
    },
    {
      key: 'basePrice',
      label: 'Base System Price',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="font-sans text-xs font-bold tabular-nums text-slate-900 dark:text-white">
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
        <span className="font-sans text-xs font-semibold text-[#555D50] dark:text-[#A4A77E] tabular-nums">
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
    syncKey(PRICING_KEYS.TONNAGE, updated);
    setSelectedTier(prev => ({ ...prev, ...tierEditForm }));
    setIsEditingTier(false);
    addToast(`Pricing for ${selectedTier.label} updated to $${Number(tierEditForm.basePrice).toLocaleString()}!`, 'success');
  };

  const handleDeleteTier = (id) => {
    if (!window.confirm(`Are you sure you want to remove pricing tier ${id}?`)) return;

    MockService.deleteTonnageOption(id);
    const updated = MockService.getTonnageOptions();
    setTonnageList(updated);
    syncKey(PRICING_KEYS.TONNAGE, updated);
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

    const updated = MockService.getTonnageOptions();
    setTonnageList(updated);
    syncKey(PRICING_KEYS.TONNAGE, updated);
    setIsAddTierModalOpen(false);
    setNewTierForm({
      tonnage: '',
      basePrice: '',
      monthlyPrice: '',
      coverage: '',
      idealFor: '',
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
      hex: newColorHex.toUpperCase(),
      text: '#FFFFFF',
      code: `RAL-${Math.floor(1000 + Math.random() * 8000)}`,
      palette: newColorPalette,
    };

    const updated = [...colors, newEntry];
    setColors(updated);
    MockService.saveColors(updated);
    syncKey(PRICING_KEYS.COLORS, updated);
    setIsAddColorModalOpen(false);
    setNewColorName('');
    setNewColorPalette('Tactical');
    addToast(`Added ${newEntry.name} (${newEntry.hex}) to ${newColorPalette} palette!`, 'success');
  };

  const handleDeleteColor = (id) => {
    const updated = colors.filter(c => c.id !== id);
    setColors(updated);
    MockService.saveColors(updated);
    syncKey(PRICING_KEYS.COLORS, updated);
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
            {activeTab === 'tonnage' && (
              <button
                onClick={() => setIsAddTierModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold clean-pill-active transition-all shadow-water"
              >
                <span>Add Pricing Tier</span>
              </button>
            )}
            <button
              onClick={() => {
                setTonnageList(MockService.getTonnageOptions());
                loadFromSupabase(true);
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
      <div className="relative p-1.5 bg-slate-200/70 dark:bg-[#181B1F] border border-slate-300/60 dark:border-white/10 rounded-2xl inline-flex items-center gap-1 max-w-full shadow-inner backdrop-blur-md">
        {(canScrollLeft || canScrollRight) && (
          <button
            type="button"
            disabled={!canScrollLeft}
            onClick={() => scrollTabsBy(-240)}
            className={`flex-shrink-0 p-2 rounded-xl bg-white/90 dark:bg-[#252A30] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 shadow-xs transition-all ${
              canScrollLeft
                ? 'hover:bg-white dark:hover:bg-[#2E343B] opacity-100 cursor-pointer'
                : 'opacity-35 cursor-default'
            }`}
            title="Scroll left"
            aria-label="Scroll tabs left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <div
          ref={tabsScrollRef}
          onScroll={updateTabScrollState}
          className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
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
              id: 'compatibility',
              title: 'Check Compatibility',
              badge: `${compatibilityQuestions.length} Questions`,
              icon: ShieldCheck,
            },
            {
              id: 'selection',
              title: 'Selection Options',
              badge: 'Website Lists',
              icon: Box,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`group relative flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs tracking-tight whitespace-nowrap transition-all duration-200 flex-shrink-0 ${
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

        {(canScrollLeft || canScrollRight) && (
          <button
            type="button"
            disabled={!canScrollRight}
            onClick={() => scrollTabsBy(240)}
            className={`flex-shrink-0 p-2 rounded-xl bg-white/90 dark:bg-[#252A30] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 shadow-xs transition-all ${
              canScrollRight
                ? 'hover:bg-white dark:hover:bg-[#2E343B] opacity-100 cursor-pointer'
                : 'opacity-35 cursor-default'
            }`}
            title="Scroll right"
            aria-label="Scroll tabs right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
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
                  className="text-xs font-sans text-red-600 dark:text-red-400 hover:underline font-semibold"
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
                <span className="text-xs font-sans text-amber-600 font-semibold">Editing Pricing Tier</span>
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
                    className="px-5 py-2 rounded-xl bg-[#A4A77E] text-[#121417] text-xs font-bold font-sans shadow-sm hover:brightness-105"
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
                <span className="text-[10px] font-sans uppercase text-[#6D6E71]">Base System Price</span>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums font-sans">
                  ${Number(selectedTier.basePrice).toLocaleString()}.00
                </div>
                <span className="text-[10.5px] text-emerald-600 font-semibold block mt-0.5">Includes full chassis assembly</span>
              </div>
              <div className="p-4 rounded-xl water-card">
                <span className="text-[10px] font-sans uppercase text-[#6D6E71]">0% APR Financing</span>
                <div className="text-2xl font-extrabold text-[#555D50] dark:text-[#A4A77E] mt-1 tabular-nums font-sans">
                  ${selectedTier.monthlyPrice} / mo
                </div>
                <span className="text-[10.5px] text-slate-500 block mt-0.5">24 monthly installments</span>
              </div>
            </div>

            {/* Coverage & Architectural Spec */}
            <div className="p-4.5 rounded-2xl water-card space-y-3">
              <span className="text-xs font-sans uppercase text-[#6D6E71] font-bold block">
                Engineering Sizing & Application
              </span>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[10.5px] font-sans text-[#6D6E71]">Floor Coverage</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedTier.coverage}</div>
                </div>
                <div>
                  <span className="text-[10.5px] font-sans text-[#6D6E71]">Recommended Building</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedTier.idealFor}</div>
                </div>
              </div>
            </div>

            {/* Compartment Cost Breakdown */}
            <div className="p-4.5 rounded-2xl water-card space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-sans uppercase text-[#6D6E71] font-bold">
                  Modular Component Share (4 Modules)
                </span>
                <span className="text-[10.5px] font-sans text-[#A4A77E] font-bold">Factory Calibrated</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">1. Blower Compartment</span>
                  <span className="font-sans font-bold">$1,250</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">2. Heating Compartment</span>
                  <span className="font-sans font-bold">$1,400</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">3. Evaporator Coil Compartment</span>
                  <span className="font-sans font-bold">$1,650</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#22262C]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">4. Filtration Compartment</span>
                  <span className="font-sans font-bold">$650</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Tier Form Mode */}
        {selectedTier && isEditingTier && tierEditForm && (
          <form onSubmit={handleSaveTierEdit} className="space-y-4 text-xs">
            <div className="p-4 rounded-xl water-card space-y-3">
              <h4 className="font-sans font-bold uppercase text-[#6D6E71] text-[11px]">Pricing Figures</h4>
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-sans text-slate-900 dark:text-white"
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-sans text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl water-card space-y-3">
              <h4 className="font-sans font-bold uppercase text-[#6D6E71] text-[11px]">Specifications</h4>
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
                placeholder="e.g. 3.5"
                value={newTierForm.tonnage}
                onChange={(e) => setNewTierForm(prev => ({ ...prev, tonnage: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-sans text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Base Price ($)
              </label>
              <input
                type="number"
                required
                placeholder="e.g. 6750"
                value={newTierForm.basePrice}
                onChange={(e) => {
                  const base = Number(e.target.value);
                  setNewTierForm(prev => ({
                    ...prev,
                    basePrice: e.target.value,
                    monthlyPrice: Math.round(base / 24)
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-sans text-slate-900 dark:text-white"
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
          {configOptions.map((cfg) => {
            const isEditingCfg = editingConfigId === cfg.id;
            const isActiveCfg = cfg.active !== false;
            const surchargeVal = Number(cfg.surcharge || 0);

            return (
              <div
                key={cfg.id}
                className={`water-card water-shine rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between ${!isActiveCfg ? 'opacity-65' : ''}`}
              >
                {isEditingCfg && configEditForm ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-sans font-bold uppercase text-[11px] text-[#73784F] dark:text-[#A4A77E]">
                        Edit Configuration
                      </span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-sans text-[11px]">
                        <input
                          type="checkbox"
                          checked={configEditForm.active}
                          onChange={(e) => setConfigEditForm((p) => ({ ...p, active: e.target.checked }))}
                          className="rounded accent-[#73784F]"
                        />
                        <span>Active</span>
                      </label>
                    </div>
                    <div>
                      <label className="block font-sans text-[10px] uppercase text-[#6D6E71] mb-1">Display Label</label>
                      <input
                        type="text"
                        value={configEditForm.label}
                        onChange={(e) => setConfigEditForm((p) => ({ ...p, label: e.target.value }))}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-sans text-[10px] uppercase text-[#6D6E71] mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={configEditForm.desc}
                        onChange={(e) => setConfigEditForm((p) => ({ ...p, desc: e.target.value }))}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-sans text-[10px] uppercase text-[#6D6E71] mb-1">Lead-Time</label>
                        <input
                          type="text"
                          value={configEditForm.leadTime}
                          onChange={(e) => setConfigEditForm((p) => ({ ...p, leadTime: e.target.value }))}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-sans text-[10px] uppercase text-[#6D6E71] mb-1">Surcharge (%)</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={configEditForm.surcharge}
                          onChange={(e) => setConfigEditForm((p) => ({ ...p, surcharge: e.target.value }))}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white font-sans"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConfigId(null);
                          setConfigEditForm(null);
                        }}
                        className="px-3 py-1.5 rounded-lg water-pill font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = configOptions.map((item) =>
                            item.id === cfg.id
                              ? {
                                ...item,
                                label: configEditForm.label.trim() || item.label,
                                desc: configEditForm.desc.trim() || item.desc,
                                leadTime: configEditForm.leadTime.trim() || item.leadTime,
                                surcharge: Number(configEditForm.surcharge) || 0,
                                active: configEditForm.active,
                              }
                              : item
                          );
                          setConfigOptions(updated);
                          MockService.saveConfigOptions(updated);
                          syncKey(PRICING_KEYS.CONFIG, updated);
                          setEditingConfigId(null);
                          setConfigEditForm(null);
                          addToast(`${cfg.label} configuration updated`, 'success');
                        }}
                        className="px-3.5 py-1.5 rounded-lg clean-pill-active font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="w-10 h-10 rounded-xl water-pill flex items-center justify-center text-[#555D50] dark:text-[#A4A77E]">
                          <Layers className="w-5 h-5" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingConfigId(cfg.id);
                            setConfigEditForm({
                              label: cfg.label,
                              desc: cfg.desc,
                              leadTime: cfg.leadTime,
                              surcharge: cfg.surcharge || 0,
                              active: cfg.active !== false,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg water-pill text-[11px] font-sans font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {cfg.label}
                      </h3>
                      <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-1.5 leading-relaxed">
                        {cfg.desc}
                      </p>

                      <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-100/90 dark:border-white/5 text-xs font-sans">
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

                    <div className="mt-5 pt-3 border-t border-slate-100/90 dark:border-white/5 flex items-center justify-between text-xs font-sans">
                      <span className={isActiveCfg ? 'text-emerald-600 font-bold' : 'text-slate-400 font-bold'}>
                        {isActiveCfg ? 'Standard Offering' : 'Hidden on Website'}
                      </span>
                      <span className="text-[#6D6E71]">{surchargeVal}% Surcharge</span>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: Color Spectrum & Personalization */}
      {activeTab === 'colors' && (() => {
        const TEXTURE_OPTIONS = panelTextures;
        const FINISH_OPTIONS = surfaceFinishes;

        const COMPARTMENT_ZONES = [
          { id: 1, label: 'Blower' },
          { id: 2, label: 'Heating' },
          { id: 3, label: 'Evaporator coil' },
          { id: 4, label: 'Filtration' },
        ];

        const tacticalColors = colors.filter((c) => (c.palette || 'Tactical') === 'Tactical');
        const architecturalColors = colors.filter((c) => c.palette === 'Architectural');

        const activeTextureObj = TEXTURE_OPTIONS.find((t) => t.id === selectedTexture) || TEXTURE_OPTIONS[0];
        const activeFinishObj = FINISH_OPTIONS.find((f) => f.id === selectedFinish) || FINISH_OPTIONS[0];

        const applyColorSelection = (colorObj) => {
          if (activeZone === 'exterior') {
            setPreviewColor(colorObj);
          } else if (activeZone === 'compartments') {
            setCompartmentColors({
              1: colorObj,
              2: colorObj,
              3: colorObj,
              4: colorObj,
            });
          } else {
            setCompartmentColors((prev) => ({
              ...prev,
              [activeZone]: colorObj,
            }));
          }
        };

        const activeZoneColor = activeZone === 'exterior'
          ? previewColor
          : activeZone === 'compartments'
            ? (compartmentColors[1] || previewColor)
            : (compartmentColors[activeZone] || previewColor);

        return (
          <div className="space-y-6 w-full">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full items-start">
              {/* Left: Sticky Interactive System Visualizer (7 cols — stays visible while customizing) */}
              <div className="xl:col-span-7 xl:sticky xl:top-6 water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wider">
                        Live System Personalization Preview
                      </h3>
                      <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                        {selectedTexture} Texture · {selectedFinish} Finish · Live updates
                      </p>
                    </div>

                    <button
                      onClick={() => setIsLightModeSimulation(!isLightModeSimulation)}
                      className="p-2 rounded-xl water-pill text-xs font-sans flex items-center gap-1.5"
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
                      <span className="font-sans text-[10px] tracking-widest uppercase text-slate-400">
                        NO-TECH MODULAR CHASSIS 2.0-5.0 TON
                      </span>
                      <span className="font-sans text-[10px] px-2 py-0.5 rounded bg-black/40 text-white font-bold">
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
                          backgroundSize: selectedTexture === 'Fine Grain' ? '6px 6px' : undefined,
                        }}
                      >
                        <div className={`absolute inset-0 pointer-events-none transition-all duration-300 ${activeFinishObj.overlay}`} />

                        <div className="flex items-center justify-between relative z-10">
                          <span
                            className="font-sans text-[11px] font-extrabold tracking-wider"
                            style={{ color: previewColor.text || '#FFFFFF' }}
                          >
                            NO-TECH HVAC
                          </span>
                          <span className="text-[9px] font-sans px-2 py-0.5 rounded bg-black/45 text-white">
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
                                  backgroundSize: selectedTexture === 'Fine Grain' ? '6px 6px' : undefined,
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
                                  <span className="font-sans text-[8.5px] font-bold text-white block truncate">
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

                    <div className="flex items-center justify-between text-[11px] font-sans text-slate-400 flex-wrap gap-2">
                      <span>
                        Editing: <strong className="text-white uppercase">
                          {activeZone === 'exterior'
                            ? 'Exterior Frame'
                            : activeZone === 'compartments'
                              ? 'Compartment Doors'
                              : `Bay 0${activeZone} · ${COMPARTMENT_ZONES.find(z => z.id === activeZone)?.label}`}
                        </strong>
                      </span>
                      <span>
                        Color: <strong className="text-white">{activeZoneColor.name}</strong> ({activeZoneColor.hex})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Target Zone Tabs (Exterior frame | Compartment doors) + Palettes + Custom Color */}
                <div className="mt-5 pt-4 border-t border-slate-100/90 dark:border-white/5 space-y-4">
                  {/* Website-Synced Zone Tabs */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex-1 min-w-[260px] p-1 bg-slate-100 dark:bg-[#181B1F] rounded-xl grid grid-cols-2 gap-1 border border-slate-200/70 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setActiveZone('exterior')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeZone === 'exterior'
                          ? 'bg-white dark:bg-[#252A30] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                      >
                        Exterior frame
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeZone === 'exterior') setActiveZone(1);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${activeZone !== 'exterior'
                          ? 'bg-white dark:bg-[#252A30] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                      >
                        <span>Compartment doors</span>
                      </button>
                    </div>

                    {Object.keys(compartmentColors).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCompartmentColors({})}
                        className="text-[11px] font-sans text-[#73784F] dark:text-[#A4A77E] hover:underline font-semibold"
                      >
                        Match All to Exterior
                      </button>
                    )}
                  </div>

                  {/* Individual Bay Selector (shown when Compartment doors is active, matching website) */}
                  {activeZone !== 'exterior' && (
                    <div className="grid grid-cols-4 gap-2">
                      {COMPARTMENT_ZONES.map((zone) => {
                        const bayColor = compartmentColors[zone.id] || previewColor;
                        const isBaySelected = activeZone === zone.id;
                        return (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => setActiveZone(zone.id)}
                            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all ${isBaySelected
                              ? 'border-[#73784F] dark:border-[#A4A77E] bg-white dark:bg-[#252A30] text-slate-900 dark:text-white shadow-2xs'
                              : 'border-slate-200/80 dark:border-white/10 bg-white/50 dark:bg-[#1A1D21] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#22262C]'
                              }`}
                            title={zone.label}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20 flex-shrink-0"
                              style={{ backgroundColor: bayColor.hex }}
                            />
                            <span>Bay {zone.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Tactical Palette */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Tactical palette
                      </span>
                      <span className="text-[10px] font-sans text-[#6D6E71]">{tacticalColors.length} Colors</span>
                    </div>
                    <SwatchPicker
                      colors={tacticalColors}
                      selectedColor={activeZoneColor.hex}
                      onSelectColor={(c) => applyColorSelection(c)}
                      size="md"
                    />
                  </div>

                  {/* Architectural Palette */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Architectural palette
                      </span>
                      <span className="text-[10px] font-sans text-[#6D6E71]">{architecturalColors.length} Colors</span>
                    </div>
                    <SwatchPicker
                      colors={architecturalColors}
                      selectedColor={activeZoneColor.hex}
                      onSelectColor={(c) => applyColorSelection(c)}
                      size="md"
                    />
                  </div>

                  {/* Custom Color Input (matches website) */}
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#1A1D21]">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Custom color
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={activeZoneColor.hex}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          if (/^#[0-9A-F]{0,6}$/.test(val)) {
                            applyColorSelection({
                              id: `custom-${activeZone}`,
                              name: 'Custom Color',
                              hex: val,
                              code: 'CUSTOM',
                              text: '#FFFFFF',
                            });
                          }
                        }}
                        className="w-20 text-right font-sans text-xs text-slate-700 dark:text-slate-200 bg-transparent border-0 focus:outline-none"
                        maxLength={7}
                      />
                      <input
                        type="color"
                        value={/^#[0-9A-Fa-f]{6}$/.test(activeZoneColor.hex) ? activeZoneColor.hex : '#616E71'}
                        onChange={(e) =>
                          applyColorSelection({
                            id: `wheel-${activeZone}`,
                            name: 'Custom Color',
                            hex: e.target.value.toUpperCase(),
                            code: 'CUSTOM',
                            text: '#FFFFFF',
                          })
                        }
                        className="w-6 h-6 rounded-md cursor-pointer border border-slate-300 dark:border-white/20 bg-transparent p-0"
                        title="Pick custom color"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Texture, Finish & Color Spectrum Controls (5 cols) */}
              <div className="xl:col-span-5 space-y-5">
                {/* Surface Finish & Panel Texture Options Card */}
                <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wider">
                    Finish &amp; Texture Options
                  </h3>

                  <div>
                    <span className="block text-[10.5px] font-sans uppercase font-bold text-[#6D6E71] mb-2">
                      Surface Finish
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {FINISH_OPTIONS.map((fin) => (
                        <div
                          key={fin.id}
                          onClick={() => setSelectedFinish(fin.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all cursor-pointer flex items-center justify-between gap-1.5 ${selectedFinish === fin.id
                            ? 'border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E251E] text-slate-900 dark:text-white shadow-xs'
                            : 'border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/5'
                            }`}
                        >
                          <span className="truncate">{fin.label}</span>
                          {FINISH_OPTIONS.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const updated = surfaceFinishes.filter((f) => f.id !== fin.id);
                                setSurfaceFinishes(updated);
                                MockService.saveSurfaceFinishes(updated);
                                syncKey(PRICING_KEYS.FINISHES, updated);
                                if (selectedFinish === fin.id && updated.length > 0) setSelectedFinish(updated[0].id);
                                addToast(`Removed finish "${fin.label}"`, 'info');
                              }}
                              className="text-slate-400 hover:text-red-500 flex-shrink-0"
                              title="Remove finish"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 mt-2">
                      <input
                        type="text"
                        placeholder="Add surface finish..."
                        value={newFinishLabel}
                        onChange={(e) => setNewFinishLabel(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const label = newFinishLabel.trim();
                          if (!label) return;
                          const updated = [...surfaceFinishes, { id: label, label, overlay: 'bg-black/10', active: true }];
                          setSurfaceFinishes(updated);
                          MockService.saveSurfaceFinishes(updated);
                          syncKey(PRICING_KEYS.FINISHES, updated);
                          setNewFinishLabel('');
                          addToast(`Added surface finish "${label}"`, 'success');
                        }}
                        className="px-2.5 py-1.5 rounded-lg clean-pill-active text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[10.5px] font-sans uppercase font-bold text-[#6D6E71] mb-2">
                      Panel Texture
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {TEXTURE_OPTIONS.map((tex) => (
                        <div
                          key={tex.id}
                          onClick={() => setSelectedTexture(tex.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all cursor-pointer flex items-center justify-between gap-1.5 ${selectedTexture === tex.id
                            ? 'border-[#A4A77E] bg-[#F8FAF6] dark:bg-[#1E251E] text-slate-900 dark:text-white shadow-xs'
                            : 'border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/5'
                            }`}
                        >
                          <span className="truncate">{tex.label}</span>
                          {TEXTURE_OPTIONS.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const updated = panelTextures.filter((t) => t.id !== tex.id);
                                setPanelTextures(updated);
                                MockService.savePanelTextures(updated);
                                syncKey(PRICING_KEYS.TEXTURES, updated);
                                if (selectedTexture === tex.id && updated.length > 0) setSelectedTexture(updated[0].id);
                                addToast(`Removed texture "${tex.label}"`, 'info');
                              }}
                              className="text-slate-400 hover:text-red-500 flex-shrink-0"
                              title="Remove texture"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 mt-2">
                      <input
                        type="text"
                        placeholder="Add panel texture..."
                        value={newTextureLabel}
                        onChange={(e) => setNewTextureLabel(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const label = newTextureLabel.trim();
                          if (!label) return;
                          const updated = [...panelTextures, { id: label, label, bgImage: 'none', active: true }];
                          setPanelTextures(updated);
                          MockService.savePanelTextures(updated);
                          syncKey(PRICING_KEYS.TEXTURES, updated);
                          setNewTextureLabel('');
                          addToast(`Added panel texture "${label}"`, 'success');
                        }}
                        className="px-2.5 py-1.5 rounded-lg clean-pill-active text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* Color Table Card */}
                <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wider">
                        Prescribed Color Spectrum
                      </h3>
                      <button
                        onClick={() => setIsAddColorModalOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-sans font-bold text-[#73784F] dark:text-[#A4A77E] hover:underline"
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
                              <div className="font-sans text-[10px] text-[#6D6E71] dark:text-[#8D8E92]">
                                {c.hex} • {c.code || 'Standard'} • {c.palette || 'Tactical'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {c.isDefault ? (
                              <span className="font-sans text-[9px] px-2 py-0.5 rounded-full water-pill text-slate-800 dark:text-slate-200 font-bold uppercase">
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
                    Primary Steel Grey (#616E71) is the factory default exterior frame color for No-Tech HVAC chassis.
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 4: Check Compatibility */}
      {activeTab === 'compatibility' && (
        <div className="space-y-6 w-full font-sans">
          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 w-full space-y-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight mb-1">
                  Check Compatibility
                </h3>
                <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                  Manage the preliminary compatibility questions and answer options shown on the website before checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddQuestionOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold clean-pill-active shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Question</span>
              </button>
            </div>

            {/* Inline Create Question Form */}
            {isAddQuestionOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const qText = newQuestionForm.question.trim();
                  if (!qText) return;
                  const parsedOptions = newQuestionForm.optionsText
                    .split(',')
                    .map((o) => o.trim())
                    .filter(Boolean);
                  const created = {
                    id: `compat-${Date.now().toString(36)}`,
                    stepLabel: newQuestionForm.stepLabel.trim() || `Step ${compatibilityQuestions.length + 1}`,
                    question: qText,
                    options: parsedOptions.length > 0 ? parsedOptions : ['Yes', 'No', 'Not sure'],
                    optional: !!newQuestionForm.optional,
                    active: newQuestionForm.active !== false,
                  };
                  const updated = [...compatibilityQuestions, created];
                  setCompatibilityQuestions(updated);
                  MockService.saveCompatibilityQuestions(updated);
                  syncKey(PRICING_KEYS.COMPATIBILITY, updated);
                  setIsAddQuestionOpen(false);
                  setNewQuestionForm({
                    stepLabel: '',
                    question: '',
                    optionsText: '',
                    optional: false,
                    active: true,
                  });
                  addToast('Added compatibility question', 'success');
                }}
                className="p-4 rounded-xl border border-[#A4A77E]/60 bg-white/80 dark:bg-[#1A1D21] space-y-3 text-xs"
              >
                <div className="font-semibold text-xs text-[#73784F] dark:text-[#A4A77E]">
                  New Compatibility Question
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Step Label (e.g. Space & Clearance)"
                    value={newQuestionForm.stepLabel}
                    onChange={(e) => setNewQuestionForm((p) => ({ ...p, stepLabel: e.target.value }))}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Question text..."
                    value={newQuestionForm.question}
                    onChange={(e) => setNewQuestionForm((p) => ({ ...p, question: e.target.value }))}
                    className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                  <input
                    type="text"
                    required
                    placeholder="Options separated by comma (e.g. Yes, No, Not sure)"
                    value={newQuestionForm.optionsText}
                    onChange={(e) => setNewQuestionForm((p) => ({ ...p, optionsText: e.target.value }))}
                    className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white"
                  />
                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={newQuestionForm.optional}
                        onChange={(e) => setNewQuestionForm((p) => ({ ...p, optional: e.target.checked }))}
                        className="rounded accent-[#73784F]"
                      />
                      <span>Optional</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={newQuestionForm.active}
                        onChange={(e) => setNewQuestionForm((p) => ({ ...p, active: e.target.checked }))}
                        className="rounded accent-[#73784F]"
                      />
                      <span>Active</span>
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddQuestionOpen(false)}
                    className="px-3 py-1.5 rounded-lg water-pill font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg clean-pill-active font-semibold"
                  >
                    Save Question
                  </button>
                </div>
              </form>
            )}

            {/* Questions List */}
            <div className="space-y-3">
              {compatibilityQuestions.map((item, idx) => {
                const isEditingQ = editingQuestionId === item.id;
                const isActiveQ = item.active !== false;
                const qNumber = String(idx + 1).padStart(2, '0');

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2227]/70 transition-all ${!isActiveQ ? 'opacity-60' : ''}`}
                  >
                    {isEditingQ && questionEditForm ? (
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="font-semibold text-[#73784F] dark:text-[#A4A77E]">
                            Edit Question {qNumber}
                          </span>
                          <div className="flex items-center gap-4">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={questionEditForm.optional}
                                onChange={(e) => setQuestionEditForm((p) => ({ ...p, optional: e.target.checked }))}
                                className="rounded accent-[#73784F]"
                              />
                              <span>Optional</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={questionEditForm.active}
                                onChange={(e) => setQuestionEditForm((p) => ({ ...p, active: e.target.checked }))}
                                className="rounded accent-[#73784F]"
                              />
                              <span>Active</span>
                            </label>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] text-[#6D6E71] mb-1">Step Label</label>
                            <input
                              type="text"
                              value={questionEditForm.stepLabel}
                              onChange={(e) => setQuestionEditForm((p) => ({ ...p, stepLabel: e.target.value }))}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[11px] text-[#6D6E71] mb-1">Question</label>
                            <input
                              type="text"
                              value={questionEditForm.question}
                              onChange={(e) => setQuestionEditForm((p) => ({ ...p, question: e.target.value }))}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-[#6D6E71] mb-1">
                            Answer Options (comma separated)
                          </label>
                          <input
                            type="text"
                            value={questionEditForm.optionsText}
                            onChange={(e) => setQuestionEditForm((p) => ({ ...p, optionsText: e.target.value }))}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuestionId(null);
                              setQuestionEditForm(null);
                            }}
                            className="px-3 py-1.5 rounded-lg water-pill font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const parsedOptions = questionEditForm.optionsText
                                .split(',')
                                .map((o) => o.trim())
                                .filter(Boolean);
                              const updated = compatibilityQuestions.map((q) =>
                                q.id === item.id
                                  ? {
                                    ...q,
                                    stepLabel: questionEditForm.stepLabel.trim() || q.stepLabel,
                                    question: questionEditForm.question.trim() || q.question,
                                    options: parsedOptions.length > 0 ? parsedOptions : q.options,
                                    optional: !!questionEditForm.optional,
                                    active: questionEditForm.active,
                                  }
                                  : q
                              );
                              setCompatibilityQuestions(updated);
                              MockService.saveCompatibilityQuestions(updated);
                              syncKey(PRICING_KEYS.COMPATIBILITY, updated);
                              setEditingQuestionId(null);
                              setQuestionEditForm(null);
                              addToast(`Updated question ${qNumber}`, 'success');
                            }}
                            className="px-3.5 py-1.5 rounded-lg clean-pill-active font-semibold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-[#73784F] dark:text-[#A4A77E]">
                                {qNumber}
                              </span>
                              <span className="text-xs font-medium text-[#6D6E71] dark:text-[#8D8E92]">
                                {item.stepLabel}
                              </span>
                              {item.optional && (
                                <span className="text-[11px] text-slate-400">(Optional)</span>
                              )}
                            </div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {item.question}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            <StatusPill status={isActiveQ ? 'Active' : 'Inactive'} size="xs" />
                            <button
                              type="button"
                              onClick={() => {
                                setEditingQuestionId(item.id);
                                setQuestionEditForm({
                                  stepLabel: item.stepLabel,
                                  question: item.question,
                                  optionsText: (item.options || []).join(', '),
                                  optional: !!item.optional,
                                  active: item.active !== false,
                                });
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                              title="Edit Question"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = compatibilityQuestions.filter((q) => q.id !== item.id);
                                setCompatibilityQuestions(updated);
                                MockService.saveCompatibilityQuestions(updated);
                                syncKey(PRICING_KEYS.COMPATIBILITY, updated);
                                addToast(`Removed question ${qNumber}`, 'info');
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                              title="Delete Question"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {(item.options || []).map((opt, optIdx) => (
                            <span
                              key={optIdx}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#22262C] text-xs text-slate-700 dark:text-slate-200"
                            >
                              <span className="w-2 h-2 rounded-full border border-slate-400" />
                              <span>{opt}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Website Selection Options (Information Source, Installation Environment, Swappable Modules) */}
      {activeTab === 'selection' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
          {/* Information Sources */}
          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wider">
                  Information Source
                </h3>
                <span className="text-[10px] font-sans text-[#A4A77E]">{infoSources.filter(s => s.active).length} Active</span>
              </div>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
                Dropdown options shown to buyers in the website System Selection Tool.
              </p>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {infoSources.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-white/60 dark:bg-[#1A1D21] flex items-center justify-between gap-2"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.active}
                        onChange={() => {
                          const updated = infoSources.map((s) => s.id === item.id ? { ...s, active: !s.active } : s);
                          setInfoSources(updated);
                          MockService.saveInformationSources(updated);
                          syncKey(PRICING_KEYS.INFO_SOURCES, updated);
                        }}
                        className="rounded accent-[#73784F]"
                      />
                      <span className={`text-xs font-semibold truncate ${item.active ? 'text-slate-900 dark:text-white' : 'text-slate-400 line-through'}`}>
                        {item.label}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = infoSources.filter((s) => s.id !== item.id);
                        setInfoSources(updated);
                        MockService.saveInformationSources(updated);
                        syncKey(PRICING_KEYS.INFO_SOURCES, updated);
                        addToast(`Removed "${item.label}"`, 'info');
                      }}
                      className="p-1 text-slate-400 hover:text-red-500 rounded"
                      title="Delete option"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100/90 dark:border-white/5">
              <input
                type="text"
                placeholder="Add information source..."
                value={newInfoSource}
                onChange={(e) => setNewInfoSource(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const label = newInfoSource.trim();
                  if (!label) return;
                  const updated = [...infoSources, { id: `src-${Date.now().toString(36)}`, label, active: true }];
                  setInfoSources(updated);
                  MockService.saveInformationSources(updated);
                  syncKey(PRICING_KEYS.INFO_SOURCES, updated);
                  setNewInfoSource('');
                  addToast(`Added "${label}" to Information Source`, 'success');
                }}
                className="px-3.5 py-2 rounded-xl clean-pill-active text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </div>

          {/* Installation Environments */}
          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wider">
                  Installation Environment
                </h3>
                <span className="text-[10px] font-sans text-[#A4A77E]">{installEnvs.filter(e => e.active).length} Active</span>
              </div>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
                Location options available for buyers when configuring their unit.
              </p>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {installEnvs.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-white/60 dark:bg-[#1A1D21] flex items-center justify-between gap-2"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.active}
                        onChange={() => {
                          const updated = installEnvs.map((e) => e.id === item.id ? { ...e, active: !e.active } : e);
                          setInstallEnvs(updated);
                          MockService.saveInstallationEnvironments(updated);
                          syncKey(PRICING_KEYS.INSTALL_ENVS, updated);
                        }}
                        className="rounded accent-[#73784F]"
                      />
                      <span className={`text-xs font-semibold truncate ${item.active ? 'text-slate-900 dark:text-white' : 'text-slate-400 line-through'}`}>
                        {item.label}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = installEnvs.filter((e) => e.id !== item.id);
                        setInstallEnvs(updated);
                        MockService.saveInstallationEnvironments(updated);
                        syncKey(PRICING_KEYS.INSTALL_ENVS, updated);
                        addToast(`Removed "${item.label}"`, 'info');
                      }}
                      className="p-1 text-slate-400 hover:text-red-500 rounded"
                      title="Delete option"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100/90 dark:border-white/5">
              <input
                type="text"
                placeholder="Add environment..."
                value={newInstallEnv}
                onChange={(e) => setNewInstallEnv(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const label = newInstallEnv.trim();
                  if (!label) return;
                  const updated = [...installEnvs, { id: `env-${Date.now().toString(36)}`, label, active: true }];
                  setInstallEnvs(updated);
                  MockService.saveInstallationEnvironments(updated);
                  syncKey(PRICING_KEYS.INSTALL_ENVS, updated);
                  setNewInstallEnv('');
                  addToast(`Added "${label}" to Installation Environment`, 'success');
                }}
                className="px-3.5 py-2 rounded-xl clean-pill-active text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </div>

          {/* Swappable Modules */}
          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wider">
                  Swappable Modules
                </h3>
                <span className="text-[10px] font-sans text-[#A4A77E]">
                  {compartments.filter(c => c.swappableActive !== false).length} Enabled
                </span>
              </div>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mb-4">
                Control which modular bays are selectable as swappable modules on the website.
              </p>

              <div className="space-y-2.5">
                {compartments.map((comp) => {
                  const isEnabled = comp.swappableActive !== false;
                  return (
                    <div
                      key={comp.id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-white/5 bg-white/60 dark:bg-[#1A1D21] flex items-center justify-between gap-2"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={() => {
                            const updatedComps = MockService.updateCompartment(comp.id, { swappableActive: !isEnabled });
                            setCompartments(updatedComps);
                            syncKey(PRICING_KEYS.SWAPPABLE_MODULES, updatedComps);
                          }}
                          className="rounded accent-[#73784F]"
                        />
                        <div className="min-w-0">
                          <div className={`text-xs font-bold truncate ${isEnabled ? 'text-slate-900 dark:text-white' : 'text-slate-400 line-through'}`}>
                            {comp.shortName?.replace(' Compartment', '') || comp.name}
                          </div>
                          <div className="text-[10px] font-sans text-[#6D6E71]">
                            Bay 0{comp.id} · ${Number(comp.price).toLocaleString()}
                          </div>
                        </div>
                      </label>
                      <StatusPill status={isEnabled ? 'Active' : 'Inactive'} size="xs" />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100/90 dark:border-white/5 text-[11px] text-[#6D6E71] dark:text-[#8D8E92]">
              Synced with Modular Compartment Replacement Pricing.
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Color Modal */}
      {isAddColorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 drawer-backdrop">
          <div className="water-card rounded-2xl w-full max-w-sm p-6 bg-white dark:bg-[#1A1D21] border border-white/20 shadow-2xl animate-scale-up">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-sans mb-2">
              Add Spectrum Color
            </h3>
            <form onSubmit={handleAddColor} className="space-y-4 text-xs">
              <div>
                <label className="block font-sans font-bold text-slate-700 dark:text-slate-300 mb-1">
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
                <label className="block font-sans font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Palette Group
                </label>
                <select
                  value={newColorPalette}
                  onChange={(e) => setNewColorPalette(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white"
                >
                  <option value="Tactical">Tactical palette</option>
                  <option value="Architectural">Architectural palette</option>
                </select>
              </div>

              <div>
                <label className="block font-sans font-bold text-slate-700 dark:text-slate-300 mb-1">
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
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#383E47] bg-white/80 dark:bg-[#22262C] font-sans text-slate-900 dark:text-white"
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
