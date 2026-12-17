import { supabase, isSupabaseConfigured } from './supabase';

const mapCompartmentRow = (row) => ({
  id: row.id,
  name: row.name,
  shortName: row.short_name || row.name,
  category: row.category || 'Mechanical Subsystem',
  rfidTag: row.rfid_tag || '',
  replacementCycle: row.replacement_cycle || '5-7 Years',
  health: Number(row.health ?? 100),
  stockCount: Number(row.stock_count ?? 0),
  price: Number(row.price ?? 0),
  status: row.status || 'Active',
  iconName: row.icon_name || 'Box',
  description: row.description || '',
  specs: row.specs || '',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapInstalledUnitRow = (row) => ({
  id: row.id,
  unitSerial: row.unit_serial,
  reservationId: row.reservation_id || null,
  customerId: row.customer_id || null,
  customerName: row.customer_name || 'Customer',
  customerEmail: row.customer_email || '',
  installAddress: row.install_address || '—',
  region: row.region || '—',
  contractorId: row.contractor_id || null,
  contractorName: row.contractor_name || 'Unassigned',
  tonnage: row.tonnage || '3.0 Ton',
  airflowConfig: row.airflow_config || 'Upflow',
  assemblyStatus: row.assembly_status || 'Assembling',
  bayRfids: Array.isArray(row.bay_rfids) ? row.bay_rfids : [],
  installedAt: row.installed_at || null,
  warrantyExpiresAt: row.warranty_expires_at || null,
  lastServiceAt: row.last_service_at || null,
  nextServiceDue: row.next_service_due || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapMaintenanceRow = (row) => ({
  id: row.id,
  requestCode: row.request_code,
  unitId: row.unit_id,
  unitSerial: row.unit_serial || '—',
  customerId: row.customer_id || null,
  customerName: row.customer_name || 'Customer',
  installAddress: row.install_address || '—',
  contractorId: row.contractor_id || null,
  contractorName: row.contractor_name || 'Unassigned',
  requestType: row.request_type || 'Preventive',
  bayType: row.bay_type || 'MERV-13 Filtration',
  issueNotes: row.issue_notes || '',
  status: row.status || 'Requested',
  scheduledDate: row.scheduled_date || '',
  timeSlot: row.time_slot || '',
  oldRfidTag: row.old_rfid_tag || '',
  newRfidTag: row.new_rfid_tag || '',
  deltaT: row.delta_t != null ? Number(row.delta_t) : null,
  completedAt: row.completed_at || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function fetchCompartmentsFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('compartments')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map(mapCompartmentRow);
}

export async function createCompartmentInSupabase(comp) {
  if (!supabase) throw new Error('Supabase is not configured');
  const id = comp.id || `comp-${Date.now()}`;
  const stockCount = Number(comp.stockCount ?? 20);
  const status = comp.status || 'Active';
  const payload = {
    id,
    name: comp.name.trim(),
    short_name: (comp.shortName || comp.name).trim(),
    category: comp.category || 'Mechanical Subsystem',
    rfid_tag: comp.rfidTag.trim(),
    replacement_cycle: comp.replacementCycle || '5-7 Years',
    health: Number(comp.health ?? 100),
    stock_count: stockCount,
    price: Number(comp.price ?? 850),
    status,
    icon_name: comp.iconName || 'Box',
    description: comp.description || '',
    specs: comp.specs || '',
  };
  const { data, error } = await supabase
    .from('compartments')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;
  return mapCompartmentRow(data);
}

export async function updateCompartmentInSupabase(id, updates) {
  if (!supabase) throw new Error('Supabase is not configured');
  const payload = { updated_at: new Date().toISOString() };
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.shortName !== undefined) payload.short_name = updates.shortName;
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.rfidTag !== undefined) payload.rfid_tag = updates.rfidTag;
  if (updates.replacementCycle !== undefined) payload.replacement_cycle = updates.replacementCycle;
  if (updates.health !== undefined) payload.health = Number(updates.health);
  if (updates.stockCount !== undefined) {
    payload.stock_count = Number(updates.stockCount);
  }
  if (updates.price !== undefined) payload.price = Number(updates.price);
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.specs !== undefined) payload.specs = updates.specs;

  const { data, error } = await supabase
    .from('compartments')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return mapCompartmentRow(data);
}

export async function deleteCompartmentInSupabase(id) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { error } = await supabase.from('compartments').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchInstalledUnitsFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('installed_units')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapInstalledUnitRow);
}

