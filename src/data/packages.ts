export type PackageTierId = 'standard' | 'premium' | 'luxury';

export interface PackageTier {
  id: PackageTierId;
  name: string;
  tagline: string;
  idealFor: string;
  inclusions: string[];
  transportSummary: string;
  mealSummary: string;
  highlighted?: boolean;
}

export interface WorkflowStep {
  stepNumber: string;
  title: string;
  description: string;
}

export interface WhyChooseItem {
  id: string;
  title: string;
  description: string;
  iconName: 'MapPin' | 'SlidersHorizontal' | 'Car' | 'BedDouble' | 'FileCheck2' | 'Headset';
}

export const PACKAGE_TIERS: PackageTier[] = [
  {
    id: 'standard',
    name: 'Standard',
    tagline: 'Thoughtful essentials for relaxed regional getaways',
    idealFor: 'Solo travellers, friend groups & weekend explorers',
    inclusions: [
      'Comfortable accommodation',
      'Breakfast',
      'Shared transport option',
      'Pickup and drop-off',
    ],
    transportSummary: 'Shared intercity & local transfers',
    mealSummary: 'Daily breakfast included',
  },
  {
    id: 'premium',
    name: 'Premium',
    tagline: 'Balanced comfort, guided exploration & full-board dining',
    idealFor: 'Families & couples seeking seamless sightseeing',
    inclusions: [
      'Premium accommodation',
      'Three meals per day',
      'Shared or private transport options',
      'Sightseeing',
      'Pickup and drop-off',
    ],
    transportSummary: 'Choice of shared or private vehicle',
    mealSummary: 'Breakfast, lunch & dinner',
    highlighted: true,
  },
  {
    id: 'luxury',
    name: 'Luxury',
    tagline: 'Bespoke retreats with private logistics & dedicated assistance',
    idealFor: 'Milestone celebrations & curated private journeys',
    inclusions: [
      'Luxury accommodation',
      'Premium dining',
      'Private transportation',
      'Exclusive experiences',
      'Dedicated travel coordinator',
    ],
    transportSummary: 'Chauffeured private vehicle throughout',
    mealSummary: 'Curated regional & fine dining',
  },
];

export const HOW_IT_WORKS_STEPS: WorkflowStep[] = [
  {
    stepNumber: '01',
    title: 'Choose Your Destination.',
    description:
      'Browse misty Western Ghats hills, coastal coves, backwaters, or Himalayan valleys across India.',
  },
  {
    stepNumber: '02',
    title: 'Select Your Travel Package.',
    description:
      'Compare Standard, Premium, and Luxury tiers with clear accommodation, meal, and transport inclusions.',
  },
  {
    stepNumber: '03',
    title: 'Customise Your Journey.',
    description:
      'Set your departure city, preferred travel dates, group size, duration, and shared or private transport.',
  },
  {
    stepNumber: '04',
    title: 'Submit Your Booking Request.',
    description:
      'Our travel team reviews live partner and stay availability before confirming your trip—never automated guesswork.',
  },
];

export const WHY_CHOOSE_YATRANEST: WhyChooseItem[] = [
  {
    id: 'india-wide',
    title: 'Destinations across India',
    description:
      'Curated circuits from Karnataka’s coffee highlands and stone ruins to Kerala backwaters, Rajasthan palaces, and Himachal valleys.',
    iconName: 'MapPin',
  },
  {
    id: 'customisable',
    title: 'Customisable travel packages',
    description:
      'Tailor trip duration, stay category, sightseeing pace, and group preferences around your calendar.',
    iconName: 'SlidersHorizontal',
  },
  {
    id: 'transport',
    title: 'Shared and private transportation',
    description:
      'Choose economical shared transfers or dedicated private vehicles with coordinated pickup and drop-off.',
    iconName: 'Car',
  },
  {
    id: 'accommodation',
    title: 'Accommodation arrangements',
    description:
      'From welcoming homestays and boutique retreats to luxury heritage properties vetted for comfort.',
    iconName: 'BedDouble',
  },
  {
    id: 'transparent',
    title: 'Transparent package inclusions',
    description:
      'Every tier clearly states meal coverage, transport options, and sightseeing scope upfront.',
    iconName: 'FileCheck2',
  },
  {
    id: 'assistance',
    title: 'Dedicated booking assistance',
    description:
      'Travel administrators manually verify real stay and transport availability before your trip is confirmed.',
    iconName: 'Headset',
  },
];

export const DURATION_OPTIONS = ['2 Days / 1 Night', '3 Days / 2 Nights', '4 Days / 3 Nights', '5 Days / 4 Nights', '7 Days / 6 Nights'];
export const TRANSPORT_OPTIONS = ['Shared Transport', 'Private Vehicle'];
