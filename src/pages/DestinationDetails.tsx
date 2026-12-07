import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Lightbulb,
  MapPin,
  Navigation,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { resolveDestinationGeoGuide } from '../data/destinationCoordinates';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  getPublishedDestinationBySlug,
  listPublishedDestinationsByState,
} from '../services/destinationService';
import { resolveImageUrl } from '../services/imageService';
import { listPublishedPackagesByDestination } from '../services/packageService';
import { reviewService } from '../services/reviewService';
import { DestinationRecord, ReviewRecord, TravelPackageRecord } from '../types/travel';
import { DestinationCatalogCard } from '../components/DestinationCatalogCard';
import { DynamicPackageCard } from '../components/DynamicPackageCard';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { InteractiveIndiaMap } from '../components/InteractiveIndiaMap';
import { WishlistButton } from '../components/WishlistButton';

export const DestinationDetails: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [destination, setDestination] = useState<DestinationRecord | null>(null);
  const [relatedDestinations, setRelatedDestinations] = useState<DestinationRecord[]>([]);
  const [destinationPackages, setDestinationPackages] = useState<TravelPackageRecord[]>([]);
  const [approvedReviews, setApprovedReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useDocumentTitle(
    destination
      ? `${destination.destinationName}, ${destination.stateName}`
      : 'Destination Details'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const dest = await getPublishedDestinationBySlug(slug);
        if (!active) return;

        if (!dest) {
          setDestination(null);
          setRelatedDestinations([]);
          setDestinationPackages([]);
          setLoading(false);
          return;
        }

        const [sameState, linkedPackages, destReviews] = await Promise.all([
          listPublishedDestinationsByState(dest.stateId),
          listPublishedPackagesByDestination(dest.destinationId).catch(() => []),
          reviewService.listApprovedReviews('destination', dest.destinationId).catch(() => []),
        ]);
        if (!active) return;

        setDestination(dest);
        setDestinationPackages(linkedPackages);
        setApprovedReviews(destReviews);
        setRelatedDestinations(
          sameState.filter((item) => item.destinationId !== dest.destinationId).slice(0, 3)
        );
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load destination details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage]);

  const galleryList = useMemo(() => {
    if (!destination) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const cover = resolveImageUrl(destination.coverImage);
    if (cover) {
      seen.add(cover);
      list.push(cover);
    }
    destination.galleryImages.forEach((img) => {
      const resolved = resolveImageUrl(img);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        list.push(resolved);
      }
    });
    return list;
  }, [destination]);

  if (loading) {
    return (
      <div className="bg-[#FFF9EF] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="h-80 rounded-2xl bg-[#F7EFE2]" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 h-96 rounded-2xl bg-[#F7EFE2]" />
            <div className="h-72 rounded-2xl bg-[#F7EFE2]" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#174C3C]">
            Unable to load destination
          </h1>
          <p className="text-sm text-[#525B58]">{error}</p>
          <Link
            to="/destinations"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Explore Destinations
          </Link>
        </div>
      </div>
    );
  }

  if (!destination) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <Compass className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            Destination not found
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            This destination may have been unpublished or moved. Explore other destinations across Karnataka and India.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Explore Destinations
            </Link>
            <Link
              to="/states"
              className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold"
            >
              Browse by State
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FFF9EF]">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-[#10372B] text-[#FFF9EF]">
        <div className="absolute inset-0">
          <ImageWithFallback
            src={destination.coverImage}
            alt={`${destination.destinationName}, ${destination.stateName}`}
            artworkVariant="kodagu-ridges"
            priority
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#10372B]/92 via-[#10372B]/55 to-[#10372B]/45"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#FFF9EF]/80">
              <li>
                <Link to="/" className="hover:text-[#E98B32]">
                  Home
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to="/states" className="hover:text-[#E98B32]">
                  States
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to={`/states/${destination.stateId}`} className="hover:text-[#E98B32]">
                  {destination.stateName}
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to={`/cities/${destination.cityId}`} className="hover:text-[#E98B32]">
                  {destination.cityName}
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li className="text-[#E98B32]" aria-current="page">
                {destination.destinationName}
              </li>
            </ol>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-[#F7D7B2] mb-2">
                {destination.destinationType} · {destination.cityName}, {destination.stateName}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-[#FFF9EF] tracking-tight mb-4">
                {destination.destinationName}
              </h1>
              <p className="text-base sm:text-lg text-[#FFF9EF]/90 leading-relaxed">
                {destination.shortDescription}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <WishlistButton
                itemType="destination"
                itemId={destination.destinationId}
                slug={destination.slug}
                title={destination.destinationName}
                subtitle={destination.shortDescription}
                image={destination.coverImage}
                stateName={destination.stateName}
                className="w-11 h-11"
              />
            </div>
          </div>
        </div>
      </section>

      {/* At-a-Glance Strip */}
      <section className="bg-[#F7EFE2] border-b border-[#174C3C]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-[#E98B32] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs text-[#525B58]">Best Time to Visit</p>
              <p className="font-semibold text-[#174C3C]">{destination.bestTimeToVisit}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-[#E98B32] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs text-[#525B58]">Recommended Duration</p>
              <p className="font-semibold text-[#174C3C] tabular-nums">
                {destination.recommendedDuration}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#C96F48] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs text-[#525B58]">Region</p>
              <p className="font-semibold text-[#174C3C]">
                {destination.location.region || destination.stateName}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Navigation className="w-4 h-4 text-[#174C3C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs text-[#525B58]">Category</p>
              <p className="font-semibold text-[#174C3C]">{destination.destinationType}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
          {/* Left 2 Columns */}
          <div className="lg:col-span-2 space-y-10">
            <section>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C] mb-4">
                About {destination.destinationName}
              </h2>
              <div className="text-base text-[#252B29]/85 leading-relaxed whitespace-pre-line">
                {destination.fullDescription}
              </div>
            </section>

            {/* Gallery */}
            {galleryList.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-bold text-[#174C3C] mb-4">
                  Photo Gallery
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {galleryList.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setLightboxImage(imgUrl)}
                      className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F7EFE2] border border-[#174C3C]/10 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
                    >
                      <ImageWithFallback
                        src={imgUrl}
                        alt={`${destination.destinationName} photo ${idx + 1}`}
                        artworkVariant="kodagu-ridges"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Highlights & Popular Attractions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {destination.highlights.length > 0 && (
                <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                  <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                    Highlights
                  </h2>
                  <ul className="space-y-3">
                    {destination.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#252B29]/85">
                        <CheckCircle2
                          className="w-4 h-4 text-[#174C3C] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {destination.popularAttractions.length > 0 && (
                <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                  <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4 flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#C96F48]" aria-hidden="true" />
                    Popular Attractions
                  </h2>
                  <ul className="space-y-2.5 text-sm text-[#252B29]/85">
                    {destination.popularAttractions.map((attraction) => (
                      <li
                        key={attraction}
                        className="pb-2 border-b border-[#174C3C]/8 last:border-b-0 last:pb-0"
                      >
                        {attraction}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* Activities & Travel Tips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {destination.activities.length > 0 && (
                <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                  <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4">
                    Things to Do
                  </h2>
                  <ul className="space-y-2.5 text-sm text-[#252B29]/85 list-disc pl-5">
                    {destination.activities.map((activity) => (
                      <li key={activity}>{activity}</li>
                    ))}
                  </ul>
                </section>
              )}

              {destination.travelTips.length > 0 && (
                <section className="bg-[#F7EFE2] rounded-2xl p-6 border border-[#174C3C]/12">
                  <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4 flex items-center gap-2">
                    <Lightbulb className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                    Practical Travel Tips
                  </h2>
                  <ul className="space-y-2.5 text-sm text-[#252B29]/85 list-disc pl-5">
                    {destination.travelTips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* Regional Guide & Interactive Google Map */}
            {(() => {
              const guide = resolveDestinationGeoGuide(destination.slug, destination.stateName);
              return (
                <section className="space-y-5">
                  <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                        Destination Guide &amp; Connectivity
                      </h2>
                      <span className="text-xs font-semibold text-[#C96F48]">
                        {guide.regionLabel}
                      </span>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <dt className="text-xs text-[#525B58]">Terrain / Elevation</dt>
                        <dd className="font-semibold text-[#174C3C] mt-0.5">{guide.elevationOrCoast}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#525B58]">Nearest Airport</dt>
                        <dd className="font-semibold text-[#174C3C] mt-0.5">{guide.nearestAirport}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#525B58]">Nearest Railway Station</dt>
                        <dd className="font-semibold text-[#174C3C] mt-0.5">{guide.nearestRailway}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#525B58]">Local Cuisine to Try</dt>
                        <dd className="font-semibold text-[#174C3C] mt-0.5">{guide.localCuisine}</dd>
                      </div>
                    </dl>
                    <p className="text-xs text-[#525B58] bg-[#FFF9EF] rounded-xl p-3 border border-[#174C3C]/10">
                      <strong className="text-[#174C3C]">Packing Tip:</strong> {guide.packingTip}
                    </p>
                  </div>

                  <InteractiveIndiaMap
                    destinations={[destination]}
                    selectedSlug={destination.slug}
                    heightClassName="h-[340px]"
                    title={`${destination.destinationName} Location Map`}
                  />
                </section>
              );
            })()}

            {/* Verified Traveller Reviews */}
            <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                  Verified Traveller Reviews
                </h2>
                <span className="text-xs font-semibold text-[#525B58]">
                  {approvedReviews.length} verified review{approvedReviews.length === 1 ? '' : 's'}
                </span>
              </div>
              {approvedReviews.length === 0 ? (
                <p className="text-sm text-[#525B58]">
                  No moderated customer reviews published for {destination.destinationName} yet. Confirmed YatraNest travellers can submit reviews from My Trips.
                </p>
              ) : (
                <div className="space-y-3">
                  {approvedReviews.map((rev) => (
                    <article
                      key={rev.reviewId}
                      className="rounded-xl bg-[#FFF9EF] border border-[#174C3C]/10 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#A15612]">
                          <Star className="w-3.5 h-3.5 fill-[#E98B32] text-[#E98B32]" aria-hidden="true" />
                          {rev.rating}/5
                        </span>
                        <span className="text-xs text-[#525B58]">{rev.travelMonth || 'Confirmed Trip'}</span>
                      </div>
                      <h3 className="font-display font-bold text-base text-[#174C3C]">{rev.title}</h3>
                      <p className="text-sm text-[#252B29] leading-relaxed">{rev.comment}</p>
                      <p className="text-xs text-[#525B58]">— {rev.authorName} (Verified Booking)</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Sidebar */}
          <aside className="space-y-6 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#174C3C]">
                Location & Regional Access
              </h2>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-[#525B58]">State & City Hub</p>
                  <p className="font-medium text-[#174C3C] mt-0.5">
                    <Link
                      to={`/cities/${destination.cityId}`}
                      className="hover:text-[#E98B32] underline-offset-2 hover:underline"
                    >
                      {destination.cityName}
                    </Link>
                    {', '}
                    <Link
                      to={`/states/${destination.stateId}`}
                      className="hover:text-[#E98B32] underline-offset-2 hover:underline"
                    >
                      {destination.stateName}
                    </Link>
                  </p>
                </div>

                {destination.location.districtOrArea && (
                  <div>
                    <p className="text-xs text-[#525B58]">District / Area</p>
                    <p className="font-medium text-[#252B29] mt-0.5">
                      {destination.location.districtOrArea}
                    </p>
                  </div>
                )}

                {destination.location.nearestHub && (
                  <div>
                    <p className="text-xs text-[#525B58]">Nearest Transit Corridors</p>
                    <p className="text-[#252B29]/85 mt-0.5 leading-relaxed">
                      {destination.location.nearestHub}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Explore Travel Packages CTA */}
            <div className="bg-[#174C3C] text-[#FFF9EF] rounded-2xl p-6 space-y-4">
              <p className="text-xs font-medium text-[#E98B32]">
                YatraNest Journey Planning
              </p>
              <h2 className="font-display text-2xl font-bold text-[#FFF9EF]">
                Explore Travel Packages
              </h2>
              <p className="text-sm text-[#FFF9EF]/85 leading-relaxed">
                Compare Standard, Premium, and Luxury comfort tiers tailored for journeys across {destination.stateName}.
              </p>
              <Link
                to={`/packages?destination=${destination.slug}`}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] font-semibold text-sm transition-colors"
              >
                Explore Travel Packages
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#174C3C] hover:text-[#E98B32] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to Explore Destinations
            </Link>
          </aside>
        </div>

        {/* Available Packages for this Destination */}
        <section className="mt-16 pt-12 border-t border-[#174C3C]/12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-sm font-medium text-[#C96F48] mb-1">
                Standard, Premium & Luxury Options
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C]">
                Travel Packages for {destination.destinationName}
              </h2>
            </div>
            <Link
              to={`/packages?destination=${destination.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              Filter in Packages Directory
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {destinationPackages.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinationPackages.map((pkg) => (
                <DynamicPackageCard key={pkg.packageId} pkg={pkg} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#174C3C]">
                  No published packages for {destination.destinationName} yet
                </h3>
                <p className="text-sm text-[#525B58] mt-1">
                  Browse packages across other Indian destinations or check back soon as new itineraries are published.
                </p>
              </div>
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold whitespace-nowrap self-start sm:self-auto"
              >
                Explore All Packages
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>

        {/* Same-State / Related Destinations */}
        {relatedDestinations.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#174C3C]/12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-sm font-medium text-[#C96F48] mb-1">
                  Continue Exploring {destination.stateName}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C]">
                  More Destinations Nearby
                </h2>
              </div>
              <Link
                to={`/states/${destination.stateId}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174C3C] hover:text-[#E98B32]"
              >
                View all in {destination.stateName}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedDestinations.map((rel) => (
                <DestinationCatalogCard key={rel.destinationId} destination={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Gallery Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#10372B]/85 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Gallery photo preview"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl overflow-hidden bg-[#10372B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-[#252B29]/80 text-[#FFF9EF] hover:bg-[#E98B32] hover:text-[#252B29] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <ImageWithFallback
              src={lightboxImage}
              alt={`${destination.destinationName} gallery full view`}
              artworkVariant="kodagu-ridges"
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
