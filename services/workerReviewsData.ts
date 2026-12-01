import { Review, Worker } from '../types';

// Diverse Indian Client Names across Pan-India
const INDIAN_CLIENT_NAMES = [
  'Pooja Sharma', 'Vikram Malhotra', 'Meenakshi Iyer', 'Rajeshwari Nair', 'Arjun Kapur',
  'Sunita Rao', 'Deepak Verma', 'Dr. K. Srinivas', 'Ananya Deshmukh', 'Kunal Mehra',
  'Farhan Sheikh', 'Preeti Agarwal', 'Harpreet Singh Sodhi', 'Rohit Sengupta', 'Sanjay Joshi',
  'Sneha Kulkarni', 'Manoj Tiwari', 'Kavita Pillai', 'Gaurav Bhattacharya', 'Radhika Singhania',
  'Tariq Mansoor', 'Bhavna Patel', 'Rameshwar Prasad', 'Nandini Murthy', 'Varun Aggarwal',
  'Priyanka Hegde', 'Siddharth Chawla', 'Aparna Nambiar', 'Manish Saxena', 'Swati Chatterjee',
  'Alok Pandey', 'Geeta Somani', 'Venkatesh Rao', 'Zoya Farooqui', 'Chetan Parekh',
  'Divya Menon', 'Ritu Khandelwal', 'Abhishek Das', 'Smita Gokhale', 'Tarun Bajaj',
  'Archana Dutta', 'Pradeep Namboodiri', 'Shweta Goel', 'Imran Qureshi', 'Shalini Mahajan',
  'Karthik Subramanian', 'Vandana Sethi', 'Nitin Gadhavi', 'Anuradha Roy', 'Bhavesh Shah',
  'Devendra Choudhary', 'Payal Sen'
];

// City-Specific Locality Pools
const LOCALITIES_BY_CITY: Record<string, string[]> = {
  Mumbai: [
    'Hiranandani Gardens, Powai', 'Pali Hill, Bandra West', 'Shivaji Park, Dadar West',
    'Lokhandwala Complex, Andheri West', 'Worli Sea Face Apartments', 'Juhu Tara Road',
    'Prabhadevi Temple Road', 'Seawoods Palm Beach, Navi Mumbai', 'Oberoi Woods, Goregaon East',
    'Chembur Diamond Garden', 'Malabar Hill Walkeshwar', 'Thane Hiranandani Estate',
    'Kandivali Thakur Village', 'Mulund West Station Road', 'Santacruz West Linking Road',
    'Lower Parel Phoenix Towers', 'Colaba Causeway', 'Ghatkopar East Pant Nagar'
  ],
  Delhi: [
    'Connaught Place, Central Delhi', 'Vasant Kunj Sector C', 'Lajpat Nagar Part 2',
    'Rohini Sector 14', 'Dwarka Sector 9', 'Hauz Khas Enclave',
    'Greater Kailash Part 2', 'Saket Block J', 'Pitampura Club Enclave',
    'Noida Sector 62', 'Gurugram DLF Phase 4', 'Janakpuri B-Block',
    'Mayur Vihar Phase 1', 'Karol Bagh Arya Samaj Rd', 'Model Town 3',
    'Defence Colony C-Block', 'New Friends Colony', 'Punjabi Bagh West'
  ],
  Bengaluru: [
    'Koramangala 4th Block', 'Indiranagar 100ft Road', 'Whitefield Inner Circle',
    'HSR Layout Sector 2', 'Jayanagar 4th T Block', 'BTM Layout 2nd Stage',
    'Electronic City Phase 1', 'Malleshwaram 15th Cross', 'Marathahalli Outer Ring Road',
    'JP Nagar 7th Phase', 'Bellandur Green Glen Layout', 'Hebbal Lake Vista',
    'Yelahanka New Town', 'Banashankari 3rd Stage', 'Basavanagudi Gandhi Bazaar',
    'Sarjapur Road Kaikondrahalli', 'Richmond Town', 'Sadashivanagar'
  ],
  Hyderabad: [
    'Banjara Hills Road 12', 'Jubilee Hills Check Post', 'Gachibowli Financial District',
    'Madhapur Hi-Tech City', 'Kukatpally KPHB Phase 3', 'Kondapur Botanical Garden',
    'Begumpet Prakash Nagar', 'Secunderabad Diamond Point', 'Manikonda Puppalguda',
    'Somajiguda Raj Bhavan Rd', 'Himayatnagar', 'Dilsukhnagar Main Road'
  ],
  Chennai: [
    'T Nagar Usman Road', 'Anna Nagar 2nd Avenue', 'Adyar Kasturba Nagar',
    'Mylapore Luz Corner', 'Velachery Main Road', 'Besant Nagar Beach Road',
    'Thiruvanmiyur RTO Road', 'Nungambakkam High Road', 'Kilpauk Garden Colony',
    'Porur Junction', 'Alwarpet TTK Road', 'RA Puram'
  ],
  Kolkata: [
    'Salt Lake Sector V', 'Ballygunge Circular Road', 'New Town Action Area 1',
    'Park Street Camac Corner', 'Alipore Judges Court Road', 'Gariahat Crossing',
    'Behala Chowrasta', 'Dum Dum Cantonment', 'Howrah AC Market Area',
    'Jadavpur Central Road', 'Southern Avenue Lake', 'Lake Town Block A'
  ],
  Pune: [
    'Koregaon Park North Main Rd', 'Kothrud Paud Road', 'Baner High Street',
    'Viman Nagar Datta Mandir', 'Aundh Parihar Chowk', 'Magarpatta City Hadapsar',
    'Wakad Datta Mandir Road', 'Kalyani Nagar Joggers Park', 'Bavdhan Valley',
    'Pimple Saudagar Rose Icon', 'Shivaji Nagar FC Road', 'Model Colony'
  ],
  Ahmedabad: [
    'Satellite Road', 'Bodakdev Judges Bungalow Rd', 'Vastrapur Lake Area',
    'Prahlad Nagar Corporate Road', 'Navrangpura CG Road', 'Thaltej Shilaj Road',
    'Bopal South Sky City', 'Maninagar Railway Stn Rd', 'Drive-In Road',
    'Ghatlodia Rannapark', 'Ambawadi Parimal Garden', 'Naranpura'
  ]
};

