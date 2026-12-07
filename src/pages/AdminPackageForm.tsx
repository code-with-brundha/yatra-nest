import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PACKAGE_TIER_LABELS, PACKAGE_TIER_TEMPLATES } from '../data/packageTemplates';
import { listAllDestinationsForAdmin } from '../services/destinationService';
import {
  getImageAssetByPath,
  isApprovedLocalImagePath,
  listAvailableImages,
  resolveImageUrl,
} from '../services/imageService';
import {
  getPackageByIdForAdmin,
  savePackageForAdmin,
} from '../services/packageService';
import {
  DestinationRecord,
  PackageDurationOption,
  PackagePricingType,
  PackageTier,
  PackageTransportOption,
} from '../types/travel';
import { toSlug } from '../utils/slug';
import { ImageWithFallback } from '../components/ImageWithFallback';

function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseDatesList(text: string): string[] {
  return text
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item));
}

export const AdminPackageForm: React.FC = () => {
  const { packageId } = useParams<{ packageId?: string }>();
  const isEditing = Boolean(packageId);
  const navigate = useNavigate();

  useDocumentTitle(isEditing ? 'Edit Travel Package · Admin' : 'Add Travel Package · Admin');

  const imageLibrary = useMemo(() => listAvailableImages(), []);

  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Core links & identity
  const [destinationId, setDestinationId] = useState('');
  const [tier, setTier] = useState<PackageTier>('standard');
  const [packageName, setPackageName] = useState('');
  const [nameManuallyEdited, setNameManuallyEdited] = useState(false);
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');

  // Static local photography
  const [coverImage, setCoverImage] = useState('');
  const [coverManuallyPicked, setCoverManuallyPicked] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);

  // Duration options
  const [durationOptions, setDurationOptions] = useState<PackageDurationOption[]>([
    { days: 3, nights: 2 },
  ]);

  // Pricing
  const [priceOnRequest, setPriceOnRequest] = useState(false);
  const [pricingType, setPricingType] = useState<PackagePricingType>('per_person');
  const [basePriceInput, setBasePriceInput] = useState('');
  const [extraTravellerPriceInput, setExtraTravellerPriceInput] = useState('');
  const [childPriceInput, setChildPriceInput] = useState('');
  const [priceIncludesTaxes, setPriceIncludesTaxes] = useState(true);

  // Facilities & Inclusions
  const [accommodationIncluded, setAccommodationIncluded] = useState(true);
  const [accommodationDesc, setAccommodationDesc] = useState('');
  const [mealsIncluded, setMealsIncluded] = useState(true);
  const [mealsDesc, setMealsDesc] = useState('');
  const [allowSharedTransport, setAllowSharedTransport] = useState(true);
  const [allowPrivateTransport, setAllowPrivateTransport] = useState(false);
  const [pickupIncluded, setPickupIncluded] = useState(true);
  const [dropIncluded, setDropIncluded] = useState(true);
  const [transportDesc, setTransportDesc] = useState('');
  const [sightseeingIncluded, setSightseeingIncluded] = useState(true);
  const [sightseeingDesc, setSightseeingDesc] = useState('');
  const [attractionsText, setAttractionsText] = useState('');
  const [additionalInclusionsText, setAdditionalInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [travelConditionsText, setTravelConditionsText] = useState('');
  const [importantNotes, setImportantNotes] = useState('');

  // Availability & Publishing
  const [isAvailable, setIsAvailable] = useState(true);
  const [maxTravellers, setMaxTravellers] = useState(8);
  const [availableFrom, setAvailableFrom] = useState('');
  const [availableUntil, setAvailableUntil] = useState('');
  const [availableDatesText, setAvailableDatesText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [templateNotice, setTemplateNotice] = useState('');

  const applyTierTemplate = (targetTier: PackageTier, dest?: DestinationRecord) => {
    const tpl = PACKAGE_TIER_TEMPLATES[targetTier];
    setDurationOptions(tpl.defaultDurationOptions.map((d) => ({ ...d })));
    setAccommodationIncluded(tpl.accommodation.included);
    setAccommodationDesc(tpl.accommodation.description);
    setMealsIncluded(tpl.meals.included);
    setMealsDesc(tpl.meals.description);
    setAllowSharedTransport(tpl.transport.availableOptions.includes('shared'));
    setAllowPrivateTransport(tpl.transport.availableOptions.includes('private'));
    setPickupIncluded(tpl.transport.pickupIncluded);
    setDropIncluded(tpl.transport.dropIncluded);
    setTransportDesc(tpl.transport.description);
    setSightseeingIncluded(tpl.sightseeing.included);
    setSightseeingDesc(tpl.sightseeing.description);
    if (dest && dest.popularAttractions.length > 0) {
      setAttractionsText(dest.popularAttractions.slice(0, 6).join('\n'));
    }
    setAdditionalInclusionsText(tpl.additionalInclusions.join('\n'));
    setExclusionsText(tpl.exclusions.join('\n'));
    setTravelConditionsText(tpl.travelConditions.join('\n'));
    setTemplateNotice(
      `Applied ${tpl.label} starter inclusions template. Review pricing, dates, and destination details before saving.`
    );
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const destList = await listAllDestinationsForAdmin();
        if (!active) return;
        setDestinations(destList);

        if (packageId) {
          const existing = await getPackageByIdForAdmin(packageId);
          if (!active) return;
          if (!existing) {
            setLoadError('Travel package could not be found.');
            setLoading(false);
            return;
          }

          setDestinationId(existing.destinationId);
          setTier(existing.tier);
          setPackageName(existing.packageName);
          setNameManuallyEdited(true);
          setSlug(existing.slug);
          setSlugManuallyEdited(true);
          setShortDescription(existing.shortDescription);
          setFullDescription(existing.fullDescription);
          setCoverImage(resolveImageUrl(existing.coverImage));
          setCoverManuallyPicked(true);
          setGalleryImages(
            (existing.galleryImages || [])
              .map((img) => resolveImageUrl(img))
              .filter((img) => isApprovedLocalImagePath(img))
          );
          setDurationOptions(
            existing.durationOptions.length > 0
              ? existing.durationOptions
              : [{ days: 3, nights: 2 }]
          );
          setPricingType(existing.pricing.pricingType);
          if (existing.pricing.basePrice === null || existing.pricing.basePrice <= 0) {
            setPriceOnRequest(true);
            setBasePriceInput('');
          } else {
            setPriceOnRequest(false);
            setBasePriceInput(String(existing.pricing.basePrice));
          }
          setExtraTravellerPriceInput(
            existing.pricing.additionalTravellerPrice !== null
              ? String(existing.pricing.additionalTravellerPrice)
              : ''
          );
          setChildPriceInput(
            existing.pricing.childPrice !== null ? String(existing.pricing.childPrice) : ''
          );
          setPriceIncludesTaxes(Boolean(existing.pricing.priceIncludesTaxes));

          setAccommodationIncluded(Boolean(existing.accommodation.included));
          setAccommodationDesc(existing.accommodation.description || '');
          setMealsIncluded(Boolean(existing.meals.included));
          setMealsDesc(existing.meals.description || '');
          setAllowSharedTransport(
            existing.transport.availableOptions.includes('shared')
          );
          setAllowPrivateTransport(
            existing.transport.availableOptions.includes('private')
          );
          setPickupIncluded(Boolean(existing.transport.pickupIncluded));
          setDropIncluded(Boolean(existing.transport.dropIncluded));
          setTransportDesc(existing.transport.description || '');
          setSightseeingIncluded(Boolean(existing.sightseeing.included));
          setSightseeingDesc(existing.sightseeing.description || '');
          setAttractionsText((existing.sightseeing.attractions || []).join('\n'));
          setAdditionalInclusionsText((existing.additionalInclusions || []).join('\n'));
          setExclusionsText((existing.exclusions || []).join('\n'));
          setTravelConditionsText((existing.travelConditions || []).join('\n'));
          setImportantNotes(existing.importantNotes || '');

          setIsAvailable(Boolean(existing.availability.isAvailable));
          setMaxTravellers(existing.availability.maxTravellers || 8);
          setAvailableFrom(existing.availability.availableFrom || '');
          setAvailableUntil(existing.availability.availableUntil || '');
          setAvailableDatesText((existing.availability.availableDates || []).join(', '));
          setIsFeatured(Boolean(existing.isFeatured));
          setIsPublished(Boolean(existing.isPublished));
        } else if (destList.length > 0) {
          const initialDest = destList.find((d) => d.isPublished) || destList[0];
          setDestinationId(initialDest.destinationId);
          const suggestedName = `${initialDest.destinationName} – Standard Package`;
          setPackageName(suggestedName);
          setSlug(toSlug(suggestedName, 140));
          const resolvedCover = resolveImageUrl(initialDest.coverImage);
          setCoverImage(
            isApprovedLocalImagePath(resolvedCover)
              ? resolvedCover
              : imageLibrary[0]?.path || ''
          );
          applyTierTemplate('standard', initialDest);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load package editor.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [packageId, imageLibrary]);

  const selectedDestination = useMemo(
    () => destinations.find((d) => d.destinationId === destinationId) || null,
    [destinations, destinationId]
  );

  const syncDefaultIdentity = (nextDest: DestinationRecord | null, nextTier: PackageTier) => {
    if (!nextDest || isEditing) return;
    const tierLabel = PACKAGE_TIER_LABELS[nextTier];
    const generatedName = `${nextDest.destinationName} – ${tierLabel} Package`;
    if (!nameManuallyEdited) {
      setPackageName(generatedName);
    }
    if (!slugManuallyEdited) {
      setSlug(toSlug(generatedName, 140));
    }
    if (!coverManuallyPicked) {
      const candidate = resolveImageUrl(nextDest.coverImage);
      if (isApprovedLocalImagePath(candidate)) {
        setCoverImage(candidate);
      }
    }
  };

  const handleDestinationSelect = (newDestId: string) => {
    setDestinationId(newDestId);
    const dest = destinations.find((d) => d.destinationId === newDestId) || null;
    syncDefaultIdentity(dest, tier);
    if (dest && !isEditing && dest.popularAttractions.length > 0) {
      setAttractionsText(dest.popularAttractions.slice(0, 6).join('\n'));
    }
  };

  const handleTierSelect = (nextTier: PackageTier) => {
    setTier(nextTier);
    syncDefaultIdentity(selectedDestination, nextTier);
  };

  const handleAddDurationRow = () => {
    if (durationOptions.length >= 10) return;
    const last = durationOptions[durationOptions.length - 1];
    const nextDays = last ? Math.min(60, last.days + 1) : 2;
    setDurationOptions((prev) => [
      ...prev,
      { days: nextDays, nights: Math.max(0, nextDays - 1) },
    ]);
  };

  const handleUpdateDurationRow = (
    idx: number,
    field: 'days' | 'nights',
    value: number
  ) => {
    setDurationOptions((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveDurationRow = (idx: number) => {
    if (durationOptions.length <= 1) return;
    setDurationOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleToggleGalleryImage = (path: string) => {
    setFormError('');
    setGalleryImages((prev) => {
      if (prev.includes(path)) {
        return prev.filter((item) => item !== path);
      }
      if (prev.length >= 12) {
        setFormError('Maximum of 12 gallery images allowed.');
        return prev;
      }
      return [...prev, path];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedDestination) {
      setFormError('Please select an existing Firestore destination for this package.');
      return;
    }
    if (!packageName.trim()) {
      setFormError('Package name is required.');
      return;
    }
    if (!toSlug(slug || packageName)) {
      setFormError('Please provide a valid URL slug.');
      return;
    }
    if (!shortDescription.trim() || !fullDescription.trim()) {
      setFormError('Both short summary and full package overview are required.');
      return;
    }
    if (!coverImage || !isApprovedLocalImagePath(coverImage)) {
      setFormError('Please select a cover image from the local photography library.');
      return;
    }

    const transportOptions: PackageTransportOption[] = [];
    if (allowSharedTransport) transportOptions.push('shared');
    if (allowPrivateTransport) transportOptions.push('private');
    if (transportOptions.length === 0) {
      setFormError('Enable at least one transport option (Shared or Private).');
      return;
    }

    let parsedBasePrice: number | null = null;
    if (!priceOnRequest) {
      const numericBase = Number(basePriceInput);
      if (!basePriceInput.trim() || !Number.isFinite(numericBase) || numericBase <= 0) {
        setFormError(
          'Enter a valid selling base price greater than ₹0, or enable "Price on request".'
        );
        return;
      }
      parsedBasePrice = Math.round(numericBase);
    }

    const parsedExtraPrice = extraTravellerPriceInput.trim()
      ? Number(extraTravellerPriceInput)
      : null;
    if (
      parsedExtraPrice !== null &&
      (!Number.isFinite(parsedExtraPrice) || parsedExtraPrice < 0)
    ) {
      setFormError('Additional traveller price must be a valid non-negative amount.');
      return;
    }

    const parsedChildPrice = childPriceInput.trim() ? Number(childPriceInput) : null;
    if (
      parsedChildPrice !== null &&
      (!Number.isFinite(parsedChildPrice) || parsedChildPrice < 0)
    ) {
      setFormError('Child price must be a valid non-negative amount.');
      return;
    }

    if (availableFrom && availableUntil && availableUntil < availableFrom) {
      setFormError('Availability end date cannot be earlier than the start date.');
      return;
    }

    setSaving(true);
    try {
      await savePackageForAdmin({
        packageId: isEditing ? packageId : undefined,
        packageName: packageName.trim(),
        slug: toSlug(slug || packageName, 140),
        destinationId: selectedDestination.destinationId,
        destinationName: selectedDestination.destinationName,
        destinationSlug: selectedDestination.slug,
        stateId: selectedDestination.stateId,
        stateName: selectedDestination.stateName,
        tier,
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim(),
        coverImage: resolveImageUrl(coverImage),
        galleryImages: galleryImages
          .map((img) => resolveImageUrl(img))
          .filter((img) => isApprovedLocalImagePath(img)),
        durationOptions,
        pricing: {
          currency: 'INR',
          pricingType,
          basePrice: parsedBasePrice,
          additionalTravellerPrice:
            parsedExtraPrice !== null ? Math.round(parsedExtraPrice) : null,
          childPrice: parsedChildPrice !== null ? Math.round(parsedChildPrice) : null,
          priceIncludesTaxes,
        },
        accommodation: {
          type: tier,
          included: accommodationIncluded,
          description: accommodationDesc.trim(),
        },
        meals: {
          included: mealsIncluded,
          description: mealsDesc.trim(),
        },
        transport: {
          availableOptions: transportOptions,
          pickupIncluded,
          dropIncluded,
          description: transportDesc.trim(),
        },
        sightseeing: {
          included: sightseeingIncluded,
          description: sightseeingDesc.trim(),
          attractions: parseLines(attractionsText),
        },
        additionalInclusions: parseLines(additionalInclusionsText),
        exclusions: parseLines(exclusionsText),
        travelConditions: parseLines(travelConditionsText),
        importantNotes: importantNotes.trim(),
        availability: {
          isAvailable,
          availableFrom: availableFrom || null,
          availableUntil: availableUntil || null,
          availableDates: parseDatesList(availableDatesText),
          maxTravellers,
        },
        isFeatured,
        isPublished,
      });

      navigate('/admin/packages');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save package.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 bg-[#FFF9EF] flex items-center justify-center gap-2 text-sm text-[#525B58]">
        <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
        Loading package editor...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="py-16 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <p className="text-sm text-[#9B3B1E]">{loadError}</p>
          <Link
            to="/admin/packages"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Packages
          </Link>
        </div>
      </div>
    );
  }

  const selectedCoverMeta = getImageAssetByPath(coverImage);

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9EF]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <Link
            to="/admin/packages"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Package Manager
          </Link>
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            {isEditing ? `Edit Package: ${packageName}` : 'Create Travel Package'}
          </h1>
        </div>

        {destinations.length === 0 && (
          <div className="rounded-xl bg-[#F7EFE2] border border-[#E98B32]/40 p-4 text-sm text-[#252B29] flex flex-wrap items-center justify-between gap-3">
            <span>
              You need at least one destination in Cloud Firestore before creating a package.
            </span>
            <Link
              to="/admin/destinations/add"
              className="px-3.5 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold"
            >
              Add Destination First
            </Link>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-8 space-y-8"
        >
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-[#C96F48]/10 border border-[#C96F48]/40 p-4 text-sm text-[#9B3B1E] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Destination & Tier Selection */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#174C3C]">
                1. Destination Link & Comfort Tier
              </h2>
              <button
                type="button"
                onClick={() => applyTierTemplate(tier, selectedDestination || undefined)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-xs font-semibold text-[#174C3C] hover:text-[#252B29] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Apply {PACKAGE_TIER_LABELS[tier]} Starter Template
              </button>
            </div>

            {templateNotice && (
              <p className="text-xs text-[#174C3C] bg-[#F7EFE2] px-3.5 py-2 rounded-lg border border-[#174C3C]/12">
                {templateNotice}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Linked Destination *
                </label>
                <select
                  value={destinationId}
                  onChange={(e) => handleDestinationSelect(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                >
                  <option value="">Select destination</option>
                  {destinations.map((d) => (
                    <option key={d.destinationId} value={d.destinationId}>
                      {d.destinationName} ({d.stateName})
                      {!d.isPublished ? ' — Draft' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Package Tier *
                </label>
                <select
                  value={tier}
                  onChange={(e) => handleTierSelect(e.target.value as PackageTier)}
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                >
                  <option value="standard">Standard Package</option>
                  <option value="premium">Premium Package</option>
                  <option value="luxury">Luxury Package</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Package Name *
                </label>
                <input
                  type="text"
                  value={packageName}
                  onChange={(e) => {
                    setNameManuallyEdited(true);
                    setPackageName(e.target.value);
                    if (!isEditing && !slugManuallyEdited) {
                      setSlug(toSlug(e.target.value, 140));
                    }
                  }}
                  maxLength={140}
                  placeholder="e.g. Kodagu – Premium Package"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  URL Slug *
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlug(toSlug(e.target.value, 140));
                  }}
                  maxLength={140}
                  placeholder="e.g. kodagu-premium-package"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#174C3C]">
                  Short Summary *
                </label>
                <span className="text-xs text-[#525B58] tabular-nums">
                  {shortDescription.length}/500
                </span>
              </div>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                maxLength={500}
                placeholder="Concise summary displayed on package cards..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Full Package Overview *
              </label>
              <textarea
                rows={4}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                maxLength={5000}
                placeholder="Describe the pace, hospitality, and highlights of this package..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>
          </div>

          {/* Static Local Photography */}
          <div className="space-y-5 pt-6 border-t border-[#174C3C]/10">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#174C3C] flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                2. Package Cover & Gallery (Local Photo Library)
              </h2>
              <p className="text-xs text-[#525B58] mt-1">
                Select verified local images from the project library. No Firebase Storage upload is needed.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center bg-[#FFF9EF] p-4 rounded-xl border border-[#174C3C]/12">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F7EFE2] border border-[#174C3C]/12">
                {coverImage ? (
                  <ImageWithFallback
                    src={coverImage}
                    alt={selectedCoverMeta?.alt || 'Selected package cover'}
                    artworkVariant="kodagu-ridges"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#525B58]">
                    No cover selected
                  </div>
                )}
              </div>
              <div className="sm:col-span-2 space-y-1">
                <p className="text-sm font-semibold text-[#174C3C]">
                  {selectedCoverMeta ? selectedCoverMeta.label : 'Pick a cover image below'}
                </p>
                {coverImage && (
                  <p className="text-xs font-mono text-[#525B58] break-all">{coverImage}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {imageLibrary.map((asset) => {
                const isSelected = coverImage === asset.path;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      setCoverManuallyPicked(true);
                      setCoverImage(asset.path);
                      setFormError('');
                    }}
                    className={`relative text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#174C3C] ring-2 ring-[#E98B32]'
                        : 'border-[#174C3C]/15 hover:border-[#174C3C]/40'
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-[#F7EFE2]">
                      <ImageWithFallback
                        src={asset.path}
                        alt={asset.alt}
                        artworkVariant="kodagu-ridges"
                        className="w-full h-full object-cover"
                      />
                      {isSelected && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#174C3C] text-[#FFF9EF] flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <p className="px-2 py-1 text-[11px] font-medium text-[#174C3C] truncate bg-white">
                      {asset.label.split(' · ')[0]}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#174C3C] tabular-nums">
                  Optional Gallery Images ({galleryImages.length}/12 selected)
                </p>
                {galleryImages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setGalleryImages([])}
                    className="text-xs font-semibold text-[#9B3B1E] hover:underline cursor-pointer"
                  >
                    Clear gallery
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {imageLibrary.map((asset) => {
                  const inGal = galleryImages.includes(asset.path);
                  return (
                    <button
                      key={`pkg-gal-${asset.id}`}
                      type="button"
                      onClick={() => handleToggleGalleryImage(asset.path)}
                      className={`relative text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                        inGal
                          ? 'border-[#174C3C] ring-2 ring-[#174C3C]'
                          : 'border-[#174C3C]/15 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-[#F7EFE2]">
                        <ImageWithFallback
                          src={asset.path}
                          alt={asset.alt}
                          artworkVariant="kodagu-ridges"
                          className="w-full h-full object-cover"
                        />
                        {inGal && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#E98B32] text-[#252B29] flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="px-2 py-1 text-[11px] font-medium text-[#174C3C] truncate bg-white">
                        {asset.label.split(' · ')[0]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Duration Options & Pricing */}
          <div className="space-y-6 pt-6 border-t border-[#174C3C]/10">
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              3. Trip Durations & INR Pricing
            </h2>

            {/* Duration Rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#174C3C]">
                  Duration Options * (at least 1 option)
                </label>
                <button
                  type="button"
                  onClick={handleAddDurationRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-xs font-semibold text-[#174C3C] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Duration
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {durationOptions.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-[#FFF9EF] p-3 rounded-xl border border-[#174C3C]/12"
                  >
                    <div className="flex-1">
                      <label className="block text-[11px] text-[#525B58] mb-1">Days</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={row.days}
                        onChange={(e) =>
                          handleUpdateDurationRow(idx, 'days', Number(e.target.value))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm tabular-nums"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[11px] text-[#525B58] mb-1">Nights</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={row.nights}
                        onChange={(e) =>
                          handleUpdateDurationRow(idx, 'nights', Number(e.target.value))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm tabular-nums"
                      />
                    </div>
                    {durationOptions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDurationRow(idx)}
                        aria-label="Remove duration option"
                        className="mt-5 p-2 rounded-lg text-[#9B3B1E] hover:bg-[#C96F48]/15 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Pricing Configuration */}
            <div className="bg-[#FFF9EF] rounded-xl p-5 border border-[#174C3C]/12 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#174C3C]">
                    Package Pricing (INR ₹)
                  </p>
                  <p className="text-xs text-[#525B58]">
                    Never enter ₹0. Leave as "Price on request" until final rate is approved.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-[#174C3C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={priceOnRequest}
                    onChange={(e) => setPriceOnRequest(e.target.checked)}
                    className="w-4 h-4 accent-[#174C3C]"
                  />
                  Price on request (no upfront price)
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Pricing Basis
                  </label>
                  <select
                    value={pricingType}
                    onChange={(e) =>
                      setPricingType(e.target.value as PackagePricingType)
                    }
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                  >
                    <option value="per_person">Per Person</option>
                    <option value="per_package">Per Package</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Base Selling Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={priceOnRequest}
                    value={priceOnRequest ? '' : basePriceInput}
                    onChange={(e) => setBasePriceInput(e.target.value)}
                    placeholder={priceOnRequest ? 'On request' : 'e.g. 14999'}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm tabular-nums disabled:bg-[#F7EFE2]/60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Extra Adult Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={priceOnRequest || pricingType === 'per_package'}
                    value={
                      priceOnRequest || pricingType === 'per_package'
                        ? ''
                        : extraTravellerPriceInput
                    }
                    onChange={(e) => setExtraTravellerPriceInput(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm tabular-nums disabled:bg-[#F7EFE2]/60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Child Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={priceOnRequest}
                    value={priceOnRequest ? '' : childPriceInput}
                    onChange={(e) => setChildPriceInput(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm tabular-nums disabled:bg-[#F7EFE2]/60"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#174C3C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={priceIncludesTaxes}
                  onChange={(e) => setPriceIncludesTaxes(e.target.checked)}
                  className="accent-[#174C3C]"
                />
                Quoted INR prices include applicable taxes (GST)
              </label>
            </div>
          </div>

          {/* Facilities: Accommodation, Meals, Transport, Sightseeing */}
          <div className="space-y-6 pt-6 border-t border-[#174C3C]/10">
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              4. Configured Facilities, Transport & Sightseeing
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-4 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/12 space-y-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-[#174C3C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={accommodationIncluded}
                    onChange={(e) => setAccommodationIncluded(e.target.checked)}
                    className="accent-[#174C3C]"
                  />
                  Accommodation Included
                </label>
                <textarea
                  rows={3}
                  value={accommodationDesc}
                  onChange={(e) => setAccommodationDesc(e.target.value)}
                  placeholder="Describe property category, room style, or homestay standard..."
                  className="w-full p-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/12 space-y-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-[#174C3C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mealsIncluded}
                    onChange={(e) => setMealsIncluded(e.target.checked)}
                    className="accent-[#174C3C]"
                  />
                  Meals Included
                </label>
                <textarea
                  rows={3}
                  value={mealsDesc}
                  onChange={(e) => setMealsDesc(e.target.value)}
                  placeholder="e.g. Daily breakfast included, or Breakfast, Lunch & Dinner..."
                  className="w-full p-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />
              </div>
            </div>

            {/* Transport */}
            <div className="p-4 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/12 space-y-3">
              <p className="text-sm font-semibold text-[#174C3C]">
                Transport Configuration *
              </p>
              <div className="flex flex-wrap gap-5 text-xs font-medium text-[#174C3C]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowSharedTransport}
                    onChange={(e) => setAllowSharedTransport(e.target.checked)}
                    className="accent-[#174C3C]"
                  />
                  Shared Transport Available
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPrivateTransport}
                    onChange={(e) => setAllowPrivateTransport(e.target.checked)}
                    className="accent-[#174C3C]"
                  />
                  Private Vehicle Available
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pickupIncluded}
                    onChange={(e) => setPickupIncluded(e.target.checked)}
                    className="accent-[#174C3C]"
                  />
                  Pickup Included
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dropIncluded}
                    onChange={(e) => setDropIncluded(e.target.checked)}
                    className="accent-[#174C3C]"
                  />
                  Drop Included
                </label>
              </div>
              <textarea
                rows={2}
                value={transportDesc}
                onChange={(e) => setTransportDesc(e.target.value)}
                placeholder="Describe pickup hub, vehicle class, or shared coach schedule..."
                className="w-full p-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
              />
            </div>

            {/* Sightseeing */}
            <div className="p-4 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/12 space-y-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-[#174C3C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sightseeingIncluded}
                  onChange={(e) => setSightseeingIncluded(e.target.checked)}
                  className="accent-[#174C3C]"
                />
                Sightseeing & Guided Experiences Included
              </label>
              <textarea
                rows={2}
                value={sightseeingDesc}
                onChange={(e) => setSightseeingDesc(e.target.value)}
                placeholder="Sightseeing summary (e.g. Guided coffee estate & waterfall circuit)..."
                className="w-full p-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
              />
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Attractions Covered (one per line)
                </label>
                <textarea
                  rows={3}
                  value={attractionsText}
                  onChange={(e) => setAttractionsText(e.target.value)}
                  placeholder="One attraction per line..."
                  className="w-full p-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />
              </div>
            </div>

            {/* Additional Inclusions / Exclusions / Conditions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Additional Inclusions (one per line)
                </label>
                <textarea
                  rows={4}
                  value={additionalInclusionsText}
                  onChange={(e) => setAdditionalInclusionsText(e.target.value)}
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Exclusions (one per line)
                </label>
                <textarea
                  rows={4}
                  value={exclusionsText}
                  onChange={(e) => setExclusionsText(e.target.value)}
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Travel Conditions (one per line)
                </label>
                <textarea
                  rows={4}
                  value={travelConditionsText}
                  onChange={(e) => setTravelConditionsText(e.target.value)}
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Important Traveller Notes (optional)
              </label>
              <textarea
                rows={2}
                value={importantNotes}
                onChange={(e) => setImportantNotes(e.target.value)}
                maxLength={2000}
                placeholder="Any seasonal advisories, road notes, or check-in guidance..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm"
              />
            </div>
          </div>

          {/* Availability & Publishing */}
          <div className="space-y-4 pt-6 border-t border-[#174C3C]/10">
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              5. Availability Window, Group Size & Publishing
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Max Travellers Per Enquiry *
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxTravellers}
                  onChange={(e) => setMaxTravellers(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Available From (optional)
                </label>
                <input
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Available Until (optional)
                </label>
                <input
                  type="date"
                  value={availableUntil}
                  onChange={(e) => setAvailableUntil(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                Specific Departure Dates (optional, YYYY-MM-DD separated by commas or lines)
              </label>
              <input
                type="text"
                value={availableDatesText}
                onChange={(e) => setAvailableDatesText(e.target.value)}
                placeholder="e.g. 2026-10-15, 2026-11-01"
                className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm font-mono"
              />
            </div>

            <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#174C3C]/10">
              <div className="flex flex-wrap gap-5 text-sm font-medium text-[#174C3C]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[#174C3C]"
                  />
                  Available for Enquiries
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#174C3C]"
                  />
                  Featured Package
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4 accent-[#174C3C]"
                  />
                  Published (Public)
                </label>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  to="/admin/packages"
                  className="px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2]"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-4 h-4" aria-hidden="true" />
                  )}
                  {isEditing ? 'Save Package Changes' : 'Create Package'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
