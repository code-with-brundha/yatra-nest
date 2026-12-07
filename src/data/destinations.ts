export type ExperienceSlug =
  | 'mountains-hills'
  | 'beaches-coastal'
  | 'heritage-culture'
  | 'nature-wildlife'
  | 'adventure-trekking'
  | 'spiritual-journeys';

export type ArtworkVariant =
  | 'kodagu-ridges'
  | 'coffee-hills'
  | 'hampi-chariot'
  | 'gokarna-bay'
  | 'palace-domes'
  | 'waterfall-gorge'
  | 'tea-terraces'
  | 'backwater-boat'
  | 'goa-coast'
  | 'jaipur-arch'
  | 'himalayan-river'
  | 'nilgiri-peaks';

export interface Destination {
  id: string;
  name: string;
  state: string;
  regionGroup: 'Karnataka' | 'Across India';
  shortDescription: string;
  fullOverview: string;
  experiences: ExperienceSlug[];
  bestSeason: string;
  suggestedDuration: string;
  highlights: string[];
  imageUrl?: string;
  imageAlt: string;
  artworkVariant: ArtworkVariant;
}

export interface ExperienceCategory {
  slug: ExperienceSlug;
  title: string;
  subtitle: string;
  iconName: 'Mountain' | 'Waves' | 'Landmark' | 'Trees' | 'Compass' | 'Sparkles';
  accentTone: string;
  artworkVariant: ArtworkVariant;
}

export interface GalleryItem {
  id: string;
  title: string;
  location: string;
  category: string;
  imageUrl?: string;
  artworkVariant: ArtworkVariant;
  spanClass: string;
  alt: string;
}

export interface SampleTestimonial {
  id: string;
  name: string;
  city: string;
  tripFocus: string;
  quote: string;
  isDemoSample: true;
}

export const HERO_IMAGE_URL = '/images/destinations/kodagu/cover.jpg';

export const DEPARTURE_CITIES: string[] = [
  'Bengaluru',
  'Mumbai',
  'New Delhi',
  'Chennai',
  'Hyderabad',
  'Kochi',
  'Pune',
  'Kolkata',
];