const DEFAULT_LOCALITIES = [
  'Central City Sector 4', 'Civil Lines Colony', 'Green Park Avenue',
  'Market Junction Ward 6', 'Railway Colony Road', 'Model Town Extension'
];

// Trade-Specific Task & Feedback Templates
interface TradeReviewTemplate {
  task: string;
  comment: string;
  photo?: string;
  time: string;
  tags: string[];
}

const PLUMBING_TEMPLATES: TradeReviewTemplate[] = [
  {
    task: 'Concealed bathroom pipe leak repair & high-pressure test',
    comment: 'Arrived in 20 minutes with emergency pipe clamping tool. Detected wall seepage immediately and fixed without breaking unnecessary tiles.',
    photo: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 40 mins',
    tags: ['Punctual', 'High Quality', 'Polite Behavior']
  },
  {
    task: 'Kitchen sink brass mixer tap replacement & trap seal',
    comment: 'Replaced our leaking mixer faucet with heavy brass fittings. Tested joint pressure under 2.5 bar, completely zero seepage.',
    time: 'Completed in 35 mins',
    tags: ['Clean Work', 'Fair Price', 'Transparent']
  },
  {
    task: 'Overhead water tank 1-inch float ball valve installation',
    comment: 'Very honest technician. Changed only the worn-out silicone O-ring and float arm instead of suggesting an entire expensive tank valve overhaul.',
    photo: 'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 50 mins',
    tags: ['Honest Advice', 'Safety First', 'Punctual']
  },
  {
    task: 'Water pressure booster pump installation & air lock bleed',
    comment: 'Superb trade expertise. Installed 0.5HP booster pump with non-return valve. All upper bathroom showers now have incredible water pressure.',
    photo: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1.5 hours',
    tags: ['High Quality', 'Genuine Parts', 'Pro Toolkit']
  },
  {
    task: 'Geyser inlet-outlet braided stainless steel hose replacement',
    comment: 'Prompt emergency arrival when the geyser flex hose burst in the morning. Replaced both hot and cold lines with heavy duty SS 304 braided pipes.',
    time: 'Completed in 25 mins',
    tags: ['Fast Arrival', 'Clean Work', 'Polite Behavior']
  },
  {
    task: 'Main line copper pipe leak soldering & sealant wrapping',
    comment: 'Precision soldering on our main riser pipe. Verified zero leakage with bubble solution. Very respectful and cleaned up the site before leaving.',
    photo: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1 hour',
    tags: ['Master Craftsman', 'Verified KYC', 'Fair Price']
  },
  {
    task: 'Flush tank dual-flush valve fitting & siphon adjustment',
    comment: 'Fixed continuous water trickling in the commode. Adjusted water level float and saved hundreds of liters of water daily.',
    time: 'Completed in 30 mins',
    tags: ['Punctual', 'Clean Work', 'Polite Behavior']
  },
  {
    task: 'Drainage clog jetting & kitchen bottle trap clearing',
    comment: 'Kitchen sink was completely choked with grease. Used mechanical snake wire and biodegradable declogger. Water drains in seconds now.',
    time: 'Completed in 45 mins',
    tags: ['Quick Resolution', 'Clean Work', 'Fair Price']
  },
  {
    task: 'Wall mixer leveling & diverter cartridge replacement',
    comment: 'Bathroom shower diverter was stuck between spout and shower. He opened the brass spindle smoothly and lubricated it. Works like new!',
    time: 'Completed in 35 mins',
    tags: ['High Quality', 'Transparent', 'Punctual']
  },
  {
    task: 'Washing machine inlet connector tap & drain pipe routing',
    comment: 'Quick and sturdy fitting for our new front-load washer. Fixed brass two-way bibcock tap and sealed drain discharge.',
    time: 'Completed in 25 mins',
    tags: ['Quick Work', 'Polite Behavior', 'Zero Extra Charge']
  }
];

