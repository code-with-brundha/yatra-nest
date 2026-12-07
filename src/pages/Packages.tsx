import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Compass,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { PACKAGE_TIER_TEMPLATES } from '../data/packageTemplates';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { listPublishedDestinations } from '../services/destinationService';
import {
  filterAndSortPackages,
  listPublicAvailablePackages,
} from '../services/packageService';
import { listActiveStates } from '../services/stateService';
import {
  DestinationRecord,
  PackageDurationFilter,
  PackagePriceRange,
  PackageSortOrder,
  PackageTier,
  PackageTransportOption,
  StateRecord,
  TravelPackageRecord,
} from '../types/travel';
import { DynamicPackageCard } from '../components/DynamicPackageCard';

export const Packages: React.FC = () => {
  useDocumentTitle('Travel Packages');
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuth();

  const [packages, setPackages] = useState<TravelPackageRecord[]>([]);
  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [states, setStates] = useState<StateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [destinationFilter, setDestinationFilter] = useState(
    () => searchParams.get('destination') || 'all'
  );
  const [stateFilter, setStateFilter] = useState(() => searchParams.get('state') || 'all');
  const [tierFilter, setTierFilter] = useState<PackageTier | 'all'>(() => {
    const t = searchParams.get('tier');
    return t === 'standard' || t === 'premium' || t === 'luxury' ? t : 'all';
  });
  const [durationFilter, setDurationFilter] = useState<PackageDurationFilter>('all');
  const [priceRange, setPriceRange] = useState<PackagePriceRange>('all');
  const [transportFilter, setTransportFilter] = useState<PackageTransportOption | 'all'>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<PackageSortOrder>('featured');

  const loadCatalog = async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgList, destList, stateList] = await Promise.all([
        listPublicAvailablePackages(),
        listPublishedDestinations(),
        listActiveStates(),
      ]);
      setPackages(pkgList);
      setDestinations(destList);
      setStates(stateList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load published travel packages from Cloud Firestore.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  useEffect(() => {
    const t = searchParams.get('tier');
    if (t === 'standard' || t === 'premium' || t === 'luxury') {
      setTierFilter(t);
    }
    const d = searchParams.get('destination');
    if (d) setDestinationFilter(d);
    const s = searchParams.get('state');
    if (s) setStateFilter(s);
    const q = searchParams.get('q');
    if (q) setSearchQuery(q);
  }, [searchParams]);

  const destinationOptions = useMemo(() => {
    const map = new Map<string, { id: string; slug: string; name: string }>();
    destinations.forEach((d) => {
      map.set(d.destinationId, {
        id: d.destinationId,
        slug: d.slug,
        name: d.destinationName,
      });
    });
    packages.forEach((p) => {
      if (!map.has(p.destinationId)) {
        map.set(p.destinationId, {
          id: p.destinationId,
          slug: p.destinationSlug,
          name: p.destinationName,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [destinations, packages]);

  const stateOptions = useMemo(() => {
    const map = new Map<string, string>();
    states.forEach((s) => map.set(s.stateId, s.stateName));
    packages.forEach((p) => {
      if (!map.has(p.stateId)) map.set(p.stateId, p.stateName);
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [states, packages]);

  const filteredPackages = useMemo(
    () =>
      filterAndSortPackages(packages, {
        searchQuery,
        destinationId: destinationFilter,
        stateId: stateFilter,
        tier: tierFilter,
        durationBucket: durationFilter,
        priceRange,
        transportType: transportFilter,
        featuredOnly,
        sortOrder,
      }),
    [
      packages,
      searchQuery,
      destinationFilter,
      stateFilter,
      tierFilter,
      durationFilter,
      priceRange,
      transportFilter,
      featuredOnly,
      sortOrder,
    ]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    destinationFilter !== 'all' ||
    stateFilter !== 'all' ||
    tierFilter !== 'all' ||
    durationFilter !== 'all' ||
    priceRange !== 'all' ||
    transportFilter !== 'all' ||
    featuredOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setDestinationFilter('all');
    setStateFilter('all');
    setTierFilter('all');
    setDurationFilter('all');
    setPriceRange('all');
    setTransportFilter('all');
    setFeaturedOnly(false);
    setSortOrder('featured');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh]">
      {/* Hero Header */}
      <section className="bg-[#174C3C] text-[#FFF9EF] py-14 sm:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl"
          >
            <p className="text-sm font-medium text-[#E98B32] mb-2">
              Standard · Premium · Luxury
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#FFF9EF] tracking-tight mb-4 text-balance">
              Find the Perfect Journey for You
            </h1>
            <p className="text-base sm:text-lg text-[#FFF9EF]/85 leading-relaxed">
              Discover thoughtfully designed travel experiences across India, with packages that match your comfort, preferences and budget.
            </p>
          </motion.div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10">
        {/* Search & Filter Panel */}
        <section
          aria-label="Search and filter travel packages"
          className="bg-white rounded-2xl border border-[#174C3C]/12 p-5 sm:p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 relative">
              <label htmlFor="pkg-search" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Search Packages
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#525B58] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="pkg-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search destination, package name, or sightseeing..."
                  className="w-full h-11 pl-9 pr-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="pkg-filter-dest" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Destination
              </label>
              <select
                id="pkg-filter-dest"
                value={destinationFilter}
                onChange={(e) => setDestinationFilter(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">All Destinations</option>
                {destinationOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="pkg-filter-state" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                State
              </label>
              <select
                id="pkg-filter-state"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">All States</option>
                {stateOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="pkg-filter-tier" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Package Tier
              </label>
              <select
                id="pkg-filter-tier"
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value as PackageTier | 'all')}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">All Tiers</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
                <option value="luxury">Luxury</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#174C3C]/10">
            <div>
              <label htmlFor="pkg-filter-duration" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Duration
              </label>
              <select
                id="pkg-filter-duration"
                value={durationFilter}
                onChange={(e) => setDurationFilter(e.target.value as PackageDurationFilter)}
                className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">Any Duration</option>
                <option value="1-2">1–2 Days</option>
                <option value="3-4">3–4 Days</option>
                <option value="5-plus">5+ Days</option>
              </select>
            </div>

            <div>
              <label htmlFor="pkg-filter-price" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Price Range
              </label>
              <select
                id="pkg-filter-price"
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value as PackagePriceRange)}
                className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">Any Budget</option>
                <option value="under-15000">Under ₹15,000</option>
                <option value="15000-35000">₹15,000 – ₹35,000</option>
                <option value="above-35000">Above ₹35,000</option>
                <option value="price-on-request">Price on request</option>
              </select>
            </div>

            <div>
              <label htmlFor="pkg-filter-transport" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Transport Type
              </label>
              <select
                id="pkg-filter-transport"
                value={transportFilter}
                onChange={(e) =>
                  setTransportFilter(e.target.value as PackageTransportOption | 'all')
                }
                className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="all">Shared or Private</option>
                <option value="shared">Shared Transport</option>
                <option value="private">Private Vehicle</option>
              </select>
            </div>

            <div>
              <label htmlFor="pkg-sort" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Sort By
              </label>
              <select
                id="pkg-sort"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as PackageSortOrder)}
                className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                <option value="featured">Featured Packages</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="duration-asc">Shortest Duration</option>
                <option value="duration-desc">Longest Duration</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[#174C3C]/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setFeaturedOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  featuredOnly
                    ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]'
                    : 'bg-[#F7EFE2] text-[#174C3C] border-[#174C3C]/15 hover:border-[#E98B32]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Featured Only
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C96F48] hover:text-[#174C3C] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Filters
                </button>
              )}
            </div>

            <p className="text-xs font-medium text-[#525B58] flex items-center gap-1.5 tabular-nums">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
              Showing {filteredPackages.length} of {packages.length} published packages
            </p>
          </div>
        </section>

        {/* Results Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
                  <div className="h-10 w-full bg-[#F7EFE2] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-[#C96F48]/30 p-8 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-[#9B3B1E] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Could not load travel packages
            </h2>
            <p className="text-sm text-[#525B58] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : filteredPackages.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-10 text-center space-y-4">
            <Compass className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#174C3C]">
              {packages.length === 0
                ? 'No published travel packages available yet'
                : 'No matching packages found'}
            </h2>
            <p className="text-sm text-[#525B58] max-w-lg mx-auto leading-relaxed">
              {packages.length === 0
                ? 'Travel administrators are configuring Standard, Premium, and Luxury packages for published destinations. Check back shortly or explore destinations first.'
                : 'Try clearing one or more filters or broadening your duration, tier, or price range selection.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
              <Link
                to="/destinations"
                className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold hover:bg-[#F7EFE2]"
              >
                Explore Destinations
              </Link>
              {role === 'admin' && (
                <Link
                  to="/admin/packages"
                  className="px-5 py-2.5 rounded-lg bg-[#E98B32] text-[#252B29] text-sm font-semibold hover:bg-[#D47822]"
                >
                  Manage Packages in Admin
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPackages.map((pkg) => (
              <DynamicPackageCard key={pkg.packageId} pkg={pkg} />
            ))}
          </div>
        )}

        {/* Tier Guidance Reference (Transparently framed as general tier definitions) */}
        <section className="pt-8 border-t border-[#174C3C]/12 space-y-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#C96F48] mb-1.5">
              Understanding YatraNest Tiers
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C]">
              How Standard, Premium & Luxury Differ
            </h2>
            <p className="mt-2 text-sm text-[#525B58] leading-relaxed">
              Every destination package is individually configured by our team. Below is the general comfort framework; exact inclusions, stays, and rates are shown on each package details page.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(['standard', 'premium', 'luxury'] as PackageTier[]).map((tierKey) => {
              const tpl = PACKAGE_TIER_TEMPLATES[tierKey];
              return (
                <div
                  key={tierKey}
                  className={`rounded-2xl p-6 border space-y-3 ${
                    tierKey === 'luxury'
                      ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]'
                      : 'bg-[#F7EFE2] text-[#252B29] border-[#174C3C]/12'
                  }`}
                >
                  <h3
                    className={`font-display text-xl font-bold ${
                      tierKey === 'luxury' ? 'text-[#E98B32]' : 'text-[#174C3C]'
                    }`}
                  >
                    {tpl.label} Tier
                  </h3>
                  <p
                    className={`text-sm leading-relaxed ${
                      tierKey === 'luxury' ? 'text-[#FFF9EF]/85' : 'text-[#525B58]'
                    }`}
                  >
                    {tpl.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
