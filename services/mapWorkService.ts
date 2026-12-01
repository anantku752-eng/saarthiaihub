import { Job, UserLocation } from '../types';

export interface CustomerMapBooking {
  id: string;
  customerName: string;
  avatar: string;
  phone: string;
  locationArea: string;
  location: { lat: number; lng: number };
  serviceCategory: string;
  serviceTitle: string;
  price: number;
  status: 'searching_pro' | 'pro_assigned' | 'in_progress' | 'completed';
  statusLabel: string;
  bookedAgo: string;
  description: string;
  clientRating: number;
  clientReviewQuote: string;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  assignedWorkerPhoto?: string;
  assignedWorkerPhone?: string;
  workerStartLocation?: { lat: number; lng: number };
}

function normalizeMapJobCategory(cat: string): Job['category'] {
  const c = (cat || '').toLowerCase();
  if (c.includes('plumb')) return 'plumbing';
  if (c.includes('electr')) return 'electrical';
  if (c.includes('ac') || c.includes('cool')) return 'ac_repair';
  if (c.includes('carpen') || c.includes('wood')) return 'carpentry';
  if (c.includes('clean') || c.includes('sanit')) return 'cleaning';
  return 'plumbing';
}

// Generate 12 realistic people and their active bookings dynamically around the real center
export function generatePeopleBookings(center: { lat: number; lng: number }, area: string): CustomerMapBooking[] {
  const cleanArea = area && !area.startsWith('Exact GPS') ? area : 'Local Area';
  return [
    {
      id: 'pb-1',
      customerName: 'Pooja Sharma',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      phone: '+91 98201 44551',
      locationArea: `${cleanArea} Main Market`,
      location: { lat: center.lat + 0.0021, lng: center.lng + 0.0018 },
      serviceCategory: 'Plumbing',
      serviceTitle: 'Main Water Tank Valve Leakage',
      price: 1500,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '6 mins ago',
      description: 'Overhead tank brass ball valve burst, continuous water overflow in gallery.',
      clientRating: 4.9,
      clientReviewQuote: 'Always books verified 0% commission local plumbers via Saarthi.'
    },
    {
      id: 'pb-2',
      customerName: 'Amit Patel',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
      phone: '+91 98203 11229',
      locationArea: `${cleanArea} Sector 4`,
      location: { lat: center.lat - 0.0028, lng: center.lng + 0.0025 },
      serviceCategory: 'Electrical',
      serviceTitle: 'Kitchen MCB Sparking & Short Circuit',
      price: 850,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '12 mins ago',
      description: 'Double pole 32A MCB tripped with visible sparks. Need urgent electrician.',
      clientRating: 5.0,
      clientReviewQuote: 'Prefers same-day quick arrival with OTP security check.'
    },
    {
      id: 'pb-3',
      customerName: 'Sneha Kulkarni',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      phone: '+91 98192 33441',
      locationArea: `${cleanArea} Heights`,
      location: { lat: center.lat + 0.0035, lng: center.lng - 0.0022 },
      serviceCategory: 'AC Repair',
      serviceTitle: '2-Split AC Jet Service & Gas Check',
      price: 1800,
      status: 'pro_assigned',
      statusLabel: 'Promate En Route',
      bookedAgo: '20 mins ago',
      description: 'Master bedroom inverter split AC blowing lukewarm air; foam jet cleaning required.',
      clientRating: 4.8,
      clientReviewQuote: 'Regular customer with 6+ completed bookings.',
      assignedWorkerId: 'w3',
      assignedWorkerName: 'Vikram Singh (AC Pro)',
      assignedWorkerPhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      assignedWorkerPhone: '+91 98209 44110',
      workerStartLocation: { lat: center.lat - 0.0052, lng: center.lng + 0.0064 }
    },
    {
      id: 'pb-4',
      customerName: 'Rajesh Nair',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      phone: '+91 98221 77889',
      locationArea: `${cleanArea} Station Road`,
      location: { lat: center.lat - 0.0019, lng: center.lng - 0.0031 },
      serviceCategory: 'Carpentry',
      serviceTitle: 'Modular Kitchen Cabinet Hinge Fitting',
      price: 1200,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '15 mins ago',
      description: 'Hydraulic soft-close hinges loose on 4 overhead cabinets.',
      clientRating: 4.9,
      clientReviewQuote: 'Verified customer with 100% instant UPI payment track record.'
    },
    {
      id: 'pb-5',
      customerName: 'Priya Deshmukh',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      phone: '+91 98114 66772',
      locationArea: `${cleanArea} Sea View Enclave`,
      location: { lat: center.lat + 0.0042, lng: center.lng + 0.0035 },
      serviceCategory: 'Plumbing',
      serviceTitle: 'Bathroom Tile Concealed Seepage Seal',
      price: 2200,
      status: 'in_progress',
      statusLabel: 'Work in Progress',
      bookedAgo: '35 mins ago',
      description: 'Concealed diverter joint inspection and waterproof silicone polymer grouting.',
      clientRating: 5.0,
      clientReviewQuote: 'Leaves high rating and tip for respectful Promate artisans.',
      assignedWorkerId: 'w1',
      assignedWorkerName: 'Arjun Deshmukh (Master Plumber)',
      assignedWorkerPhoto: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
      assignedWorkerPhone: '+91 98201 88210',
      workerStartLocation: { lat: center.lat - 0.0024, lng: center.lng - 0.0042 }
    },
    {
      id: 'pb-6',
      customerName: 'Amitabh Sen',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      phone: '+91 98205 99003',
      locationArea: `${cleanArea} Garden View`,
      location: { lat: center.lat - 0.0041, lng: center.lng + 0.0015 },
      serviceCategory: 'Electrical',
      serviceTitle: 'Solar Hybrid Inverter 3.5kVA Setup',
      price: 3200,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '18 mins ago',
      description: 'Hybrid solar inverter cabling connection to main distribution board and battery bank.',
      clientRating: 5.0,
      clientReviewQuote: 'Senior architect who values precise wiring and safety isolation.'
    },
    {
      id: 'pb-7',
      customerName: 'Vikram Malhotra',
      avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150',
      phone: '+91 98200 44332',
      locationArea: `${cleanArea} Block C`,
      location: { lat: center.lat + 0.0015, lng: center.lng - 0.0042 },
      serviceCategory: 'Electrical',
      serviceTitle: 'Ceiling Fan & Chandelier Wiring',
      price: 650,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '25 mins ago',
      description: 'Installing 2 BLDC high-efficiency ceiling fans with remote regulators.',
      clientRating: 4.7,
      clientReviewQuote: 'Prompt communicator, offers cold water and snacks to technicians.'
    },
    {
      id: 'pb-8',
      customerName: 'Ananya Verma',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
      phone: '+91 98190 22334',
      locationArea: `${cleanArea} Crossway`,
      location: { lat: center.lat - 0.0032, lng: center.lng - 0.0028 },
      serviceCategory: 'Plumbing',
      serviceTitle: 'Washing Machine Water Line Inlet Tap',
      price: 750,
      status: 'completed',
      statusLabel: 'Completed & Paid',
      bookedAgo: '1 hour ago',
      description: 'Brass bib tap installed with dual inlet splitter for front-load machine.',
      clientRating: 5.0,
      clientReviewQuote: '100% verified mutual payment confirmation via UPI QR.'
    },
    {
      id: 'pb-9',
      customerName: 'Gaurav Bansal',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
      phone: '+91 98331 88990',
      locationArea: `${cleanArea} Residency`,
      location: { lat: center.lat + 0.0048, lng: center.lng - 0.0015 },
      serviceCategory: 'Carpentry',
      serviceTitle: 'Balcony Sliding Window Lock & Roller',
      price: 950,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '8 mins ago',
      description: 'Heavy aluminum sliding track roller replacement and crescent lock fitting.',
      clientRating: 4.9,
      clientReviewQuote: 'Pays immediately upon work completion and leaves photo review.'
    },
    {
      id: 'pb-10',
      customerName: 'Meera Joshi',
      avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=150',
      phone: '+91 98199 44556',
      locationArea: `${cleanArea} Park View`,
      location: { lat: center.lat + 0.0012, lng: center.lng + 0.0045 },
      serviceCategory: 'Plumbing',
      serviceTitle: 'RO Water Purifier Concealed Plumbing',
      price: 1100,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '14 mins ago',
      description: 'Under-sink RO waste pipe connection and brass tee adapter installation.',
      clientRating: 4.8,
      clientReviewQuote: 'Friendly family household with zero payment dispute history.'
    },
    {
      id: 'pb-11',
      customerName: 'Farhan Akhtar',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150',
      phone: '+91 98202 33119',
      locationArea: `${cleanArea} Hill View`,
      location: { lat: center.lat - 0.0045, lng: center.lng - 0.0040 },
      serviceCategory: 'Cleaning',
      serviceTitle: 'Deep Home Sanitization & Clean',
      price: 3400,
      status: 'pro_assigned',
      statusLabel: 'Promate En Route',
      bookedAgo: '30 mins ago',
      description: 'Full 3BHK deep pressure scrubbing, balcony cleaning, and kitchen degreasing.',
      clientRating: 4.9,
      clientReviewQuote: 'High standard customer who tips verified artisans.',
      assignedWorkerId: 'w2',
      assignedWorkerName: 'Suresh Verma (Deep Clean Lead)',
      assignedWorkerPhoto: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      assignedWorkerPhone: '+91 98214 66320',
      workerStartLocation: { lat: center.lat + 0.0046, lng: center.lng - 0.0055 }
    },
    {
      id: 'pb-12',
      customerName: 'Kunal Singhania',
      avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150',
      phone: '+91 98118 77221',
      locationArea: `${cleanArea} Royal Palms`,
      location: { lat: center.lat + 0.0038, lng: center.lng + 0.0028 },
      serviceCategory: 'Electrical',
      serviceTitle: 'Geyser Electrical Heating Element',
      price: 1350,
      status: 'searching_pro',
      statusLabel: 'Looking for Promate',
      bookedAgo: '10 mins ago',
      description: '25L storage water heater 2kW copper element replacement with thermostat calibration.',
      clientRating: 5.0,
      clientReviewQuote: 'Aadhaar verified user on Saarthi with 4.9★ rating.'
    }
  ];
}

