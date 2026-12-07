import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mountain,
  Waves,
  Landmark,
  Trees,
  Compass,
  Sparkles,
  MapPin,
  SlidersHorizontal,
  Car,
  BedDouble,
  FileCheck2,
  Headset,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Info,
  Package as PackageIcon,
} from 'lucide-react';
import {
  DESTINATIONS,
  Destination,
  EXPERIENCE_CATEGORIES,
  GALLERY_ITEMS,
  SAMPLE_TESTIMONIALS,
  ExperienceCategory,
} from '../data/destinations';
import {
  HOW_IT_WORKS_STEPS,
  WHY_CHOOSE_YATRANEST,
  WhyChooseItem,
} from '../data/packages';
import { useAuth } from '../hooks/useAuth';
import { listPublishedDestinations } from '../services/destinationService';
import { listPublicAvailablePackages } from '../services/packageService';
import { newsletterService } from '../services/firebase';
import { DestinationRecord, TravelPackageRecord } from '../types/travel';
import { isValidEmail } from '../utils/validation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Hero } from '../components/Hero';
import { DestinationCard } from '../components/DestinationCard';
import { DestinationCatalogCard } from '../components/DestinationCatalogCard';
import { DestinationModal } from '../components/DestinationModal';
import { DynamicPackageCard } from '../components/DynamicPackageCard';
import { ImageWithFallback } from '../components/ImageWithFallback';

const EXPERIENCE_ICON_MAP: Record<ExperienceCategory['iconName'], React.ReactNode> = {
  Mountain: <Mountain className="w-5 h-5" aria-hidden="true" />,
  Waves: <Waves className="w-5 h-5" aria-hidden="true" />,
  Landmark: <Landmark className="w-5 h-5" aria-hidden="true" />,
  Trees: <Trees className="w-5 h-5" aria-hidden="true" />,
  Compass: <Compass className="w-5 h-5" aria-hidden="true" />,
  Sparkles: <Sparkles className="w-5 h-5" aria-hidden="true" />,
};

const WHY_ICON_MAP: Record<WhyChooseItem['iconName'], React.ReactNode> = {
  MapPin: <MapPin className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />,
  SlidersHorizontal: <SlidersHorizontal className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />,
  Car: <Car className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />,
  BedDouble: <BedDouble className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />,
  FileCheck2: <FileCheck2 className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />,
  Headset: <Headset className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />,
};

