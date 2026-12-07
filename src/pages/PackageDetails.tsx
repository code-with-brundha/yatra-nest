import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Calendar,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Info,
  Loader2,
  MapPin,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
  Tag,
  Users,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { resolveImageUrl } from '../services/imageService';
import { triggerEnquiryConfirmationEmail } from '../services/emailService';
import { offerService } from '../services/offerService';
import { createPackageEnquiry } from '../services/packageEnquiryService';
import {
  calculatePackageEstimate,
  formatDurationOption,
  formatInr,
  getPublishedPackageBySlug,
  hasValidPackagePrice,
} from '../services/packageService';
import { reviewService } from '../services/reviewService';
import {
  OfferRecord,
  PackageEnquiryRecord,
  PackageTransportOption,
  ReviewRecord,
  TravelPackageRecord,
} from '../types/travel';
import {
  getTodayIsoDate,
  isFutureOrTodayDate,
  isValidEmail,
  isValidPhone,
} from '../utils/validation';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { WishlistButton } from '../components/WishlistButton';

export const PackageDetails: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const location = useLocation();
  const { currentUser, userProfile, isAuthenticated, isEmailVerified } = useAuth();

  const [pkg, setPkg] = useState<TravelPackageRecord | null>(null);
  const [pkgReviews, setPkgReviews] = useState<ReviewRecord[]>([]);
  const [tierOffers, setTierOffers] = useState<OfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Traveller Customisation State
  const [selectedDurationIdx, setSelectedDurationIdx] = useState(0);
  const [adultsCount, setAdultsCount] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [selectedTransport, setSelectedTransport] =
    useState<PackageTransportOption>('shared');

  // Enquiry Form Modal & Submission State
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedEnquiry, setSubmittedEnquiry] = useState<PackageEnquiryRecord | null>(null);
  const [enquiryEmailStatus, setEnquiryEmailStatus] = useState<'idle' | 'sent' | 'failed'>('idle');

  useDocumentTitle(
    pkg ? `${pkg.packageName} · ${pkg.destinationName}` : 'Package Details'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const record = await getPublishedPackageBySlug(slug);
        if (!active) return;
        setPkg(record);
        if (record) {
          setSelectedDurationIdx(0);
          setSelectedTransport(record.transport.availableOptions[0] || 'shared');
          const maxT = record.availability?.maxTravellers || 1;
          setAdultsCount(Math.min(2, maxT));
          setChildrenCount(0);
          if (record.availability?.availableFrom) {
            const minDate =
              record.availability.availableFrom > getTodayIsoDate()
                ? record.availability.availableFrom
                : getTodayIsoDate();
            setPreferredDate(minDate);
          }

          Promise.all([
            reviewService.listApprovedReviews('package', record.packageId).catch(() => []),
            offerService.listActiveOffers().catch(() => []),
          ])
            .then(([reviewsList, offersList]) => {
              if (!active) return;
              setPkgReviews(reviewsList);
              setTierOffers(
                offersList.filter(
                  (o) => o.applicableTier === 'all' || o.applicableTier === record.tier
                )
              );
            })
            .catch(() => undefined);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load travel package details.'
          );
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
    if (userProfile || currentUser) {
      setCustomerName((prev) => prev || userProfile?.fullName || currentUser?.displayName || '');
      setCustomerEmail((prev) => prev || userProfile?.email || currentUser?.email || '');
      setCustomerPhone((prev) => prev || userProfile?.phone || '');
    }
  }, [userProfile, currentUser]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage]);

  const galleryList = useMemo(() => {
    if (!pkg) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const cover = resolveImageUrl(pkg.coverImage);
    if (cover) {
      seen.add(cover);
      list.push(cover);
    }
    pkg.galleryImages.forEach((img) => {
      const resolved = resolveImageUrl(img);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        list.push(resolved);
      }
    });
    return list;
  }, [pkg]);

  const selectedDuration = useMemo(() => {
    if (!pkg || pkg.durationOptions.length === 0) return null;
    return pkg.durationOptions[selectedDurationIdx] || pkg.durationOptions[0];
  }, [pkg, selectedDurationIdx]);

  const estimate = useMemo(() => {
    if (!pkg) return null;
    return calculatePackageEstimate(pkg, adultsCount, childrenCount);
  }, [pkg, adultsCount, childrenCount]);

  if (loading) {
    return (
      <div className="bg-[#FFF9EF] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="h-80 rounded-2xl bg-[#F7EFE2]" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 h-96 rounded-2xl bg-[#F7EFE2]" />
            <div className="h-80 rounded-2xl bg-[#F7EFE2]" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-[#9B3B1E] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[#174C3C]">
            Unable to load package
          </h1>
          <p className="text-sm text-[#525B58]">{error}</p>
          <Link
            to="/packages"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Travel Packages
          </Link>
        </div>
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <Compass className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            Package not found
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            This travel package may be unpublished or no longer offered. Browse our available packages across India.
          </p>
          <Link
            to="/packages"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Browse Travel Packages
          </Link>
        </div>
      </div>
    );
  }

  const maxTravellers = pkg.availability?.maxTravellers || 1;
  const totalTravellers = adultsCount + childrenCount;
  const isAvailable = Boolean(pkg.availability?.isAvailable);
  const validPrice = hasValidPackagePrice(pkg);
  const childPricingConfigured = pkg.pricing.childPrice !== null;

  const dateOutOfConfiguredRange = (() => {
    if (!preferredDate) return false;
    if (pkg.availability.availableFrom && preferredDate < pkg.availability.availableFrom) {
      return true;
    }
    if (pkg.availability.availableUntil && preferredDate > pkg.availability.availableUntil) {
      return true;
    }
    return false;
  })();

  const specificDatesConfigured = (pkg.availability.availableDates || []).length > 0;
  const dateNotInSpecificList =
    specificDatesConfigured &&
    preferredDate &&
    !pkg.availability.availableDates.includes(preferredDate);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !isAvailable || !currentUser || !isEmailVerified) return;

    if (!customerName.trim() || customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(customerEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(customerPhone)) {
      setFormError('Please enter a valid 10–15 digit contact phone number.');
      return;
    }
    if (!isFutureOrTodayDate(preferredDate)) {
      setFormError('Please choose today or a future travel date.');
      return;
    }
    if (totalTravellers < 1 || totalTravellers > maxTravellers) {
      setFormError(`Total travellers must be between 1 and ${maxTravellers}.`);
      return;
    }
    if (!selectedDuration) {
      setFormError('Please select a duration option.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const saved = await createPackageEnquiry({
        userId: currentUser.uid,
        pkg,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        preferredTravelDate: preferredDate,
        preferredDuration: formatDurationOption(selectedDuration),
        transportPreference: selectedTransport,
        adultsCount,
        childrenCount,
        additionalRequirements: additionalRequirements.trim(),
        displayedEstimateSummary: estimate?.summaryText || 'Price on request',
      });
      setEnquiryEmailStatus('idle');
      setSubmittedEnquiry(saved);
      void triggerEnquiryConfirmationEmail({
        referenceCode: saved.referenceCode,
        packageName: saved.packageName,
        destinationName: saved.destinationName,
        stateName: saved.stateName,
        preferredTravelDate: saved.preferredTravelDate,
        preferredDuration: saved.preferredDuration,
        transportPreference: saved.transportPreference,
        travellersCount: saved.travellersCount,
        displayedEstimateSummary: saved.displayedEstimateSummary,
        customerName: saved.customerName,
      }).then((emailRes) => {
        setEnquiryEmailStatus(emailRes.delivered ? 'sent' : 'failed');
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your enquiry right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FFF9EF]">
      {/* A. Hero / Package Overview */}
      <section className="relative overflow-hidden bg-[#10372B] text-[#FFF9EF]">
        <div className="absolute inset-0">
          <ImageWithFallback
            src={pkg.coverImage}
            alt={`${pkg.packageName} — ${pkg.destinationName}`}
            artworkVariant="kodagu-ridges"
            priority
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#10372B]/92 via-[#10372B]/55 to-[#10372B]/45"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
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
                <Link to="/packages" className="hover:text-[#E98B32]">
                  Travel Packages
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to={`/destinations/${pkg.destinationSlug}`} className="hover:text-[#E98B32]">
                  {pkg.destinationName}
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li className="text-[#E98B32]" aria-current="page">
                {pkg.packageName}
              </li>
            </ol>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-[#F7D7B2] mb-2">
                {PACKAGE_TIER_LABELS[pkg.tier]} Package · {pkg.destinationName}, {pkg.stateName}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#FFF9EF] tracking-tight mb-4 text-balance">
                {pkg.packageName}
              </h1>
              <p className="text-base sm:text-lg text-[#FFF9EF]/90 leading-relaxed">
                {pkg.shortDescription}
              </p>
            </div>
            <div className="shrink-0">
              <WishlistButton
                itemType="package"
                itemId={pkg.packageId}
                slug={pkg.slug}
                title={pkg.packageName}
                subtitle={pkg.shortDescription}
                image={pkg.coverImage}
                stateName={pkg.stateName}
                className="w-11 h-11"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Unavailable Warning Strip */}
      {!isAvailable && (
        <div className="bg-[#C96F48]/15 border-b border-[#C96F48]/30 py-3.5 px-4">
          <div className="max-w-7xl mx-auto flex items-center gap-2.5 text-sm font-medium text-[#9B3B1E]">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              This package is currently marked unavailable by administrators and cannot receive new enquiries.
            </span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
          {/* Left 2 Columns: Overview, Gallery, Information */}
          <div className="lg:col-span-2 space-y-10">
            <section>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C] mb-4">
                Package Overview
              </h2>
              <div className="text-base text-[#252B29]/85 leading-relaxed whitespace-pre-line">
                {pkg.fullDescription}
              </div>
            </section>

            {/* Gallery */}
            {galleryList.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-bold text-[#174C3C] mb-4">
                  Destination & Package Gallery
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
                        alt={`${pkg.packageName} gallery photo ${idx + 1}`}
                        artworkVariant="kodagu-ridges"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* B. Package Information Grid */}
            <section className="space-y-6">
              <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                Configured Facilities & Logistics
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Accommodation */}
                <div className="bg-white rounded-2xl p-5 border border-[#174C3C]/12 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-[#174C3C] flex items-center gap-2">
                      <BedDouble className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                      Accommodation
                    </h3>
                    <span
                      className={`text-xs font-semibold ${
                        pkg.accommodation.included ? 'text-[#174C3C]' : 'text-[#9B3B1E]'
                      }`}
                    >
                      {pkg.accommodation.included
                        ? `${PACKAGE_TIER_LABELS[pkg.accommodation.type]} Stay Included`
                        : 'Not Included'}
                    </span>
                  </div>
                  <p className="text-sm text-[#525B58] leading-relaxed">
                    {pkg.accommodation.description ||
                      (pkg.accommodation.included
                        ? 'Accommodation arranged according to confirmed availability.'
                        : 'Travellers arrange their own stay.')}
                  </p>
                </div>

                {/* Meals */}
                <div className="bg-white rounded-2xl p-5 border border-[#174C3C]/12 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-[#174C3C] flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                      Meals
                    </h3>
                    <span
                      className={`text-xs font-semibold ${
                        pkg.meals.included ? 'text-[#174C3C]' : 'text-[#9B3B1E]'
                      }`}
                    >
                      {pkg.meals.included ? 'Included' : 'Not Included'}
                    </span>
                  </div>
                  <p className="text-sm text-[#525B58] leading-relaxed">
                    {pkg.meals.description ||
                      (pkg.meals.included
                        ? 'Meal plan included as configured.'
                        : 'Meals are not bundled in this package.')}
                  </p>
                </div>

                {/* Transport */}
                <div className="bg-white rounded-2xl p-5 border border-[#174C3C]/12 space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[#174C3C] flex items-center gap-2">
                    <Car className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                    Transportation, Pickup & Drop
                  </h3>
                  <p className="text-xs font-medium text-[#C96F48]">
                    Options:{' '}
                    {pkg.transport.availableOptions
                      .map((opt) => (opt === 'private' ? 'Private Vehicle' : 'Shared Transport'))
                      .join(' · ')}
                    {' · '}
                    {pkg.transport.pickupIncluded ? 'Pickup included' : 'Pickup excluded'}
                    {' · '}
                    {pkg.transport.dropIncluded ? 'Drop included' : 'Drop excluded'}
                  </p>
                  <p className="text-sm text-[#525B58] leading-relaxed">
                    {pkg.transport.description ||
                      'Transfers coordinated from the nearest designated hub.'}
                  </p>
                </div>

                {/* Sightseeing */}
                <div className="bg-white rounded-2xl p-5 border border-[#174C3C]/12 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-[#174C3C] flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#C96F48]" aria-hidden="true" />
                      Sightseeing
                    </h3>
                    <span
                      className={`text-xs font-semibold ${
                        pkg.sightseeing.included ? 'text-[#174C3C]' : 'text-[#9B3B1E]'
                      }`}
                    >
                      {pkg.sightseeing.included ? 'Included' : 'Not Included'}
                    </span>
                  </div>
                  <p className="text-sm text-[#525B58] leading-relaxed">
                    {pkg.sightseeing.description ||
                      (pkg.sightseeing.included
                        ? 'Local sightseeing stops included.'
                        : 'Sightseeing is optional or self-guided.')}
                  </p>
                  {pkg.sightseeing.attractions.length > 0 && (
                    <p className="text-xs text-[#174C3C] pt-1">
                      <strong>Attractions covered:</strong>{' '}
                      {pkg.sightseeing.attractions.join(', ')}
                    </p>
                  )}
                </div>
              </div>

              {/* Durations & Group Size */}
              <div className="bg-[#F7EFE2] rounded-2xl p-5 border border-[#174C3C]/12 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#C96F48]">Configured Durations</p>
                  <p className="font-medium text-[#174C3C] tabular-nums">
                    {pkg.durationOptions.map(formatDurationOption).join(' · ')}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#C96F48]">Maximum Group Size</p>
                  <p className="font-medium text-[#174C3C] tabular-nums">
                    Up to {maxTravellers} travellers per enquiry
                  </p>
                </div>
                {(pkg.availability.availableFrom || pkg.availability.availableUntil) && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#C96F48]">Availability Window</p>
                    <p className="font-medium text-[#174C3C] tabular-nums">
                      {pkg.availability.availableFrom || 'Open'} to{' '}
                      {pkg.availability.availableUntil || 'Open'}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Inclusions & Exclusions */}
            {(pkg.additionalInclusions.length > 0 || pkg.exclusions.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {pkg.additionalInclusions.length > 0 && (
                  <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                    <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                      Additional Inclusions
                    </h2>
                    <ul className="space-y-2.5">
                      {pkg.additionalInclusions.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-sm text-[#252B29]/85"
                        >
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

                {pkg.exclusions.length > 0 && (
                  <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                    <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4 flex items-center gap-2">
                      <XCircle className="w-5 h-5 text-[#C96F48]" aria-hidden="true" />
                      Exclusions
                    </h2>
                    <ul className="space-y-2.5">
                      {pkg.exclusions.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-sm text-[#252B29]/85"
                        >
                          <XCircle
                            className="w-4 h-4 text-[#C96F48] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            {/* Travel Conditions & Notes */}
            {(pkg.travelConditions.length > 0 || pkg.importantNotes) && (
              <section className="bg-[#F7EFE2] rounded-2xl p-6 border border-[#174C3C]/12 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#174C3C]">
                  Travel Conditions & Important Notes
                </h2>
                {pkg.travelConditions.length > 0 && (
                  <ul className="space-y-2 text-sm text-[#252B29]/85 list-disc pl-5">
                    {pkg.travelConditions.map((cond) => (
                      <li key={cond}>{cond}</li>
                    ))}
                  </ul>
                )}
                {pkg.importantNotes && (
                  <p className="text-sm text-[#525B58] leading-relaxed pt-1">
                    {pkg.importantNotes}
                  </p>
                )}
              </section>
            )}

            {tierOffers.length > 0 && (
              <section className="bg-white rounded-2xl p-6 border border-[#E98B32]/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#174C3C] flex items-center gap-2">
                    <Tag className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                    Eligible Promotional Offers
                  </h2>
                  <Link to="/offers" className="text-xs font-semibold text-[#C96F48] hover:underline">
                    View All Offers →
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {tierOffers.slice(0, 4).map((offer) => (
                    <div
                      key={offer.offerId}
                      className="rounded-xl bg-[#FFF9EF] border border-dashed border-[#174C3C]/25 p-3.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono font-bold text-[#174C3C]">{offer.code}</code>
                        <span className="font-bold text-[#C96F48]">
                          {offer.discountType === 'percentage'
                            ? `${offer.discountValue}% OFF`
                            : `INR ${offer.discountValue} OFF`}
                        </span>
                      </div>
                      <p className="font-semibold text-[#252B29]">{offer.title}</p>
                      <p className="text-[#525B58]">Valid until {offer.validUntil}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Verified Package Reviews */}
            <section className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                  Verified Customer Reviews
                </h2>
                <span className="text-xs font-semibold text-[#525B58]">
                  {pkgReviews.length} review{pkgReviews.length === 1 ? '' : 's'}
                </span>
              </div>
              {pkgReviews.length === 0 ? (
                <p className="text-sm text-[#525B58]">
                  No published reviews for this package yet. Verified travellers can submit a review after booking confirmation inside My Trips.
                </p>
              ) : (
                <div className="space-y-3">
                  {pkgReviews.map((rev) => (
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

          {/* Right Column: Pricing, Traveller Customiser, CTA */}
          <aside className="space-y-6 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-5 shadow-sm">
              {/* D. Pricing Header */}
              <div className="pb-4 border-b border-[#174C3C]/10 space-y-1.5">
                <p className="text-xs font-semibold text-[#C96F48]">
                  {PACKAGE_TIER_LABELS[pkg.tier]} Package · {pkg.destinationName}
                </p>
                {validPrice && pkg.pricing.basePrice !== null ? (
                  <>
                    <p className="font-display text-3xl font-bold text-[#174C3C] tabular-nums">
                      Starting from {formatInr(pkg.pricing.basePrice)}
                      <span className="text-sm font-sans font-normal text-[#525B58] ml-1.5">
                        {pkg.pricing.pricingType === 'per_person' ? 'per person' : 'per package'}
                      </span>
                    </p>
                    <p className="text-xs text-[#525B58]">
                      {pkg.pricing.priceIncludesTaxes
                        ? 'Applicable taxes included in base rate.'
                        : 'Taxes are not included and will be itemised in your coordinator quote.'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-display text-2xl font-bold text-[#C96F48]">
                      Price on request
                    </p>
                    <p className="text-xs text-[#525B58]">
                      Submit an enquiry below for custom pricing based on your travel dates and group preferences.
                    </p>
                  </>
                )}
              </div>

              {/* C. Traveller Customisation */}
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#174C3C]">
                  Explore Package Options
                </h2>

                <div>
                  <label
                    htmlFor="custom-duration"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    <Clock className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    Duration
                  </label>
                  <select
                    id="custom-duration"
                    value={selectedDurationIdx}
                    onChange={(e) => setSelectedDurationIdx(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  >
                    {pkg.durationOptions.map((opt, idx) => (
                      <option key={`${opt.days}-${opt.nights}-${idx}`} value={idx}>
                        {formatDurationOption(opt)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="custom-adults"
                      className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                    >
                      <Users className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                      Adults
                    </label>
                    <input
                      id="custom-adults"
                      type="number"
                      min={1}
                      max={maxTravellers}
                      value={adultsCount}
                      onChange={(e) => {
                        const next = Math.max(1, Math.min(maxTravellers, Number(e.target.value) || 1));
                        setAdultsCount(next);
                        if (next + childrenCount > maxTravellers) {
                          setChildrenCount(Math.max(0, maxTravellers - next));
                        }
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="custom-children"
                      className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                    >
                      Children {childPricingConfigured ? '' : '(Req. quote)'}
                    </label>
                    <input
                      id="custom-children"
                      type="number"
                      min={0}
                      max={Math.max(0, maxTravellers - adultsCount)}
                      value={childrenCount}
                      disabled={!childPricingConfigured && maxTravellers <= 1}
                      onChange={(e) => {
                        const maxAllowedChildren = Math.max(0, maxTravellers - adultsCount);
                        const next = Math.max(
                          0,
                          Math.min(maxAllowedChildren, Number(e.target.value) || 0)
                        );
                        setChildrenCount(next);
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    <Car className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    Transport Option
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['shared', 'private'] as PackageTransportOption[]).map((opt) => {
                      const supported = pkg.transport.availableOptions.includes(opt);
                      const active = selectedTransport === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={!supported}
                          onClick={() => setSelectedTransport(opt)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                            !supported
                              ? 'bg-gray-50 text-[#525B58]/50 border-gray-200 cursor-not-allowed'
                              : active
                                ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C] cursor-pointer'
                                : 'bg-[#FFF9EF] text-[#174C3C] border-[#174C3C]/20 hover:border-[#E98B32] cursor-pointer'
                          }`}
                        >
                          {opt === 'private' ? 'Private Vehicle' : 'Shared Transport'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Calculated Estimate Breakdown */}
                {estimate && (
                  <div className="rounded-xl bg-[#F7EFE2] p-4 border border-[#174C3C]/12 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#174C3C]">
                        Estimated Total ({totalTravellers} traveller{totalTravellers > 1 ? 's' : ''})
                      </span>
                      <span className="font-display text-base font-bold text-[#174C3C] tabular-nums">
                        {estimate.hasPrice && estimate.totalEstimate !== null
                          ? formatInr(estimate.totalEstimate)
                          : 'Price on request'}
                      </span>
                    </div>
                    <p className="text-[#525B58] leading-relaxed">
                      {pkg.pricing.pricingType === 'per_person'
                        ? 'Calculated per person using configured base and additional traveller rates.'
                        : 'Calculated on a per-package basis.'}{' '}
                      {pkg.pricing.priceIncludesTaxes
                        ? 'Taxes included.'
                        : 'Taxes & optional add-ons are extra.'}
                    </p>
                    {estimate.confirmationNotes.length > 0 && (
                      <div className="pt-1.5 border-t border-[#174C3C]/10 text-[#9B3B1E] space-y-1">
                        {estimate.confirmationNotes.map((note) => (
                          <p key={note} className="flex items-start gap-1.5">
                            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                            <span>{note}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="text-xs text-[#525B58] space-y-1 pt-1">
                  <p>
                    <strong className="text-[#174C3C]">Stay:</strong>{' '}
                    {pkg.accommodation.included
                      ? pkg.accommodation.description || `${PACKAGE_TIER_LABELS[pkg.accommodation.type]} stay`
                      : 'Not included'}
                  </p>
                  <p>
                    <strong className="text-[#174C3C]">Meals:</strong>{' '}
                    {pkg.meals.included
                      ? pkg.meals.description || 'Included'
                      : 'Not included'}
                  </p>
                </div>
              </div>

              {/* E. Booking Request & Enquiry CTAs */}
              {isAvailable ? (
                <div className="space-y-2.5">
                  <Link
                    to={`/book/${pkg.slug}?durationIdx=${selectedDurationIdx}&adults=${adultsCount}&children=${childrenCount}&transport=${selectedTransport}`}
                    className="w-full py-3.5 px-5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174C3C] whitespace-nowrap"
                  >
                    Proceed to Booking Request
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedEnquiry(null);
                      setFormError('');
                      setEnquiryOpen(true);
                    }}
                    className="w-full py-3 px-5 rounded-lg border border-[#174C3C]/25 hover:bg-[#F7EFE2] text-[#174C3C] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174C3C] whitespace-nowrap"
                  >
                    Enquire About This Package
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 px-5 rounded-lg bg-[#F7EFE2] text-[#9B3B1E] border border-[#C96F48]/30 font-semibold text-sm cursor-not-allowed"
                >
                  Currently Unavailable for Bookings
                </button>
              )}

              <p className="text-[11px] text-[#525B58] leading-relaxed text-center">
                No payment is charged here. Submit a booking request for availability verification and an itemised coordinator quote proposal before final confirmation.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <Link
                to="/packages"
                className="inline-flex items-center gap-1.5 font-semibold text-[#174C3C] hover:text-[#E98B32]"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                All Packages
              </Link>
              <Link
                to={`/destinations/${pkg.destinationSlug}`}
                className="font-semibold text-[#C96F48] hover:text-[#174C3C]"
              >
                Explore {pkg.destinationName}
              </Link>
            </div>
          </aside>
        </div>
      </div>

      {/* Enquiry Modal */}
      {enquiryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252B29]/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="enquiry-modal-title"
          onClick={() => setEnquiryOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-[#FFF9EF] text-[#252B29] rounded-2xl p-6 sm:p-7 shadow-2xl border border-[#174C3C]/15 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-semibold text-[#C96F48] mb-1">
                  Availability & Quote Enquiry
                </p>
                <h2
                  id="enquiry-modal-title"
                  className="font-display text-2xl font-bold text-[#174C3C]"
                >
                  {pkg.packageName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEnquiryOpen(false)}
                aria-label="Close enquiry form"
                className="w-9 h-9 rounded-lg text-[#525B58] hover:bg-[#174C3C]/10 hover:text-[#174C3C] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isAuthenticated || !isEmailVerified ? (
              <div className="bg-white rounded-xl p-6 border border-[#174C3C]/15 space-y-4">
                <p className="text-sm text-[#252B29] leading-relaxed">
                  {!isAuthenticated
                    ? 'Please sign in with your YatraNest account to submit a package enquiry and track coordinator updates in your dashboard.'
                    : 'Please verify your email address first so our coordinators can reach you and link this enquiry to your account.'}
                </p>
                <div className="flex flex-wrap gap-3">
                  {!isAuthenticated ? (
                    <>
                      <Link
                        to="/login"
                        state={{ from: location }}
                        className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
                      >
                        Login to Enquire
                      </Link>
                      <Link
                        to="/signup"
                        className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold"
                      >
                        Create Account
                      </Link>
                    </>
                  ) : (
                    <Link
                      to="/verify-email"
                      className="px-5 py-2.5 rounded-lg bg-[#E98B32] text-[#252B29] text-sm font-semibold"
                    >
                      Verify Email Address
                    </Link>
                  )}
                </div>
              </div>
            ) : submittedEnquiry ? (
              <div className="bg-white rounded-xl p-6 border border-[#174C3C]/20 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <p className="font-display text-xl font-bold text-[#174C3C]">
                      Enquiry Submitted
                    </p>
                    <p className="text-xs font-mono text-[#C96F48] font-semibold">
                      Reference ID: {submittedEnquiry.referenceCode}
                    </p>
                    <p className="text-sm text-[#525B58] leading-relaxed">
                      Your enquiry status is <strong>Pending Review</strong>. A YatraNest travel coordinator will verify stay, transport, and date availability before sending a response. This is an enquiry only—not a confirmed booking.
                    </p>
                    {enquiryEmailStatus === 'sent' && currentUser?.email && (
                      <p className="text-xs text-[#174C3C] font-medium">
                        A copy of your enquiry summary has been emailed to {currentUser.email}.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/dashboard"
                    className="px-4 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
                  >
                    View My Package Enquiries
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEnquiryOpen(false)}
                    className="px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnquirySubmit} noValidate className="space-y-4">
                <div className="rounded-xl bg-[#F7EFE2] p-3.5 border border-[#174C3C]/12 text-xs space-y-1">
                  <p className="font-semibold text-[#174C3C]">
                    Selected Configuration
                  </p>
                  <p className="text-[#252B29]">
                    {selectedDuration ? formatDurationOption(selectedDuration) : ''} ·{' '}
                    {selectedTransport === 'private' ? 'Private Vehicle' : 'Shared Transport'} ·{' '}
                    {adultsCount} Adult{adultsCount > 1 ? 's' : ''}
                    {childrenCount > 0 ? `, ${childrenCount} Child${childrenCount > 1 ? 'ren' : ''}` : ''}
                  </p>
                  <p className="text-[#525B58]">Estimate: {estimate?.summaryText}</p>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-[#C96F48]/10 border border-[#C96F48]/40 p-3 text-xs text-[#9B3B1E] flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="enq-name" className="block text-xs font-semibold text-[#174C3C] mb-1">
                      Full Name *
                    </label>
                    <input
                      id="enq-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      maxLength={120}
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                  <div>
                    <label htmlFor="enq-phone" className="block text-xs font-semibold text-[#174C3C] mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="enq-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      maxLength={30}
                      placeholder="+91 98765 43210"
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="enq-email" className="block text-xs font-semibold text-[#174C3C] mb-1">
                      Email Address *
                    </label>
                    <input
                      id="enq-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      maxLength={254}
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                  <div>
                    <label htmlFor="enq-date" className="block text-xs font-semibold text-[#174C3C] mb-1">
                      <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                      Preferred Travel Date *
                    </label>
                    <input
                      id="enq-date"
                      type="date"
                      min={
                        pkg.availability.availableFrom &&
                        pkg.availability.availableFrom > getTodayIsoDate()
                          ? pkg.availability.availableFrom
                          : getTodayIsoDate()
                      }
                      max={pkg.availability.availableUntil || undefined}
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                </div>

                {(dateOutOfConfiguredRange || dateNotInSpecificList) && (
                  <p className="text-xs text-[#9B3B1E] bg-[#E98B32]/15 rounded-lg px-3 py-2">
                    Note: The selected date falls outside the standard listed schedule and will require administrator confirmation.
                  </p>
                )}

                {specificDatesConfigured && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-[#525B58]">
                      Scheduled departure dates:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {pkg.availability.availableDates.slice(0, 8).map((dt) => (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => setPreferredDate(dt)}
                          className={`px-2.5 py-1 rounded text-xs tabular-nums border cursor-pointer ${
                            preferredDate === dt
                              ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]'
                              : 'bg-white text-[#174C3C] border-[#174C3C]/20'
                          }`}
                        >
                          {dt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="enq-notes" className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Additional Requirements (Optional)
                  </label>
                  <textarea
                    id="enq-notes"
                    rows={3}
                    maxLength={2000}
                    value={additionalRequirements}
                    onChange={(e) => setAdditionalRequirements(e.target.value)}
                    placeholder="Pickup hub, dietary needs, room preferences, or custom questions..."
                    className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEnquiryOpen(false)}
                    className="px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    Submit Enquiry
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Gallery Lightbox */}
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
              alt={`${pkg.packageName} gallery preview`}
              artworkVariant="kodagu-ridges"
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