const ELECTRICAL_TEMPLATES: TradeReviewTemplate[] = [
  {
    task: 'Kitchen 32A MCB sparking & overload balance test',
    comment: 'Identified loose busbar terminal within 10 minutes with digital clamp meter. Balanced kitchen load and prevented major short-circuit hazard.',
    photo: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 45 mins',
    tags: ['Safety First', 'Master Electrician', 'Punctual']
  },
  {
    task: 'Modular switchboard rewiring with earth leakage test',
    comment: 'Very neat wire dressing. Replaced burnt rocker switches with genuine modular units and tested ground earthing resistance under 2 ohms.',
    photo: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1 hour',
    tags: ['High Quality', 'Clean Work', 'Transparent']
  },
  {
    task: 'Inverter 150Ah battery terminal lug crimping & backup test',
    comment: 'Cleaned heavy sulfate corrosion on battery terminals, applied petroleum jelly, and crimped heavy gauge copper lugs. Inverter backup is solid now.',
    time: 'Completed in 35 mins',
    tags: ['Genuine Parts', 'Honest Advice', 'Polite Behavior']
  },
  {
    task: 'Ceiling fan electronic regulator & noise hum rectification',
    comment: 'Replaced faulty capacitor and fitted step regulator. Fan runs at full speed with zero motor humming sound now.',
    time: 'Completed in 25 mins',
    tags: ['Quick Work', 'Fair Price', 'Punctual']
  },
  {
    task: 'Concealed copper wiring short-circuit tracing & neutral fix',
    comment: 'Hall lights were flickering due to loose neutral wire inside junction box. Traced using tone generator and fixed cleanly without chipping plaster.',
    photo: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1.5 hours',
    tags: ['High Tech Tools', 'Safety First', 'Master Craftsman']
  },
  {
    task: 'Heavy-duty geyser 25A industrial plug & socket fitting',
    comment: 'Fitted heat-resistant 25A ceramic socket with dedicated 2.5 sq mm copper wire. Tested full heating load for 20 mins safely.',
    time: 'Completed in 40 mins',
    tags: ['Safety First', 'Clean Work', 'Polite Behavior']
  },
  {
    task: 'LED profile light 24V transformer fitting & channel routing',
    comment: 'Installed warm white cove profile lighting in false ceiling. Concealed power supply neatly in service flap. Gorgeous lighting result!',
    photo: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 2 hours',
    tags: ['Aesthetic Work', 'High Quality', 'Punctual']
  },
  {
    task: 'Sub-meter connection & MCB distribution for rental floor',
    comment: 'Fitted digital sub-meter with proper seal and tamper-proof wiring. Documented initial reading on Saarthi invoice clearly.',
    time: 'Completed in 50 mins',
    tags: ['Transparent', 'Fair Price', 'Verified KYC']
  },
  {
    task: 'Earth leakage circuit breaker (ELCB/RCCB) sensitivity testing',
    comment: 'Tested RCCB trip response with artificial 30mA leakage tester. Confirmed family is 100% safe from electric shocks during monsoons.',
    time: 'Completed in 30 mins',
    tags: ['Safety First', 'Knowledgeable', 'Polite Behavior']
  },
  {
    task: 'Balcony weatherproof outdoor socket & spike guard installation',
    comment: 'Mounted IP65 waterproof socket with flip cover for washing machine and gardening tools. Very secure and sturdy installation.',
    time: 'Completed in 35 mins',
    tags: ['Clean Work', 'High Quality', 'Fair Price']
  }
];