export const Home: React.FC = () => {
  useDocumentTitle();
  const navigate = useNavigate();
  const { role } = useAuth();

  const [publishedDestinations, setPublishedDestinations] = useState<DestinationRecord[]>([]);
  const [loadingDestinations, setLoadingDestinations] = useState(true);
  const [destError, setDestError] = useState(false);

  const [publicPackages, setPublicPackages] = useState<TravelPackageRecord[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);

  const [activeTab, setActiveTab] = useState<'featured' | 'all' | string>('featured');
  const [staticRegionTab, setStaticRegionTab] = useState<'all' | 'Karnataka' | 'Across India'>('all');
  const [selectedStaticDestination, setSelectedStaticDestination] = useState<Destination | null>(null);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<{
    type: 'idle' | 'error' | 'success';
    message: string;
  }>({ type: 'idle', message: '' });

  useEffect(() => {
    let active = true;
    setLoadingDestinations(true);
    setDestError(false);

    listPublishedDestinations()
      .then((list) => {
        if (!active) return;
        setPublishedDestinations(list);
        if (!list.some((d) => d.isFeatured)) {
          setActiveTab('all');
        }
      })
      .catch(() => {
        if (active) setDestError(true);
      })
      .finally(() => {
        if (active) setLoadingDestinations(false);
      });

    setLoadingPackages(true);
    listPublicAvailablePackages()
      .then((list) => {
        if (!active) return;
        const sorted = [...list].sort((a, b) => {
          if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
          return a.packageName.localeCompare(b.packageName);
        });
        setPublicPackages(sorted.slice(0, 3));
      })
      .catch(() => {
        if (active) setPublicPackages([]);
      })
      .finally(() => {
        if (active) setLoadingPackages(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const stateTabs = useMemo(() => {
    const stateMap = new Map<string, string>();
    publishedDestinations.forEach((d) => {
      if (!stateMap.has(d.stateId)) {
        stateMap.set(d.stateId, d.stateName);
      }
    });
    return Array.from(stateMap.entries()).map(([id, name]) => ({ id, name }));
  }, [publishedDestinations]);

  const displayedDestinations = useMemo(() => {
    let list = publishedDestinations;
    if (activeTab === 'featured') {
      const featured = publishedDestinations.filter((d) => d.isFeatured);
      list = featured.length > 0 ? featured : publishedDestinations;
    } else if (activeTab !== 'all') {
      list = publishedDestinations.filter((d) => d.stateId === activeTab);
    }
    return list.slice(0, 6);
  }, [publishedDestinations, activeTab]);

  const useStaticShowcase = !loadingDestinations && (destError || publishedDestinations.length === 0);

  const staticKarnatakaCount = useMemo(
    () => DESTINATIONS.filter((d) => d.regionGroup === 'Karnataka').length,
    []
  );
  const staticIndiaCount = useMemo(
    () => DESTINATIONS.filter((d) => d.regionGroup === 'Across India').length,
    []
  );
  const displayedStaticDestinations = useMemo(() => {
    if (staticRegionTab === 'all') return DESTINATIONS;
    return DESTINATIONS.filter((d) => d.regionGroup === staticRegionTab);
  }, [staticRegionTab]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterStatus({
        type: 'error',
        message: 'Please enter a valid email address to preview newsletter subscription.',
      });
      return;
    }

    const result = await newsletterService.subscribe(newsletterEmail.trim());
    setNewsletterStatus({
      type: 'success',
      message: result.message,
    });
    setNewsletterEmail('');
  };

  return (
    <div>
      {/* A. Hero Section */}
      <Hero />

      {/* B. Popular Destinations (Live Firestore Catalog) */}
      <section id="popular-destinations" className="py-16 sm:py-20 bg-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#C96F48] mb-2">
                Curated across Karnataka & India
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
                Popular Destinations
              </h2>
              <p className="mt-2.5 text-base text-[#525B58] leading-relaxed">
                Explore mist-draped coffee hills, ancient Vijayanagara monuments, quiet coastal coves, backwaters, and Himalayan valleys.
              </p>
            </div>

            {/* Dynamic Firestore Filter Tabs or Curated Static Region Tabs */}
            {publishedDestinations.length > 0 ? (
              <div
                role="tablist"
                aria-label="Filter popular destinations"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F7EFE2] rounded-xl border border-[#174C3C]/10 self-start"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'featured'}
                  onClick={() => setActiveTab('featured')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'featured'
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'text-[#252B29]/75 hover:text-[#174C3C]'
                  }`}
                >
                  Featured
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'all'}
                  onClick={() => setActiveTab('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'text-[#252B29]/75 hover:text-[#174C3C]'
                  }`}
                >
                  All ({publishedDestinations.length})
                </button>
                {stateTabs.slice(0, 3).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === st.id}
                    onClick={() => setActiveTab(st.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === st.id
                        ? 'bg-[#174C3C] text-[#FFF9EF]'
                        : 'text-[#252B29]/75 hover:text-[#174C3C]'
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            ) : useStaticShowcase ? (
              <div
                role="tablist"
                aria-label="Filter curated destinations by region"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F7EFE2] rounded-xl border border-[#174C3C]/10 self-start"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={staticRegionTab === 'all'}
                  onClick={() => setStaticRegionTab('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    staticRegionTab === 'all'
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'text-[#252B29]/75 hover:text-[#174C3C]'
                  }`}
                >
                  All ({DESTINATIONS.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={staticRegionTab === 'Karnataka'}
                  onClick={() => setStaticRegionTab('Karnataka')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    staticRegionTab === 'Karnataka'
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'text-[#252B29]/75 hover:text-[#174C3C]'
                  }`}
                >
                  Karnataka ({staticKarnatakaCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={staticRegionTab === 'Across India'}
                  onClick={() => setStaticRegionTab('Across India')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    staticRegionTab === 'Across India'
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'text-[#252B29]/75 hover:text-[#174C3C]'
                  }`}
                >
                  Across India ({staticIndiaCount})
                </button>
              </div>
            ) : null}
          </div>

          {loadingDestinations ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl overflow-hidden border border-[#174C3C]/10 animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#F7EFE2]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-1/2 bg-[#F7EFE2] rounded" />
                    <div className="h-6 w-2/3 bg-[#F7EFE2] rounded" />
                    <div className="h-4 w-full bg-[#F7EFE2] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : useStaticShowcase ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedStaticDestinations.map((dest) => (
                  <DestinationCard
                    key={dest.id}
                    destination={dest}
                    onExplore={(selected) => setSelectedStaticDestination(selected)}
                  />
                ))}
              </div>
              <p className="text-xs text-[#525B58] text-center">
                {destError
                  ? 'Showing curated YatraNest destination highlights while live Firestore listings are unavailable.'
                  : 'Showing curated YatraNest destination highlights. Live Cloud Firestore updates appear here automatically once published.'}
                {role === 'admin' && (
                  <>
                    {' '}
                    <Link
                      to="/admin/destinations"
                      className="font-semibold text-[#174C3C] underline underline-offset-2 hover:text-[#C96F48]"
                    >
                      Manage in Admin Studio
                    </Link>
                  </>
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedDestinations.map((dest) => (
                <DestinationCatalogCard key={dest.destinationId} destination={dest} />
              ))}
            </div>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#174C3C] hover:text-[#FFF9EF] transition-colors whitespace-nowrap"
            >
              Browse Full Destination Directory
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/states"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-sm font-semibold text-[#174C3C] hover:text-[#252B29] transition-colors whitespace-nowrap"
            >
              Explore by State
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* C. Explore by Travel Experience */}
      <section className="py-16 sm:py-20 bg-[#F7EFE2] border-y border-[#174C3C]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-medium text-[#C96F48] mb-2">
              Find trips by mood and terrain
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
              Explore by Travel Experience
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {EXPERIENCE_CATEGORIES.map((category) => (
              <button
                key={category.slug}
                type="button"
                onClick={() => navigate(`/destinations?experience=${category.slug}`)}
                className="group text-left bg-[#FFF9EF] rounded-2xl p-6 border border-[#174C3C]/12 hover:border-[#E98B32] transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
              >
                <div>
                  <div
                    className={`w-11 h-11 rounded-xl inline-flex items-center justify-center mb-4 ${category.accentTone}`}
                  >
                    {EXPERIENCE_ICON_MAP[category.iconName]}
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#174C3C] mb-2 group-hover:text-[#C96F48] transition-colors">
                    {category.title}
                  </h3>
                  <p className="text-sm text-[#525B58] leading-relaxed">
                    {category.subtitle}
                  </p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] group-hover:text-[#E98B32] transition-colors">
                  Filter destinations
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* D. How YatraNest Works */}
      <section className="py-16 sm:py-20 bg-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#C96F48] mb-2">
                Coordinator-verified availability
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
                How YatraNest Works
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#525B58] max-w-md leading-relaxed">
              Every request is reviewed by our travel team to verify real stay and transport availability before confirming your trip.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div
                key={step.stepNumber}
                className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 flex flex-col"
              >
                <span className="font-display text-3xl font-bold text-[#E98B32] tabular-nums mb-4">
                  {step.stepNumber}
                </span>
                <h3 className="font-display text-lg font-semibold text-[#174C3C] mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-[#525B58] leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* E. Travel Packages Preview (Live Firestore Catalog) */}
      <section className="py-16 sm:py-20 bg-[#F7EFE2] border-y border-[#174C3C]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#C96F48] mb-2">
                Standard, Premium & Luxury options
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
                Travel Packages
              </h2>
              <p className="mt-2.5 text-base text-[#525B58] leading-relaxed">
                Explore live packages curated for destinations across India with transparent inclusions, flexible durations, and verified coordinator support.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 self-start md:self-auto">
              <Link
                to="/offers"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#174C3C]/20 bg-white hover:border-[#E98B32] text-[#174C3C] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Seasonal Offers
              </Link>
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Explore All Packages
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {loadingPackages ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl overflow-hidden border border-[#174C3C]/10 animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#FFF9EF]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-1/2 bg-[#FFF9EF] rounded" />
                    <div className="h-6 w-2/3 bg-[#FFF9EF] rounded" />
                    <div className="h-4 w-full bg-[#FFF9EF] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : publicPackages.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {publicPackages.map((pkg) => (
                <DynamicPackageCard key={pkg.packageId} pkg={pkg} />
              ))}
            </div>
          ) : (
            <div className="bg-[#FFF9EF] rounded-2xl border border-[#174C3C]/12 p-8 sm:p-10 text-center space-y-3">
              <PackageIcon className="w-9 h-9 text-[#E98B32] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-2xl font-bold text-[#174C3C]">
                Travel Packages Are Being Curated
              </h3>
              <p className="text-sm text-[#525B58] max-w-xl mx-auto leading-relaxed">
                Standard, Premium, and Luxury packages linked to our destinations appear here automatically as soon as they are published by the YatraNest team.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  to="/packages"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors"
                >
                  Browse Package Tiers
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                {role === 'admin' && (
                  <Link
                    to="/admin/packages/add"
                    className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold hover:bg-white transition-colors"
                  >
                    Create First Package
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* F. Why Choose YatraNest? */}
      <section className="py-16 sm:py-20 bg-[#174C3C] text-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-[#E98B32] mb-2">
              Built around transparent planning
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FFF9EF] tracking-tight">
              Why Choose YatraNest?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {WHY_CHOOSE_YATRANEST.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl p-6 bg-[#10372B]/70 border border-[#FFF9EF]/12"
              >
                <div className="w-10 h-10 rounded-lg bg-[#FFF9EF]/10 flex items-center justify-center mb-4">
                  {WHY_ICON_MAP[item.iconName]}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#FFF9EF] mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-[#FFF9EF]/80 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* G. Travel Inspiration Gallery */}
      <section className="py-16 sm:py-20 bg-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-medium text-[#C96F48] mb-2">
              Landscapes, heritage & coastal light
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
              Travel Inspiration Gallery
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 auto-rows-[220px]">
            {GALLERY_ITEMS.map((item) => (
              <figure
                key={item.id}
                className={`group relative rounded-2xl overflow-hidden bg-[#F7EFE2] border border-[#174C3C]/10 ${item.spanClass}`}
              >
                <ImageWithFallback
                  src={item.imageUrl}
                  alt={item.alt}
                  artworkVariant={item.artworkVariant}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <figcaption className="absolute inset-0 bg-gradient-to-t from-[#10372B]/85 via-[#10372B]/20 to-transparent flex flex-col justify-end p-5">
                  <span className="text-xs font-medium text-[#F7D7B2]">
                    {item.category} · {item.location}
                  </span>
                  <span className="font-display text-lg font-semibold text-[#FFF9EF] mt-0.5">
                    {item.title}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* H. Sample Traveller Testimonials (Clearly Marked Demo Preview) */}
      <section className="py-16 sm:py-20 bg-[#F7EFE2] border-y border-[#174C3C]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#C96F48] mb-2">
                Sample Traveller Stories (Demo Preview)
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
                How Journeys Come Together
              </h2>
            </div>
            <p className="text-xs text-[#525B58] max-w-sm leading-relaxed flex items-start gap-2 bg-[#FFF9EF] px-3.5 py-2.5 rounded-xl border border-[#174C3C]/12">
              <Info className="w-4 h-4 text-[#C96F48] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Note: The cards below are sample/demo illustrations showing typical YatraNest trip scenarios, not verified customer reviews.
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {SAMPLE_TESTIMONIALS.map((story) => (
              <blockquote
                key={story.id}
                className="bg-[#FFF9EF] rounded-2xl p-6 border border-[#174C3C]/12 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-[#C96F48] mb-3">
                    Demo Story · {story.city}
                  </p>
                  <p className="text-sm text-[#252B29]/90 leading-relaxed mb-5">
                    “{story.quote}”
                  </p>
                </div>
                <footer className="pt-4 border-t border-[#174C3C]/10">
                  <p className="text-sm font-semibold text-[#174C3C]">{story.name}</p>
                  <p className="text-xs text-[#525B58] mt-0.5">{story.tripFocus}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* I. Newsletter Section */}
      <section className="py-16 sm:py-20 bg-[#FFF9EF]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#174C3C] text-[#FFF9EF] rounded-2xl p-7 sm:p-10 border border-[#174C3C]">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#E98B32] mb-2">
                Seasonal routes & itinerary notes
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFF9EF] mb-3">
                Stay Inspired Across India’s Seasons
              </h2>
              <p className="text-sm sm:text-base text-[#FFF9EF]/80 leading-relaxed mb-6">
                Receive curated destination guides for monsoon waterfalls, winter desert forts, and spring mountain escapes. Backend newsletter integration is pending connection.
              </p>
            </div>

            <form
              onSubmit={handleNewsletterSubmit}
              noValidate
              className="flex flex-col sm:flex-row gap-3"
            >
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  if (newsletterStatus.type !== 'idle') {
                    setNewsletterStatus({ type: 'idle', message: '' });
                  }
                }}
                placeholder="Enter your email address"
                className="flex-1 h-12 px-4 rounded-lg bg-[#FFF9EF] text-[#252B29] placeholder:text-[#525B58] text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
              <button
                type="submit"
                className="h-12 px-6 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF9EF]"
              >
                Subscribe
              </button>
            </form>

            {newsletterStatus.type === 'error' && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 text-xs font-medium text-[#FFD9C7] bg-[#C96F48]/30 border border-[#C96F48] rounded-lg px-3.5 py-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{newsletterStatus.message}</span>
              </div>
            )}

            {newsletterStatus.type === 'success' && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 text-xs font-medium text-[#FFF9EF] bg-[#FFF9EF]/10 border border-[#E98B32]/60 rounded-lg px-3.5 py-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#E98B32] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{newsletterStatus.message}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Curated Destination Details Modal */}
      <DestinationModal
        destination={selectedStaticDestination}
        onClose={() => setSelectedStaticDestination(null)}
      />
    </div>
  );
};
