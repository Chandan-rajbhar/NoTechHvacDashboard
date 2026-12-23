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
  MoreVertical,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { InputField } from '../../components/common/InputField';
import { Button } from '../../components/common/Button';
import { SegmentedTabs } from '../../components/common/SegmentedTabs';
import { SectionCard } from '../../components/common/SectionCard';
import { DetailField } from '../../components/common/DetailField';
import { CustomSelect } from '../../components/common/CustomSelect';
import { ConfirmModal } from '../../components/common/ConfirmModal';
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
  const [activeTab, setActiveTab] = useState('models');
  const [tabSearch, setTabSearch] = useState('');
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
  const [isAddConfigOpen, setIsAddConfigOpen] = useState(false);
  const [newConfigForm, setNewConfigForm] = useState({
    label: '',
    desc: '',
    clearance: '',
    refrigerantSpec: '',
    leadTime: '',
    surcharge: '0',
    active: true,
  });
  const [configErrors, setConfigErrors] = useState({});
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [deleteConfigTarget, setDeleteConfigTarget] = useState(null);
  const [selectedConfigDetails, setSelectedConfigDetails] = useState(null);
  const [openConfigMenuId, setOpenConfigMenuId] = useState(null);

  useEffect(() => {
    if (!openConfigMenuId) return;
    const handleOutside = () => setOpenConfigMenuId(null);
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, [openConfigMenuId]);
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
    options: [],
    optional: false,
    active: true,
  });
  const [optionDraft, setOptionDraft] = useState('');

  // Slide-In Panel & Edit State for Pricing Tiers
  const [selectedTier, setSelectedTier] = useState(null);
  const [isEditingTier, setIsEditingTier] = useState(false);
  const [editTierFromDetails, setEditTierFromDetails] = useState(false);
  const [tierEditForm, setTierEditForm] = useState(null);
  const [modelErrors, setModelErrors] = useState({});
  const [questionErrors, setQuestionErrors] = useState({});
  const [isSavingModel, setIsSavingModel] = useState(false);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [isSavingColor, setIsSavingColor] = useState(false);
  const [deleteModelTarget, setDeleteModelTarget] = useState(null);
  const [deleteQuestionTarget, setDeleteQuestionTarget] = useState(null);

  // Add New Pricing Tier Modal
  const [isAddTierModalOpen, setIsAddTierModalOpen] = useState(false);
  const [newTierForm, setNewTierForm] = useState({
    tonnage: '',
    basePrice: '',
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
      width: '16%',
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
      label: 'Base Price',
      sortable: true,
      width: '18%',
      render: (val) => (
        <span className="font-sans text-xs font-bold tabular-nums text-slate-900 dark:text-white">
          ${Number(val).toLocaleString()}.00
        </span>
      )
    },
    {
      key: 'coverage',
      label: 'Coverage',
      sortable: true,
      width: '22%',
      render: (val) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate block">
          {val}
        </span>
      )
    },
    {
      key: 'idealFor',
      label: 'Description',
      width: '28%',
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
      width: '14%',
      render: (val, row) => (
        <StatusPill status={row.status || 'Active'} size="xs" />
      )
    }
  ];

  const validateModelForm = (form, isEditMode, excludeId = null) => {
    const errors = {};

    const tonNum = Number(form.tonnage);
    if (form.tonnage === '' || form.tonnage === null || form.tonnage === undefined) {
      errors.tonnage = 'Tonnage is required.';
    } else if (Number.isNaN(tonNum) || tonNum < 0.5 || tonNum > 10) {
      errors.tonnage = 'Tonnage must be between 0.5 and 10.0.';
    } else {
      const candidateLabel = `${String(form.tonnage).trim()} Ton`.toLowerCase();
      const isDuplicate = tonnageList.some(
        (t) =>
          t.id !== excludeId &&
          (String(t.label || '').trim().toLowerCase() === candidateLabel ||
            Number(t.tonnage ?? String(t.label || '').replace(/\s*ton/i, '')) === tonNum)
      );
      if (isDuplicate) {
        errors.tonnage = 'A model with this tonnage already exists.';
      }
    }

    const priceNum = Number(form.basePrice);
    if (form.basePrice === '' || form.basePrice === null || form.basePrice === undefined) {
      errors.basePrice = 'Base system price is required.';
    } else if (Number.isNaN(priceNum) || priceNum <= 0) {
      errors.basePrice = 'Price must be greater than $0.';
    } else if (priceNum > 1000000) {
      errors.basePrice = 'Price cannot exceed $1,000,000.';
    }

    const trimmedCoverage = String(form.coverage || '').trim();
    if (!trimmedCoverage) {
      errors.coverage = 'Home coverage range is required.';
    } else if (trimmedCoverage.length < 3) {
      errors.coverage = 'Coverage must be at least 3 characters.';
    } else if (trimmedCoverage.length > 50) {
      errors.coverage = 'Coverage cannot exceed 50 characters.';
    }

    const trimmedIdeal = String(form.idealFor || '').trim();
    if (!trimmedIdeal) {
      errors.idealFor = 'Description is required.';
    } else if (trimmedIdeal.length < 3) {
      errors.idealFor = 'Description must be at least 3 characters.';
    } else if (trimmedIdeal.length > 120) {
      errors.idealFor = 'Description cannot exceed 120 characters.';
    }

    return errors;
  };

  const handleOpenTierEdit = (tier, fromDetails = false) => {
    const parsedTonnage =
      tier.tonnage !== undefined && tier.tonnage !== null && tier.tonnage !== ''
        ? String(tier.tonnage)
        : String(tier.label || tier.id || '').replace(/\s*ton/i, '').trim();
    setSelectedTier(tier);
    setTierEditForm({
      tonnage: parsedTonnage,
      label: tier.label,
      basePrice: tier.basePrice,
      coverage: tier.coverage,
      idealFor: tier.idealFor,
      isPopular: !!tier.isPopular,
      status: tier.status || 'Active',
    });
    setModelErrors({});
    setEditTierFromDetails(fromDetails);
    setIsEditingTier(true);
  };

  const handleSaveTierEdit = async (e) => {
    e.preventDefault();
    if (!selectedTier || !tierEditForm || isSavingModel) return;
    const errors = validateModelForm(tierEditForm, true, selectedTier.id);
    if (Object.keys(errors).length > 0) {
      setModelErrors(errors);
      return;
    }

    const cleanedTonnage = String(tierEditForm.tonnage).trim();
    const cleanedForm = {
      ...tierEditForm,
      tonnage: cleanedTonnage,
      label: `${cleanedTonnage} Ton`,
      coverage: tierEditForm.coverage.trim(),
      idealFor: tierEditForm.idealFor.trim(),
      basePrice: Number(tierEditForm.basePrice),
    };

    setIsSavingModel(true);
    try {
      MockService.updateTonnageOption(selectedTier.id, cleanedForm);
      const updated = MockService.getTonnageOptions();
      setTonnageList(updated);
      await syncKey(PRICING_KEYS.TONNAGE, updated);
      setSelectedTier(editTierFromDetails ? { ...selectedTier, ...cleanedForm } : null);
      setIsEditingTier(false);
      setEditTierFromDetails(false);
      setModelErrors({});
      addToast(`Pricing for ${cleanedForm.label} updated to $${Number(cleanedForm.basePrice).toLocaleString()}!`, 'success');
    } finally {
      setIsSavingModel(false);
    }
  };

  const validateConfigForm = (form, excludeId = null) => {
    const errors = {};
    const label = String(form.label || '').trim();
    const desc = String(form.desc || '').trim();
    const clearance = String(form.clearance || '').trim();
    const refrigerantSpec = String(form.refrigerantSpec || '').trim();
    const leadTime = String(form.leadTime || '').trim();
    const surchargeRaw = String(form.surcharge ?? '').trim();
    const surchargeNum = Number(surchargeRaw);

    if (!label) {
      errors.label = 'Airflow name is required.';
    } else if (label.length < 2 || label.length > 50) {
      errors.label = 'Airflow name must be 2–50 characters.';
    } else {
      const duplicate = configOptions.some(
        (c) => c.id !== excludeId && String(c.label || '').trim().toLowerCase() === label.toLowerCase()
      );
      if (duplicate) errors.label = `Airflow "${label}" already exists.`;
    }

    if (!desc) {
      errors.desc = 'Description is required.';
    } else if (desc.length < 10 || desc.length > 250) {
      errors.desc = 'Description must be 10–250 characters.';
    }

    if (!clearance) {
      errors.clearance = 'Service clearance is required.';
    } else if (clearance.length < 3 || clearance.length > 120) {
      errors.clearance = 'Service clearance must be 3–120 characters.';
    }

    if (!refrigerantSpec) {
      errors.refrigerantSpec = 'Refrigerant line size is required.';
    } else if (refrigerantSpec.length < 3 || refrigerantSpec.length > 120) {
      errors.refrigerantSpec = 'Refrigerant line size must be 3–120 characters.';
    }

    if (!leadTime) {
      errors.leadTime = 'Lead time is required.';
    } else if (leadTime.length < 2 || leadTime.length > 60) {
      errors.leadTime = 'Lead time must be 2–60 characters.';
    }

    if (surchargeRaw === '' || !Number.isFinite(surchargeNum) || surchargeNum < 0 || surchargeNum > 100) {
      errors.surcharge = 'Price surcharge must be between 0% and 100%.';
    }

    return errors;
  };

  const confirmDeleteConfig = async () => {
    if (!deleteConfigTarget) return;
    if (configOptions.length <= 1) {
      addToast('At least one airflow mode must remain in the catalog.', 'error');
      setDeleteConfigTarget(null);
      return;
    }
    const target = deleteConfigTarget;
    const updated = configOptions.filter((c) => c.id !== target.id);
    setConfigOptions(updated);
    MockService.saveConfigOptions(updated);
    await syncKey(PRICING_KEYS.CONFIG, updated);
    if (selectedConfigDetails?.id === target.id) setSelectedConfigDetails(null);
    setDeleteConfigTarget(null);
    addToast(`Removed airflow mode "${target.label}"`, 'info');
  };

  const confirmDeleteModel = async () => {
    if (!deleteModelTarget) return;
    const id = deleteModelTarget.id;
    MockService.deleteTonnageOption(id);
    const updated = MockService.getTonnageOptions();
    setTonnageList(updated);
    await syncKey(PRICING_KEYS.TONNAGE, updated);
    if (selectedTier?.id === id) {
      setSelectedTier(null);
      setIsEditingTier(false);
    }
    setDeleteModelTarget(null);
    addToast(`Model "${deleteModelTarget.label || id}" removed from catalog`, 'info');
  };

  const confirmDeleteQuestion = async () => {
    if (!deleteQuestionTarget) return;
    const updated = compatibilityQuestions.filter((q) => q.id !== deleteQuestionTarget.id);
    setCompatibilityQuestions(updated);
    MockService.saveCompatibilityQuestions(updated);
    await syncKey(PRICING_KEYS.COMPATIBILITY, updated);
    if (editingQuestionId === deleteQuestionTarget.id) {
      setEditingQuestionId(null);
      setQuestionEditForm(null);
    }
    setDeleteQuestionTarget(null);
    addToast(`Removed question ${deleteQuestionTarget.qNumber || ''}`, 'info');
  };

  const handleAddTierSubmit = async (e) => {
    e.preventDefault();
    if (isSavingModel) return;
    const errors = validateModelForm(newTierForm, false);
    if (Object.keys(errors).length > 0) {
      setModelErrors(errors);
      return;
    }

    setIsSavingModel(true);
    try {
      const created = MockService.createTonnageOption({
        tonnage: newTierForm.tonnage,
        label: `${newTierForm.tonnage} Ton`,
        basePrice: Number(newTierForm.basePrice),
        coverage: newTierForm.coverage.trim(),
        idealFor: newTierForm.idealFor.trim(),
        isPopular: newTierForm.isPopular,
        status: newTierForm.status,
      });

      const updated = MockService.getTonnageOptions();
      setTonnageList(updated);
      await syncKey(PRICING_KEYS.TONNAGE, updated);
      setIsAddTierModalOpen(false);
      setModelErrors({});
      setNewTierForm({
        tonnage: '',
        basePrice: '',
        coverage: '',
        idealFor: '',
        isPopular: false,
        status: 'Active',
      });
      addToast(`New model ${created.label} added!`, 'success');
    } finally {
      setIsSavingModel(false);
    }
  };

  const handleAddColor = async (e) => {
    e.preventDefault();
    if (!newColorName.trim() || isSavingColor) return;

    setIsSavingColor(true);
    try {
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
      await syncKey(PRICING_KEYS.COLORS, updated);
      setIsAddColorModalOpen(false);
      setNewColorName('');
      setNewColorPalette('Tactical');
      addToast(`Added ${newEntry.name} (${newEntry.hex}) to ${newColorPalette} palette!`, 'success');
    } finally {
      setIsSavingColor(false);
    }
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

  const segmentedTabs = (
    <SegmentedTabs
      activeTab={activeTab}
      onChange={(id) => {
        setActiveTab(id);
        setTabSearch('');
      }}
      tabs={[
        {
          id: 'models',
          label: 'Models',
          badge: `${tonnageList.length}`,
        },
        {
          id: 'airflow',
          label: 'Airflow',
          badge: `${configOptions?.length || 3}`,
        },
        {
          id: 'selection',
          label: 'Site Info',
          badge: `${infoSources.length + installEnvs.length}`,
        },
        {
          id: 'colors',
          label: 'Appearance',
          badge: `${colors.length}`,
        },
        {
          id: 'compatibility',
          label: 'Compatibility',
          badge: `${compatibilityQuestions.length}`,
        },
      ]}
    />
  );

  const renderSubToolbar = (placeholder) => (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 sm:gap-3.5">
      <InputField
        isSearch
        type="text"
        value={tabSearch}
        onChange={(e) => setTabSearch(e.target.value)}
        onClear={() => setTabSearch('')}
        placeholder={placeholder}
        size="sm"
        containerClassName="flex-1 max-w-full md:max-w-xs"
      />
      <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
        {segmentedTabs}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in w-full">
      <PageHeader
        compact
        icon={Tags}
        title="System Configurator"
        subtitle="Configure system models, base pricing, appearance options, site lists, and compatibility rules."
        actions={
          activeTab === 'models' ? (
            <Button size="md" icon={Plus} onClick={() => setIsAddTierModalOpen(true)}>
              Add Model
            </Button>
          ) : activeTab === 'airflow' ? (
            <Button
              size="md"
              icon={Plus}
              onClick={() => {
                setEditingConfigId(null);
                setConfigEditForm(null);
                setConfigErrors({});
                setIsAddConfigOpen(true);
              }}
            >
              Add Airflow
            </Button>
          ) : activeTab === 'compatibility' ? (
            <Button size="md" icon={Plus} onClick={() => setIsAddQuestionOpen(true)}>
              Add Question
            </Button>
          ) : null
        }
      />

      {/* TAB 1: Models & Pricing (Tonnage + Airflow) */}
      {activeTab === 'models' && (
        <div className="space-y-4 w-full">
          <DataTable
            compact
            showViewToggle={false}
            columns={tonnageColumns}
            data={tonnageList}
            onRowClick={(row) => {
              setSelectedTier(row);
              setIsEditingTier(false);
            }}
            searchPlaceholder="Search tonnage model, coverage, building..."
            searchMaxWidthClass="md:max-w-xs"
            alignFiltersLeft
            actions={segmentedTabs}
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
                label: 'Edit',
                icon: Edit2,
                onClick: () => handleOpenTierEdit(row),
              },
              { divider: true },
              {
                label: 'Delete',
                icon: Trash2,
                variant: 'danger',
                onClick: () => setDeleteModelTarget(row),
              },
            ]}
          />
        </div>
      )}

      {/* Slide-In Details Drawer for Model */}
      <SlideOverPanel
        isOpen={Boolean(selectedTier) && !isEditingTier}
        onClose={() => {
          setSelectedTier(null);
          setIsEditingTier(false);
          setEditTierFromDetails(false);
        }}
        title="Model Details"
        subtitle={selectedTier ? `${selectedTier.label} · Base Price: $${Number(selectedTier.basePrice).toLocaleString()}` : ''}
        icon={Tags}
        footer={
          selectedTier && (
            <div className="flex items-center justify-between w-full flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setSelectedTier(null)}>
                Close
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setDeleteModelTarget(selectedTier)}
                >
                  Delete Model
                </Button>
                <Button
                  variant="primary"
                  icon={Edit2}
                  onClick={() => handleOpenTierEdit(selectedTier, true)}
                >
                  Edit Model
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedTier && (
          <div className="space-y-4">
            {/* Key Model & Pricing Summary */}
            <div className="grid grid-cols-2 gap-3">
              <DetailField label="Tonnage Model">
                <div className="text-xl font-extrabold text-slate-900 dark:text-white font-sans">
                  {selectedTier.label}
                </div>
                <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                  No-Tech Modular System
                </span>
              </DetailField>
              <DetailField label="Base System Price">
                <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums font-sans">
                  ${Number(selectedTier.basePrice).toLocaleString()}.00
                </div>
                <span className="text-[10.5px] text-emerald-600 font-semibold block mt-0.5">
                  Includes full chassis assembly
                </span>
              </DetailField>
            </div>

            {/* Coverage & Architectural Spec */}
            <SectionCard title="Engineering Sizing & Application">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <DetailField label="Floor Coverage" value={selectedTier.coverage} />
                <DetailField label="Description" value={selectedTier.idealFor} />
              </div>
            </SectionCard>

            {/* Catalog & Visibility */}
            <SectionCard title="Catalog & Visibility">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <DetailField label="Catalog Status">
                  <StatusPill status={selectedTier.status || 'Active'} size="xs" />
                </DetailField>
                <DetailField
                  label="Catalog Highlight"
                  value={selectedTier.isPopular ? 'Popular Tier' : 'Standard'}
                />
              </div>
            </SectionCard>
          </div>
        )}
      </SlideOverPanel>

      {/* Unified Add / Edit Model SlideOverPanel */}
      {(() => {
        const isEdit = Boolean(isEditingTier && tierEditForm);
        const modelForm = isEdit ? tierEditForm : newTierForm;
        const setModelForm = isEdit ? setTierEditForm : setNewTierForm;
        const closeModelSheet = () => {
          setIsAddTierModalOpen(false);
          setIsEditingTier(false);
          if (!editTierFromDetails) {
            setSelectedTier(null);
          }
          setEditTierFromDetails(false);
          setNewTierForm({
            tonnage: '',
            basePrice: '',
            coverage: '',
            idealFor: '',
            isPopular: false,
            status: 'Active',
          });
          setModelErrors({});
        };
        const updateModelField = (field, value) => {
          setModelForm((prev) => ({ ...prev, [field]: value }));
          if (modelErrors[field]) {
            setModelErrors((prev) => ({ ...prev, [field]: undefined }));
          }
        };

        return (
          <SlideOverPanel
            isOpen={isAddTierModalOpen || isEdit}
            onClose={closeModelSheet}
            title={isEdit ? 'Edit Model' : 'New Model'}
            subtitle={
              isEdit
                ? 'Update tonnage model pricing, coverage, and catalog options.'
                : 'Expand the No-Tech HVAC catalog with a new residential tonnage capacity.'
            }
            icon={isEdit ? Edit2 : Plus}
            footer={
              <div className="flex items-center justify-end gap-2.5 w-full">
                <Button variant="secondary" onClick={closeModelSheet} disabled={isSavingModel}>
                  Cancel
                </Button>
                <Button type="submit" form="model-form" variant="primary" disabled={isSavingModel}>
                  {isSavingModel ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Model'}
                </Button>
              </div>
            }
          >
            <form
              id="model-form"
              noValidate
              onSubmit={isEdit ? handleSaveTierEdit : handleAddTierSubmit}
              className="space-y-4 text-xs"
            >
              <SectionCard title="Pricing Figures">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <InputField
                    label="Tonnage (Ton)"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="10"
                    required
                    placeholder="e.g. 3.5"
                    value={modelForm.tonnage ?? ''}
                    error={modelErrors.tonnage}
                    onChange={(e) => updateModelField('tonnage', e.target.value)}
                  />
                  <InputField
                    label="Base System Price ($)"
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 6750"
                    value={modelForm.basePrice ?? ''}
                    error={modelErrors.basePrice}
                    onChange={(e) => updateModelField('basePrice', e.target.value)}
                  />
                </div>
              </SectionCard>

              <SectionCard title="Specifications">
                <InputField
                  label="Home Coverage (sq ft)"
                  required
                  maxLength={50}
                  placeholder="e.g. 1,600 – 2,100 sq ft"
                  value={modelForm.coverage || ''}
                  error={modelErrors.coverage}
                  onChange={(e) => updateModelField('coverage', e.target.value)}
                />

                <InputField
                  label="Description"
                  multiline
                  rows={2}
                  required
                  maxLength={120}
                  placeholder="e.g. Multi-level Townhomes, Open Floorplans"
                  value={modelForm.idealFor || ''}
                  error={modelErrors.idealFor}
                  onChange={(e) => updateModelField('idealFor', e.target.value)}
                />

                {isEdit && (
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Catalog Status
                    </label>
                    <CustomSelect
                      className="w-full"
                      value={modelForm.status || 'Active'}
                      onChange={(e, val) =>
                        setModelForm((prev) => ({ ...prev, status: val ?? e?.target?.value }))
                      }
                      options={[
                        { value: 'Active', label: 'Active' },
                        { value: 'Inactive', label: 'Inactive' },
                      ]}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="isPopularCheck"
                    checked={Boolean(modelForm.isPopular)}
                    onChange={(e) => setModelForm((prev) => ({ ...prev, isPopular: e.target.checked }))}
                    className="w-4 h-4 rounded text-[#A4A77E] focus:ring-[#A4A77E]"
                  />
                  <label htmlFor="isPopularCheck" className="font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    Highlight as Popular Tier (Badge)
                  </label>
                </div>
              </SectionCard>
            </form>
          </SlideOverPanel>
        );
      })()}

      {/* TAB 2: Airflow Modes */}
      {activeTab === 'airflow' && (
        <div className="space-y-4 w-full">
          {renderSubToolbar('Search airflow modes...')}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
            {configOptions
              .filter((cfg) => {
                const q = tabSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  String(cfg.label || '').toLowerCase().includes(q) ||
                  String(cfg.desc || '').toLowerCase().includes(q) ||
                  String(cfg.clearance || '').toLowerCase().includes(q)
                );
              })
              .map((cfg) => {
            const isActiveCfg = cfg.active !== false;
            const surchargeVal = Number(cfg.surcharge || 0);

            return (
              <div
                key={cfg.id}
                onClick={() => setSelectedConfigDetails(cfg)}
                className={`water-card water-shine rounded-2xl p-5 border border-white/80 dark:border-white/10 flex flex-col justify-between cursor-pointer transition-all hover:border-[#A4A77E]/60 dark:hover:border-[#A4A77E]/40 ${!isActiveCfg ? 'opacity-65' : ''}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <StatusPill status={isActiveCfg ? 'Active' : 'Inactive'} size="xs" />
                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenConfigMenuId((prev) => (prev === cfg.id ? null : cfg.id));
                        }}
                        className="p-1.5 rounded-lg water-pill text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors"
                        title="Actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openConfigMenuId === cfg.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 mt-1.5 w-36 rounded-xl bg-white dark:bg-[#1E2228] border border-slate-200/80 dark:border-white/10 shadow-lg py-1.5 z-20"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenConfigMenuId(null);
                              setSelectedConfigDetails(cfg);
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-sans font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>View Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenConfigMenuId(null);
                              setSelectedConfigDetails(null);
                              setIsAddConfigOpen(false);
                              setEditingConfigId(cfg.id);
                              setConfigEditForm({
                                label: cfg.label || '',
                                desc: cfg.desc || '',
                                clearance: cfg.clearance || '',
                                refrigerantSpec: cfg.refrigerantSpec || '',
                                leadTime: cfg.leadTime || '',
                                surcharge: String(cfg.surcharge ?? 0),
                                active: cfg.active !== false,
                              });
                              setConfigErrors({});
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-sans font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-2"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenConfigMenuId(null);
                              if (configOptions.length <= 1) {
                                addToast('At least one airflow mode must remain in the catalog.', 'error');
                                return;
                              }
                              setDeleteConfigTarget(cfg);
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-sans font-medium text-red-600 dark:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-950/30 flex items-center gap-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                    {cfg.label}
                  </h3>
                  <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92] mt-1.5 leading-relaxed line-clamp-2">
                    {cfg.desc}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs font-sans">
                    <div className="rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 p-3">
                      <span className="text-[10px] font-semibold tracking-wider text-[#6D6E71] dark:text-[#8D8E92] uppercase block">
                        Lead-Time
                      </span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold block mt-1 truncate" title={cfg.leadTime}>
                        {cfg.leadTime}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 p-3">
                      <span className="text-[10px] font-semibold tracking-wider text-[#6D6E71] dark:text-[#8D8E92] uppercase block">
                        Surcharge
                      </span>
                      <span className={`font-bold block mt-1 ${surchargeVal > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'}`}>
                        {surchargeVal > 0 ? `+${surchargeVal}%` : '0%'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100/90 dark:border-white/5 flex items-center justify-between text-[11px] font-sans">
                  <span className={isActiveCfg ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400 font-semibold'}>
                    {isActiveCfg ? 'Visible on Website' : 'Hidden on Website'}
                  </span>
                  <span className="text-[#555D50] dark:text-[#A4A77E] font-semibold">
                    View Details →
                  </span>
                </div>
              </div>
            );
          })}
          </div>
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
          <div className="space-y-4 w-full">
            {renderSubToolbar('Search colors, hex, palette...')}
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
                      {colors
                        .filter((c) => {
                          const q = tabSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            String(c.name || '').toLowerCase().includes(q) ||
                            String(c.hex || '').toLowerCase().includes(q) ||
                            String(c.palette || '').toLowerCase().includes(q) ||
                            String(c.code || '').toLowerCase().includes(q)
                          );
                        })
                        .map((c) => (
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
        <div className="space-y-4 w-full font-sans">
          {renderSubToolbar('Search compatibility questions...')}
          <div className="water-card rounded-2xl p-6 border border-white/80 dark:border-white/10 w-full space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight mb-1">
                Check Compatibility
              </h3>
              <p className="text-xs text-[#6D6E71] dark:text-[#8D8E92]">
                Manage the preliminary compatibility questions and answer options shown on the website before checkout.
              </p>
            </div>

            {/* Questions List */}
            <div className="space-y-3">
              {compatibilityQuestions
                .filter((item) => {
                  const q = tabSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    String(item.question || '').toLowerCase().includes(q) ||
                    String(item.stepLabel || '').toLowerCase().includes(q)
                  );
                })
                .map((item, idx) => {
                const isActiveQ = item.active !== false;
                const qNumber = String(idx + 1).padStart(2, '0');

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border border-slate-200/80 dark:border-[#383E47] bg-white/70 dark:bg-[#1E2227]/70 transition-all ${!isActiveQ ? 'opacity-60' : ''}`}
                  >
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
                                  options: [...(item.options || [])],
                                  optional: !!item.optional,
                                  active: item.active !== false,
                                });
                                setOptionDraft('');
                                setQuestionErrors({});
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                              title="Edit Question"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteQuestionTarget({ ...item, qNumber })}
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
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Website Selection Options (Information Source, Installation Environment, Swappable Modules) */}
      {activeTab === 'selection' && (
        <div className="space-y-4 w-full">
          {renderSubToolbar('Search sources, environments, modules...')}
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
                {infoSources
                  .filter((item) => {
                    const q = tabSearch.trim().toLowerCase();
                    return !q || String(item.label || '').toLowerCase().includes(q);
                  })
                  .map((item) => (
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
                {installEnvs
                  .filter((item) => {
                    const q = tabSearch.trim().toLowerCase();
                    return !q || String(item.label || '').toLowerCase().includes(q);
                  })
                  .map((item) => (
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
                {compartments
                  .filter((comp) => {
                    const q = tabSearch.trim().toLowerCase();
                    return !q || String(comp.name || '').toLowerCase().includes(q);
                  })
                  .map((comp) => {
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
        </div>
      )}

      {/* SlideOver: Unified Add / Edit Compatibility Question */}
      {(() => {
        const isEditQ = Boolean(editingQuestionId && questionEditForm);
        const qForm = isEditQ ? questionEditForm : newQuestionForm;
        const setQForm = isEditQ ? setQuestionEditForm : setNewQuestionForm;
        const closeQuestionSheet = () => {
          setIsAddQuestionOpen(false);
          setEditingQuestionId(null);
          setQuestionEditForm(null);
          setNewQuestionForm({
            stepLabel: '',
            question: '',
            options: [],
            optional: false,
            active: true,
          });
          setOptionDraft('');
          setQuestionErrors({});
        };
        const updateQuestionField = (field, value) => {
          setQForm((p) => ({ ...p, [field]: value }));
          if (questionErrors[field]) {
            setQuestionErrors((prev) => ({ ...prev, [field]: undefined }));
          }
        };
        const handleAddOption = () => {
          const trimmedOpt = optionDraft.trim();
          if (!trimmedOpt) return;
          const currentOpts = qForm.options || [];
          if (currentOpts.length >= 8) {
            setQuestionErrors((prev) => ({ ...prev, options: 'Maximum 8 answer options allowed.' }));
            return;
          }
          if (trimmedOpt.length > 60) {
            setQuestionErrors((prev) => ({ ...prev, options: 'Option cannot exceed 60 characters.' }));
            return;
          }
          const isDup = currentOpts.some(
            (o) => String(o).trim().toLowerCase() === trimmedOpt.toLowerCase()
          );
          if (isDup) {
            setQuestionErrors((prev) => ({ ...prev, options: 'This option already exists.' }));
            return;
          }
          setQForm((p) => ({ ...p, options: [...(p.options || []), trimmedOpt] }));
          setOptionDraft('');
          if (questionErrors.options) {
            setQuestionErrors((prev) => ({ ...prev, options: undefined }));
          }
        };
        const handleRemoveOption = (idxToRemove) => {
          setQForm((p) => ({
            ...p,
            options: (p.options || []).filter((_, i) => i !== idxToRemove),
          }));
        };
        const validateQuestionForm = (form, excludeId = null) => {
          const errors = {};
          const trimmedStep = String(form.stepLabel || '').trim();
          const trimmedQ = String(form.question || '').trim();
          const opts = Array.isArray(form.options) ? form.options : [];

          if (!trimmedStep) {
            errors.stepLabel = 'Step label is required.';
          } else if (trimmedStep.length < 2) {
            errors.stepLabel = 'Step label must be at least 2 characters.';
          } else if (trimmedStep.length > 40) {
            errors.stepLabel = 'Step label cannot exceed 40 characters.';
          }

          if (!trimmedQ) {
            errors.question = 'Question text is required.';
          } else if (trimmedQ.length < 5) {
            errors.question = 'Question must be at least 5 characters.';
          } else if (trimmedQ.length > 200) {
            errors.question = 'Question cannot exceed 200 characters.';
          } else {
            const isDuplicate = compatibilityQuestions.some(
              (q) =>
                q.id !== excludeId &&
                String(q.question || '').trim().toLowerCase() === trimmedQ.toLowerCase()
            );
            if (isDuplicate) {
              errors.question = 'This compatibility question already exists.';
            }
          }

          if (opts.length < 2) {
            errors.options = 'Add at least 2 answer options.';
          } else if (opts.length > 8) {
            errors.options = 'Maximum 8 answer options allowed.';
          }

          return errors;
        };

        return (
          <SlideOverPanel
            isOpen={isAddQuestionOpen || isEditQ}
            onClose={closeQuestionSheet}
            title={isEditQ ? 'Edit Question' : 'New Question'}
            subtitle={
              isEditQ
                ? 'Update compatibility question, answer options, and visibility.'
                : 'Add a preliminary compatibility question shown to customers before checkout.'
            }
            icon={isEditQ ? Edit2 : ShieldCheck}
            footer={
              <div className="flex items-center justify-end gap-2.5 w-full">
                <Button variant="secondary" onClick={closeQuestionSheet} disabled={isSavingQuestion}>
                  Cancel
                </Button>
                <Button type="submit" form="question-form" variant="primary" disabled={isSavingQuestion}>
                  {isSavingQuestion ? 'Saving...' : isEditQ ? 'Save Changes' : 'Save Question'}
                </Button>
              </div>
            }
          >
            <form
              id="question-form"
              noValidate
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSavingQuestion) return;
                const errors = validateQuestionForm(qForm, isEditQ ? editingQuestionId : null);
                if (Object.keys(errors).length > 0) {
                  setQuestionErrors(errors);
                  return;
                }
                const qText = (qForm.question || '').trim();

                setIsSavingQuestion(true);
                try {
                  if (isEditQ) {
                    const updated = compatibilityQuestions.map((q) =>
                      q.id === editingQuestionId
                        ? {
                            ...q,
                            stepLabel: (qForm.stepLabel || '').trim(),
                            question: qText,
                            options: qForm.options || q.options || [],
                            optional: !!qForm.optional,
                            active: qForm.active !== false,
                          }
                        : q
                    );
                    setCompatibilityQuestions(updated);
                    MockService.saveCompatibilityQuestions(updated);
                    await syncKey(PRICING_KEYS.COMPATIBILITY, updated);
                    closeQuestionSheet();
                    addToast('Updated compatibility question', 'success');
                  } else {
                    const created = {
                      id: `compat-${Date.now().toString(36)}`,
                      stepLabel: (qForm.stepLabel || '').trim(),
                      question: qText,
                      options: qForm.options || [],
                      optional: !!qForm.optional,
                      active: qForm.active !== false,
                    };
                    const updated = [...compatibilityQuestions, created];
                    setCompatibilityQuestions(updated);
                    MockService.saveCompatibilityQuestions(updated);
                    await syncKey(PRICING_KEYS.COMPATIBILITY, updated);
                    closeQuestionSheet();
                    addToast('Added compatibility question', 'success');
                  }
                } finally {
                  setIsSavingQuestion(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <SectionCard title="Question Details">
                <InputField
                  label="Step Label"
                  required
                  maxLength={40}
                  placeholder="e.g. Space & Clearance"
                  value={qForm.stepLabel || ''}
                  error={questionErrors.stepLabel}
                  onChange={(e) => updateQuestionField('stepLabel', e.target.value)}
                />

                <InputField
                  label="Question Text"
                  multiline
                  rows={2}
                  required
                  maxLength={200}
                  placeholder="e.g. Is there enough room around the unit to install and service it later?"
                  value={qForm.question || ''}
                  error={questionErrors.question}
                  onChange={(e) => updateQuestionField('question', e.target.value)}
                />

                <div className="flex items-center gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(qForm.optional)}
                      onChange={(e) => setQForm((p) => ({ ...p, optional: e.target.checked }))}
                      className="w-4 h-4 rounded accent-[#73784F]"
                    />
                    <span>Optional Question</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={qForm.active !== false}
                      onChange={(e) => setQForm((p) => ({ ...p, active: e.target.checked }))}
                      className="w-4 h-4 rounded accent-[#73784F]"
                    />
                    <span>Active on Website</span>
                  </label>
                </div>
              </SectionCard>

              <SectionCard title="Answer Options">
                <div className="flex items-start gap-2">
                  <InputField
                    containerClassName="flex-1"
                    maxLength={60}
                    placeholder="Type an option (e.g. Yes, Natural Gas)..."
                    value={optionDraft}
                    error={questionErrors.options}
                    onChange={(e) => {
                      setOptionDraft(e.target.value);
                      if (questionErrors.options) {
                        setQuestionErrors((prev) => ({ ...prev, options: undefined }));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddOption();
                      }
                    }}
                  />
                  <Button type="button" variant="secondary" icon={Plus} onClick={handleAddOption}>
                    Add
                  </Button>
                </div>

                {(qForm.options || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(qForm.options || []).map((opt, idx) => (
                      <span
                        key={`${opt}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        <span>{opt}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(idx)}
                          className="text-slate-400 hover:text-red-500 transition-colors leading-none cursor-pointer"
                          title="Remove option"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </SectionCard>
            </form>
          </SlideOverPanel>
        );
      })()}

      {/* SlideOver: Add Custom Color */}
      <SlideOverPanel
        isOpen={isAddColorModalOpen}
        onClose={() => setIsAddColorModalOpen(false)}
        title="Add Spectrum Color"
        subtitle="Add a new finish swatch to the customer appearance configurator."
        icon={Palette}
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" onClick={() => setIsAddColorModalOpen(false)} disabled={isSavingColor}>
              Cancel
            </Button>
            <Button type="submit" form="add-color-form" variant="primary" disabled={isSavingColor}>
              {isSavingColor ? 'Saving...' : 'Save to Spectrum'}
            </Button>
          </div>
        }
      >
        <form id="add-color-form" onSubmit={handleAddColor} className="space-y-4 text-xs">
          <SectionCard title="Color Details">
            <InputField
              label="Color Display Name"
              required
              placeholder="e.g. Tactical Bronze"
              value={newColorName}
              onChange={(e) => setNewColorName(e.target.value)}
            />

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Palette Group
              </label>
              <CustomSelect
                className="w-full"
                value={newColorPalette}
                onChange={(e, val) => setNewColorPalette(val ?? e?.target?.value)}
                options={[
                  { value: 'Tactical', label: 'Tactical palette' },
                  { value: 'Architectural', label: 'Architectural palette' },
                ]}
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Hex Color Code <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-10 h-10 rounded-xl cursor-pointer border border-slate-200 dark:border-white/10 p-0.5 bg-white dark:bg-[#22262C]"
                />
                <InputField
                  required
                  containerClassName="flex-1"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                />
              </div>
            </div>
          </SectionCard>
        </form>
      </SlideOverPanel>
      {/* Confirm Delete Model Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteModelTarget)}
        onClose={() => setDeleteModelTarget(null)}
        onConfirm={confirmDeleteModel}
        title="Delete Model"
        message={`Are you sure you want to remove "${deleteModelTarget?.label || ''}" from the catalog?`}
        confirmText="Delete Model"
      />

      {/* Confirm Delete Question Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteQuestionTarget)}
        onClose={() => setDeleteQuestionTarget(null)}
        onConfirm={confirmDeleteQuestion}
        title="Delete Question"
        message={`Are you sure you want to remove question "${deleteQuestionTarget?.question || ''}"?`}
        confirmText="Delete Question"
      />

      {/* SlideOver: Unified Add / Edit Airflow Mode */}
      {(() => {
        const isEditCfg = Boolean(editingConfigId && configEditForm);
        const cfgForm = isEditCfg ? configEditForm : newConfigForm;
        const setCfgForm = isEditCfg ? setConfigEditForm : setNewConfigForm;
        const closeConfigSheet = () => {
          if (isSavingConfig) return;
          setIsAddConfigOpen(false);
          setEditingConfigId(null);
          setConfigEditForm(null);
          setNewConfigForm({
            label: '',
            desc: '',
            clearance: '',
            refrigerantSpec: '',
            leadTime: '',
            surcharge: '0',
            active: true,
          });
          setConfigErrors({});
        };

        return (
          <SlideOverPanel
            isOpen={isAddConfigOpen || isEditCfg}
            onClose={closeConfigSheet}
            title={isEditCfg ? 'Edit Airflow' : 'New Airflow'}
            subtitle={
              isEditCfg
                ? 'Update airflow orientation, clearance, and surcharge.'
                : 'Add a new airflow orientation option to the catalog.'
            }
            icon={Layers}
            maxWidth="max-w-lg"
            footer={
              <div className="flex items-center justify-end gap-2">
                <Button variant="secondary" onClick={closeConfigSheet} disabled={isSavingConfig}>
                  Cancel
                </Button>
                <Button type="submit" form="airflow-form" variant="primary" disabled={isSavingConfig}>
                  {isSavingConfig ? 'Saving...' : isEditCfg ? 'Save Changes' : 'Create Airflow'}
                </Button>
              </div>
            }
          >
            <form
              id="airflow-form"
              noValidate
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSavingConfig) return;
                const errors = validateConfigForm(cfgForm, isEditCfg ? editingConfigId : null);
                if (Object.keys(errors).length > 0) {
                  setConfigErrors(errors);
                  return;
                }

                const cleaned = {
                  label: String(cfgForm.label || '').trim(),
                  desc: String(cfgForm.desc || '').trim(),
                  clearance: String(cfgForm.clearance || '').trim(),
                  refrigerantSpec: String(cfgForm.refrigerantSpec || '').trim(),
                  leadTime: String(cfgForm.leadTime || '').trim(),
                  surcharge: Number(cfgForm.surcharge) || 0,
                  active: cfgForm.active !== false,
                };

                setIsSavingConfig(true);
                try {
                  let updated;
                  if (isEditCfg) {
                    updated = configOptions.map((item) =>
                      item.id === editingConfigId ? { ...item, ...cleaned } : item
                    );
                  } else {
                    const newItem = {
                      id: `cfg-${Date.now().toString(36)}`,
                      ...cleaned,
                    };
                    updated = [...configOptions, newItem];
                  }
                  setConfigOptions(updated);
                  MockService.saveConfigOptions(updated);
                  await syncKey(PRICING_KEYS.CONFIG, updated);
                  addToast(
                    isEditCfg
                      ? `${cleaned.label} configuration updated`
                      : `Added "${cleaned.label}" airflow mode`,
                    'success'
                  );
                  setIsAddConfigOpen(false);
                  setEditingConfigId(null);
                  setConfigEditForm(null);
                  setNewConfigForm({
                    label: '',
                    desc: '',
                    clearance: '',
                    refrigerantSpec: '',
                    leadTime: '',
                    surcharge: '0',
                    active: true,
                  });
                  setConfigErrors({});
                } finally {
                  setIsSavingConfig(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <SectionCard title="Airflow Details">
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-700 dark:text-slate-200">
                        Airflow Name <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10px] font-sans text-slate-400 tabular-nums">
                        {String(cfgForm.label || '').length}/50
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={50}
                      placeholder="e.g. Upflow / Vertical"
                      value={cfgForm.label}
                      onChange={(e) => {
                        setCfgForm((p) => ({ ...p, label: e.target.value }));
                        if (configErrors.label) setConfigErrors((p) => ({ ...p, label: undefined }));
                      }}
                      className={`w-full px-3 py-2 rounded-xl border ${configErrors.label ? 'border-red-400' : 'border-slate-200 dark:border-[#383E47]'} bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white`}
                    />
                    {configErrors.label && (
                      <p className="text-[11px] text-red-500 mt-1">{configErrors.label}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-700 dark:text-slate-200">
                        Description <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10px] font-sans text-slate-400 tabular-nums">
                        {String(cfgForm.desc || '').length}/250
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={250}
                      placeholder="Describe air discharge orientation and typical installation..."
                      value={cfgForm.desc}
                      onChange={(e) => {
                        setCfgForm((p) => ({ ...p, desc: e.target.value }));
                        if (configErrors.desc) setConfigErrors((p) => ({ ...p, desc: undefined }));
                      }}
                      className={`w-full px-3 py-2 rounded-xl border ${configErrors.desc ? 'border-red-400' : 'border-slate-200 dark:border-[#383E47]'} bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white`}
                    />
                    {configErrors.desc && (
                      <p className="text-[11px] text-red-500 mt-1">{configErrors.desc}</p>
                    )}
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="Technical Specs & Pricing">
                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Service Clearance <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      placeholder='e.g. 24" front service clearance'
                      value={cfgForm.clearance}
                      onChange={(e) => {
                        setCfgForm((p) => ({ ...p, clearance: e.target.value }));
                        if (configErrors.clearance) setConfigErrors((p) => ({ ...p, clearance: undefined }));
                      }}
                      className={`w-full px-3 py-2 rounded-xl border ${configErrors.clearance ? 'border-red-400' : 'border-slate-200 dark:border-[#383E47]'} bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white`}
                    />
                    {configErrors.clearance && (
                      <p className="text-[11px] text-red-500 mt-1">{configErrors.clearance}</p>
                    )}
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Refrigerant Line Size <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      placeholder='e.g. 3/8" Liquid / 3/4" Suction'
                      value={cfgForm.refrigerantSpec}
                      onChange={(e) => {
                        setCfgForm((p) => ({ ...p, refrigerantSpec: e.target.value }));
                        if (configErrors.refrigerantSpec) setConfigErrors((p) => ({ ...p, refrigerantSpec: undefined }));
                      }}
                      className={`w-full px-3 py-2 rounded-xl border ${configErrors.refrigerantSpec ? 'border-red-400' : 'border-slate-200 dark:border-[#383E47]'} bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white`}
                    />
                    {configErrors.refrigerantSpec && (
                      <p className="text-[11px] text-red-500 mt-1">{configErrors.refrigerantSpec}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Lead Time <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="e.g. 5–7 business days"
                        value={cfgForm.leadTime}
                        onChange={(e) => {
                          setCfgForm((p) => ({ ...p, leadTime: e.target.value }));
                          if (configErrors.leadTime) setConfigErrors((p) => ({ ...p, leadTime: undefined }));
                        }}
                        className={`w-full px-3 py-2 rounded-xl border ${configErrors.leadTime ? 'border-red-400' : 'border-slate-200 dark:border-[#383E47]'} bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white`}
                      />
                      {configErrors.leadTime && (
                        <p className="text-[11px] text-red-500 mt-1">{configErrors.leadTime}</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Price Surcharge (%) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        onKeyDown={(e) => {
                          if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
                        }}
                        value={cfgForm.surcharge}
                        onChange={(e) => {
                          setCfgForm((p) => ({ ...p, surcharge: e.target.value }));
                          if (configErrors.surcharge) setConfigErrors((p) => ({ ...p, surcharge: undefined }));
                        }}
                        className={`w-full px-3 py-2 rounded-xl border ${configErrors.surcharge ? 'border-red-400' : 'border-slate-200 dark:border-[#383E47]'} bg-white/80 dark:bg-[#22262C] text-slate-900 dark:text-white font-sans`}
                      />
                      {configErrors.surcharge && (
                        <p className="text-[11px] text-red-500 mt-1">{configErrors.surcharge}</p>
                      )}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 pt-1 cursor-pointer font-sans text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={cfgForm.active !== false}
                      onChange={(e) => setCfgForm((p) => ({ ...p, active: e.target.checked }))}
                      className="rounded accent-[#73784F]"
                    />
                    <span>Show on Website</span>
                  </label>
                </div>
              </SectionCard>
            </form>
          </SlideOverPanel>
        );
      })()}

      {/* SlideOver: Airflow Mode Details */}
      <SlideOverPanel
        isOpen={Boolean(selectedConfigDetails)}
        onClose={() => setSelectedConfigDetails(null)}
        title="Airflow Details"
        subtitle={
          selectedConfigDetails
            ? `${selectedConfigDetails.label} · ${Number(selectedConfigDetails.surcharge || 0) > 0 ? `+${Number(selectedConfigDetails.surcharge)}%` : '0%'} Surcharge`
            : ''
        }
        icon={Layers}
        footer={
          selectedConfigDetails && (
            <div className="flex items-center justify-between w-full flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setSelectedConfigDetails(null)}>
                Close
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  onClick={() => {
                    if (configOptions.length <= 1) {
                      addToast('At least one airflow mode must remain in the catalog.', 'error');
                      return;
                    }
                    setDeleteConfigTarget(selectedConfigDetails);
                  }}
                >
                  Delete
                </Button>
                <Button
                  variant="primary"
                  icon={Edit2}
                  onClick={() => {
                    const cfg = selectedConfigDetails;
                    setSelectedConfigDetails(null);
                    setIsAddConfigOpen(false);
                    setEditingConfigId(cfg.id);
                    setConfigEditForm({
                      label: cfg.label || '',
                      desc: cfg.desc || '',
                      clearance: cfg.clearance || '',
                      refrigerantSpec: cfg.refrigerantSpec || '',
                      leadTime: cfg.leadTime || '',
                      surcharge: String(cfg.surcharge ?? 0),
                      active: cfg.active !== false,
                    });
                    setConfigErrors({});
                  }}
                >
                  Edit Airflow
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedConfigDetails && (() => {
          const isActiveCfg = selectedConfigDetails.active !== false;
          const surchargeVal = Number(selectedConfigDetails.surcharge || 0);
          return (
            <div className="space-y-4">
              {/* Key Airflow & Surcharge Summary */}
              <div className="grid grid-cols-2 gap-3">
                <DetailField label="Airflow Orientation">
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white font-sans leading-snug">
                    {selectedConfigDetails.label}
                  </div>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                    No-Tech Modular Chassis
                  </span>
                </DetailField>
                <DetailField label="Surcharge & Lead-Time">
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums font-sans">
                    {surchargeVal > 0 ? `+${surchargeVal}%` : '0%'}
                  </div>
                  <span className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-semibold block mt-0.5">
                    {selectedConfigDetails.leadTime || 'Standard lead-time'}
                  </span>
                </DetailField>
              </div>

              {/* Engineering Specifications */}
              <SectionCard title="Engineering Specifications">
                <div className="space-y-3 text-xs">
                  <DetailField label="Description" value={selectedConfigDetails.desc || '—'} />
                  <div className="grid grid-cols-2 gap-3">
                    <DetailField
                      label="Clearance Requirement"
                      value={selectedConfigDetails.clearance || '—'}
                    />
                    <DetailField
                      label="Line Sizing Standard"
                      value={selectedConfigDetails.refrigerantSpec || '—'}
                    />
                  </div>
                </div>
              </SectionCard>

              {/* Catalog & Visibility */}
              <SectionCard title="Catalog & Visibility">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <DetailField label="Catalog Status">
                    <StatusPill status={isActiveCfg ? 'Active' : 'Inactive'} size="xs" />
                  </DetailField>
                  <DetailField
                    label="Website Offering"
                    value={isActiveCfg ? 'Visible on Website' : 'Hidden on Website'}
                  />
                </div>
              </SectionCard>
            </div>
          );
        })()}
      </SlideOverPanel>

      {/* Confirm Delete Airflow Mode Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteConfigTarget)}
        onClose={() => setDeleteConfigTarget(null)}
        onConfirm={confirmDeleteConfig}
        title="Delete Airflow Mode"
        message={`Are you sure you want to remove "${deleteConfigTarget?.label || ''}" from airflow configurations?`}
        confirmText="Delete Airflow Mode"
      />
    </div>
  );
};