const AC_REPAIR_TEMPLATES: TradeReviewTemplate[] = [
  {
    task: 'Inverter AC R32 gas charging & electronic leak sniff',
    comment: 'AC was blowing lukewarm air. He brought digital micron vacuum gauge and R32 canister with company seal intact. Tested under 350 PSI, cooling is chilling now!',
    photo: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1 hour',
    tags: ['Genuine Gas', 'High Tech Tools', 'Punctual']
  },
  {
    task: 'Jet pump deep cleaning of indoor blower & cooling fins',
    comment: 'Used high-pressure jet pump with waterproof capture jacket. Removed layers of black grime and mold. Airflow volume doubled and smell is fresh.',
    photo: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 50 mins',
    tags: ['Clean Work', 'No Mess', 'Polite Behavior']
  },
  {
    task: 'Split AC dual capacitor 50+5uF replacement & compressor check',
    comment: 'Outdoor compressor was humming but not starting. Replaced swollen capacitor with genuine heavy-duty unit. AC started cooling within 3 mins.',
    time: 'Completed in 30 mins',
    tags: ['Fast Diagnosis', 'Fair Price', 'Honest Advice']
  },
  {
    task: 'Indoor drain tray descaling & balcony water drip seal',
    comment: 'Water was dripping inside living room wall. Cleared slimy fungus from drain trap and corrected slope. Zero leakage now.',
    time: 'Completed in 40 mins',
    tags: ['Quick Resolution', 'Clean Work', 'Punctual']
  },
  {
    task: 'Outdoor compressor vibration damper rubber pads fitting',
    comment: 'Outdoor unit was rattling against the grill during compressor spin-up. Fitted heavy rubber anti-vibration mounts. Now whisper quiet.',
    time: 'Completed in 35 mins',
    tags: ['Knowledgeable', 'Polite Behavior', 'Fair Price']
  },
  {
    task: 'Cooling coil anti-fungal foam chemical wash',
    comment: 'Thorough chemical wash on the aluminum heat exchanger. Coil shines like brand new and cooling temperature dropped from 27°C to 18°C in 15 mins.',
    photo: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1.2 hours',
    tags: ['High Quality', 'Clean Work', 'Safety First']
  },
  {
    task: 'Copper pipe flare nut re-brazing & nitrogen leak pressure check',
    comment: 'Repaired flare joint where previous service center messed up. Nitrogen pressure held steady for 30 mins before gas fill. Very thorough technician.',
    time: 'Completed in 1.5 hours',
    tags: ['Master Craftsman', 'High Quality', 'Transparent']
  },
  {
    task: 'Pre-summer 24-point performance inspection & filter cleaning',
    comment: 'Checked compressor amp draw, fan motor capacitor, and sensor resistance. Very professional seasonal health check at transparent 0% commission price.',
    time: 'Completed in 45 mins',
    tags: ['Thorough Inspection', 'Fair Price', 'Punctual']
  }
];