export async function upsertInstalledUnitInSupabase(unit) {
  if (!supabase) throw new Error('Supabase is not configured');
  const payload = {
    unit_serial: unit.unitSerial.trim(),
    reservation_id: unit.reservationId || null,
    customer_id: unit.customerId || null,
    customer_name: unit.customerName || '',
    customer_email: unit.customerEmail || '',
    install_address: unit.installAddress || '',
    region: unit.region || '',
    contractor_id: unit.contractorId || null,
    contractor_name: unit.contractorName || '',
    tonnage: unit.tonnage || '3.0 Ton',
    airflow_config: unit.airflowConfig || 'Upflow',
    assembly_status: unit.assemblyStatus || 'Assembling',
    bay_rfids: Array.isArray(unit.bayRfids) ? unit.bayRfids : [],
    installed_at: unit.installedAt || null,
    warranty_expires_at: unit.warrantyExpiresAt || null,
    last_service_at: unit.lastServiceAt || null,
    next_service_due: unit.nextServiceDue || null,
    updated_at: new Date().toISOString(),
  };

  if (unit.id) {
    const { data, error } = await supabase
      .from('installed_units')
      .update(payload)
      .eq('id', unit.id)
      .select('*')
      .single();
    if (error) throw error;
    return mapInstalledUnitRow(data);
  }

  const { data, error } = await supabase
    .from('installed_units')
    .upsert(payload, { onConflict: 'unit_serial' })
    .select('*')
    .single();
  if (error) throw error;
  return mapInstalledUnitRow(data);
}

export async function syncReservationStageFromUnit(reservationId, assemblyStatus) {
  if (!isSupabaseConfigured || !supabase || !reservationId) return;
  const stageMap = {
    Assembling: { production_stage: 'Assembly & Pre-Calibration', production_progress: 40, defaultStatus: 'In Production' },
    Tagged: { production_stage: 'Quality Check', production_progress: 65, defaultStatus: 'In Production' },
    'At Depot': { production_stage: 'Ready', production_progress: 85, defaultStatus: 'In Production' },
  };
  const target = stageMap[assemblyStatus];
  if (!target) return;

  const { data: current } = await supabase
    .from('reservations')
    .select('status')
    .eq('id', reservationId)
    .maybeSingle();

  const nextStatus =
    current?.status === 'Scheduled'
      ? 'Scheduled'
      : target.defaultStatus;

  await supabase
    .from('reservations')
    .update({
      production_stage: target.production_stage,
      production_progress: target.production_progress,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', reservationId);
}

export async function syncInstalledUnitFromQcApproval(qcJob) {
  if (!isSupabaseConfigured || !supabase || !qcJob) return null;
  const now = new Date();
  const warrantyEnd = new Date(now);
  warrantyEnd.setFullYear(warrantyEnd.getFullYear() + 10);
  const nextService = new Date(now);
  nextService.setMonth(nextService.getMonth() + 6);

  const rfids = Array.isArray(qcJob.rfidLogs) && qcJob.rfidLogs.length > 0
    ? qcJob.rfidLogs.map((log, idx) => ({
        bay: log?.bay || log?.compartment || `Bay ${idx + 1}`,
        rfidTag: log?.tagId || log?.rfidTag || log?.tag || `RFID-NT-${idx + 1}`,
        verified: true,
      }))
    : [
        { bay: 'Blower Compartment', rfidTag: `RFID-NT-BLW-${String(qcJob.id || '').slice(0, 4).toUpperCase()}`, verified: true },
        { bay: 'Heating Compartment', rfidTag: `RFID-NT-HEAT-${String(qcJob.id || '').slice(0, 4).toUpperCase()}`, verified: true },
        { bay: 'Evaporator Coil Compartment', rfidTag: `RFID-NT-COIL-${String(qcJob.id || '').slice(0, 4).toUpperCase()}`, verified: true },
        { bay: 'Filtration Compartment', rfidTag: `RFID-NT-FILT-${String(qcJob.id || '').slice(0, 4).toUpperCase()}`, verified: true },
      ];

  let existing = null;
  if (qcJob.reservationId) {
    const { data } = await supabase
      .from('installed_units')
      .select('*')
      .eq('reservation_id', qcJob.reservationId)
      .limit(1)
      .maybeSingle();
    existing = data;
  }

  const serial =
    existing?.unit_serial ||
    `NT-${String(qcJob.reservationCode || qcJob.id || Date.now()).replace(/[^A-Z0-9]/gi, '').slice(-6).toUpperCase()}`;

  return upsertInstalledUnitInSupabase({
    id: existing?.id,
    unitSerial: serial,
    reservationId: qcJob.reservationId || existing?.reservation_id || null,
    customerId: qcJob.customerId || existing?.customer_id || null,
    customerName: qcJob.customerName || existing?.customer_name || '',
    customerEmail: qcJob.customerEmail || existing?.customer_email || '',
    installAddress: qcJob.address || existing?.install_address || '',
    region: qcJob.region || existing?.region || '',
    contractorId: qcJob.contractorId || existing?.contractor_id || null,
    contractorName: qcJob.contractorName || existing?.contractor_name || '',
    tonnage: qcJob.tonnage || existing?.tonnage || '3.0 Ton',
    airflowConfig: qcJob.airflowConfig || existing?.airflow_config || 'Upflow',
    assemblyStatus: 'Installed',
    bayRfids: existing?.bay_rfids?.length ? existing.bay_rfids : rfids,
    installedAt: existing?.installed_at || now.toISOString(),
    warrantyExpiresAt: existing?.warranty_expires_at || warrantyEnd.toISOString(),
    lastServiceAt: existing?.last_service_at || now.toISOString(),
    nextServiceDue: existing?.next_service_due || nextService.toISOString(),
  });
}

export async function fetchMaintenanceRequestsFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('maintenance_requests')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapMaintenanceRow);
}