/**
 * Combines standard pending/open jobs with live map customer requests (`searching_pro`)
 * visible on the Live Map Explorer around the user's current coordinates.
 */
export function getMapWorkAsJobs(
  customerLocation: UserLocation | undefined,
  existingJobs: Job[] = []
): Job[] {
  const center = {
    lat: typeof customerLocation?.lat === 'number' ? customerLocation.lat : 19.0178,
    lng: typeof customerLocation?.lng === 'number' ? customerLocation.lng : 72.8478
  };
  const areaLabel =
    (customerLocation?.area && !customerLocation.area.startsWith('Exact GPS')
      ? customerLocation.area
      : customerLocation?.city) || 'Local Area';
  const citySuffix =
    customerLocation?.city && customerLocation.city !== 'Live Device GPS' && customerLocation.city !== areaLabel
      ? `, ${customerLocation.city}`
      : '';

  const openJobs = existingJobs.filter((j) => j.status === 'pending' || j.status === 'incomplete');
  const existingIds = new Set(existingJobs.map((j) => j.id));

  const mapSearchingBookingsAsJobs: Job[] = generatePeopleBookings(center, areaLabel)
    .filter((b) => b.status === 'searching_pro' && !existingIds.has(b.id))
    .map((b) => ({
      id: b.id,
      title: b.serviceTitle,
      description: b.description,
      category: normalizeMapJobCategory(b.serviceCategory),
      status: 'pending' as const,
      isEmergency: /urgent|sparking|burst|overflow|blackout|leak/i.test(`${b.serviceTitle} ${b.description}`),
      location: `${b.locationArea}${citySuffix}`,
      coordinates: b.location,
      price: b.price,
      customerName: b.customerName,
      customerPhone: b.phone
    }));

  return [...openJobs, ...mapSearchingBookingsAsJobs];
}
