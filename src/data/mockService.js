// Mock Service Layer with LocalStorage persistence and reactive state
import {
  COLOR_SPECTRUM,
  INFORMATION_SOURCES,
  INSTALLATION_ENVIRONMENTS,
  MODULAR_COMPARTMENTS,
  TONNAGE_OPTIONS,
  CONFIGURATION_OPTIONS,
  TIME_SLOTS,
  REGIONS,
  RESERVATIONS_DATA,
  CONTRACTORS_DATA,
  CONTRACTOR_APPROVALS_QUEUE,
  QUESTIONNAIRE_QUESTIONS,
  CONTRACTOR_ASSESSMENTS,
  JOBS_QC_DATA,
  FLAGGED_QC_ISSUES,
  CUSTOMERS_DATA,
  CHATBOT_INQUIRIES,
  CHATBOT_SUGGESTIONS,
  CHATBOT_RESPONSES,
  USERS_AND_ROLES,
  PAYMENTS_DATA,
  SYSTEM_SETTINGS,
  FUNDING_ROUND_DATA,
  PAST_ROUNDS_DATA,
  INVESTORS_DATA,
  ALLOCATION_REQUESTS_DATA,
  DATA_ROOM_DOCUMENTS,
} from './mockData';

const STORAGE_KEYS = {
  SUPPORT_REQUESTS: 'notech_support_requests_v1',
  RESERVATIONS: 'notech_reservations_v1',
  CONTRACTORS: 'notech_contractors_v1',
  APPROVALS: 'notech_approvals_v1',
  COMPARTMENTS: 'notech_compartments_v1',
  JOBS: 'notech_jobs_v1',
  FLAGS: 'notech_flags_v1',
  CUSTOMERS: 'notech_customers_v1',
  INQUIRIES: 'notech_inquiries_v1',
  SETTINGS: 'notech_settings_v1',
  PAYMENTS: 'notech_payments_v1',
  COLORS: 'notech_colors_v2',
  PRICING: 'notech_pricing_v1',
  TIME_SLOTS: 'notech_time_slots_v1',
  SLOT_JOBS: 'notech_slot_jobs_v1',
  USERS: 'notech_users_v3',
  CHATBOT_RESPONSES: 'notech_chatbot_responses_v1',
  INVESTORS: 'notech_investors_v1',
  ALLOCATION_REQUESTS: 'notech_allocations_v1',
  FUNDING_ROUND: 'notech_funding_round_v1',
  PAST_ROUNDS: 'notech_past_rounds_v1',
  DATA_ROOM: 'notech_data_room_v1',
  CONFIG_OPTIONS: 'notech_config_options_v1',
  INFO_SOURCES: 'notech_info_sources_v1',
  INSTALL_ENVS: 'notech_install_envs_v1',
  SURFACE_FINISHES: 'notech_surface_finishes_v1',
  PANEL_TEXTURES: 'notech_panel_textures_v1',
  FINANCING_PLANS: 'notech_financing_plans_v1',
  COMPATIBILITY_QUESTIONS: 'notech_compatibility_questions_v1',
};

// Safe load from LocalStorage or initialize with default
function getStoredOrDefault(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn(`Failed to read from localStorage key ${key}`, e);
  }
  return fallback;
}

function saveStored(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn(`Failed to save to localStorage key ${key}`, e);
  }
}

