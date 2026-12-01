import React, { useState } from 'react';
import {
  Landmark,
  ExternalLink,
  CheckCircle2,
  FileText,
  AlertTriangle,
  Search,
  CheckSquare,
  Square
} from 'lucide-react';

type SchemeCategory = 'artisans' | 'credit' | 'workers' | 'security';

interface SchemeItem {
  id: string;
  name: string;
  hindiName: string;
  ministry: string;
  category: SchemeCategory;
  categoryLabel: string;
  forWhom: string;
  summary: string;
  keyBenefits: string[];
  eligibility: string[];
  documents: string[];
  officialUrl: string;
  officialDomainLabel: string;
  lastReviewed: string;
}

const SCHEMES: SchemeItem[] = [
  {
    id: 'pm-vishwakarma',
    name: 'PM Vishwakarma Scheme',
    hindiName: 'पीएम विश्वकर्मा योजना',
    ministry: 'Ministry of MSME, Govt. of India',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Traditional Artisans & Craftspeople (18 trades: carpenter, potter, blacksmith, weaver, tailor, cobbler, mason, etc.)',
    summary:
      'Provides Artisan Recognition (PM Vishwakarma Certificate & ID card), ₹15,000 toolkit e-voucher incentive, basic/advanced skill training with daily stipend, and collateral-free enterprise credit via CSC portals.',
    keyBenefits: [
      'Recognition Certificate & ID Card after Gram Panchayat / ULB verification',
      'Basic & Advanced skill training stipend plus toolkit e-voucher support',
      'Collateral-free enterprise development loans at concessional interest through participating banks',
      'Digital transaction incentives & Kalaa Bazaar / ONDC market linkage support'
    ],
    eligibility: [
      'Self-employed artisan or craftsperson working with hands and tools in one of the 18 listed traditional trades',
      'Minimum age 18 years on date of registration',
      'One beneficiary per family; not having availed PMEGP, PM SVANidhi, or MUDRA loan in past 5 years (subject to scheme repayment norms)'
    ],
    documents: [
      'Aadhaar Card (linked to mobile number for biometric CSC e-KYC)',
      'Active Bank Passbook / Account details & IFSC',
      'Ration Card / Family member Aadhaar details',
      'Local craft / trade self-declaration at Common Service Centre (CSC)'
    ],
    officialUrl: 'https://pmvishwakarma.gov.in/',
    officialDomainLabel: 'pmvishwakarma.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'skill-india-pmkvy',
    name: 'Skill India Digital Hub & PMKVY',
    hindiName: 'स्किल इंडिया डिजिटल / पीएमकेवीवाई',
    ministry: 'Ministry of Skill Development & Entrepreneurship (MSDE)',
    category: 'workers',
    categoryLabel: 'Repair & Workers',
    forWhom: 'Repair Technicians, Electricians, Mechanics, Artisans & Self-Employed Tradespeople',
    summary:
      'Official national portal for short-term hands-on technical training, Recognition of Prior Learning (RPL) assessments for experienced repair/craft workers, and verifiable NSQF skill certificates.',
    keyBenefits: [
      'Recognition of Prior Learning (RPL) certification for experienced mechanics & craft workers',
      'Industry-aligned NSQF certificate upon passing official assessment',
      'Free multi-language technical repair & entrepreneurship courses online'
    ],
    eligibility: [
      'Indian citizen typically aged 15–45 years (varies by training / RPL track)',
      'Valid Aadhaar and active bank account for registration'
    ],
    documents: [
      'Aadhaar Card',
      'Prior work experience / trade declaration (for RPL)',
      'Passport-size photograph & active mobile number'
    ],
    officialUrl: 'https://www.skillindiadigital.gov.in/',
    officialDomainLabel: 'skillindiadigital.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'mudra-pmmy',
    name: 'Pradhan Mantri MUDRA Yojana (PMMY)',
    hindiName: 'प्रधानमंत्री मुद्रा योजना',
    ministry: 'Department of Financial Services / MUDRA',
    category: 'credit',
    categoryLabel: 'Tools & Credit',
    forWhom: 'Craft Sellers, Home Studios, Electricians, Tailors & Neighborhood Repair Shops',
    summary:
      'Facilitates institutional micro-credit for non-farm income-generating micro-enterprises (Shishu, Kishore, and Tarun categories) via public/private banks, RRBs, and Jansamarth portal.',
    keyBenefits: [
      'Collateral-free working capital & equipment loans per RBI/MUDRA guidelines',
      'Structured tiers: Shishu (up to ₹50,000), Kishore (₹50,001 to ₹5 lakh), Tarun categories',
      'Funds kilns, handlooms, power repair tools, sewing machines, and craft stock'
    ],
    eligibility: [
      'Indian citizen with a viable non-farm craft or repair service enterprise plan',
      'Satisfactory credit record and bank KYC compliance'
    ],
    documents: [
      'Identity & Address Proof (Aadhaar, PAN, Voter ID)',
      'Workshop / Shop address proof & Udyam Registration (if applicable)',
      'Machinery / raw-material quotation from supplier',
      'Last 6 months bank account statement'
    ],
    officialUrl: 'https://www.mudra.org.in/',
    officialDomainLabel: 'mudra.org.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'handicrafts-pehchan',
    name: 'Office of DC (Handicrafts) — Pehchan Artisan Card',
    hindiName: 'हस्तशिल्प पहचान कार्ड व कारीगर कल्याण',
    ministry: 'Ministry of Textiles, Govt. of India',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Handmade Craftspeople, Folk Painters, Wood Carvers, Brass & Bamboo Artisans',
    summary:
      'National artisan identity card ("Pehchan") unlocking access to Gandhi Shilp Bazar craft melas, design development workshops, raw material support, and direct domestic/export exhibitions.',
    keyBenefits: [
      'Official Pehchan Artisan Identity Card recognized at national craft exhibitions',
      'Priority application for subsidized stalls in Gandhi Shilp Bazar & Craft Melas',
      'Access to Artisan Toolkits & Design & Technology Upgradation training'
    ],
    eligibility: [
      'Practicing handicraft artisan in recognized traditional crafts across Indian states'
    ],
    documents: [
      'Aadhaar Card & Bank Account Passbook',
      'Photographs of artisan working with their handmade craft',
      'Craft verification via nearest Handicrafts Service Centre (HSC)'
    ],
    officialUrl: 'https://handicrafts.nic.in/',
    officialDomainLabel: 'handicrafts.nic.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'pmegp-kvic',
    name: 'PMEGP — Prime Minister’s Employment Generation Programme',
    hindiName: 'पीएमईजीपी स्व-रोजगार सब्सिडी योजना',
    ministry: 'Ministry of MSME / KVIC',
    category: 'credit',
    categoryLabel: 'Tools & Credit',
    forWhom: 'Artisan Production Workshops, Pottery Units, Repair Garages & Craft Collectives',
    summary:
      'Credit-linked margin money subsidy scheme administered by KVIC for setting up new micro manufacturing craft workshops or repair & service enterprises across rural and urban India.',
    keyBenefits: [
      'Margin money government subsidy (15%–35% of project cost depending on rural/urban & category norms)',
      'Supports new handicraft manufacturing units as well as appliance/tool repair service centers',
      'Online single-window tracking via KVIC PMEGP e-Portal'
    ],
    eligibility: [
      'Individual above 18 years establishing a new micro-enterprise (8th pass required only for projects above ₹10 lakh mfg / ₹5 lakh service)',
      'SHGs, artisan co-operative societies, and Trusts also eligible per KVIC guidelines'
    ],
    documents: [
      'Aadhaar Card & PAN Card',
      'Detailed Project Report (DPR) of craft studio / repair workshop',
      'Rural Area / Caste / Special Category Certificate (if claiming higher subsidy)',
      'Highest educational qualification proof (where project cost exceeds threshold)'
    ],
    officialUrl: 'https://www.kviconline.gov.in/pmegpeportal/',
    officialDomainLabel: 'kviconline.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'ahvy-toolkit',
    name: 'Ambedkar Hastshilp Vikas Yojana (AHVY) & NHDP Handicrafts',
    hindiName: 'अम्बेडकर हस्तशिल्प विकास एवं टूलकिट सहायता',
    ministry: 'Office of DC (Handicrafts), Ministry of Textiles',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Clustered Village Artisans, Self-Help Groups & Craft Societies',
    summary:
      'Cluster mobilization program supporting artisan SHGs with modern hand tools, natural dye kits, packaging workshops, common facility centers, and buyer-seller meets.',
    keyBenefits: [
      'Financial assistance for modern safety & ergonomic artisan toolkits',
      'Cluster-level design workshops, packaging standardization, and craft museum exposure',
      'Infrastructure support for Common Facility Centres (CFC) & Raw Material Depots'
    ],
    eligibility: [
      'Registered Handicraft Artisan Groups, SHGs, or Cooperatives possessing Pehchan cards'
    ],
    documents: [
      'Pehchan Artisan ID Cards of group members',
      'SHG / Society Registration & Bank Account Details',
      'Local Handicrafts Service Centre (HSC) cluster recommendation'
    ],
    officialUrl: 'https://handicrafts.nic.in/',
    officialDomainLabel: 'handicrafts.nic.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'sfurti-cluster',
    name: 'SFURTI Traditional Industry Cluster Scheme',
    hindiName: 'स्फूर्ति — पारंपरिक उद्योग क्लस्टर पुनरुद्धार योजना',
    ministry: 'Ministry of MSME, Govt. of India',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Bamboo, Terracotta, Brassware, Handloom & Honey Craft Clusters',
    summary:
      'Organizes traditional artisans and craftspeople into productive clusters with shared machinery, kiln/loom modernization, branding, and e-commerce packaging centers.',
    keyBenefits: [
      'Access to shared high-cost craft machinery & kiln infrastructure without individual capex',
      'Quality testing, packaging support, and collective brand building for crafts',
      'Hard & soft interventions funded through approved Nodal Agencies'
    ],
    eligibility: [
      'Artisan collectives, NGOs, Panchayati Raj institutions, or State corporations representing craft clusters'
    ],
    documents: [
      'Cluster Artisan Diagnostic Study & Member Roster',
      'Special Purpose Vehicle (SPV) / Cooperative registration records',
      'Land/building lease for Common Facility Center'
    ],
    officialUrl: 'https://sfurti.msme.gov.in/',
    officialDomainLabel: 'sfurti.msme.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'nhdp-handloom',
    name: 'National Handloom Development Programme & Weaver MUDRA',
    hindiName: 'राष्ट्रीय हथकरघा विकास एवं बुनकर मुद्रा योजना',
    ministry: 'Office of DC (Handlooms), Ministry of Textiles',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Handloom Weavers, Natural Dyers & Loom Operators',
    summary:
      'Provides Yarn Passbook benefits (freight reimbursement), Upgraded Loom & Jacquard subsidies, solar lighting for loomshed workplaces, and interest-subvented Weaver MUDRA credit.',
    keyBenefits: [
      'Concessional Yarn Supply Scheme benefit via NHDC Yarn Passbook',
      'Subsidized upgraded pitlooms, dobbies, jacquards & solar loomshed lighting',
      'Interest subvention and margin money support under Weaver MUDRA loans'
    ],
    eligibility: [
      'Practicing handloom weaver with valid Handloom Weaver Pehchan ID Card'
    ],
    documents: [
      'Handloom Weaver Pehchan ID Card',
      'Aadhaar & Bank Account Passbook',
      'Application endorsed via Weavers Service Centre (WSC)'
    ],
    officialUrl: 'https://handlooms.nic.in/',
    officialDomainLabel: 'handlooms.nic.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'kvic-kumhar',
    name: 'KVIC Kumhar Sashaktikaran Yojana (Potter Empowerment)',
    hindiName: 'कुम्हार सशक्तिकरण योजना (इलेक्ट्रिक चाक)',
    ministry: 'Khadi & Village Industries Commission (KVIC), MSME',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Traditional Potters, Kulhad & Terracotta Craftspeople',
    summary:
      'Equips rural pottery families with motorized electric pottery wheels (Chaak), clay blungers, pug mills, and energy-efficient kilns plus technical training to multiply daily output.',
    keyBenefits: [
      'Distribution of motorized electric potter wheels & clay kneading pug-mills',
      '10-day practical pottery, kulhad, and terracotta value-addition training',
      'Boosts daily craft earnings while reducing physical strain'
    ],
    eligibility: [
      'Traditional artisan potters and families engaged in earthenware / terracotta craft'
    ],
    documents: [
      'Aadhaar Card & Caste / Occupation declaration',
      'Passport photograph & Bank details',
      'KVIC State / Divisional Office registration form'
    ],
    officialUrl: 'https://www.kvic.gov.in/',
    officialDomainLabel: 'kvic.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'kvic-charmakar',
    name: 'KVIC Leather Artisans & Footwear Toolkit Program',
    hindiName: 'चर्मकार कारीगर आधुनिक टूलकिट व प्रशिक्षण योजना',
    ministry: 'Khadi & Village Industries Commission (KVIC), MSME',
    category: 'artisans',
    categoryLabel: 'Artisans & Crafts',
    forWhom: 'Kolhapuri Chappal Makers, Mojari Artisans & Leather Repair Workers',
    summary:
      'Supports traditional leather footwear makers and repair artisans with modern leather-stitching machine toolkits, lasting molds, and design training.',
    keyBenefits: [
      'Specialized leather craft & footwear repair machine toolkits',
      'Technical upgrade training for durable handmade footwear and bags',
      'Exhibition and marketing linkage through Khadi Gramodyog outlets'
    ],
    eligibility: [
      'Practicing leather footwear artisans and roadside repair cobblers registered in KVIC clusters'
    ],
    documents: [
      'Aadhaar Card & Bank Account',
      'Occupation & craft experience verification at State KVIC office'
    ],
    officialUrl: 'https://www.kvic.gov.in/',
    officialDomainLabel: 'kvic.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'udyam-gem-artisan',
    name: 'Udyam Registration & GeM Craft Marketplace Onboarding',
    hindiName: 'उद्यम पंजीकरण व सरकारी ई-मार्केटप्लेस (GeM) विक्रेता सहायता',
    ministry: 'Ministry of MSME & Ministry of Commerce',
    category: 'credit',
    categoryLabel: 'Tools & Credit',
    forWhom: 'Home Craft Creators, Kalaa Bazaar Sellers & Micro Service Workshops',
    summary:
      'Zero-fee digital Aadhaar-based Udyam MSME registration enabling small craft creators to obtain bank priority lending, tender fee waivers, and direct government procurement storefront access on GeM.',
    keyBenefits: [
      'Free lifetime Udyam Registration Certificate downloadable online with zero fee',
      'Required gateway for MSME credit guarantee, delayed-payment protection & subsidies',
      'Dedicated Artisan & Weaver storefront categories on Government e-Marketplace (GeM)'
    ],
    eligibility: [
      'Any individual artisan, home craft maker, sole proprietor, or SHG operating micro-craft or repair activity'
    ],
    documents: [
      'Aadhaar Card (mobile-linked for OTP)',
      'PAN Card & Active Bank Account Number / IFSC'
    ],
    officialUrl: 'https://udyamregistration.gov.in/',
    officialDomainLabel: 'udyamregistration.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'eshram-pmsby',
    name: 'e-Shram National Worker Card & Accident Insurance (PMSBY)',
    hindiName: 'ई-श्रम कार्ड एवं दुर्घटना सुरक्षा बीमा',
    ministry: 'Ministry of Labour & Employment, Govt. of India',
    category: 'security',
    categoryLabel: 'Social Security',
    forWhom: 'Self-Employed Artisans, Repair Mechanics, Plumbers, Electricians & Daily Wage Workers',
    summary:
      'Unified national database issuing a 12-digit Universal Account Number (UAN) e-Shram card linking informal workers and independent artisans to social security benefits and accidental cover.',
    keyBenefits: [
      'Instant digital e-Shram UAN Identity Card recognized across Indian states',
      'Links workers to accident insurance coverage norms under PMSBY & state welfare boards',
      'Facilitates emergency ration & direct-benefit transfer portability across cities'
    ],
    eligibility: [
      'Unorganised / self-employed worker aged 16–59 years who is not an EPFO or ESIC member'
    ],
    documents: [
      'Aadhaar Number linked with active mobile OTP',
      'Savings Bank Account Number & IFSC Code'
    ],
    officialUrl: 'https://eshram.gov.in/',
    officialDomainLabel: 'eshram.gov.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'pm-sym-pension',
    name: 'Pradhan Mantri Shram Yogi Maandhan (PM-SYM Pension)',
    hindiName: 'प्रधानमंत्री श्रम योगी मानधन पेंशन योजना',
    ministry: 'Ministry of Labour & Employment / LIC',
    category: 'security',
    categoryLabel: 'Social Security',
    forWhom: 'Artisans, Weavers, Tailors, Repair Technicians & Home Workers',
    summary:
      'Voluntary contributory old-age pension scheme with equal matching contribution from the Government of India, assuring ₹3,000/month minimum pension after attaining 60 years of age.',
    keyBenefits: [
      'Guaranteed ₹3,000 monthly pension from age 60 onwards',
      'Equal 50:50 monthly contribution matched by Central Government',
      '50% family pension continuation support for spouse per scheme terms'
    ],
    eligibility: [
      'Unorganised worker / artisan aged 18–40 years with monthly income ₹15,000 or less',
      'Should not be covered under NPS, ESIC, EPFO, or income-tax payee brackets'
    ],
    documents: [
      'Aadhaar Card & e-Shram Card (optional)',
      'Savings Bank / Jan Dhan Account with auto-debit mandate'
    ],
    officialUrl: 'https://maandhan.in/',
    officialDomainLabel: 'maandhan.in',
    lastReviewed: '2025-05'
  },
  {
    id: 'standup-india-mitra',
    name: 'Stand-Up India Greenfield Enterprise Loan Scheme',
    hindiName: 'स्टैंड-अप इंडिया उद्यम ऋण योजना',
    ministry: 'Department of Financial Services, Ministry of Finance',
    category: 'workers',
    categoryLabel: 'Repair & Workers',
    forWhom: 'Women Artisans, SC/ST Entrepreneurs Scaling Craft Studios or Multi-Trade Repair Hubs',
    summary:
      'Facilitates composite bank loans between ₹10 lakh and ₹1 crore via scheduled commercial banks for setting up new greenfield enterprises in manufacturing, trading, or repair services.',
    keyBenefits: [
      'Composite term loan + working capital support for scaling workshops',
      'RuPay debit card & Credit Guarantee Fund (CGSSI) backing',
      'Handholding support for DPR preparation through Stand-Up Mitra portal'
    ],
    eligibility: [
      'Woman or SC/ST entrepreneur aged 18+ starting a new greenfield non-farm enterprise'
    ],
    documents: [
      'Aadhaar, PAN, & Category/Ownership proof',
      'Workshop Rent/Ownership Agreement & Udyam Certificate',
      'Business Project Report & Machinery Quotes'
    ],
    officialUrl: 'https://www.standupmitra.in/',
    officialDomainLabel: 'standupmitra.in',
    lastReviewed: '2025-05'
  }
];

