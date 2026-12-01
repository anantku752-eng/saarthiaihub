// Pricing, Worker Subscriptions & Monetization Model for Saarthi

export interface WorkerSubscriptionPlan {
  id: 'daily' | 'monthly';
  name: string;
  price: number;
  durationLabel: string;
  durationDays: number;
  highlight: string;
  features: string[];
}

export const WORKER_SUBSCRIPTION_PLANS: WorkerSubscriptionPlan[] = [
  {
    id: 'monthly',
    name: 'Pro Artisan Monthly Pass',
    price: 99,
    durationLabel: '₹99 / month',
    durationDays: 30,
    highlight: 'MOST POPULAR • BEST VALUE',
    features: [
      '0% Commission on all customer earnings — Keep 100% of wages',
      'Unlimited customer booking requests in your city',
      'Direct customer calls & live GPS navigation',
      'Saarthi Verified Profile status (Admin reviewed)',
      'Direct UPI / cash collection with customer digital receipt'
    ]
  },
  {
    id: 'daily',
    name: 'Daily Flex Pass',
    price: 10,
    durationLabel: '₹10 / day',
    durationDays: 1,
    highlight: 'FLEXIBLE WORK DAYS',
    features: [
      '0% Commission — All job payments go straight to you',
      '24-Hour full access to emergency & local gigs',
      'Great for part-time artisans and weekend trades',
      'Mutually exclusive with Monthly Pass — Pay only on active workdays'
    ]
  }
];

// Priority Visibility Listing Pricing
export const PRIORITY_LISTING_CONFIG = {
  price: 50,
  durationDays: 3,
  title: 'Priority Top Visibility Boost',
  badge: 'TOP FEATURED PRO',
  description:
    'Highlight your profile at the top of local search results and map explorer for 3 days so customers can discover your craft or trade faster.'
};

// Customer Convenience Fee (Fixed ₹50 per booking — never claims unbacked ₹10,000 insurance)
export const CUSTOMER_CONVENIENCE_FEE = {
  defaultFee: 50,
  minFee: 50,
  maxFee: 50,
  breakdown: [
    { title: 'Identity & KYC Screening', desc: 'UIDAI/NSDL format validation & portfolio verification' },
    { title: 'Live GPS & PIN Security', desc: 'Start-OTP protection, arrival tracking & support' },
    { title: '0% Worker Commission Guarantee', desc: 'Keeps worker labor payouts commission-free' }
  ]
};

// One-Time Worker Onboarding & Setup Fee (₹150 exact)
export const ONBOARDING_SETUP_FEE = {
  amount: 150,
  title: 'One-Time Artisan Verification & Onboarding Setup',
  description:
    'One-time ₹150 onboarding fee covering platform identity screening, AI skill portfolio analysis, and human verification queue review.',
  guaranteeText: 'Paid only once per worker account. 0% booking commission.'
};
