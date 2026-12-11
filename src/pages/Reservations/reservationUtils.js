export const STAGE_PROGRESS_MAP = {
  Reservation: 0,
  'Assembly & Pre-Calibration': 35,
  'Quality Check': 70,
  Ready: 90,
  Installed: 100,
};

export const STATUS_OPTIONS = [
  'Queued',
  'In Production',
  'Scheduled',
  'Completed',
  'On Hold',
  'Cancelled',
];

export const STAGE_OPTIONS = [
  'Reservation',
  'Assembly & Pre-Calibration',
  'Quality Check',
  'Ready',
  'Installed',
];

export const isEarlyStage = (res) =>
  !res ||
  res.productionStage === 'Reservation' ||
  res.status === 'Queued' ||
  res.status === 'Pending Deposit';

export const isMilestoneReady = (res) =>
  !!res &&
  (res.productionProgressPercent >= 65 ||
    res.status === 'Scheduled' ||
    res.status === 'Completed' ||
    res.status === 'Installed');

export const buildTimeline = (row) => {
  const stage = row.production_stage || 'Reservation';
  const progress = Number(row.production_progress) || 0;
  const paid = row.fee_status === 'Paid';
  const isCompleted =
    row.status === 'Completed' || row.status === 'Installed' || stage === 'Installed';
  const isScheduled = row.status === 'Scheduled' || progress >= 65 || isCompleted;

  return [
    {
      label: 'Reservation & $200 Deposit',
      date: paid ? 'Checkout Paid' : 'Pending Checkout',
      completed: paid,
    },
    {
      label: 'Production Batch & Assembly',
      date: row.batch_code || 'Awaiting Batch',
      completed: Boolean(row.batch_code) || progress >= 25,
    },
    {
      label: 'Quality Check & Calibration',
      date: stage === 'Quality Check' || progress >= 65 ? 'Verified' : 'Pending',
      completed: progress >= 65 || isCompleted,
    },
    {
      label: 'Installation Scheduled',
      date:
        isScheduled && row.scheduled_date
          ? `${row.scheduled_date}${row.installation_time_slot ? ` (${row.installation_time_slot})` : ''}`
          : 'Pending Milestone',
      completed: isScheduled && Boolean(row.scheduled_date),
    },
    {
      label: 'System Installed & Activated',
      date: isCompleted ? 'Completed' : 'Pending',
      completed: isCompleted,
    },
  ];
};

export const mapDbReservationToUi = (row) => {
  const cust = row.customer || {};
  const user = cust.user || {};
  const custAddress = [cust.address, cust.city, cust.state, cust.zip].filter(Boolean).join(', ');

  return {
    id: row.id,
    reservationCode:
      row.reservation_code ||
      (row.id ? `NT-RES-${String(row.id).replace(/-/g, '').slice(0, 6).toUpperCase()}` : '—'),
    batchNumber: row.batch_code || '',
    customerId: row.customer_id || cust.id || null,
    customerAvatar: user.avatar_url || '',
    customerName: row.customer_name || user.full_name || 'Customer',
    customerEmail: row.customer_email || user.email || '',
    customerPhone: row.customer_phone || user.phone || '—',
    address: row.address || row.customer_address || custAddress || '—',
    serviceAddress: row.address || row.customer_address || '',
    accountName: user.full_name || '',
    accountEmail: user.email || '',
    accountPhone: user.phone || '',
    accountAddress: custAddress || '',
    region: row.region || 'Northern California Regional Hub',
    tonnage: row.tonnage
      ? /ton/i.test(String(row.tonnage))
        ? String(row.tonnage)
        : `${row.tonnage} Ton`
      : '3.0 Ton',
    configuration: row.configuration || 'Upflow Configuration',
    frontPanelColor: row.color_code || row.front_panel_color || '#373A3C',
    frontPanelColorName: row.color_name || row.front_panel_color_name || 'Dark Gray (Default)',
    texture: row.texture || '',
    finish: row.finish || '',
    compartmentColors: row.compartment_colors || row.component_colors || null,
    selectedComponents: Array.isArray(row.selected_components) ? row.selected_components : [],
    informationSource: row.information_source || cust.information_source || 'Homeowner',
    informationSourceOther: row.information_source_other || '',
    installationEnvironment:
      row.installation_environment || cust.installation_environment || 'Closet',
    productionStage: row.production_stage || 'Reservation',
    productionProgressPercent: Number(row.production_progress) || 0,
    feeStatus: row.fee_status || 'Pending',
    reservationFee: Number(row.deposit_paid) || 200,
    depositPaid: row.deposit_paid != null ? Number(row.deposit_paid) : 0,
    totalAmount: Number(row.total_amount) || 0,
    status: row.status || 'Queued',
    estimatedFulfillment: row.estimated_fulfillment || '',
    installationDate: row.scheduled_date || '',
    installationTimeSlot: row.installation_time_slot || '',
    assignedContractorId: row.assigned_contractor_id || '',
    assignedContractorName: row.assigned_contractor_name || cust.assigned_contractor_name || '',
    assignedContractorCompany: '',
    compartments: [],
    preliminaryCompatibility: row.preliminary_compatibility || null,
    timeline: buildTimeline(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const enrichReservationRows = async (rows, supabase) => {
  if (!rows?.length) return [];

  const customerIds = [...new Set(rows.map((r) => r.customer_id).filter(Boolean))];
  let customerMap = {};

  if (customerIds.length > 0 && supabase) {
    try {
      const { data: customerRows, error: customerError } = await supabase
        .from('customers')
        .select(
          'id, user_id, address, city, state, zip, information_source, installation_environment, assigned_contractor_name'
        )
        .in('id', customerIds);

      if (!customerError && customerRows?.length) {
        const userIds = [...new Set(customerRows.map((c) => c.user_id).filter(Boolean))];
        let userMap = {};

        if (userIds.length > 0) {
          const { data: userRows, error: userError } = await supabase
            .from('users')
            .select('id, full_name, email, phone, avatar_url')
            .in('id', userIds);

          if (!userError && userRows?.length) {
            userMap = Object.fromEntries(userRows.map((u) => [u.id, u]));
          }
        }

        customerMap = Object.fromEntries(
          customerRows.map((c) => [
            c.id,
            { ...c, user: c.user_id ? userMap[c.user_id] || null : null },
          ])
        );
      }
    } catch {
      // Non-fatal: reservations still render using columns stored directly on reservations
    }
  }

  return rows
    .map((row) => ({
      ...row,
      customer: row.customer_id ? customerMap[row.customer_id] || null : null,
    }))
    .map(mapDbReservationToUi);
};
