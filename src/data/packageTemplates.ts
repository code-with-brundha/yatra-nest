import {
  PackageAccommodation,
  PackageDurationOption,
  PackageMeals,
  PackageSightseeing,
  PackageTier,
  PackageTransport,
} from '../types/travel';

export interface PackageTierTemplate {
  tier: PackageTier;
  label: string;
  summary: string;
  defaultDurationOptions: PackageDurationOption[];
  accommodation: PackageAccommodation;
  meals: PackageMeals;
  transport: PackageTransport;
  sightseeing: PackageSightseeing;
  additionalInclusions: string[];
  exclusions: string[];
  travelConditions: string[];
}

export const PACKAGE_TIER_LABELS: Record<PackageTier, string> = {
  standard: 'Standard',
  premium: 'Premium',
  luxury: 'Luxury',
};

/**
 * Starting configuration templates for administrators when authoring new packages.
 * These are never auto-published or automatically claimed for any destination;
 * administrators customise every facility, price, and availability setting per destination.
 */
export const PACKAGE_TIER_TEMPLATES: Record<PackageTier, PackageTierTemplate> = {
  standard: {
    tier: 'standard',
    label: 'Standard',
    summary: 'Essential comfort with standard stays, breakfast, shared transfers, and core sightseeing.',
    defaultDurationOptions: [
      { days: 2, nights: 1 },
      { days: 3, nights: 2 },
    ],
    accommodation: {
      type: 'standard',
      included: true,
      description: 'Clean, verified standard hotel or regional homestay accommodation.',
    },
    meals: {
      included: true,
      description: 'Daily breakfast included.',
    },
    transport: {
      availableOptions: ['shared'],
      pickupIncluded: true,
      dropIncluded: true,
      description: 'Shared intercity and local transfer option with scheduled pickup and drop.',
    },
    sightseeing: {
      included: true,
      description: 'Standard local sightseeing covering primary landmarks.',
      attractions: [],
    },
    additionalInclusions: ['Basic travel coordinator assistance'],
    exclusions: [
      'Lunch, dinner, and personal beverages unless specified',
      'Monument entry fees and camera charges',
      'Personal expenses and travel insurance',
    ],
    travelConditions: [
      'Carry valid government-issued photo identification for all travellers.',
      'Check-in and check-out follow standard property timings.',
    ],
  },
  premium: {
    tier: 'premium',
    label: 'Premium',
    summary: 'Balanced highland & heritage retreats with three meals daily, shared or private vehicles, and guided sightseeing.',
    defaultDurationOptions: [
      { days: 3, nights: 2 },
      { days: 4, nights: 3 },
    ],
    accommodation: {
      type: 'premium',
      included: true,
      description: 'Handpicked premium resort, boutique estate stay, or 4-star heritage hotel.',
    },
    meals: {
      included: true,
      description: 'Three meals per day (breakfast, lunch, and dinner).',
    },
    transport: {
      availableOptions: ['shared', 'private'],
      pickupIncluded: true,
      dropIncluded: true,
      description: 'Choice of comfortable shared transfer or dedicated private vehicle with pickup and drop.',
    },
    sightseeing: {
      included: true,
      description: 'Guided sightseeing itinerary paced for families and small groups.',
      attractions: [],
    },
    additionalInclusions: [
      'Guided local sightseeing',
      'Curated regional experience where configured',
    ],
    exclusions: [
      'Inter-state airfare or rail tickets unless arranged separately',
      'Optional adventure add-ons and personal expenses',
    ],
    travelConditions: [
      'Private vehicle rates vary by group size and pickup city.',
      'Seasonal weather may adjust sightseeing order for safety.',
    ],
  },
  luxury: {
    tier: 'luxury',
    label: 'Luxury',
    summary: 'Bespoke retreats featuring luxury properties, fine dining, private chauffeured vehicles, and dedicated coordination.',
    defaultDurationOptions: [
      { days: 3, nights: 2 },
      { days: 5, nights: 4 },
    ],
    accommodation: {
      type: 'luxury',
      included: true,
      description: 'Luxury heritage palace hotel, private pool villa, or five-star wilderness retreat.',
    },
    meals: {
      included: true,
      description: 'Premium dining including curated regional tasting menus and breakfast.',
    },
    transport: {
      availableOptions: ['private'],
      pickupIncluded: true,
      dropIncluded: true,
      description: 'Chauffeured private vehicle throughout the itinerary with seamless airport/rail pickup and drop.',
    },
    sightseeing: {
      included: true,
      description: 'Private guided explorations and exclusive experiences configured per destination.',
      attractions: [],
    },
    additionalInclusions: [
      'Dedicated travel coordinator throughout the journey',
      'Exclusive curated local experiences where configured',
    ],
    exclusions: [
      'Domestic or international flights unless requested separately',
      'Spa treatments, gratuities, and personal shopping',
    ],
    travelConditions: [
      'Dedicated coordinator confirms suite availability prior to finalising travel dates.',
      'Special dietary or celebration requests should be noted in your enquiry.',
    ],
  },
};