export const DESTINATIONS: Destination[] = [
  {
    id: 'kodagu',
    name: 'Kodagu',
    state: 'Karnataka',
    regionGroup: 'Karnataka',
    shortDescription: 'Misty coffee estates, rolling Western Ghats ridges, and quiet hillside homestays.',
    fullOverview:
      'Known across India for its shaded spice and coffee plantations, Kodagu (Coorg) blends monsoon-fed waterfalls, heritage Kodava hospitality, and forest trails through Abbey Falls, Mandalpatti, and Dubare.',
    experiences: ['mountains-hills', 'nature-wildlife', 'adventure-trekking'],
    bestSeason: 'October – March',
    suggestedDuration: '3–4 Days',
    highlights: [
      'Guided coffee & spice plantation walks',
      'Sunrise ridge viewpoints at Mandalpatti',
      'Abbey Falls & Raja’s Seat valley overlooks',
    ],
    imageUrl: '/images/destinations/kodagu/cover.jpg',
    imageAlt: 'Misty emerald hills and winding mountain road in Kodagu, Karnataka at sunrise',
    artworkVariant: 'kodagu-ridges',
  },
  {
    id: 'chikkamagaluru',
    name: 'Chikkamagaluru',
    state: 'Karnataka',
    regionGroup: 'Karnataka',
    shortDescription: 'Highland peaks of Mullayanagiri, cloud-kissed trails, and historic estate retreats.',
    fullOverview:
      'Cradled in the Baba Budangiri range, Chikkamagaluru is Karnataka’s serene highland haven—ideal for slow mornings amidst aroma-filled coffee slopes, summit treks, and secluded nature resorts.',
    experiences: ['mountains-hills', 'adventure-trekking', 'nature-wildlife'],
    bestSeason: 'September – February',
    suggestedDuration: '3–4 Days',
    highlights: [
      'Mullayanagiri peak & Baba Budangiri ridge trail',
      'Hebbe Falls forest jeep excursion',
      'Bhadra Wildlife Sanctuary backwater views',
    ],
    imageUrl: '/images/destinations/chikmagalur/cover.jpg',
    imageAlt: 'Misty highland coffee hills and Mullayanagiri ridges in Chikkamagaluru at sunrise',
    artworkVariant: 'coffee-hills',
  },
  {
    id: 'hampi',
    name: 'Hampi',
    state: 'Karnataka',
    regionGroup: 'Karnataka',
    shortDescription: 'Monumental Vijayanagara stone temples set amidst surreal boulder-strewn valleys.',
    fullOverview:
      'A UNESCO World Heritage landscape where the Tungabhadra River winds past granite outcrops and 14th-century mandapas, bazaars, and the iconic Vittala stone chariot.',
    experiences: ['heritage-culture', 'spiritual-journeys', 'adventure-trekking'],
    bestSeason: 'October – February',
    suggestedDuration: '2–3 Days',
    highlights: [
      'Vittala Temple complex & carved stone chariot',
      'Sunrise from Matanga Hill overlooking the ruins',
      'Coracle crossing on the Tungabhadra River',
    ],
    imageUrl: '/images/destinations/hampi/cover.jpg',
    imageAlt: 'Ancient carved stone chariot and granite temple ruins in Hampi at sunrise',
    artworkVariant: 'hampi-chariot',
  },
  {
    id: 'gokarna',
    name: 'Gokarna',
    state: 'Karnataka',
    regionGroup: 'Karnataka',
    shortDescription: 'Crescent coves, cliffside coastal trails, and serene temple-town evenings.',
    fullOverview:
      'Where lush coastal headlands dip into the Arabian Sea, Gokarna pairs sacred heritage lanes around Mahabaleshwar Temple with peaceful beach-to-beach trekking along Kudle, Om, and Paradise beaches.',
    experiences: ['beaches-coastal', 'spiritual-journeys', 'adventure-trekking'],
    bestSeason: 'October – March',
    suggestedDuration: '3 Days',
    highlights: [
      'Coastal headland trail connecting five bays',
      'Sunset reflection at Om Beach & Kudle cove',
      'Mahabaleshwar Temple town heritage walk',
    ],
    imageUrl: '/images/destinations/gokarna/cover.jpg',
    imageAlt: 'Tranquil crescent beach bay with green hills and palms in Gokarna at sunset',
    artworkVariant: 'gokarna-bay',
  },
  {
    id: 'mysuru',
    name: 'Mysuru',
    state: 'Karnataka',
    regionGroup: 'Karnataka',
    shortDescription: 'Regal palaces, sandalwood boulevards, silk weavers, and Chamundi Hill views.',
    fullOverview:
      'Celebrated as Karnataka’s cultural capital, Mysuru invites travellers into Indo-Saracenic palace courtyards, fragrant Devaraja Market stalls, and calm lakeside gardens.',
    experiences: ['heritage-culture', 'spiritual-journeys'],
    bestSeason: 'September – March',
    suggestedDuration: '2–3 Days',
    highlights: [
      'Mysore Palace illuminated evening tour',
      'Chamundi Hill temple & panoramic city overlook',
      'Brindavan Gardens & traditional craft ateliers',
    ],
    imageUrl: '/images/destinations/mysuru/cover.jpg',
    imageAlt: 'Mysuru royal palace facade with Indo-Saracenic domes and warm dusk illumination',
    artworkVariant: 'palace-domes',
  },
  {
    id: 'jog-falls',
    name: 'Jog Falls',
    state: 'Karnataka',
    regionGroup: 'Karnataka',
    shortDescription: 'Dramatic Sharavathi canyon plunges framed by dense evergreen rainforests.',
    fullOverview:
      'One of India’s tallest plunge waterfalls, Jog Falls drops steeply into the misty Sharavathi valley surrounded by Shimoga’s lush Western Ghats wilderness and backwater islands.',
    experiences: ['nature-wildlife', 'mountains-hills', 'adventure-trekking'],
    bestSeason: 'July – January',
    suggestedDuration: '2 Days',
    highlights: [
      'Main gorge viewpoints of Raja, Rani, Rocket & Roarer',
      'Sharavathi Valley evergreen forest drives',
      'Honnemaradu backwater sunset vista',
    ],
    imageUrl: '/images/destinations/jog-falls/cover.jpg',
    imageAlt: 'Cascading rainforest waterfalls plunging into the misty Sharavathi canyon at Jog Falls',
    artworkVariant: 'waterfall-gorge',
  },
  {
    id: 'munnar',
    name: 'Munnar',
    state: 'Kerala',
    regionGroup: 'Across India',
    shortDescription: 'Sculpted emerald tea gardens, shola forests, and cool high-altitude passes.',
    fullOverview:
      'High in Kerala’s Western Ghats, Munnar stretches across velvety green tea slopes, Eravikulam’s rolling grasslands, and quiet mountain reservoirs wrapped in crisp mist.',
    experiences: ['mountains-hills', 'nature-wildlife'],
    bestSeason: 'September – May',
    suggestedDuration: '3–4 Days',
    highlights: [
      'Eravikulam National Park & Nilgiri Tahr habitat',
      'High-elevation tea museum & plantation trail',
      'Top Station & Mattupetty Lake valley views',
    ],
    imageUrl: '/images/destinations/munnar/cover.jpg',
    imageAlt: 'Emerald terraced tea plantations and misty Western Ghats slopes in Munnar, Kerala',
    artworkVariant: 'tea-terraces',
  },
  {
    id: 'alleppey',
    name: 'Alleppey',
    state: 'Kerala',
    regionGroup: 'Across India',
    shortDescription: 'Handcrafted wooden kettuvallams gliding along palm-fringed tranquil canals.',
    fullOverview:
      'Known as the heart of Kerala’s backwaters, Alleppey offers slow-paced waterways lined with emerald paddy fields, village shores, and serene houseboat stays under golden skies.',
    experiences: ['beaches-coastal', 'nature-wildlife'],
    bestSeason: 'November – February',
    suggestedDuration: '2–3 Days',
    highlights: [
      'Overnight traditional wooden houseboat cruise',
      'Sunrise canoe paddle through narrow village canals',
      'Marari coastal sands & local coastal cuisine',
    ],
    imageUrl: '/images/destinations/alleppey/cover.jpg',
    imageAlt: 'Traditional wooden houseboat cruising calm palm-lined backwaters in Alleppey',
    artworkVariant: 'backwater-boat',
  },
  {
    id: 'goa',
    name: 'Goa',
    state: 'Goa',
    regionGroup: 'Across India',
    shortDescription: 'Sun-drenched Konkan shores, laterite sea forts, and heritage Latin quarters.',
    fullOverview:
      'Beyond lively northern shores, Goa reveals quiet palm coves in the south, historic Portuguese-era chapels in Fontainhas, and spice plantations nestled along the Mandovi.',
    experiences: ['beaches-coastal', 'heritage-culture'],
    bestSeason: 'November – March',
    suggestedDuration: '3–5 Days',
    highlights: [
      'Fontainhas heritage lanes & Old Goa basilicas',
      'Chapora & Aguada coastal fort overlooks',
      'Peaceful South Goa beaches & spice estate lunch',
    ],
    imageUrl: '/images/destinations/goa/cover.jpg',
    imageAlt: 'Golden Konkan shoreline, swaying coconut palms, and laterite coastal cliffs in Goa',
    artworkVariant: 'goa-coast',
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    state: 'Rajasthan',
    regionGroup: 'Across India',
    shortDescription: 'Terracotta sandstone palaces, hilltop forts, and living artisanal bazaars.',
    fullOverview:
      'Rajasthan’s storied Pink City pairs monumental Rajput architecture—Amber Fort, Hawa Mahal, and Jantar Mantar—with vibrant block-printing studios and royal desert hospitality.',
    experiences: ['heritage-culture', 'spiritual-journeys'],
    bestSeason: 'October – March',
    suggestedDuration: '3–4 Days',
    highlights: [
      'Amber Fort ramparts & Sheesh Mahal courtyard',
      'Hawa Mahal facade & City Palace museum walk',
      'Nahargarh sunset terrace over the Aravalli hills',
    ],
    imageUrl: '/images/destinations/jaipur/cover.jpg',
    imageAlt: 'Intricate terracotta sandstone balconies of Hawa Mahal palace in Jaipur',
    artworkVariant: 'jaipur-arch',
  },
  {
    id: 'manali',
    name: 'Manali',
    state: 'Himachal Pradesh',
    regionGroup: 'Across India',
    shortDescription: 'Snow-crowned Himalayan peaks, cedar forests, and rushing Beas valley streams.',
    fullOverview:
      'Perched in the Kullu Valley, Manali blends cedar-shaded wooden temples, apple orchards in Old Manali, and alpine excursions toward Solang Valley and high mountain passes.',
    experiences: ['mountains-hills', 'adventure-trekking', 'nature-wildlife'],
    bestSeason: 'March – June & Oct – Feb',
    suggestedDuration: '4–5 Days',
    highlights: [
      'Solang Valley & Atal Tunnel high-altitude vistas',
      'Hadimba Devi cedar forest temple walk',
      'Beas River valley trails & Old Manali cafes',
    ],
    imageUrl: '/images/destinations/manali/cover.jpg',
    imageAlt: 'Snow-capped Himalayan peaks, cedar forest, and alpine river in Manali',
    artworkVariant: 'himalayan-river',
  },
  {
    id: 'ooty',
    name: 'Ooty',
    state: 'Tamil Nadu',
    regionGroup: 'Across India',
    shortDescription: 'Nilgiri mountain railway curves, eucalyptus mist, and heritage botanical gardens.',
    fullOverview:
      'Nestled at 2,240 metres in the Blue Mountains, Ooty offers crisp hill air, Doddabetta peak vistas, tranquil Emerald Lake shores, and the historic Nilgiri toy train route.',
    experiences: ['mountains-hills', 'nature-wildlife', 'heritage-culture'],
    bestSeason: 'October – June',
    suggestedDuration: '3 Days',
    highlights: [
      'Nilgiri Mountain Railway scenic hill journey',
      'Doddabetta Peak & Emerald Lake pine trails',
      'Historic Government Botanical Gardens',
    ],
    imageUrl: '/images/destinations/ooty/cover.jpg',
    imageAlt: 'Misty Nilgiri blue hills, eucalyptus forests, and heritage mountain curves in Ooty',
    artworkVariant: 'nilgiri-peaks',
  },
  {
    id: 'udaipur',
    name: 'Udaipur',
    state: 'Rajasthan',
    regionGroup: 'Across India',
    shortDescription: 'Marble lake palaces, Aravalli sunset terraces, and timeless Mewar heritage.',
    fullOverview:
      'Known as India’s City of Lakes, Udaipur wraps serene Lake Pichola and Fateh Sagar around white-domed Rajput palaces, historic stepwells, and bustling heritage craft lanes.',
    experiences: ['heritage-culture', 'spiritual-journeys'],
    bestSeason: 'October – March',
    suggestedDuration: '3–4 Days',
    highlights: [
      'Sunset boat cruise on Lake Pichola past Jag Mandir',
      'City Palace museum & Bagore Ki Haveli evening walk',
      'Monsoon Palace panoramic dusk views over the Aravallis',
    ],
    imageUrl: '/images/destinations/udaipur/cover.jpg',
    imageAlt: 'Sunlit sandstone City Palace beside tranquil Lake Pichola in Udaipur at sunset',
    artworkVariant: 'jaipur-arch',
  },
  {
    id: 'varanasi',
    name: 'Varanasi',
    state: 'Uttar Pradesh',
    regionGroup: 'Across India',
    shortDescription: 'Ancient sandstone ghats, sunrise river prayers, and timeless spiritual heritage.',
    fullOverview:
      'One of the world’s oldest continuously inhabited cities, Varanasi awakens at dawn along crescent-shaped Ganges ghats with brass bells, wooden rowboats, and silk-weaving quarters.',
    experiences: ['spiritual-journeys', 'heritage-culture'],
    bestSeason: 'October – March',
    suggestedDuration: '2–3 Days',
    highlights: [
      'Dawn wooden boat ride from Assi Ghat to Manikarnika',
      'Evening Ganga Aarti ceremony at Dashashwamedh Ghat',
      'Sarnath Buddhist stupa & Banarasi silk heritage excursion',
    ],
    imageUrl: '/images/destinations/varanasi/cover.jpg',
    imageAlt: 'Historic sandstone riverfront ghats and wooden boats along the Ganges at sunrise in Varanasi',
    artworkVariant: 'palace-domes',
  },
  {
    id: 'rishikesh',
    name: 'Rishikesh',
    state: 'Uttarakhand',
    regionGroup: 'Across India',
    shortDescription: 'Emerald Himalayan Ganges river, iconic bridges, and riverside yoga retreats.',
    fullOverview:
      'Where the emerald Ganges emerges from forested Himalayan foothills, Rishikesh pairs peaceful yoga ashrams and evening riverside aartis with white-water rafting and cedar-trail hikes.',
    experiences: ['spiritual-journeys', 'adventure-trekking', 'nature-wildlife'],
    bestSeason: 'September – November & Feb – May',
    suggestedDuration: '3 Days',
    highlights: [
      'Triveni & Parmarth Niketan evening Ganga Aarti',
      'Guided Himalayan foothill walks & waterfall trails',
      'Optional Grade-III Ganges river rafting & ashram calm',
    ],
    imageUrl: '/images/destinations/rishikesh/cover.jpg',
    imageAlt: 'Emerald Ganges river beneath Himalayan suspension bridge in Rishikesh morning mist',
    artworkVariant: 'himalayan-river',
  },
  {
    id: 'leh-ladakh',
    name: 'Leh–Ladakh',
    state: 'Ladakh',
    regionGroup: 'Across India',
    shortDescription: 'Turquoise high-altitude lakes, cliffside monasteries, and trans-Himalayan passes.',
    fullOverview:
      'High above the Indus valley, Leh–Ladakh reveals surreal mountain passes, whitewashed Buddhist gompas, Nubra’s silver sand dunes, and the mirror-blue waters of Pangong Tso.',
    experiences: ['mountains-hills', 'adventure-trekking', 'spiritual-journeys'],
    bestSeason: 'May – September',
    suggestedDuration: '5–6 Days',
    highlights: [
      'Pangong Tso high-altitude alpine lake & Khardung La drive',
      'Thiksey & Hemis morning monastery prayer visits',
      'Nubra Valley scenic river confluence & Stupa overlooks',
    ],
    imageUrl: '/images/destinations/leh-ladakh/cover.jpg',
    imageAlt: 'Turquoise Pangong Tso alpine lake framed by Himalayan ridges and prayer flags in Ladakh',
    artworkVariant: 'himalayan-river',
  },
  {
    id: 'darjeeling',
    name: 'Darjeeling',
    state: 'West Bengal',
    regionGroup: 'Across India',
    shortDescription: 'Kanchenjunga dawn peaks, heritage tea gardens, and Himalayan toy train.',
    fullOverview:
      'Perched along a mist-ribboned ridge in the Eastern Himalayas, Darjeeling charms travellers with fragrant first-flush tea estates, mountain monasteries, and golden views of Mount Kanchenjunga.',
    experiences: ['mountains-hills', 'nature-wildlife', 'heritage-culture'],
    bestSeason: 'March – May & Oct – Dec',
    suggestedDuration: '3–4 Days',
    highlights: [
      'Kanchenjunga first-light vista from Tiger Hill',
      'Darjeeling Himalayan Railway & Batasia Loop heritage ride',
      'Single-estate organic tea tasting & garden walk',
    ],
    imageUrl: '/images/destinations/darjeeling/cover.jpg',
    imageAlt: 'Misty emerald tea gardens with snow-covered Kanchenjunga peaks at dawn in Darjeeling',
    artworkVariant: 'tea-terraces',
  },
  {
    id: 'andaman',
    name: 'Andaman Islands',
    state: 'Andaman & Nicobar',
    regionGroup: 'Across India',
    shortDescription: 'Coral reefs, rainforest bays, and crystal turquoise lagoons in Havelock.',
    fullOverview:
      'Across the emerald Bay of Bengal, the Andaman Islands pair Radhanagar Beach’s glowing crescent shoreline on Swaraj Dweep with serene snorkelling coves, mangrove creeks, and Port Blair’s coastal history.',
    experiences: ['beaches-coastal', 'nature-wildlife', 'adventure-trekking'],
    bestSeason: 'November – May',
    suggestedDuration: '4–5 Days',
    highlights: [
      'Radhanagar Beach sunset & Elephant Beach coral snorkelling',
      'Neil Island (Shaheed Dweep) natural coral bridge walk',
      'Cellular Jail light & sound heritage chronicle in Port Blair',
    ],
    imageUrl: '/images/destinations/andaman/cover.jpg',
    imageAlt: 'Turquoise lagoon and palm-lined white sands of Radhanagar Beach in the Andaman Islands',
    artworkVariant: 'gokarna-bay',
  },
];