const CARPENTRY_TEMPLATES: TradeReviewTemplate[] = [
  {
    task: 'Modular kitchen soft-close hydraulic hinge alignment',
    comment: 'Overhead cabinet doors were sagging and rubbing against each other. Replaced 8 hinges with soft-close hydraulic dampers. Doors close like magic.',
    photo: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1 hour',
    tags: ['Master Carpenter', 'Punctual', 'High Quality']
  },
  {
    task: 'Hydraulic bed gas lift pump replacement & frame tightening',
    comment: 'King-size storage bed was too heavy to lift. Replaced dead gas springs with 1200N heavy-duty lifts. Opens effortlessly with one finger now.',
    photo: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 45 mins',
    tags: ['Strong Build', 'Polite Behavior', 'Fair Price']
  },
  {
    task: 'Godrej 6-lever main door latch & brass handle fitting',
    comment: 'Precision chisel work for the lock mortise cavity. Aligned brass strike plate perfectly so door closes with an effortless soft click.',
    time: 'Completed in 50 mins',
    tags: ['Precision Work', 'Safety First', 'Clean Work']
  },
  {
    task: 'Study desk drawer telescopic channel replacement',
    comment: 'Drawer ball bearings had fallen out. Replaced with heavy 45mm full-extension soft-close ball bearing runners. Smooth glide!',
    time: 'Completed in 35 mins',
    tags: ['Quick Resolution', 'Genuine Parts', 'Punctual']
  },
  {
    task: 'Solid teakwood door alignment & planer shaving for monsoon expansion',
    comment: 'Door was scraping heavily on marble floor due to humidity swelling. Planed 3mm off bottom edge and polished with clear wood varnish. Perfect.',
    photo: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=600&auto=format&fit=crop&q=80',
    time: 'Completed in 1.2 hours',
    tags: ['Master Carpenter', 'Clean Work', 'Polite Behavior']
  },
  {
    task: 'Wall-mounted TV unit concealed raceway carpentry',
    comment: 'Concealed power cords and HDMI cables inside a custom wood-grain wall panel. Looks straight out of an interior design magazine.',
    time: 'Completed in 2 hours',
    tags: ['Aesthetic Work', 'High Quality', 'Transparent']
  },
  {
    task: 'Sliding wardrobe nylon roller track replacement & dust seal',
    comment: 'Heavy mirrored wardrobe door had jumped off track. Replaced bottom tandem rollers and adjusted height screws. Glides smoothly with zero wobble.',
    time: 'Completed in 45 mins',
    tags: ['High Quality', 'Polite Behavior', 'Fair Price']
  },
  {
    task: 'Custom study bookshelf corner shelf re-drilling & reinforcement',
    comment: 'Reinforced drooping bookshelf with concealed steel angle brackets. Now holds 40+ heavy textbooks with zero deflection.',
    time: 'Completed in 40 mins',
    tags: ['Sturdy Fix', 'Clean Work', 'Punctual']
  }
];

const GENERIC_TRADE_TEMPLATES: TradeReviewTemplate[] = [
  {
    task: 'Comprehensive diagnostic inspection & precision repair',
    comment: 'Very polite and knowledgeable artisan. Arrived right on schedule and carried all required tools and safety PPE. Highly recommended on Saarthi!',
    time: 'Completed in 45 mins',
    tags: ['Punctual', 'Verified KYC', 'Polite Behavior']
  },
  {
    task: 'Emergency breakdown remediation & component testing',
    comment: 'Resolved an issue that two other local technicians could not diagnose properly. Transparent pricing with zero aggregator commission markups.',
    time: 'Completed in 1 hour',
    tags: ['High Quality', 'Fair Price', 'Transparent']
  },
  {
    task: 'On-site maintenance & preventive safety tuning',
    comment: 'Double checked everything before leaving and explained how to operate equipment safely. Excellent craftsmanship and genuine care.',
    time: 'Completed in 35 mins',
    tags: ['Clean Work', 'Honest Advice', 'Safety First']
  },
  {
    task: 'Replacement of worn hardware with warranty verification',
    comment: 'Used authentic brand-new spare components. Gave proper testing demonstration and provided digital OTP verified receipt.',
    time: 'Completed in 50 mins',
    tags: ['Genuine Parts', 'Punctual', 'High Quality']
  }
];

// Date and Time Helper Generator
function getRelativeDateString(index: number): { date: string; daysAgo: number } {
  if (index === 0) return { date: 'Yesterday', daysAgo: 1 };
  if (index === 1) return { date: '2 days ago', daysAgo: 2 };
  if (index === 2) return { date: '3 days ago', daysAgo: 3 };
  if (index === 3) return { date: '4 days ago', daysAgo: 4 };
  if (index === 4) return { date: '5 days ago', daysAgo: 5 };
  if (index === 5) return { date: '1 week ago', daysAgo: 7 };
  if (index === 6) return { date: '10 days ago', daysAgo: 10 };
  if (index === 7) return { date: '2 weeks ago', daysAgo: 14 };
  if (index === 8) return { date: '3 weeks ago', daysAgo: 21 };

  // Months back
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = 1 + ((index * 7) % 27);
  const monthIndex = (10 - Math.floor(index / 5) + 12) % 12;
  const year = 2026;
  return { date: `${day} ${monthNames[monthIndex]} ${year}`, daysAgo: index * 3 + 10 };
}