export const MockService = {
  // Static Constants & Pricing Options
  getTimeSlots: () => getStoredOrDefault(STORAGE_KEYS.TIME_SLOTS, TIME_SLOTS),
  saveTimeSlots: (slots) => saveStored(STORAGE_KEYS.TIME_SLOTS, slots),
  createTimeSlot: (newSlot) => {
    const list = MockService.getTimeSlots();
    if (!list.includes(newSlot)) {
      const updated = [...list, newSlot];
      saveStored(STORAGE_KEYS.TIME_SLOTS, updated);
      return updated;
    }
    return list;
  },
  deleteTimeSlot: (slotName) => {
    const list = MockService.getTimeSlots();
    const updated = list.filter(s => s !== slotName);
    saveStored(STORAGE_KEYS.TIME_SLOTS, updated);
    return updated;
  },

  // Pricing / Tonnage
  getTonnageOptions: () => getStoredOrDefault(STORAGE_KEYS.PRICING, TONNAGE_OPTIONS),
  saveTonnageOptions: (list) => saveStored(STORAGE_KEYS.PRICING, list),
  updateTonnageOption: (id, updates) => {
    const list = MockService.getTonnageOptions();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.PRICING, updated);
    return updated;
  },
  createTonnageOption: (newOption) => {
    const list = MockService.getTonnageOptions();
    const item = {
      id: newOption.id || `${parseFloat(newOption.tonnage || 3.5).toFixed(1)}`,
      label: newOption.label || `${newOption.tonnage} Ton`,
      coverage: newOption.coverage || '1,400 – 1,800 sq ft',
      idealFor: newOption.idealFor || 'Custom Residential Build',
      basePrice: Number(newOption.basePrice) || 6400,
      monthlyPrice: Number(newOption.monthlyPrice) || Math.round((Number(newOption.basePrice) || 6400) / 24),
      isPopular: !!newOption.isPopular,
      status: newOption.status || 'Active',
    };
    const updated = [...list, item];
    saveStored(STORAGE_KEYS.PRICING, updated);
    return item;
  },
  deleteTonnageOption: (id) => {
    const list = MockService.getTonnageOptions();
    const updated = list.filter(item => item.id !== id);
    saveStored(STORAGE_KEYS.PRICING, updated);
    return updated;
  },

  getConfigOptions: () => getStoredOrDefault(STORAGE_KEYS.CONFIG_OPTIONS, CONFIGURATION_OPTIONS),
  saveConfigOptions: (list) => saveStored(STORAGE_KEYS.CONFIG_OPTIONS, list),
  getInformationSources: () => getStoredOrDefault(
    STORAGE_KEYS.INFO_SOURCES,
    INFORMATION_SOURCES.map((label, idx) => ({ id: `src-${idx + 1}`, label, active: true }))
  ),
  saveInformationSources: (list) => saveStored(STORAGE_KEYS.INFO_SOURCES, list),
  getInstallationEnvironments: () => getStoredOrDefault(
    STORAGE_KEYS.INSTALL_ENVS,
    INSTALLATION_ENVIRONMENTS.map((label, idx) => ({ id: `env-${idx + 1}`, label, active: true }))
  ),
  saveInstallationEnvironments: (list) => saveStored(STORAGE_KEYS.INSTALL_ENVS, list),
  getSurfaceFinishes: () => getStoredOrDefault(STORAGE_KEYS.SURFACE_FINISHES, [
    { id: 'Matte Powder-Coat', label: 'Matte Powder-Coat', overlay: 'bg-black/10', active: true },
    { id: 'Satin', label: 'Satin', overlay: 'bg-gradient-to-tr from-black/20 via-transparent to-white/15', active: true },
    { id: 'Semi-Gloss', label: 'Semi-Gloss', overlay: 'bg-gradient-to-br from-white/30 via-transparent to-black/25', active: true },
    { id: 'Anodized', label: 'Anodized', overlay: 'bg-gradient-to-r from-white/20 via-black/10 to-white/20', active: true },
  ]),
  saveSurfaceFinishes: (list) => saveStored(STORAGE_KEYS.SURFACE_FINISHES, list),
  getPanelTextures: () => getStoredOrDefault(STORAGE_KEYS.PANEL_TEXTURES, [
    { id: 'Smooth', label: 'Smooth', bgImage: 'none', active: true },
    {
      id: 'Brushed Metal',
      label: 'Brushed Metal',
      bgImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
      active: true,
    },
    {
      id: 'Ribbed',
      label: 'Architectural Ribbed',
      bgImage: 'repeating-linear-gradient(180deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 2px, transparent 2px, transparent 8px)',
      active: true,
    },
    {
      id: 'Fine Grain',
      label: 'Fine Grain',
      bgImage: 'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)',
      active: true,
    },
  ]),
  savePanelTextures: (list) => saveStored(STORAGE_KEYS.PANEL_TEXTURES, list),
  getFinancingPlans: () => getStoredOrDefault(STORAGE_KEYS.FINANCING_PLANS, [
    {
      id: 'plan-24m',
      name: '24-Month Plan',
      monthlyPrice: 270,
      durationMonths: 24,
      apr: 0,
      subtitle: '0.00% APR ($6,500 total)',
      active: true,
    },
    {
      id: 'plan-48m',
      name: '48-Month Plan',
      monthlyPrice: 149,
      durationMonths: 48,
      apr: 4.99,
      subtitle: '4.99% APR ($7,152 total)',
      active: true,
    },
    {
      id: 'plan-swap',
      name: 'Modular Swap Plan',
      monthlyPrice: 45,
      durationMonths: 0,
      apr: 0,
      subtitle: 'Subscription compartment refresh',
      active: true,
    },
  ]),
  saveFinancingPlans: (list) => saveStored(STORAGE_KEYS.FINANCING_PLANS, list),
  getCompatibilityQuestions: () => getStoredOrDefault(STORAGE_KEYS.COMPATIBILITY_QUESTIONS, [
    {
      id: 'compat-1',
      stepLabel: 'Space & Clearance',
      question: 'Is there enough room around the unit to install it and service it later?',
      options: ['Yes, there is enough room', 'Not sure, I need a site visit'],
      optional: false,
      active: true,
    },
    {
      id: 'compat-2',
      stepLabel: 'Fuel Source',
      question: 'What fuel will the system use?',
      options: ['Natural Gas', 'Propane', 'Not sure'],
      optional: false,
      active: true,
    },
    {
      id: 'compat-3',
      stepLabel: 'Electrical Power',
      question: 'What type of electrical power is available at the installation area?',
      options: ['208/230V Single-Phase', '208V 3-Phase Commercial', 'Not sure'],
      optional: false,
      active: true,
    },
    {
      id: 'compat-4',
      stepLabel: 'Unit Distance',
      question: 'Roughly how far will the indoor unit be from the outdoor unit?',
      options: ['Under 80 ft', 'Over 80 ft', 'Not sure'],
      optional: true,
      active: true,
    },
    {
      id: 'compat-5',
      stepLabel: 'Support Platform',
      question: "Will the unit sit on a strong, level platform made of 2'x6' wood or equivalent steel?",
      options: ['Yes', 'No, I need help with this', 'Not sure'],
      optional: false,
      active: true,
    },
  ]),
  saveCompatibilityQuestions: (list) => saveStored(STORAGE_KEYS.COMPATIBILITY_QUESTIONS, list),
  getRegions: () => REGIONS,
  getQuestionnaire: () => QUESTIONNAIRE_QUESTIONS,
  getAssessments: () => CONTRACTOR_ASSESSMENTS,
  getChatbotSuggestions: () => CHATBOT_SUGGESTIONS,
  getChatbotResponses: () => getStoredOrDefault(STORAGE_KEYS.CHATBOT_RESPONSES, CHATBOT_RESPONSES),
  saveChatbotResponses: (responses) => saveStored(STORAGE_KEYS.CHATBOT_RESPONSES, responses),
  getUsersAndRoles: () => getStoredOrDefault(STORAGE_KEYS.USERS, USERS_AND_ROLES),
  createUser: (newUser) => {
    const list = MockService.getUsersAndRoles();
    const item = {
      id: `usr-${Date.now().toString(36)}`,
      name: newUser.name,
      role: newUser.role || 'Customer',
      email: newUser.email,
      phone: newUser.phone || '(555) 019-4821',
      hub: newUser.hub || 'NorCal Assembly Hub',
      avatar: newUser.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160&auto=format&fit=crop&q=80',
      permissions: newUser.permissions || ['View Reservation & Batch Tracking', 'Support Inquiries & Chatbot'],
      securityTier: newUser.securityTier || 'Tier 4 (Verified User)',
      authorityStatus: 'Active',
      lastActive: 'Just now',
      joinedDate: new Date().toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' }),
      recentActivity: [
        {
          id: `act-${Date.now()}`,
          action: 'Platform user account registered and initialized',
          timestamp: 'Just now',
          type: 'account',
          status: 'Active',
        },
      ],
    };
    const updated = [item, ...list];
    saveStored(STORAGE_KEYS.USERS, updated);
    return item;
  },
  deleteUser: (id) => {
    const list = MockService.getUsersAndRoles();
    const updated = list.filter(u => u.id !== id);
    saveStored(STORAGE_KEYS.USERS, updated);
    return updated;
  },
  updateUser: (id, updates) => {
    const list = MockService.getUsersAndRoles();
    const updated = list.map(u => u.id === id ? { ...u, ...updates } : u);
    saveStored(STORAGE_KEYS.USERS, updated);
    return updated;
  },

  // Colors
  getColors: () => getStoredOrDefault(STORAGE_KEYS.COLORS, COLOR_SPECTRUM),
  saveColors: (colors) => saveStored(STORAGE_KEYS.COLORS, colors),

  // Reservations
  getReservations: () => getStoredOrDefault(STORAGE_KEYS.RESERVATIONS, RESERVATIONS_DATA),
  updateReservation: (id, updates) => {
    const list = MockService.getReservations();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.RESERVATIONS, updated);
    return updated;
  },
  deleteReservation: (id) => {
    const list = MockService.getReservations();
    const updated = list.filter(item => item.id !== id);
    saveStored(STORAGE_KEYS.RESERVATIONS, updated);
    return updated;
  },
  createReservation: (newRes) => {
    const list = MockService.getReservations();
    const item = {
      ...newRes,
      id: `NT-RES-2026-${Math.floor(100 + Math.random() * 900)}`,
      batchNumber: `NT-BATCH-2026-${Math.floor(100 + Math.random() * 900)}`,
      status: newRes.status || 'In Production',
      productionProgressPercent: newRes.productionProgressPercent || 25,
      productionStage: newRes.productionStage || 'Reservation',
      feeStatus: newRes.feeStatus || 'Paid',
      reservationFee: newRes.reservationFee || 200,
      timeline: [
        { step: '$200 Deposit Confirmed', date: new Date().toLocaleString(), completed: true },
        { step: 'Production Batch Assigned', date: new Date().toLocaleString(), completed: true },
        { step: 'Chassis & Sub-Assembly Initiated', date: 'Pending', completed: false, current: true },
        { step: 'Confirmation Email Dispatched', date: 'Pending', completed: false },
      ]
    };
    const updated = [item, ...list];
    saveStored(STORAGE_KEYS.RESERVATIONS, updated);
    return item;
  },

  // Compartments
  getCompartments: () => getStoredOrDefault(STORAGE_KEYS.COMPARTMENTS, MODULAR_COMPARTMENTS),
  updateCompartment: (id, updates) => {
    const list = MockService.getCompartments();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.COMPARTMENTS, updated);
    return updated;
  },

  // Contractors
  getContractors: () => getStoredOrDefault(STORAGE_KEYS.CONTRACTORS, CONTRACTORS_DATA),
  updateContractor: (id, updates) => {
    const list = MockService.getContractors();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.CONTRACTORS, updated);
    return updated;
  },
  deleteContractor: (id) => {
    const list = MockService.getContractors();
    const updated = list.filter(item => item.id !== id);
    saveStored(STORAGE_KEYS.CONTRACTORS, updated);
    return updated;
  },
  createContractor: (newContractor) => {
    const list = MockService.getContractors();
    const certNum = Math.floor(1000 + Math.random() * 9000);
    const item = {
      id: `c${list.length + 1}`,
      name: newContractor.name,
      company: newContractor.company,
      rating: Number(newContractor.rating) || 5.0,
      reviewCount: 0,
      epaLicense: newContractor.epaLicense || 'EPA-Universal #8829101',
      stateLicense: newContractor.stateLicense || 'HVAC-LIC #CA-891022',
      experienceYears: Number(newContractor.experienceYears) || 5,
      distanceMiles: Number(newContractor.distanceMiles) || 10,
      phone: newContractor.phone || '(555) 000-0000',
      email: newContractor.email || 'contractor@example.com',
      avatar: newContractor.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&auto=format&fit=crop&q=80',
      verifiedByLocalMechanical: true,
      localMechanicalCertId: `NT-CERT-2026-${certNum}`,
      approvalDate: new Date().toISOString().split('T')[0],
      insuranceVerified: true,
      insuranceCarrier: newContractor.insuranceCarrier || 'Travelers Commercial (No-Tech HVAC Systems Listed)',
      status: newContractor.status || 'Available',
      specialties: newContractor.specialties || ['Modular Compartment Swaps', 'Airflow Diagnostics'],
      recentFeedback: 'Newly certified by Contractor Authorization Team.',
      unselectCount: 0,
      unselectReports: [],
      videoCompleted: true,
      questionnaireScore: 10,
      totalJobsCompleted: 0,
      flaggedIssues: 0
    };
    const updated = [item, ...list];
    saveStored(STORAGE_KEYS.CONTRACTORS, updated);
    return item;
  },

  // Contractor Approvals Queue
  getApprovals: () => getStoredOrDefault(STORAGE_KEYS.APPROVALS, CONTRACTOR_APPROVALS_QUEUE),
  updateApproval: (id, updates) => {
    const list = MockService.getApprovals();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.APPROVALS, updated);
    return updated;
  },
  approveContractor: (appId) => {
    const list = MockService.getApprovals();
    const app = list.find(a => a.id === appId);
    if (!app) return list;

    const certId = `NT-CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const updatedApprovals = list.map(a => a.id === appId ? {
      ...a,
      status: 'Approved',
      certificateId: certId,
      statusNotes: `Approved by Contractor Authorization Team. Certificate ${certId} issued.`,
      allVerified: true,
      documents: a.documents.map(d => ({ ...d, verified: true, verifiedAt: new Date().toISOString().split('T')[0] }))
    } : a);
    saveStored(STORAGE_KEYS.APPROVALS, updatedApprovals);

    // Also add or activate in Contractors directory
    const contractors = MockService.getContractors();
    const existing = contractors.find(c => c.name.toLowerCase().includes(app.contractorName.toLowerCase()));
    if (!existing) {
      const newContractor = {
        id: `c${contractors.length + 1}`,
        name: app.contractorName,
        company: app.company,
        rating: 5.0,
        reviewCount: 0,
        epaLicense: 'EPA-Universal #8829101',
        stateLicense: 'HVAC-LIC #CA-891022',
        experienceYears: 8,
        distanceMiles: 6.2,
        phone: app.phone,
        email: app.email,
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=160&auto=format&fit=crop&q=80',
        verifiedByLocalMechanical: true,
        localMechanicalCertId: certId,
        approvalDate: new Date().toISOString().split('T')[0],
        insuranceVerified: true,
        insuranceCarrier: 'Travelers Commercial (No-Tech HVAC Systems Listed)',
        status: 'Available',
        specialties: ['Modular Compartment Swaps', 'Airflow Diagnostics'],
        recentFeedback: 'Newly certified by Contractor Authorization Team.',
        unselectCount: 0,
        unselectReports: [],
        videoCompleted: true,
        questionnaireScore: app.questionnaireScore || 10,
        totalJobsCompleted: 0,
        flaggedIssues: 0
      };
      saveStored(STORAGE_KEYS.CONTRACTORS, [newContractor, ...contractors]);
    }
    return updatedApprovals;
  },

  // Jobs & QC
  getJobs: () => getStoredOrDefault(STORAGE_KEYS.JOBS, JOBS_QC_DATA),
  updateJob: (id, updates) => {
    const list = MockService.getJobs();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.JOBS, updated);
    return updated;
  },
  getSlotJobs: (fallback) => getStoredOrDefault(STORAGE_KEYS.SLOT_JOBS, fallback),
  saveSlotJobs: (jobs) => saveStored(STORAGE_KEYS.SLOT_JOBS, jobs),
  getFlags: () => getStoredOrDefault(STORAGE_KEYS.FLAGS, FLAGGED_QC_ISSUES),
  resolveFlag: (flagId) => {
    const list = MockService.getFlags();
    const updated = list.map(f => f.id === flagId ? { ...f, status: 'Resolved' } : f);
    saveStored(STORAGE_KEYS.FLAGS, updated);
    return updated;
  },

  // Customers
  getCustomers: () => getStoredOrDefault(STORAGE_KEYS.CUSTOMERS, CUSTOMERS_DATA),
  updateCustomer: (id, updates) => {
    const list = MockService.getCustomers();
    const updated = list.map(c => c.id === id ? { ...c, ...updates } : c);
    saveStored(STORAGE_KEYS.CUSTOMERS, updated);
    return updated;
  },
  createCustomer: (newCust) => {
    const list = MockService.getCustomers();
    const item = {
      id: `cust-${list.length + 101}`,
      name: newCust.name,
      email: newCust.email,
      phone: newCust.phone || '(555) 123-4567',
      address: newCust.address || '100 Main Street',
      city: newCust.city || 'Sacramento',
      state: newCust.state || 'CA',
      zip: newCust.zip || '95814',
      batchNumber: newCust.batchNumber || `NT-BATCH-2026-${Math.floor(100 + Math.random() * 900)}`,
      reservationId: `NT-RES-2026-${Math.floor(100 + Math.random() * 900)}`,
      tonnage: newCust.tonnage || '3.0 Ton',
      configuration: newCust.configuration || 'Upflow Configuration',
      panelColor: newCust.panelColor || '#373A3C',
      panelColorName: newCust.panelColorName || 'Dark Gray (Default)',
      assignedContractor: newCust.assignedContractor || 'Marcus Vance, Vance Mechanical Services',
      installStatus: newCust.installStatus || 'In Production',
      joinedDate: new Date().toISOString().split('T')[0],
      unselectHistory: [],
      notes: [{ date: new Date().toISOString().split('T')[0], author: 'System', text: 'Customer account created via Admin Console' }]
    };
    const updated = [item, ...list];
    saveStored(STORAGE_KEYS.CUSTOMERS, updated);
    return item;
  },
  deleteCustomer: (id) => {
    const list = MockService.getCustomers();
    const updated = list.filter(c => c.id !== id);
    saveStored(STORAGE_KEYS.CUSTOMERS, updated);
    return updated;
  },
  addCustomerNote: (id, text, author = 'Admin') => {
    const list = MockService.getCustomers();
    const updated = list.map(c => {
      if (c.id === id) {
        return {
          ...c,
          notes: [{ date: new Date().toISOString().split('T')[0], author, text }, ...(c.notes || [])]
        };
      }
      return c;
    });
    saveStored(STORAGE_KEYS.CUSTOMERS, updated);
    return updated;
  },

  // Inquiries
  getInquiries: () => getStoredOrDefault(STORAGE_KEYS.INQUIRIES, CHATBOT_INQUIRIES),
  createInquiry: (data) => {
    const list = MockService.getInquiries();
    const newId = `inq-${Math.floor(900 + list.length + 1)}`;
    const newInquiry = {
      id: newId,
      fromName: data.fromName || 'Customer',
      fromEmail: data.fromEmail || '',
      role: data.role || 'Customer',
      topic: data.topic || 'General Inquiry',
      message: data.message || '',
      status: data.status || 'Open',
      priority: data.priority || 'Medium',
      timestamp: new Date().toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' }) + ' ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      assignedTo: 'Support Operations',
      replies: [],
    };
    const updated = [newInquiry, ...list];
    saveStored(STORAGE_KEYS.INQUIRIES, updated);
    return newInquiry;
  },
  updateInquiry: (id, updates) => {
    const list = MockService.getInquiries();
    const updated = list.map(inq => inq.id === id ? { ...inq, ...updates } : inq);
    saveStored(STORAGE_KEYS.INQUIRIES, updated);
    return updated;
  },
  updateInquiryStatus: (id, status) => {
    const list = MockService.getInquiries();
    const updated = list.map(inq => inq.id === id ? { ...inq, status } : inq);
    saveStored(STORAGE_KEYS.INQUIRIES, updated);
    return updated;
  },
  deleteInquiry: (id) => {
    const list = MockService.getInquiries();
    const updated = list.filter(inq => inq.id !== id);
    saveStored(STORAGE_KEYS.INQUIRIES, updated);
    return updated;
  },
  addInquiryReply: (id, text) => {
    const list = MockService.getInquiries();
    const updated = list.map(inq => {
      if (inq.id === id) {
        return {
          ...inq,
          status: 'In Progress',
          replies: [...(inq.replies || []), { author: 'Admin Operations', text, date: new Date().toLocaleString() }]
        };
      }
      return inq;
    });
    saveStored(STORAGE_KEYS.INQUIRIES, updated);
    return updated;
  },

  // Website Support Requests ("Send Us a Message" form)
  getSupportRequests: () => {
    const defaultRequests = [
      {
        id: 'SUP-1041',
        fullName: 'Marcus Vance',
        email: 'marcus.vance@vancebuild.com',
        supportTopic: 'System Selection & Tonnage',
        batchOrderId: 'NT-Batch-2026-000483',
        message: 'We are sizing a 4-ton modular unit for a 2,400 sq ft commercial office in Austin. Can you confirm if the dual-compartment configuration supports zone-level telemetry?',
        status: 'Open',
        createdAt: '2026-12-08 09:42 AM',
        replies: [],
      },
      {
        id: 'SUP-1040',
        fullName: 'Elena Rostova',
        email: 'elena.r@horizonproperties.io',
        supportTopic: 'Batch & Reservation Status',
        batchOrderId: 'NT-Batch-2026-000479',
        message: 'Checking on the dispatch ETA for our reserved batch of 6 residential units scheduled for Dallas installation next week.',
        status: 'In Progress',
        createdAt: '2026-12-07 04:15 PM',
        replies: [
          {
            id: 'rep-1',
            sender: 'Admin Operations',
            body: 'Hi Elena, your batch NT-Batch-2026-000479 cleared QC inspection today and is queued for carrier pickup tomorrow morning.',
            sentAt: '2026-12-07 05:02 PM',
          },
        ],
      },
      {
        id: 'SUP-1039',
        fullName: 'David Chen',
        email: 'dchen@summitmechanical.net',
        supportTopic: 'Contractor Installation',
        batchOrderId: 'NT-Batch-2026-000462',
        message: 'Need the updated torque specification sheet for the rooftop mounting bracket before our crew arrives on site.',
        status: 'In Progress',
        createdAt: '2026-12-06 01:20 PM',
        replies: [
          {
            id: 'rep-2',
            sender: 'Admin Operations',
            body: 'Sent the Rev-C mounting spec PDF to your email. Please confirm if you need the 480V wiring diagram as well.',
            sentAt: '2026-12-06 02:10 PM',
          },
        ],
      },
      {
        id: 'SUP-1038',
        fullName: 'Sarah Jenkins',
        email: 'sjenkins@greenleafhomes.com',
        supportTopic: 'Billing & Deposits',
        batchOrderId: '',
        message: 'Could you resend the paid deposit receipt for our November reservation? Our accounting team needs it for quarterly reconciliation.',
        status: 'Resolved',
        createdAt: '2026-12-05 11:05 AM',
        replies: [
          {
            id: 'rep-3',
            sender: 'Admin Operations',
            body: 'Hi Sarah, we have re-issued and emailed the itemized deposit receipt to sjenkins@greenleafhomes.com.',
            sentAt: '2026-12-05 11:34 AM',
          },
        ],
      },
    ];
    return getStoredOrDefault(STORAGE_KEYS.SUPPORT_REQUESTS, defaultRequests);
  },
  updateSupportRequestStatus: (id, status) => {
    const list = MockService.getSupportRequests();
    const updated = list.map((req) => (req.id === id ? { ...req, status } : req));
    saveStored(STORAGE_KEYS.SUPPORT_REQUESTS, updated);
    return updated;
  },
  replyToSupportRequest: (id, body, sender = 'Admin Operations') => {
    const list = MockService.getSupportRequests();
    const updated = list.map((req) => {
      if (req.id !== id) return req;
      const newReply = {
        id: `rep-${Date.now()}`,
        sender,
        body,
        sentAt: new Date().toLocaleString(),
      };
      return {
        ...req,
        status: req.status === 'Open' ? 'In Progress' : req.status,
        replies: [...(req.replies || []), newReply],
      };
    });
    saveStored(STORAGE_KEYS.SUPPORT_REQUESTS, updated);
    return updated;
  },
  deleteSupportRequest: (id) => {
    const list = MockService.getSupportRequests();
    const updated = list.filter((req) => req.id !== id);
    saveStored(STORAGE_KEYS.SUPPORT_REQUESTS, updated);
    return updated;
  },

  // Payments
  getPayments: () => getStoredOrDefault(STORAGE_KEYS.PAYMENTS, PAYMENTS_DATA),
  refundPayment: (txId) => {
    const list = MockService.getPayments();
    const updated = list.map(p => p.id === txId ? { ...p, status: 'Refunded' } : p);
    saveStored(STORAGE_KEYS.PAYMENTS, updated);
    return updated;
  },
  updatePayment: (txId, updates) => {
    const list = MockService.getPayments();
    const updated = list.map(p => p.id === txId ? { ...p, ...updates } : p);
    saveStored(STORAGE_KEYS.PAYMENTS, updated);
    return updated;
  },
  deletePayment: (txId) => {
    const list = MockService.getPayments();
    const updated = list.filter(p => p.id !== txId);
    saveStored(STORAGE_KEYS.PAYMENTS, updated);
    return updated;
  },

  // Settings
  getSettings: () => getStoredOrDefault(STORAGE_KEYS.SETTINGS, SYSTEM_SETTINGS),
  updateSettings: (updates) => {
    const current = MockService.getSettings();
    const updated = { ...current, ...updates };
    saveStored(STORAGE_KEYS.SETTINGS, updated);
    return updated;
  },

  // Investors
  getInvestors: () => getStoredOrDefault(STORAGE_KEYS.INVESTORS, INVESTORS_DATA),
  createInvestor: (data) => {
    const list = MockService.getInvestors();
    const item = {
      ...data,
      id: `inv-${Date.now()}`,
    };
    const updated = [item, ...list];
    saveStored(STORAGE_KEYS.INVESTORS, updated);
    return item;
  },
  updateInvestor: (id, updates) => {
    const list = MockService.getInvestors();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.INVESTORS, updated);
    return updated;
  },
  deleteInvestor: (id) => {
    const list = MockService.getInvestors();
    const updated = list.filter(item => item.id !== id);
    saveStored(STORAGE_KEYS.INVESTORS, updated);
    return updated;
  },

  // Allocation Requests
  getAllocationRequests: () => getStoredOrDefault(STORAGE_KEYS.ALLOCATION_REQUESTS, ALLOCATION_REQUESTS_DATA),
  updateAllocationRequest: (id, updates) => {
    const list = MockService.getAllocationRequests();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.ALLOCATION_REQUESTS, updated);
    return updated;
  },
  updateAllocationRequestStatus: (id, status, note) => {
    const list = MockService.getAllocationRequests();
    const today = new Date().toISOString().split('T')[0];
    const updated = list.map(item => {
      if (item.id === id) {
        const timeline = [...(item.timeline || []), { date: today, status, note: note || `Status updated to ${status}` }];
        return { ...item, status, note: note || item.note, timeline };
      }
      return item;
    });
    saveStored(STORAGE_KEYS.ALLOCATION_REQUESTS, updated);
    return updated;
  },
  deleteAllocationRequest: (id) => {
    const list = MockService.getAllocationRequests();
    const updated = list.filter(item => item.id !== id);
    saveStored(STORAGE_KEYS.ALLOCATION_REQUESTS, updated);
    return updated;
  },

  // Funding Round & Multiple Rounds Support
  getFundingRound: () => getStoredOrDefault(STORAGE_KEYS.FUNDING_ROUND, FUNDING_ROUND_DATA),
  getPastFundingRounds: () => getStoredOrDefault(STORAGE_KEYS.PAST_ROUNDS, PAST_ROUNDS_DATA),
  savePastFundingRounds: (rounds) => saveStored(STORAGE_KEYS.PAST_ROUNDS, rounds),

  updateFundingRound: (updates) => {
    const current = MockService.getFundingRound();
    const updated = { ...current, ...updates };

    // When a round is set to Closed, move it to the Past Rounds table
    if (updates.status === 'Closed') {
      const pastList = MockService.getPastFundingRounds();
      const raisedAmount = updates.raised !== undefined
        ? updates.raised
        : MockService.getCommittedCapital(current.name);
      
      const closedRound = {
        ...updated,
        status: 'Closed',
        raised: raisedAmount,
        closedOn: updates.closedOn || updated.closedOn || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      };

      const filteredPast = pastList.filter(r => r.id !== closedRound.id && r.name !== closedRound.name);
      saveStored(STORAGE_KEYS.PAST_ROUNDS, [closedRound, ...filteredPast]);
    }

    saveStored(STORAGE_KEYS.FUNDING_ROUND, updated);
    return updated;
  },

  startNewFundingRound: (newRoundData) => {
    const current = MockService.getFundingRound();
    if (current && current.status === 'Open') {
      throw new Error('Close the current round first');
    }

    const newRound = {
      id: `round-${Date.now()}`,
      name: newRoundData.name,
      status: 'Open',
      targetRaise: Number(newRoundData.targetRaise) || 6000000,
      baseCommitted: 0, // starts at $0 committed
      margin: Number(newRoundData.margin) || 42.0,
      swapRevenuePerUnit: Number(newRoundData.swapRevenuePerUnit) || 680,
      activeBatch: newRoundData.activeBatch || '#NT-BATCH-2026-085',
      loggedSwaps: '0 Verified',
      closedOn: null,
      notes: newRoundData.notes || '',
    };

    saveStored(STORAGE_KEYS.FUNDING_ROUND, newRound);
    return newRound;
  },

  getCommittedCapital: (targetRoundName) => {
    const round = MockService.getFundingRound();
    const roundName = targetRoundName || round?.name;
    const requests = MockService.getAllocationRequests();
    
    // Allocation requests belong to a round; only count approved requests for this round
    const approvedTotal = requests
      .filter(r => r.status === 'Approved' && (!roundName || r.round === roundName))
      .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    
    const base = (round && (!roundName || round.name === roundName)) ? (Number(round.baseCommitted) || 0) : 0;
    return base + approvedTotal;
  },

  // Data Room Documents
  getDataRoomDocuments: () => getStoredOrDefault(STORAGE_KEYS.DATA_ROOM, DATA_ROOM_DOCUMENTS),
  createDocument: (data) => {
    const list = MockService.getDataRoomDocuments();
    const item = {
      ...data,
      id: `doc-${Date.now()}`,
      updatedOn: data.updatedOn || new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    };
    const updated = [item, ...list];
    saveStored(STORAGE_KEYS.DATA_ROOM, updated);
    return item;
  },
  updateDocument: (id, updates) => {
    const list = MockService.getDataRoomDocuments();
    const updated = list.map(item => item.id === id ? { ...item, ...updates } : item);
    saveStored(STORAGE_KEYS.DATA_ROOM, updated);
    return updated;
  },
  deleteDocument: (id) => {
    const list = MockService.getDataRoomDocuments();
    const updated = list.filter(item => item.id !== id);
    saveStored(STORAGE_KEYS.DATA_ROOM, updated);
    return updated;
  },

  // Reset to factory mock data
  resetAll: () => {
    Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
  }
};
