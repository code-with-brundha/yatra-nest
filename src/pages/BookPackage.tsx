import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  Compass,
  Info,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { db, FIRESTORE_COLLECTIONS } from '../services/firebase';
import {
  calculatePackageEstimate,
  formatDurationOption,
  formatInr,
  getPublishedPackageBySlug,
} from '../services/packageService';
import { createBookingRequest } from '../services/bookingService';
import {
  BookingTravellerDetail,
  PackageEnquiryRecord,
  PackageTransportOption,
  TravelPackageRecord,
} from '../types/travel';
import {
  getTodayIsoDate,
  isFutureOrTodayDate,
  isValidEmail,
  isValidPhone,
} from '../utils/validation';
import { isValidDocumentId } from '../utils/slug';
import { ImageWithFallback } from '../components/ImageWithFallback';

const DEPARTURE_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi NCR',
  'Chennai',
  'Hyderabad',
  'Pune',
  'Kochi',
  'Jaipur',
  'Kolkata',
  'Ahmedabad',
  'Mysuru',
  'Mangaluru',
];

export const BookPackage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser, userProfile } = useAuth();

  const enquiryIdParam = searchParams.get('enquiryId') || '';

  const [pkg, setPkg] = useState<TravelPackageRecord | null>(null);
  const [linkedEnquiry, setLinkedEnquiry] = useState<PackageEnquiryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Trip Info
  const [departureCity, setDepartureCity] = useState('Bengaluru');
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [returnDate, setReturnDate] = useState('');
  const [durationIdx, setDurationIdx] = useState(0);
  const [adultsCount, setAdultsCount] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [transportPreference, setTransportPreference] =
    useState<PackageTransportOption>('shared');
  const [accommodationPreference, setAccommodationPreference] = useState('');

  // Customer Info
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [additionalTravellers, setAdditionalTravellers] = useState<BookingTravellerDetail[]>([]);
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');

  // Additional Info
  const [specialRequirements, setSpecialRequirements] = useState('');
  const [dietaryPreferences, setDietaryPreferences] = useState('');
  const [accessibilityRequirements, setAccessibilityRequirements] = useState('');

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useDocumentTitle(
    pkg ? `Request Booking · ${pkg.packageName}` : 'Request Booking'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const [pkgRecord, enqRecord] = await Promise.all([
          getPublishedPackageBySlug(slug),
          enquiryIdParam && isValidDocumentId(enquiryIdParam)
            ? getDoc(doc(db, FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES, enquiryIdParam)).then(
                (snap) => (snap.exists() ? (snap.data() as PackageEnquiryRecord) : null)
              )
            : Promise.resolve(null),
        ]);

        if (!active) return;
        setPkg(pkgRecord);
        setLinkedEnquiry(enqRecord);

        if (pkgRecord) {
          const maxT = pkgRecord.availability?.maxTravellers || 1;
          const qsDur = searchParams.get('durationIdx');
          const qsAdults = searchParams.get('adults');
          const qsChildren = searchParams.get('children');
          const qsTransport = searchParams.get('transport');

          if (enqRecord && enqRecord.userId === currentUser?.uid) {
            setAdultsCount(Math.min(maxT, Math.max(1, enqRecord.adultsCount)));
            setChildrenCount(
              Math.max(0, Math.min(maxT - Math.max(1, enqRecord.adultsCount), enqRecord.childrenCount))
            );
            if (enqRecord.preferredTravelDate && enqRecord.preferredTravelDate >= getTodayIsoDate()) {
              setTravelDate(enqRecord.preferredTravelDate);
            }
            const matchedDurIdx = pkgRecord.durationOptions.findIndex(
              (opt) => formatDurationOption(opt) === enqRecord.preferredDuration
            );
            setDurationIdx(matchedDurIdx >= 0 ? matchedDurIdx : 0);
            const enqTransport = enqRecord.transportPreference as PackageTransportOption;
            if (pkgRecord.transport.availableOptions.includes(enqTransport)) {
              setTransportPreference(enqTransport);
            } else {
              setTransportPreference(pkgRecord.transport.availableOptions[0] || 'shared');
            }
            setSpecialRequirements(enqRecord.additionalRequirements || '');
            setCustomerName(enqRecord.customerName || '');
            setCustomerEmail(enqRecord.customerEmail || '');
            setCustomerPhone(enqRecord.customerPhone || '');
          } else {
            const parsedAdults = qsAdults ? Number(qsAdults) : 2;
            const parsedChildren = qsChildren ? Number(qsChildren) : 0;
            const safeAdults = Math.max(1, Math.min(maxT, Number.isFinite(parsedAdults) ? parsedAdults : 2));
            const safeChildren = Math.max(
              0,
              Math.min(maxT - safeAdults, Number.isFinite(parsedChildren) ? parsedChildren : 0)
            );
            setAdultsCount(safeAdults);
            setChildrenCount(safeChildren);

            if (qsDur && Number(qsDur) >= 0 && Number(qsDur) < pkgRecord.durationOptions.length) {
              setDurationIdx(Number(qsDur));
            }
            if (
              (qsTransport === 'shared' || qsTransport === 'private') &&
              pkgRecord.transport.availableOptions.includes(qsTransport)
            ) {
              setTransportPreference(qsTransport);
            } else {
              setTransportPreference(pkgRecord.transport.availableOptions[0] || 'shared');
            }

            if (pkgRecord.availability?.availableFrom && pkgRecord.availability.availableFrom > getTodayIsoDate()) {
              setTravelDate(pkgRecord.availability.availableFrom);
            }
          }

          setAccommodationPreference(
            pkgRecord.accommodation.included
              ? `${PACKAGE_TIER_LABELS[pkgRecord.accommodation.type]} Stay${
                  pkgRecord.accommodation.description
                    ? ` – ${pkgRecord.accommodation.description}`
                    : ''
                }`
              : 'Not included (self-arranged)'
          );
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load booking configuration.'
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
  }, [slug, enquiryIdParam, currentUser?.uid, searchParams]);

  useEffect(() => {
    if (userProfile || currentUser) {
      setCustomerName((prev) => prev || userProfile?.fullName || currentUser?.displayName || '');
      setCustomerEmail((prev) => prev || userProfile?.email || currentUser?.email || '');
      setCustomerPhone((prev) => prev || userProfile?.phone || '');
    }
  }, [userProfile, currentUser]);

  const selectedDuration = useMemo(() => {
    if (!pkg || pkg.durationOptions.length === 0) return null;
    return pkg.durationOptions[durationIdx] || pkg.durationOptions[0];
  }, [pkg, durationIdx]);

  // Auto-suggest return date when travelDate or selectedDuration changes
  useEffect(() => {
    if (!travelDate || !selectedDuration) return;
    const base = new Date(`${travelDate}T00:00:00Z`);
    if (Number.isNaN(base.getTime())) return;
    const nights = Math.max(0, selectedDuration.nights || selectedDuration.days - 1);
    base.setUTCDate(base.getUTCDate() + nights);
    setReturnDate(base.toISOString().split('T')[0]);
  }, [travelDate, selectedDuration]);

  const estimate = useMemo(() => {
    if (!pkg) return null;
    return calculatePackageEstimate(pkg, adultsCount, childrenCount);
  }, [pkg, adultsCount, childrenCount]);

  if (loading) {
    return (
      <div className="py-16 bg-[#FFF9EF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center gap-3 text-sm text-[#525B58]">
          <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
          Preparing booking request form...
        </div>
      </div>
    );
  }

  if (loadError || !pkg) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <Compass className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            {loadError ? 'Unable to Open Booking Form' : 'Package Unavailable'}
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            {loadError ||
              'This package could not be found or is no longer published for booking requests.'}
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

  const addTravellerRow = () => {
    if (additionalTravellers.length >= Math.max(1, totalTravellers - 1)) return;
    setAdditionalTravellers((prev) => [...prev, { fullName: '', age: null, notes: '' }]);
  };

  const updateTravellerRow = (
    idx: number,
    patch: Partial<BookingTravellerDetail>
  ) => {
    setAdditionalTravellers((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const removeTravellerRow = (idx: number) => {
    setAdditionalTravellers((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !currentUser || !isAvailable) return;

    if (!departureCity.trim()) {
      setFormError('Please select or enter your departure city.');
      return;
    }
    if (!travelDate || !isFutureOrTodayDate(travelDate)) {
      setFormError('Preferred travel date must be today or a future date.');
      return;
    }
    if (pkg.availability.availableFrom && travelDate < pkg.availability.availableFrom) {
      setFormError(`Travel date must be on or after ${pkg.availability.availableFrom}.`);
      return;
    }
    if (pkg.availability.availableUntil && travelDate > pkg.availability.availableUntil) {
      setFormError(`Travel date must be on or before ${pkg.availability.availableUntil}.`);
      return;
    }
    if (
      pkg.availability.availableDates.length > 0 &&
      !pkg.availability.availableDates.includes(travelDate)
    ) {
      setFormError('Please pick one of the configured departure dates for this package.');
      return;
    }
    if (returnDate && returnDate < travelDate) {
      setFormError('Return date cannot be earlier than the preferred travel date.');
      return;
    }
    if (!selectedDuration) {
      setFormError('Please choose a valid package duration.');
      return;
    }
    if (totalTravellers < 1 || totalTravellers > maxTravellers) {
      setFormError(`Total travellers must be between 1 and ${maxTravellers}.`);
      return;
    }
    if (!customerName.trim() || customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(customerEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(customerPhone)) {
      setFormError('Please enter a valid 10–15 digit phone number.');
      return;
    }
    if (emergencyPhone.trim() && !isValidPhone(emergencyPhone)) {
      setFormError('Emergency contact phone must be 10–15 digits if provided.');
      return;
    }

    setFormError('');
    setSubmitting(true);

    try {
      const result = await createBookingRequest({
        userId: currentUser.uid,
        pkg,
        enquiryId:
          linkedEnquiry && linkedEnquiry.userId === currentUser.uid
            ? linkedEnquiry.enquiryId
            : null,
        departureCity: departureCity.trim(),
        travelDate,
        returnDate,
        duration: formatDurationOption(selectedDuration),
        adultsCount,
        childrenCount,
        transportPreference,
        accommodationPreference: accommodationPreference.trim(),
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        additionalTravellers,
        emergencyContact: {
          name: emergencyName.trim(),
          phone: emergencyPhone.trim(),
          relation: emergencyRelation.trim(),
        },
        specialRequirements: specialRequirements.trim(),
        dietaryPreferences: dietaryPreferences.trim(),
        accessibilityRequirements: accessibilityRequirements.trim(),
        initialEstimate: {
          hasPrice: Boolean(estimate?.hasPrice),
          amount: estimate?.totalEstimate ?? null,
          priceIncludesTaxes: pkg.pricing.priceIncludesTaxes,
          summaryText: estimate?.summaryText || 'Price on request',
        },
      });

      navigate(`/my-trips/${result.booking.bookingId}`, {
        replace: true,
        state: {
          justSubmitted: true,
          customerEmailDelivered:
            result.customerEmailResult.delivered || result.customerEmailResult.alreadySent,
          customerEmailError: result.customerEmailResult.errorMessage || '',
        },
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit booking request right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <Link
            to={`/packages/${pkg.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32] mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to {pkg.packageName}
          </Link>
          <p className="text-sm font-medium text-[#C96F48] mb-1">
            {PACKAGE_TIER_LABELS[pkg.tier]} Package · {pkg.destinationName}, {pkg.stateName}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] text-balance">
            Submit Your Booking Request
          </h1>
          <p className="mt-2 text-sm text-[#525B58] max-w-2xl leading-relaxed">
            Review and confirm your trip preferences below. Submitting creates a formal booking request for coordinator verification—your booking is confirmed only after you approve our final proposal and an administrator verifies arrangements.
          </p>
        </div>

        {linkedEnquiry && linkedEnquiry.userId === currentUser?.uid && (
          <div className="p-4 rounded-2xl bg-[#F7EFE2] border border-[#174C3C]/15 flex items-start gap-3 text-sm">
            <CheckCircle2 className="w-5 h-5 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-[#174C3C]">
                Continuing from Enquiry {linkedEnquiry.referenceCode}
              </p>
              <p className="text-xs text-[#525B58]">
                Your package, dates, traveller counts, and requirements from this enquiry have been prefilled below.
                {linkedEnquiry.adminResponse
                  ? ` Coordinator reply: "${linkedEnquiry.adminResponse}"`
                  : ''}
              </p>
            </div>
          </div>
        )}

        {!isAvailable && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#C96F48]/12 border border-[#C96F48]/40 text-sm text-[#9B3B1E] flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              This package is currently marked unavailable by administrators and cannot accept new booking requests.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left 2 columns: Booking Form Sections */}
          <div className="lg:col-span-2 space-y-6">
            {formError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[#C96F48]/10 border border-[#C96F48]/40 text-sm text-[#9B3B1E] flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            {/* Section 1: Trip Information */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-7 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                01. Trip Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    Selected Package
                  </label>
                  <input
                    type="text"
                    value={`${pkg.packageName} (${PACKAGE_TIER_LABELS[pkg.tier]})`}
                    readOnly
                    className="w-full h-11 px-3 rounded-lg bg-[#FFF9EF] border border-[#174C3C]/15 text-sm text-[#252B29]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    Destination
                  </label>
                  <input
                    type="text"
                    value={`${pkg.destinationName}, ${pkg.stateName}`}
                    readOnly
                    className="w-full h-11 px-3 rounded-lg bg-[#FFF9EF] border border-[#174C3C]/15 text-sm text-[#252B29]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bkg-departure"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Departure City *
                  </label>
                  <input
                    id="bkg-departure"
                    list="departure-city-list"
                    type="text"
                    value={departureCity}
                    onChange={(e) => setDepartureCity(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Bengaluru, Mumbai, Delhi"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                  <datalist id="departure-city-list">
                    {DEPARTURE_CITIES.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="bkg-duration"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Package Duration *
                  </label>
                  <select
                    id="bkg-duration"
                    value={durationIdx}
                    onChange={(e) => setDurationIdx(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  >
                    {pkg.durationOptions.map((opt, idx) => (
                      <option key={`${opt.days}-${opt.nights}-${idx}`} value={idx}>
                        {formatDurationOption(opt)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bkg-travel-date"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    Preferred Travel Date *
                  </label>
                  {pkg.availability.availableDates.length > 0 ? (
                    <select
                      id="bkg-travel-date"
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    >
                      {pkg.availability.availableDates.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="bkg-travel-date"
                      type="date"
                      min={
                        pkg.availability.availableFrom &&
                        pkg.availability.availableFrom > getTodayIsoDate()
                          ? pkg.availability.availableFrom
                          : getTodayIsoDate()
                      }
                      max={pkg.availability.availableUntil || undefined}
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  )}
                </div>

                <div>
                  <label
                    htmlFor="bkg-return-date"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Expected Return Date
                  </label>
                  <input
                    id="bkg-return-date"
                    type="date"
                    min={travelDate || getTodayIsoDate()}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="bkg-adults"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    <Users className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    Adults *
                  </label>
                  <input
                    id="bkg-adults"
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
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bkg-children"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Children
                  </label>
                  <input
                    id="bkg-children"
                    type="number"
                    min={0}
                    max={Math.max(0, maxTravellers - adultsCount)}
                    value={childrenCount}
                    onChange={(e) => {
                      const cap = Math.max(0, maxTravellers - adultsCount);
                      setChildrenCount(Math.max(0, Math.min(cap, Number(e.target.value) || 0)));
                    }}
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    <Car className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    Preferred Transport *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['shared', 'private'] as PackageTransportOption[]).map((opt) => {
                      const supported = pkg.transport.availableOptions.includes(opt);
                      const active = transportPreference === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={!supported}
                          onClick={() => setTransportPreference(opt)}
                          className={`h-11 px-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                            !supported
                              ? 'bg-gray-50 text-[#525B58]/50 border-gray-200 cursor-not-allowed'
                              : active
                                ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C] cursor-pointer'
                                : 'bg-[#FFF9EF] text-[#174C3C] border-[#174C3C]/20 hover:border-[#E98B32] cursor-pointer'
                          }`}
                        >
                          {opt === 'private' ? 'Private' : 'Shared'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="bkg-accom"
                  className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                >
                  Preferred Accommodation
                </label>
                <input
                  id="bkg-accom"
                  type="text"
                  value={accommodationPreference}
                  onChange={(e) => setAccommodationPreference(e.target.value)}
                  maxLength={500}
                  placeholder="Room preference (e.g. twin beds, ground floor, heritage cottage)"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </section>

            {/* Section 2: Customer & Traveller Details */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-7 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                02. Customer & Traveller Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="bkg-cust-name"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Primary Traveller Name *
                  </label>
                  <input
                    id="bkg-cust-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    maxLength={120}
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bkg-cust-email"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Email Address *
                  </label>
                  <input
                    id="bkg-cust-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    maxLength={254}
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bkg-cust-phone"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Phone Number *
                  </label>
                  <input
                    id="bkg-cust-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    maxLength={30}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
              </div>

              {/* Additional Travellers */}
              {totalTravellers > 1 && (
                <div className="pt-3 border-t border-[#174C3C]/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#174C3C]">
                        Co-Traveller Details (Optional)
                      </p>
                      <p className="text-xs text-[#525B58]">
                        Add names and ages for your remaining {totalTravellers - 1}{' '}
                        {totalTravellers - 1 === 1 ? 'traveller' : 'travellers'} to help verify stay & transport bookings.
                      </p>
                    </div>
                    {additionalTravellers.length < totalTravellers - 1 && (
                      <button
                        type="button"
                        onClick={addTravellerRow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7EFE2] text-xs font-semibold text-[#174C3C] hover:bg-[#E98B32]/20 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add Traveller
                      </button>
                    )}
                  </div>

                  {additionalTravellers.map((trav, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-[#FFF9EF] p-3 rounded-xl border border-[#174C3C]/10"
                    >
                      <input
                        type="text"
                        placeholder={`Traveller ${idx + 2} Full Name`}
                        value={trav.fullName}
                        onChange={(e) =>
                          updateTravellerRow(idx, { fullName: e.target.value })
                        }
                        maxLength={120}
                        className="sm:col-span-5 h-10 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                      />
                      <input
                        type="number"
                        min={0}
                        max={120}
                        placeholder="Age"
                        value={trav.age ?? ''}
                        onChange={(e) =>
                          updateTravellerRow(idx, {
                            age: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="sm:col-span-2 h-10 px-3 rounded-lg border border-[#174C3C]/20 text-xs tabular-nums bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Notes (e.g. Child / Senior)"
                        value={trav.notes}
                        onChange={(e) =>
                          updateTravellerRow(idx, { notes: e.target.value })
                        }
                        maxLength={300}
                        className="sm:col-span-4 h-10 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => removeTravellerRow(idx)}
                        aria-label={`Remove traveller ${idx + 2}`}
                        className="sm:col-span-1 h-10 flex items-center justify-center rounded-lg text-[#9B3B1E] hover:bg-[#C96F48]/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Optional Emergency Contact */}
              <div className="pt-3 border-t border-[#174C3C]/10 space-y-3">
                <p className="text-sm font-semibold text-[#174C3C]">
                  Emergency Contact (Optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Contact Name"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    maxLength={120}
                    className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                  />
                  <input
                    type="tel"
                    placeholder="Emergency Phone"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    maxLength={30}
                    className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-xs tabular-nums bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Relationship (e.g. Spouse, Parent)"
                    value={emergencyRelation}
                    onChange={(e) => setEmergencyRelation(e.target.value)}
                    maxLength={60}
                    className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Additional Information */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-7 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                03. Special & Accessibility Requirements
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bkg-dietary"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Dietary Preferences
                  </label>
                  <input
                    id="bkg-dietary"
                    type="text"
                    value={dietaryPreferences}
                    onChange={(e) => setDietaryPreferences(e.target.value)}
                    maxLength={500}
                    placeholder="e.g. Pure vegetarian, Jain meals, allergies"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bkg-access"
                    className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                  >
                    Accessibility Requirements
                  </label>
                  <input
                    id="bkg-access"
                    type="text"
                    value={accessibilityRequirements}
                    onChange={(e) => setAccessibilityRequirements(e.target.value)}
                    maxLength={500}
                    placeholder="e.g. Wheelchair assistance, ground-floor room"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bkg-special"
                  className="block text-xs font-semibold text-[#174C3C] mb-1.5"
                >
                  Special Occasions & Additional Requests
                </label>
                <textarea
                  id="bkg-special"
                  rows={3}
                  value={specialRequirements}
                  onChange={(e) => setSpecialRequirements(e.target.value)}
                  maxLength={2000}
                  placeholder="Share preferred pickup point, flight/train arrival timings, anniversary notes, or pace preferences..."
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </section>
          </div>

          {/* Right Column: Review Summary & Submit */}
          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-[#174C3C]/15 overflow-hidden shadow-sm">
              <div className="aspect-[16/9] bg-[#F7EFE2]">
                <ImageWithFallback
                  src={pkg.coverImage}
                  alt={pkg.packageName}
                  artworkVariant="kodagu-ridges"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#C96F48]">
                    Booking Request Summary
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#174C3C] mt-0.5">
                    {pkg.packageName}
                  </h2>
                  <p className="text-xs text-[#525B58] flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
                    {pkg.destinationName}, {pkg.stateName}
                  </p>
                </div>

                <dl className="space-y-2 pt-3 border-t border-[#174C3C]/10 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B58]">Departure City</dt>
                    <dd className="font-semibold text-[#174C3C]">{departureCity || '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B58]">Travel Dates</dt>
                    <dd className="font-semibold text-[#174C3C] tabular-nums">
                      {travelDate}
                      {returnDate ? ` → ${returnDate}` : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B58]">Duration</dt>
                    <dd className="font-semibold text-[#174C3C]">
                      {selectedDuration ? formatDurationOption(selectedDuration) : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B58]">Travellers</dt>
                    <dd className="font-semibold text-[#174C3C] tabular-nums">
                      {totalTravellers} ({adultsCount} adult{adultsCount > 1 ? 's' : ''}
                      {childrenCount > 0 ? `, ${childrenCount} child${childrenCount > 1 ? 'ren' : ''}` : ''})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B58]">Transport</dt>
                    <dd className="font-semibold text-[#174C3C] capitalize">
                      {transportPreference} transport
                    </dd>
                  </div>
                </dl>

                {/* Honest Baseline Estimate Disclaimer */}
                <div className="rounded-xl bg-[#F7EFE2] p-4 border border-[#174C3C]/12 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#174C3C]">
                      Initial Baseline Estimate
                    </span>
                    <span className="font-display text-lg font-bold text-[#174C3C] tabular-nums">
                      {estimate?.hasPrice && estimate.totalEstimate !== null
                        ? formatInr(estimate.totalEstimate)
                        : 'Price on request'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#525B58] leading-relaxed flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#C96F48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Not a final confirmed price. A coordinator will verify availability and send an itemised quote proposal for your explicit approval before confirmation.
                    </span>
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !isAvailable}
                  className="w-full py-3.5 px-5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Submitting Booking Request...
                    </>
                  ) : (
                    <>
                      Submit Booking Request
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
};