/**
 * Deterministically generates ~50 verified client reviews for a worker
 * Tailored to their name, skills, city, and star rating.
 */
export function generate50WorkerReviews(worker: Partial<Worker>): Review[] {
  const workerId = worker.id || 'w-default';
  const workerName = worker.name || 'Verified Artisan';
  const workerSkills = (worker.skills && worker.skills.length > 0) ? worker.skills : ['Plumbing'];
  const workerCity = worker.city || 'Mumbai';
  const baseLat = worker.location?.lat || 19.0180;
  const baseLng = worker.location?.lng || 72.8480;

  // Select appropriate template library based on primary skill
  const primarySkill = workerSkills[0].toLowerCase();
  let templates: TradeReviewTemplate[] = PLUMBING_TEMPLATES;
  if (primarySkill.includes('electr')) {
    templates = ELECTRICAL_TEMPLATES;
  } else if (primarySkill.includes('ac') || primarySkill.includes('cool')) {
    templates = AC_REPAIR_TEMPLATES;
  } else if (primarySkill.includes('carpen') || primarySkill.includes('wood')) {
    templates = CARPENTRY_TEMPLATES;
  } else if (primarySkill.includes('plumb') || primarySkill.includes('pipe')) {
    templates = PLUMBING_TEMPLATES;
  } else {
    templates = [...PLUMBING_TEMPLATES, ...ELECTRICAL_TEMPLATES, ...CARPENTRY_TEMPLATES, ...GENERIC_TRADE_TEMPLATES];
  }

  // Localities pool
  const localityPool = LOCALITIES_BY_CITY[workerCity] || DEFAULT_LOCALITIES;

  // Hash-based deterministic number generator
  let seed = 0;
  for (let i = 0; i < workerId.length; i++) {
    seed = (seed << 5) - seed + workerId.charCodeAt(i);
    seed |= 0;
  }
  const pseudoRand = (offset: number) => {
    const x = Math.sin(seed + offset) * 10000;
    return x - Math.floor(x);
  };

  // Generate 50 reviews (50 unique clients)
  const count = 50;
  const reviews: Review[] = [];

  for (let i = 0; i < count; i++) {
    const clientName = INDIAN_CLIENT_NAMES[i % INDIAN_CLIENT_NAMES.length];
    const locality = localityPool[(i * 3 + Math.floor(pseudoRand(i * 11) * 5)) % localityPool.length];
    const template = templates[(i + Math.floor(pseudoRand(i * 17) * templates.length)) % templates.length];
    const { date, daysAgo } = getRelativeDateString(i);

    // Rating distribution: 88% 5-star, 12% 4-star (gives ~4.85 avg matching top verified pros)
    const ratingRoll = pseudoRand(i * 23);
    const rating = ratingRoll > 0.12 ? 5 : 4;

    // Small lat/lng jitter around city hub
    const latJitter = (pseudoRand(i * 31) - 0.5) * 0.04;
    const lngJitter = (pseudoRand(i * 37) - 0.5) * 0.04;

    // Attach curated photo to ~20% of reviews
    const hasPhoto = template.photo && (i % 5 === 0 || i === 0 || i === 2);
    const photoUrl = hasPhoto ? template.photo : undefined;

    reviews.push({
      id: `rev-${workerId}-${i + 1}`,
      userName: clientName,
      userAvatar: `https://images.unsplash.com/photo-${1535713875002 + ((i * 103) % 50000)}?w=100&h=100&fit=crop`,
      rating,
      comment: template.comment.replace('{worker}', workerName.split(' ')[0]),
      date,
      lastPlace: `${locality}, ${workerCity}`,
      workTitle: template.task,
      category: workerSkills[i % workerSkills.length],
      completionTime: template.time,
      verifiedBadge: true,
      tags: template.tags,
      reviewType: 'customer_to_worker',
      workPhoto: photoUrl,
      geotag: {
        lat: Number((baseLat + latJitter).toFixed(4)),
        lng: Number((baseLng + lngJitter).toFixed(4)),
        timestamp: `${date} • GPS Verified`
      }
    });
  }

  return reviews;
}
