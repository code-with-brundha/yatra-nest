export interface DestinationGeoGuide {
  slug: string;
  lat: number;
  lng: number;
  regionLabel: string;
  elevationOrCoast: string;
  nearestAirport: string;
  nearestRailway: string;
  localCuisine: string;
  packingTip: string;
}

export const DESTINATION_GEO_GUIDES: Record<string, DestinationGeoGuide> = {
  kodagu: {
    slug: 'kodagu',
    lat: 12.4244,
    lng: 75.7382,
    regionLabel: 'Western Ghats Highlands, Karnataka',
    elevationOrCoast: '1,150 m above sea level',
    nearestAirport: 'Kannur (90 km) / Mysuru (120 km)',
    nearestRailway: 'Mysuru Junction (118 km)',
    localCuisine: 'Pandi Curry, Akki Rotti, Bamboo Shoot Curry, Estate Filter Coffee',
    packingTip: 'Pack light rain protection and comfortable walking shoes for coffee estate trails.',
  },
  coorg: {
    slug: 'coorg',
    lat: 12.4244,
    lng: 75.7382,
    regionLabel: 'Western Ghats Highlands, Karnataka',
    elevationOrCoast: '1,150 m above sea level',
    nearestAirport: 'Kannur (90 km) / Mysuru (120 km)',
    nearestRailway: 'Mysuru Junction (118 km)',
    localCuisine: 'Pandi Curry, Akki Rotti, Estate Filter Coffee',
    packingTip: 'Carry a light fleece for misty mornings at Raja’s Seat and Mandalpatti.',
  },
  chikmagalur: {
    slug: 'chikmagalur',
    lat: 13.3161,
    lng: 75.772,
    regionLabel: 'Baba Budangiri Range, Karnataka',
    elevationOrCoast: '1,090 m above sea level',
    nearestAirport: 'Mangaluru (150 km) / Bengaluru (245 km)',
    nearestRailway: 'Kadur Junction (40 km)',
    localCuisine: 'Malnad Kadubu, Neer Dosa, Bean-to-Cup Arabica Coffee',
    packingTip: 'Warm layers help at dawn around Mullayanagiri Peak.',
  },
  chikkamagaluru: {
    slug: 'chikkamagaluru',
    lat: 13.3161,
    lng: 75.772,
    regionLabel: 'Baba Budangiri Range, Karnataka',
    elevationOrCoast: '1,090 m above sea level',
    nearestAirport: 'Mangaluru (150 km) / Bengaluru (245 km)',
    nearestRailway: 'Kadur Junction (40 km)',
    localCuisine: 'Malnad Kadubu, Neer Dosa, Bean-to-Cup Arabica Coffee',
    packingTip: 'Warm layers help at dawn around Mullayanagiri Peak.',
  },
  hampi: {
    slug: 'hampi',
    lat: 15.335,
    lng: 76.46,
    regionLabel: 'Vijayanagara Boulder Valley, Karnataka',
    elevationOrCoast: '467 m Tungabhadra Basin',
    nearestAirport: 'Jindal Vijayanagar / Vidyanagar (38 km)',
    nearestRailway: 'Hosapete Junction (13 km)',
    localCuisine: 'Jolada Rotti Meals, Bisi Bele Bath, Banana Blossom Fritters',
    packingTip: 'Wear breathable cotton, sun hats, and slip-on footwear for temple courtyards.',
  },
  gokarna: {
    slug: 'gokarna',
    lat: 14.5479,
    lng: 74.3188,
    regionLabel: 'Karwar Coastline, Karnataka',
    elevationOrCoast: 'Arabian Sea Coastal Headland',
    nearestAirport: 'Goa Dabolim (140 km)',
    nearestRailway: 'Gokarna Road (9 km)',
    localCuisine: 'Coastal Fish Thali, Kokum Sherbet, Banana Buns',
    packingTip: 'Carry reef-safe sunscreen, hydration, and grip sandals for beach-to-beach treks.',
  },
  mysuru: {
    slug: 'mysuru',
    lat: 12.2958,
    lng: 76.6394,
    regionLabel: 'Kaveri Plains, Southern Karnataka',
    elevationOrCoast: '763 m Heritage Plateau',
    nearestAirport: 'Mysuru Mandakalli Airport (12 km)',
    nearestRailway: 'Mysuru City Junction (2 km)',
    localCuisine: 'Mysore Pak, Mylari Dosa, Ragi Mudde',
    packingTip: 'Plan Sunday evening walks for the illuminated Mysore Palace facade.',
  },
  'jog-falls': {
    slug: 'jog-falls',
    lat: 14.2294,
    lng: 74.8125,
    regionLabel: 'Sharavathi Valley, Shivamogga, Karnataka',
    elevationOrCoast: '488 m Rainforest Gorge',
    nearestAirport: 'Shivamogga Airport (105 km) / Hubballi (130 km)',
    nearestRailway: 'Talguppa (16 km) / Sagara Jambagaru (30 km)',
    localCuisine: 'Malnad Akki Rotti, Jackfruit Payasa, Filter Coffee',
    packingTip: 'Monsoon (July–October) offers peak flow; pack waterproof bags and grip shoes.',
  },
  goa: {
    slug: 'goa',
    lat: 15.2993,
    lng: 74.124,
    regionLabel: 'Konkan Coast, Western India',
    elevationOrCoast: 'Tropical Arabian Sea Coast',
    nearestAirport: 'Mopa (GOX) & Dabolim (GOI)',
    nearestRailway: 'Madgaon / Thivim',
    localCuisine: 'Goan Prawn Curry, Bebinca, Poee Bread',
    packingTip: 'Balance North Goa heritage forts with South Goa serene beaches.',
  },
  jaipur: {
    slug: 'jaipur',
    lat: 26.9124,
    lng: 75.7873,
    regionLabel: 'Aravalli Foothills, Rajasthan',
    elevationOrCoast: '431 m Royal Heritage City',
    nearestAirport: 'Jaipur International Airport (13 km)',
    nearestRailway: 'Jaipur Junction (3 km)',
    localCuisine: 'Dal Baati Churma, Ghevar, Pyaaz Kachori',
    packingTip: 'Visit Amber Fort early morning for crisp light and cooler courtyards.',
  },
  munnar: {
    slug: 'munnar',
    lat: 10.0889,
    lng: 77.0595,
    regionLabel: 'High Range Western Ghats, Kerala',
    elevationOrCoast: '1,600 m above sea level',
    nearestAirport: 'Cochin International Airport (110 km)',
    nearestRailway: 'Aluva / Ernakulam Junction (110 km)',
    localCuisine: 'Appam & Vegetable Stew, Kerala Parotta, Cardamom Tea',
    packingTip: 'Carry light woollens for misty mornings at Top Station and Eravikulam.',
  },
  alleppey: {
    slug: 'alleppey',
    lat: 9.4981,
    lng: 76.3388,
    regionLabel: 'Vembanad Backwaters, Kerala',
    elevationOrCoast: 'Tropical Lagoon & Canal Network',
    nearestAirport: 'Cochin International Airport (82 km)',
    nearestRailway: 'Alappuzha Railway Station (4 km)',
    localCuisine: 'Karimeen Pollichathu, Puttu & Kadala Curry, Tender Coconut',
    packingTip: 'Pack breezy cotton wear, sunglasses, and insect repellent for dusk canals.',
  },
  manali: {
    slug: 'manali',
    lat: 32.2432,
    lng: 77.1892,
    regionLabel: 'Kullu Valley, Himachal Pradesh',
    elevationOrCoast: '2,050 m Himalayan River Valley',
    nearestAirport: 'Kullu–Manali Airport, Bhuntar (50 km)',
    nearestRailway: 'Joginder Nagar / Chandigarh Hub',
    localCuisine: 'Himachali Dham, Siddu, Fresh Orchard Trout & Apple Cider',
    packingTip: 'Pack insulated layers year-round for Solang Valley and Atal Tunnel passes.',
  },
  ooty: {
    slug: 'ooty',
    lat: 11.4102,
    lng: 76.695,
    regionLabel: 'Nilgiri Biosphere, Tamil Nadu',
    elevationOrCoast: '2,240 m Blue Mountains Plateau',
    nearestAirport: 'Coimbatore International Airport (88 km)',
    nearestRailway: 'Udagamandalam (Nilgiri Mountain Railway)',
    localCuisine: 'Nilgiri Varkey, Homemade Chocolates, Masala Tea & Filter Coffee',
    packingTip: 'Bring a windproof jacket and reserve Nilgiri toy train seats early.',
  },
  udaipur: {
    slug: 'udaipur',
    lat: 24.5854,
    lng: 73.7125,
    regionLabel: 'Mewar Lake Basin, Rajasthan',
    elevationOrCoast: '598 m Aravalli Lake City',
    nearestAirport: 'Maharana Pratap Airport, Dabok (22 km)',
    nearestRailway: 'Udaipur City Railway Station (3 km)',
    localCuisine: 'Gatte ki Sabzi, Dal Baati Churma, Mirchi Bada, Malpua',
    packingTip: 'Schedule sunset boat rides on Lake Pichola and morning walks in old Mewar lanes.',
  },
  varanasi: {
    slug: 'varanasi',
    lat: 25.3176,
    lng: 82.9739,
    regionLabel: 'Ganga Crescent Ghats, Uttar Pradesh',
    elevationOrCoast: '81 m Sacred Riverfront',
    nearestAirport: 'Lal Bahadur Shastri International Airport (24 km)',
    nearestRailway: 'Varanasi Junction / Banaras Station (4 km)',
    localCuisine: 'Kachori Sabzi, Tamatar Chaat, Malaiyyo, Banarasi Lassi',
    packingTip: 'Wear modest breathable clothing and slip-on footwear for dawn ghat walks.',
  },
  rishikesh: {
    slug: 'rishikesh',
    lat: 30.0869,
    lng: 78.2676,
    regionLabel: 'Garhwal Himalayan Foothills, Uttarakhand',
    elevationOrCoast: '372 m River Gorge & Foothills',
    nearestAirport: 'Jolly Grant Airport, Dehradun (21 km)',
    nearestRailway: 'Yog Nagari Rishikesh / Haridwar Junction (24 km)',
    localCuisine: 'Garhwali Aloo Gutke, Herbal Teas, Sattvic Ashram Thalis',
    packingTip: 'Pack quick-dry sandals and modest activewear for yoga and Ganga riverfront evenings.',
  },
  'leh-ladakh': {
    slug: 'leh-ladakh',
    lat: 34.1526,
    lng: 77.5771,
    regionLabel: 'Trans-Himalayan Indus Valley, Ladakh',
    elevationOrCoast: '3,500 m High-Altitude Plateau',
    nearestAirport: 'Kushok Bakula Rimpochee Airport, Leh (4 km)',
    nearestRailway: 'Jammu Tawi / Chandigarh road gateway',
    localCuisine: 'Thukpa, Skyu, Butter Tea, Apricot Jam & Momos',
    packingTip: 'Allow 48 hours in Leh for acclimatisation and carry high-SPF sunscreen + thermals.',
  },
  darjeeling: {
    slug: 'darjeeling',
    lat: 27.041,
    lng: 88.2663,
    regionLabel: 'Eastern Himalayas, West Bengal',
    elevationOrCoast: '2,042 m Mountain Ridge',
    nearestAirport: 'Bagdogra Airport (68 km)',
    nearestRailway: 'New Jalpaiguri (NJP) / Darjeeling Himalayan Railway',
    localCuisine: 'Steamed Momos, Thukpa, First-Flush Darjeeling Tea, Sel Roti',
    packingTip: 'Wake before dawn for Tiger Hill Kanchenjunga sunrise and pack warm fleeces.',
  },
  andaman: {
    slug: 'andaman',
    lat: 11.9845,
    lng: 92.951,
    regionLabel: 'Swaraj Dweep (Havelock), Andaman & Nicobar',
    elevationOrCoast: 'Bay of Bengal Coral Archipelago',
    nearestAirport: 'Veer Savarkar International Airport, Port Blair',
    nearestRailway: 'Connected via Port Blair – Havelock High-Speed Ferries',
    localCuisine: 'Grilled Island Seafood, Coconut Curries, Tropical Fruit Platters',
    packingTip: 'Carry reef-safe sunscreen, dry bags for ferry hops, and valid photo ID for island permits.',
  },
};

