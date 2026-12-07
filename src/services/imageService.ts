export interface DestinationImageAsset {
  id: string;
  label: string;
  region: string;
  category: string;
  path: string;
  alt: string;
}

export const LOCAL_DESTINATION_IMAGES: DestinationImageAsset[] = [
  {
    id: 'kodagu-cover',
    label: 'Kodagu (Coorg) · Misty Coffee Hills',
    region: 'Karnataka',
    category: 'Hill Station',
    path: '/images/destinations/kodagu/cover.jpg',
    alt: 'Misty emerald hills and winding mountain road in Kodagu, Karnataka at sunrise',
  },
  {
    id: 'chikmagalur-cover',
    label: 'Chikkamagaluru · Highland Coffee Ridges',
    region: 'Karnataka',
    category: 'Hill Station',
    path: '/images/destinations/chikmagalur/cover.jpg',
    alt: 'Misty highland coffee hills and Mullayanagiri ridges in Chikkamagaluru at sunrise',
  },
  {
    id: 'hampi-cover',
    label: 'Hampi · Vijayanagara Stone Chariot',
    region: 'Karnataka',
    category: 'Heritage & Culture',
    path: '/images/destinations/hampi/cover.jpg',
    alt: 'Ancient carved stone chariot and granite temple ruins in Hampi at sunrise',
  },
  {
    id: 'gokarna-cover',
    label: 'Gokarna · Crescent Coastal Bay',
    region: 'Karnataka',
    category: 'Beach & Coast',
    path: '/images/destinations/gokarna/cover.jpg',
    alt: 'Tranquil crescent beach bay with green hills and palms in Gokarna at sunset',
  },
  {
    id: 'mysuru-cover',
    label: 'Mysuru · Illuminated Royal Palace',
    region: 'Karnataka',
    category: 'Heritage & Culture',
    path: '/images/destinations/mysuru/cover.jpg',
    alt: 'Mysuru royal palace facade with Indo-Saracenic domes and warm dusk illumination',
  },
  {
    id: 'jog-falls-cover',
    label: 'Jog Falls · Sharavathi Canyon Cascades',
    region: 'Karnataka',
    category: 'Waterfalls & Nature',
    path: '/images/destinations/jog-falls/cover.jpg',
    alt: 'Cascading rainforest waterfalls plunging into the misty Sharavathi canyon at Jog Falls',
  },
  {
    id: 'munnar-cover',
    label: 'Munnar · Emerald Tea Terraces',
    region: 'Kerala',
    category: 'Hill Station',
    path: '/images/destinations/munnar/cover.jpg',
    alt: 'Emerald terraced tea plantations and misty Western Ghats slopes in Munnar, Kerala',
  },
  {
    id: 'alleppey-cover',
    label: 'Alleppey · Palm Backwater Houseboat',
    region: 'Kerala',
    category: 'Backwaters',
    path: '/images/destinations/alleppey/cover.jpg',
    alt: 'Traditional wooden houseboat cruising calm palm-lined backwaters in Alleppey',
  },
  {
    id: 'goa-cover',
    label: 'Goa · Konkan Shoreline & Palms',
    region: 'Goa',
    category: 'Beach & Coast',
    path: '/images/destinations/goa/cover.jpg',
    alt: 'Golden Konkan shoreline, swaying coconut palms, and laterite coastal cliffs in Goa',
  },
  {
    id: 'jaipur-cover',
    label: 'Jaipur · Sandstone Palace Facade',
    region: 'Rajasthan',
    category: 'Heritage & Culture',
    path: '/images/destinations/jaipur/cover.jpg',
    alt: 'Intricate terracotta sandstone balconies of Hawa Mahal palace in Jaipur',
  },
  {
    id: 'manali-cover',
    label: 'Manali · Himalayan Cedar Valley',
    region: 'Himachal Pradesh',
    category: 'Adventure & Trek',
    path: '/images/destinations/manali/cover.jpg',
    alt: 'Snow-capped Himalayan peaks, cedar forest, and alpine river in Manali',
  },
  {
    id: 'ooty-cover',
    label: 'Ooty · Nilgiri Blue Mountains',
    region: 'Tamil Nadu',
    category: 'Hill Station',
    path: '/images/destinations/ooty/cover.jpg',
    alt: 'Misty Nilgiri blue hills, eucalyptus forests, and heritage mountain curves in Ooty',
  },
  {
    id: 'udaipur-cover',
    label: 'Udaipur · Lake Pichola & City Palace',
    region: 'Rajasthan',
    category: 'Heritage & Culture',
    path: '/images/destinations/udaipur/cover.jpg',
    alt: 'Sunlit sandstone City Palace beside tranquil Lake Pichola in Udaipur at sunset',
  },
  {
    id: 'varanasi-cover',
    label: 'Varanasi · Ganga Ghats & Heritage Temples',
    region: 'Uttar Pradesh',
    category: 'Spiritual & Heritage',
    path: '/images/destinations/varanasi/cover.jpg',
    alt: 'Historic sandstone riverfront ghats and wooden boats along the Ganges at sunrise in Varanasi',
  },
  {
    id: 'rishikesh-cover',
    label: 'Rishikesh · Himalayan Ganga & Bridge',
    region: 'Uttarakhand',
    category: 'Adventure & Spiritual',
    path: '/images/destinations/rishikesh/cover.jpg',
    alt: 'Emerald Ganges river beneath Himalayan suspension bridge in Rishikesh morning mist',
  },
  {
    id: 'leh-ladakh-cover',
    label: 'Leh–Ladakh · Pangong Tso Alpine Lake',
    region: 'Ladakh',
    category: 'Adventure & Trek',
    path: '/images/destinations/leh-ladakh/cover.jpg',
    alt: 'Turquoise Pangong Tso alpine lake framed by Himalayan ridges and prayer flags in Ladakh',
  },
  {
    id: 'darjeeling-cover',
    label: 'Darjeeling · Tea Gardens & Kanchenjunga',
    region: 'West Bengal',
    category: 'Hill Station',
    path: '/images/destinations/darjeeling/cover.jpg',
    alt: 'Misty emerald tea gardens with snow-covered Kanchenjunga peaks at dawn in Darjeeling',
  },
  {
    id: 'andaman-cover',
    label: 'Andaman Islands · Radhanagar Turquoise Bay',
    region: 'Andaman & Nicobar',
    category: 'Beach & Coast',
    path: '/images/destinations/andaman/cover.jpg',
    alt: 'Turquoise lagoon and palm-lined white sands of Radhanagar Beach in the Andaman Islands',
  },
];

