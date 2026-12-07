import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Compass,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/destinations';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { listActiveCities } from '../services/cityService';
import {
  filterAndSortDestinations,
  listPublishedDestinations,
} from '../services/destinationService';
import { listActiveStates } from '../services/stateService';
import {
  CityRecord,
  DestinationRecord,
  DestinationSortOrder,
  StateRecord,
} from '../types/travel';
import { DestinationCatalogCard } from '../components/DestinationCatalogCard';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { InteractiveIndiaMap } from '../components/InteractiveIndiaMap';

const PAGE_SIZE = 9;

const EXPERIENCE_TO_TYPE_KEYWORD: Record<string, string> = {
  'mountains-hills': 'Hill',
  'beaches-coastal': 'Beach',
  'heritage-culture': 'Heritage',
  'nature-wildlife': 'Nature',
  'adventure-trekking': 'Adventure',
  'spiritual-journeys': 'Spiritual',
};

export const Destinations: React.FC = () => {
  useDocumentTitle('Explore Destinations');
  const { role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('destination') || searchParams.get('highlight') || '';
  const initialExperience = searchParams.get('experience') || '';
  const initialStateParam = searchParams.get('state') || 'all';
  const searchFrom = searchParams.get('from');
  const searchDate = searchParams.get('date');
  const searchTravellers = searchParams.get('travellers');

  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [states, setStates] = useState<StateRecord[]>([]);
  const [cities, setCities] = useState<CityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [query, setQuery] = useState(() => {
    if (initialQuery) return initialQuery;
    if (initialExperience && EXPERIENCE_TO_TYPE_KEYWORD[initialExperience]) {
      return '';
    }
    return '';
  });
  const [selectedStateId, setSelectedStateId] = useState<string>(initialStateParam);
  const [selectedCityId, setSelectedCityId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<DestinationSortOrder>('featured-first');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const loadCatalog = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [destList, stateList, cityList] = await Promise.all([
        listPublishedDestinations(),
        listActiveStates(),
        listActiveCities(),
      ]);
      setDestinations(destList);
      setStates(stateList);
      setCities(cityList);

      if (initialExperience && EXPERIENCE_TO_TYPE_KEYWORD[initialExperience]) {
        const keyword = EXPERIENCE_TO_TYPE_KEYWORD[initialExperience].toLowerCase();
        const matchingType = destList.find((d) =>
          d.destinationType.toLowerCase().includes(keyword)
        )?.destinationType;
        if (matchingType) {
          setSelectedType(matchingType);
        }
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load destinations from Cloud Firestore right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availableTypes = useMemo(() => {
    const types = new Set<string>();
    destinations.forEach((d) => {
      if (d.destinationType.trim()) types.add(d.destinationType.trim());
    });
    return Array.from(types).sort((a, b) => a.localeCompare(b));
  }, [destinations]);

  const availableCities = useMemo(() => {
    if (selectedStateId === 'all') return cities;
    return cities.filter((c) => c.stateId === selectedStateId);
  }, [cities, selectedStateId]);

  const filteredDestinations = useMemo(() => {
    return filterAndSortDestinations(destinations, {
      searchQuery: query,
      stateId: selectedStateId,
      cityId: selectedCityId,
      destinationType: selectedType,
      featuredOnly,
      sortOrder,
    });
  }, [
    destinations,
    query,
    selectedStateId,
    selectedCityId,
    selectedType,
    featuredOnly,
    sortOrder,
  ]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, selectedStateId, selectedCityId, selectedType, featuredOnly, sortOrder]);

  const visibleDestinations = filteredDestinations.slice(0, visibleCount);
  const hasMore = visibleCount < filteredDestinations.length;

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedStateId !== 'all' ||
    selectedCityId !== 'all' ||
    selectedType !== 'all' ||
    featuredOnly;

  const resetFilters = () => {
    setQuery('');
    setSelectedStateId('all');
    setSelectedCityId('all');
    setSelectedType('all');
    setFeaturedOnly(false);
    setSortOrder('featured-first');
    setSearchParams({});
  };

  return (
    <div className="bg-[#FFF9EF]">
      {/* A. Hero Section */}
      <section className="relative overflow-hidden bg-[#10372B] text-[#FFF9EF]">
        <div className="absolute inset-0">
          <ImageWithFallback
            src={HERO_IMAGE_URL}
            alt="Misty Western Ghats landscape across southern India"
            artworkVariant="kodagu-ridges"
            priority
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-b from-[#10372B]/80 via-[#10372B]/65 to-[#10372B]/90"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-[#F7D7B2] mb-2">
              YatraNest Destination Discovery
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#FFF9EF] tracking-tight mb-4">
              Discover the Beauty of India
            </h1>
            <p className="text-base sm:text-lg text-[#FFF9EF]/90 leading-relaxed mb-8">
              Explore Karnataka’s misty coffee highlands, UNESCO heritage monuments, and serene coastal coves alongside curated destinations across India.
            </p>
          </div>

          <div className="max-w-3xl flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#525B58] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="hero-destination-search" className="sr-only">
                Search destinations across India
              </label>
              <input
                id="hero-destination-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by destination, city, state, or attraction..."
                className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#FFF9EF] text-[#252B29] placeholder:text-[#525B58] text-sm border border-[#174C3C]/15 focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>
            <Link
              to="/states"
              className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              Browse by State
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {/* Active Homepage Search Summary Banner */}
        {(searchFrom || searchDate || searchTravellers) && (
          <div className="mb-8 p-4 rounded-xl bg-[#F7EFE2] border border-[#174C3C]/15 flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#252B29]">
              <span className="font-semibold text-[#174C3C]">Active trip search:</span>
              {searchFrom && <span>From: {searchFrom}</span>}
              {searchDate && <span className="tabular-nums">Date: {searchDate}</span>}
              {searchTravellers && (
                <span className="tabular-nums">Travellers: {searchTravellers}</span>
              )}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#C96F48] hover:text-[#174C3C] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Clear search
            </button>
          </div>
        )}

        {/* B. Filter & Sort Toolbar */}
        <section
          aria-label="Filter destinations"
          className="bg-white rounded-2xl p-5 border border-[#174C3C]/12 mb-10 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#174C3C] flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
              Refine Destinations
            </h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#C96F48] hover:text-[#174C3C] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Clear all filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div>
              <label
                htmlFor="filter-state"
                className="block text-xs font-semibold text-[#174C3C] mb-1.5"
              >
                State
              </label>
              <select
                id="filter-state"
                value={selectedStateId}
                onChange={(e) => {
                  setSelectedStateId(e.target.value);
                  setSelectedCityId('all');
                }}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">All States ({states.length})</option>
                {states.map((st) => (
                  <option key={st.stateId} value={st.stateId}>
                    {st.stateName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-city"
                className="block text-xs font-semibold text-[#174C3C] mb-1.5"
              >
                City / Hub
              </label>
              <select
                id="filter-city"
                value={selectedCityId}
                onChange={(e) => setSelectedCityId(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">All Cities</option>
                {availableCities.map((ct) => (
                  <option key={ct.cityId} value={ct.cityId}>
                    {ct.cityName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-type"
                className="block text-xs font-semibold text-[#174C3C] mb-1.5"
              >
                Category
              </label>
              <select
                id="filter-type"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">All Categories</option>
                {availableTypes.map((typeName) => (
                  <option key={typeName} value={typeName}>
                    {typeName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-sort"
                className="block text-xs font-semibold text-[#174C3C] mb-1.5"
              >
                Sort Order
              </label>
              <select
                id="filter-sort"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as DestinationSortOrder)}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="featured-first">Featured First</option>
                <option value="name-asc">Name (A–Z)</option>
                <option value="name-desc">Name (Z–A)</option>
              </select>
            </div>

            <div className="flex items-center h-11 px-3 rounded-lg border border-[#174C3C]/15 bg-[#FFF9EF]">
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#174C3C] cursor-pointer select-none w-full">
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => setFeaturedOnly(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#174C3C]"
                />
                <span>Featured only</span>
              </label>
            </div>
          </div>
        </section>

        {/* Results Count */}
        {!loading && !loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 text-sm text-[#525B58]">
            <p className="tabular-nums">
              Showing <strong className="text-[#174C3C]">{visibleDestinations.length}</strong> of{' '}
              <strong className="text-[#174C3C]">{filteredDestinations.length}</strong> published
              destinations
            </p>
            {states.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                {states.slice(0, 4).map((st) => (
                  <Link
                    key={st.stateId}
                    to={`/states/${st.stateSlug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32] transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
                    {st.stateName}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* C. Loading / Error / Empty / Destination Grid */}
        {loading ? (
          <div
            aria-label="Loading destinations"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl overflow-hidden border border-[#174C3C]/10 animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#F7EFE2]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-[#F7EFE2] rounded" />
                  <div className="h-6 w-2/3 bg-[#F7EFE2] rounded" />
                  <div className="h-4 w-full bg-[#F7EFE2] rounded" />
                  <div className="h-4 w-5/6 bg-[#F7EFE2] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="bg-white rounded-2xl border border-[#C96F48]/30 p-8 text-center max-w-xl mx-auto">
            <AlertCircle className="w-10 h-10 text-[#C96F48] mx-auto mb-3" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
              Unable to load destinations
            </h2>
            <p className="text-sm text-[#525B58] mb-5">
              Please verify your connection and Firestore security rules, then try again.
            </p>
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : destinations.length === 0 ? (
          <div className="text-center py-16 px-6 bg-[#F7EFE2] rounded-2xl border border-[#174C3C]/12">
            <h2 className="font-display text-2xl font-semibold text-[#174C3C] mb-2">
              No published destinations available yet
            </h2>
            <p className="text-sm text-[#525B58] mb-6 max-w-lg mx-auto leading-relaxed">
              Published destinations managed in Cloud Firestore appear here automatically. Administrators can seed the initial Karnataka sample collection or add new destinations from the Admin Portal.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {role === 'admin' && (
                <Link
                  to="/admin/destinations"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors"
                >
                  Open Destination Manager
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              )}
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-white transition-colors"
              >
                Explore Travel Packages
              </Link>
            </div>
          </div>
        ) : filteredDestinations.length === 0 ? (
          <div className="text-center py-16 px-4 bg-[#F7EFE2] rounded-2xl border border-[#174C3C]/12">
            <h2 className="font-display text-2xl font-semibold text-[#174C3C] mb-2">
              No matching destinations found
            </h2>
            <p className="text-sm text-[#525B58] mb-6 max-w-md mx-auto">
              Try clearing your search keyword or adjusting the selected state, city, or category filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors cursor-pointer"
            >
              Show All Destinations
            </button>
          </div>
        ) : (
          <>
            {filteredDestinations.length > 0 && (
              <div className="mb-8">
                <InteractiveIndiaMap
                  destinations={filteredDestinations}
                  heightClassName="h-[360px]"
                  title="Explore Destinations on the Map"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleDestinations.map((dest) => (
                <DestinationCatalogCard key={dest.destinationId} destination={dest} />
              ))}
            </div>

            {hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors cursor-pointer"
                >
                  Load More Destinations
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