export async function createMaintenanceRequestInSupabase(req) {
  if (!supabase) throw new Error('Supabase is not configured');
  const payload = {
    unit_id: req.unitId,
    unit_serial: req.unitSerial || '',
    customer_id: req.customerId || null,
    customer_name: req.customerName || 'Customer',
    install_address: req.installAddress || '',
    contractor_id: req.contractorId || null,
    contractor_name: req.contractorName || '',
    request_type: req.requestType || 'Preventive',
    bay_type: req.bayType || 'MERV-13 Filtration',
    issue_notes: req.issueNotes || '',
    old_rfid_tag: req.oldRfidTag || '',
    status: req.contractorId ? 'Scheduled' : 'Requested',
    scheduled_date: req.scheduledDate || null,
    time_slot: req.timeSlot || null,
  };
  const { data, error } = await supabase
    .from('maintenance_requests')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;
  return mapMaintenanceRow(data);
}

export async function updateMaintenanceRequestInSupabase(id, updates) {
  if (!supabase) throw new Error('Supabase is not configured');
  const payload = { updated_at: new Date().toISOString() };
  if (updates.contractorId !== undefined) payload.contractor_id = updates.contractorId || null;
  if (updates.contractorName !== undefined) payload.contractor_name = updates.contractorName || '';
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.scheduledDate !== undefined) payload.scheduled_date = updates.scheduledDate;
  if (updates.timeSlot !== undefined) payload.time_slot = updates.timeSlot;
  if (updates.newRfidTag !== undefined) payload.new_rfid_tag = updates.newRfidTag;
  if (updates.deltaT !== undefined) payload.delta_t = updates.deltaT;
  if (updates.completedAt !== undefined) payload.completed_at = updates.completedAt;

  const { data, error } = await supabase
    .from('maintenance_requests')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return mapMaintenanceRow(data);
}

export async function fetchUnitsSupportData() {
  if (!isSupabaseConfigured || !supabase) return { reservations: [], contractors: [] };
  const [{ data: resData }, { data: contData }] = await Promise.all([
    supabase
      .from('reservations')
      .select('id, batch_code, customer_id, customer_name, customer_email, address, region, assigned_contractor_id, assigned_contractor_name, tonnage, configuration')
      .order('created_at', { ascending: false }),
    supabase
      .from('contractors')
      .select('id, contact_name, company_name, region, approval_status')
      .eq('approval_status', 'Approved')
      .order('contact_name', { ascending: true }),
  ]);
  return {
    reservations: resData || [],
    contractors: contData || [],
  };
}