const GovtSchemeNavigator: React.FC = () => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | SchemeCategory>('all');
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  const toggleDoc = (key: string) => {
    setCheckedDocs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filtered = SCHEMES.filter((s) => {
    if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.hindiName.toLowerCase().includes(q) ||
      s.forWhom.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q) ||
      s.ministry.toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-4 sm:py-6 space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Artisan & Worker Government Scheme Navigator ({SCHEMES.length} Verified Schemes)
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Verified scheme guidance, document readiness checklists, and official `.gov.in` / `.nic.in` portals for artisans, Kalaa Bazaar craft makers, and repair workers.
              </p>
            </div>
          </div>
          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Vishwakarma, KVIC, PMEGP, MUDRA..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'all', label: `All Schemes (${SCHEMES.length})` },
              { id: 'artisans', label: 'Artisans & Crafts' },
              { id: 'credit', label: 'Tools, Loans & Udyam' },
              { id: 'workers', label: 'Skill & Repair Workers' },
              { id: 'security', label: 'e-Shram & Pension' }
            ] as const).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            Showing {filtered.length} of {SCHEMES.length} schemes
          </span>
        </div>

        {/* Non-government disclaimer */}
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            <strong>Independent Information Notice:</strong> Saarthi is a private platform and is <strong>not</strong> affiliated with the Government of India. Always submit final applications only on official government portals (`.gov.in` / `.nic.in`) or authorized Common Service Centres (CSCs), and verify current scheme guidelines before applying.
          </p>
        </div>
      </div>

      {/* Scheme Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <Landmark className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No schemes match your search.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('all');
            }}
            className="text-xs font-semibold text-indigo-700 hover:underline"
          >
            Reset scheme filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((scheme) => {
            const readyCount = scheme.documents.filter((_, idx) => checkedDocs[`${scheme.id}-${idx}`]).length;
            return (
              <article
                key={scheme.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-indigo-700">
                        {scheme.ministry} · {scheme.categoryLabel}
                      </p>
                      <h2 className="text-lg font-bold text-slate-900 mt-0.5">{scheme.name}</h2>
                      <p className="text-xs text-slate-500">{scheme.hindiName}</p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                      Reviewed {scheme.lastReviewed}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{scheme.summary}</p>

                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3">
                    <strong className="text-slate-900">Best suited for:</strong> {scheme.forWhom}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Key Benefits</h3>
                    <ul className="space-y-1.5">
                      {scheme.keyBenefits.map((b, i) => (
                        <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Eligibility Summary
                    </h3>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                      {scheme.eligibility.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Interactive Document Readiness Checklist */}
                  <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                        Document Preparation Checklist
                      </span>
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        {readyCount}/{scheme.documents.length} ready
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {scheme.documents.map((doc, idx) => {
                        const key = `${scheme.id}-${idx}`;
                        const checked = Boolean(checkedDocs[key]);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleDoc(key)}
                            className="w-full text-left flex items-start gap-2 text-xs text-slate-700 hover:text-slate-900 py-0.5"
                          >
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <span className={checked ? 'line-through text-slate-400' : ''}>{doc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 truncate">{scheme.officialDomainLabel}</span>
                  <a
                    href={scheme.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors shrink-0"
                  >
                    Open Official Portal
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GovtSchemeNavigator;