export const EXPERIENCE_CATEGORIES: ExperienceCategory[] = [
  {
    slug: 'mountains-hills',
    title: 'Mountains & Hills',
    subtitle: 'Cool misty ridges, cedar valleys, and highland coffee & tea trails across the Ghats and Himalayas.',
    iconName: 'Mountain',
    accentTone: 'bg-[#174C3C] text-[#FFF9EF]',
    artworkVariant: 'himalayan-river',
  },
  {
    slug: 'beaches-coastal',
    title: 'Beaches & Coastal Escapes',
    subtitle: 'Quiet crescent bays, palm-fringed backwaters, and unhurried Arabian Sea sunsets.',
    iconName: 'Waves',
    accentTone: 'bg-[#E98B32] text-[#252B29]',
    artworkVariant: 'gokarna-bay',
  },
  {
    slug: 'heritage-culture',
    title: 'Heritage & Culture',
    subtitle: 'UNESCO stone ruins, Rajput sandstone forts, royal palaces, and living craft traditions.',
    iconName: 'Landmark',
    accentTone: 'bg-[#C96F48] text-[#FFF9EF]',
    artworkVariant: 'jaipur-arch',
  },
  {
    slug: 'nature-wildlife',
    title: 'Nature & Wildlife',
    subtitle: 'Evergreen sanctuaries, rainforest plunge waterfalls, and calm backwater ecosystems.',
    iconName: 'Trees',
    accentTone: 'bg-[#174C3C] text-[#FFF9EF]',
    artworkVariant: 'waterfall-gorge',
  },
  {
    slug: 'adventure-trekking',
    title: 'Adventure & Trekking',
    subtitle: 'Summit climbs, coastal headland hikes, river crossings, and high-altitude passes.',
    iconName: 'Compass',
    accentTone: 'bg-[#252B29] text-[#FFF9EF]',
    artworkVariant: 'coffee-hills',
  },
  {
    slug: 'spiritual-journeys',
    title: 'Spiritual Journeys',
    subtitle: 'Ancient temple towns, sacred river ghats, and contemplative hilltop shrines.',
    iconName: 'Sparkles',
    accentTone: 'bg-[#C96F48] text-[#FFF9EF]',
    artworkVariant: 'hampi-chariot',
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-kodagu',
    title: 'Dawn Mist Over the Western Ghats',
    location: 'Kodagu, Karnataka',
    category: 'Highland Landscapes',
    imageUrl: '/images/destinations/kodagu/cover.jpg',
    artworkVariant: 'kodagu-ridges',
    spanClass: 'md:col-span-2 md:row-span-2',
    alt: 'Misty sunrise over Western Ghats coffee valleys in Kodagu',
  },
  {
    id: 'gal-hampi',
    title: 'Vijayanagara Stone Craft',
    location: 'Hampi, Karnataka',
    category: 'Heritage Architecture',
    imageUrl: '/images/destinations/hampi/cover.jpg',
    artworkVariant: 'hampi-chariot',
    spanClass: 'md:col-span-1',
    alt: 'Stone chariot and granite boulders at sunrise in Hampi',
  },
  {
    id: 'gal-alleppey',
    title: 'Golden Hour on the Canals',
    location: 'Alleppey, Kerala',
    category: 'Coastal & Backwaters',
    imageUrl: '/images/destinations/alleppey/cover.jpg',
    artworkVariant: 'backwater-boat',
    spanClass: 'md:col-span-1',
    alt: 'Traditional Kerala houseboat on palm-lined Alleppey backwaters',
  },
  {
    id: 'gal-jaipur',
    title: 'Sandstone Jharokha Facades',
    location: 'Jaipur, Rajasthan',
    category: 'Royal Heritage',
    imageUrl: '/images/destinations/jaipur/cover.jpg',
    artworkVariant: 'jaipur-arch',
    spanClass: 'md:col-span-1',
    alt: 'Jaipur sandstone palace facade in golden afternoon light',
  },
  {
    id: 'gal-gokarna',
    title: 'Quiet Crescent Coves',
    location: 'Gokarna, Karnataka',
    category: 'Coastal Escapes',
    imageUrl: '/images/destinations/gokarna/cover.jpg',
    artworkVariant: 'gokarna-bay',
    spanClass: 'md:col-span-1',
    alt: 'Crescent bay beach and forested headlands in Gokarna at sunset',
  },
  {
    id: 'gal-manali',
    title: 'Alpine Cedar & Beas Waters',
    location: 'Manali, Himachal Pradesh',
    category: 'Himalayan Valleys',
    imageUrl: '/images/destinations/manali/cover.jpg',
    artworkVariant: 'himalayan-river',
    spanClass: 'md:col-span-2',
    alt: 'Snow-capped Himalayan peaks and cedar valley river in Manali',
  },
];

export const SAMPLE_TESTIMONIALS: SampleTestimonial[] = [
  {
    id: 'demo-1',
    name: 'Ananya Deshpande (Sample Profile)',
    city: 'Bengaluru',
    tripFocus: 'Kodagu & Chikkamagaluru Highland Circuit · Premium Package',
    quote:
      'Being able to request private estate transport from Bengaluru and adjust our stay duration before final confirmation made planning our family hill trip effortless.',
    isDemoSample: true,
  },
  {
    id: 'demo-2',
    name: 'Raghavendra Nair (Sample Profile)',
    city: 'Kochi',
    tripFocus: 'Hampi & Gokarna Heritage-to-Coast Route · Standard Package',
    quote:
      'Having transparent inclusions laid out upfront—meals, pickup, and local sightseeing—meant zero guesswork while coordinating a four-friend itinerary.',
    isDemoSample: true,
  },
  {
    id: 'demo-3',
    name: 'Meera & Kabir Mehta (Sample Profile)',
    city: 'Mumbai',
    tripFocus: 'Jaipur Heritage Retreat · Luxury Package',
    quote:
      'Our travel coordinator confirmed heritage property availability first and aligned private transfers with our arrival schedule, creating a truly calm holiday.',
    isDemoSample: true,
  },
];