export function resolveDestinationGeoGuide(
  slug?: string,
  stateName?: string
): DestinationGeoGuide {
  const clean = (slug || '').toLowerCase().trim();
  if (clean && DESTINATION_GEO_GUIDES[clean]) {
    return DESTINATION_GEO_GUIDES[clean];
  }
  const matchedKey = Object.keys(DESTINATION_GEO_GUIDES).find(
    (k) => clean.includes(k) || k.includes(clean)
  );
  if (matchedKey) {
    return DESTINATION_GEO_GUIDES[matchedKey];
  }

  const stateLower = (stateName || '').toLowerCase();
  if (stateLower.includes('kerala')) return DESTINATION_GEO_GUIDES.munnar;
  if (stateLower.includes('rajasthan')) return DESTINATION_GEO_GUIDES.jaipur;
  if (stateLower.includes('uttar pradesh')) return DESTINATION_GEO_GUIDES.varanasi;
  if (stateLower.includes('uttarakhand')) return DESTINATION_GEO_GUIDES.rishikesh;
  if (stateLower.includes('ladakh')) return DESTINATION_GEO_GUIDES['leh-ladakh'];
  if (stateLower.includes('west bengal')) return DESTINATION_GEO_GUIDES.darjeeling;
  if (stateLower.includes('andaman')) return DESTINATION_GEO_GUIDES.andaman;
  if (stateLower.includes('himachal')) return DESTINATION_GEO_GUIDES.manali;
  if (stateLower.includes('tamil nadu')) return DESTINATION_GEO_GUIDES.ooty;
  return {
    slug: clean || 'karnataka',
    lat: 13.55,
    lng: 75.95,
    regionLabel: stateName ? `${stateName}, India` : 'Karnataka & Southern India',
    elevationOrCoast: 'Curated YatraNest Destination',
    nearestAirport: 'Bengaluru / Regional Hub',
    nearestRailway: 'Major State Rail Junction',
    localCuisine: 'Authentic Regional Specialities',
    packingTip: 'Carry comfortable footwear and valid government photo ID.',
  };
}