const LEGACY_ASSET_TO_PUBLIC_MAP: Record<string, string> = {
  '/src/assets/images/hero_india_landscape_1796549111198.jpg': '/images/destinations/kodagu/cover.jpg',
  '/src/assets/images/dest_chikkamagaluru_hills_1796552777343.jpg': '/images/destinations/chikmagalur/cover.jpg',
  '/src/assets/images/dest_hampi_heritage_1796549111680.jpg': '/images/destinations/hampi/cover.jpg',
  '/src/assets/images/dest_gokarna_coast_1796549113972.jpg': '/images/destinations/gokarna/cover.jpg',
  '/src/assets/images/dest_mysuru_palace_1796552776732.jpg': '/images/destinations/mysuru/cover.jpg',
  '/src/assets/images/dest_jog_falls_1796552777514.jpg': '/images/destinations/jog-falls/cover.jpg',
  '/src/assets/images/dest_munnar_tea_1796552777470.jpg': '/images/destinations/munnar/cover.jpg',
  '/src/assets/images/dest_alleppey_backwaters_1796549111653.jpg': '/images/destinations/alleppey/cover.jpg',
  '/src/assets/images/dest_goa_beach_1796552778442.jpg': '/images/destinations/goa/cover.jpg',
  '/src/assets/images/dest_jaipur_palace_1796549112099.jpg': '/images/destinations/jaipur/cover.jpg',
  '/src/assets/images/dest_manali_himalayas_1796549112461.jpg': '/images/destinations/manali/cover.jpg',
  '/src/assets/images/dest_ooty_nilgiris_1796552778309.jpg': '/images/destinations/ooty/cover.jpg',
};

const APPROVED_PATH_SET = new Set(LOCAL_DESTINATION_IMAGES.map((img) => img.path));

/**
 * Resolves a stored image path (including legacy Phase 1/2 asset paths or future remote URLs)
 * to its browser-loadable source URL. Structured so Firebase Storage URLs can be supported
 * seamlessly in a future upgrade without modifying destination UI components.
 */
export function resolveImageUrl(imageRef?: string): string {
  if (!imageRef) return '';
  const trimmed = imageRef.trim();
  if (!trimmed) return '';
  return LEGACY_ASSET_TO_PUBLIC_MAP[trimmed] || trimmed;
}

/**
 * Returns all approved static local destination photographs available for admin selection.
 */
export function listAvailableImages(): DestinationImageAsset[] {
  return LOCAL_DESTINATION_IMAGES;
}

/**
 * Validates that a selected image reference belongs to the approved local image library
 * and blocks arbitrary external or unsafe URLs.
 */
export function isApprovedLocalImagePath(imageRef: string): boolean {
  const resolved = resolveImageUrl(imageRef);
  return APPROVED_PATH_SET.has(resolved);
}

/**
 * Normalizes and validates an image path before saving to Firestore.
 */
export function assertApprovedLocalImagePath(imageRef: string, fieldLabel = 'Image'): string {
  const resolved = resolveImageUrl(imageRef);
  if (!APPROVED_PATH_SET.has(resolved)) {
    throw new Error(
      `${fieldLabel} must be selected from the approved YatraNest local image library.`
    );
  }
  return resolved;
}

export function getImageAssetByPath(imageRef?: string): DestinationImageAsset | undefined {
  const resolved = resolveImageUrl(imageRef);
  return LOCAL_DESTINATION_IMAGES.find((item) => item.path === resolved);
}
