import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  FIRESTORE_COLLECTIONS,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import {
  PackageAccommodation,
  PackageAvailability,
  PackageDurationOption,
  PackageFilterOptions,
  PackageMeals,
  PackagePricing,
  PackageSightseeing,
  PackageTier,
  PackageTransport,
  PackageTransportOption,
  TravelPackageRecord,
} from '../types/travel';
import {
  clampText,
  isValidDocumentId,
  sanitizeStringList,
  toSlug,
} from '../utils/slug';
import { assertApprovedLocalImagePath, resolveImageUrl } from './imageService';

export function hasValidPackagePrice(pkg: TravelPackageRecord): boolean {
  const base = pkg.pricing?.basePrice;
  return typeof base === 'number' && Number.isFinite(base) && base > 0;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getMinDurationDays(pkg: TravelPackageRecord): number {
  if (!pkg.durationOptions || pkg.durationOptions.length === 0) return 0;
  return Math.min(...pkg.durationOptions.map((d) => d.days));
}

export function getMaxDurationDays(pkg: TravelPackageRecord): number {
  if (!pkg.durationOptions || pkg.durationOptions.length === 0) return 0;
  return Math.max(...pkg.durationOptions.map((d) => d.days));
}

export function formatDurationOption(opt: PackageDurationOption): string {
  return `${opt.days} ${opt.days === 1 ? 'Day' : 'Days'} / ${opt.nights} ${
    opt.nights === 1 ? 'Night' : 'Nights'
  }`;
}

export function getPackageInclusionsPreview(pkg: TravelPackageRecord): string[] {
  const list: string[] = [];
  if (pkg.accommodation?.included) {
    list.push(
      pkg.accommodation.description
        ? pkg.accommodation.description
        : `${pkg.accommodation.type.charAt(0).toUpperCase() + pkg.accommodation.type.slice(1)} accommodation`
    );
  }
  if (pkg.meals?.included) {
    list.push(pkg.meals.description || 'Meals included');
  }
  if (pkg.transport?.pickupIncluded || pkg.transport?.dropIncluded) {
    if (pkg.transport.pickupIncluded && pkg.transport.dropIncluded) {
      list.push('Pickup & drop included');
    } else if (pkg.transport.pickupIncluded) {
      list.push('Pickup included');
    } else {
      list.push('Drop included');
    }
  }
  if (pkg.sightseeing?.included) {
    list.push(pkg.sightseeing.description || 'Sightseeing included');
  }
  for (const extra of pkg.additionalInclusions || []) {
    if (list.length >= 4) break;
    list.push(extra);
  }
  return list.slice(0, 4);
}

export interface PackageEstimateResult {
  hasPrice: boolean;
  totalEstimate: number | null;
  requiresAdminConfirmation: boolean;
  confirmationNotes: string[];
  summaryText: string;
}

export function calculatePackageEstimate(
  pkg: TravelPackageRecord,
  adultsCount: number,
  childrenCount: number
): PackageEstimateResult {
  const confirmationNotes: string[] = [];
  const totalTravellers = adultsCount + childrenCount;

  if (totalTravellers > (pkg.availability?.maxTravellers || 1)) {
    confirmationNotes.push(
      `Exceeds the configured maximum of ${pkg.availability?.maxTravellers || 1} travellers; requires coordinator confirmation.`
    );
  }

  if (!hasValidPackagePrice(pkg) || pkg.pricing.basePrice === null) {
    return {
      hasPrice: false,
      totalEstimate: null,
      requiresAdminConfirmation: true,
      confirmationNotes: [
        ...confirmationNotes,
        'Base selling price is not configured; pricing is provided on request by an administrator.',
      ],
      summaryText: 'Price on request',
    };
  }

  const basePrice = pkg.pricing.basePrice;

  if (pkg.pricing.pricingType === 'per_package') {
    let total = basePrice;
    if (childrenCount > 0 && pkg.pricing.childPrice !== null) {
      total += childrenCount * pkg.pricing.childPrice;
    } else if (childrenCount > 0 && pkg.pricing.childPrice === null) {
      confirmationNotes.push(
        'Child pricing is not explicitly configured for this package; child rate requires administrator confirmation.'
      );
    }

    return {
      hasPrice: true,
      totalEstimate: total,
      requiresAdminConfirmation: confirmationNotes.length > 0,
      confirmationNotes,
      summaryText: `${formatInr(total)} (${pkg.pricing.priceIncludesTaxes ? 'incl. taxes' : 'excl. taxes'})`,
    };
  }

  // per_person pricing
  let total = 0;
  if (
    pkg.pricing.additionalTravellerPrice !== null &&
    pkg.pricing.additionalTravellerPrice > 0 &&
    adultsCount > 1
  ) {
    total = basePrice + (adultsCount - 1) * pkg.pricing.additionalTravellerPrice;
  } else {
    total = adultsCount * basePrice;
  }

  if (childrenCount > 0) {
    if (pkg.pricing.childPrice !== null) {
      total += childrenCount * pkg.pricing.childPrice;
    } else {
      confirmationNotes.push(
        'Child pricing is not configured separately; child fare requires administrator confirmation.'
      );
    }
  }

  return {
    hasPrice: true,
    totalEstimate: total,
    requiresAdminConfirmation: confirmationNotes.length > 0,
    confirmationNotes,
    summaryText: `${formatInr(total)} for ${adultsCount} adult${adultsCount > 1 ? 's' : ''}${
      childrenCount > 0 ? ` + ${childrenCount} child${childrenCount > 1 ? 'ren' : ''}` : ''
    } (${pkg.pricing.priceIncludesTaxes ? 'incl. taxes' : 'excl. taxes'})`,
  };
}

function normalizePackageRecord(raw: TravelPackageRecord): TravelPackageRecord {
  return {
    ...raw,
    coverImage: resolveImageUrl(raw.coverImage),
    galleryImages: (raw.galleryImages || []).map((img) => resolveImageUrl(img)).filter(Boolean),
    durationOptions: Array.isArray(raw.durationOptions) ? raw.durationOptions : [],
    additionalInclusions: Array.isArray(raw.additionalInclusions) ? raw.additionalInclusions : [],
    exclusions: Array.isArray(raw.exclusions) ? raw.exclusions : [],
    travelConditions: Array.isArray(raw.travelConditions) ? raw.travelConditions : [],
    importantNotes: raw.importantNotes || '',
  };
}

export async function listPublishedPackages(): Promise<TravelPackageRecord[]> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.PACKAGES),
      where('isPublished', '==', true),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizePackageRecord(d.data() as TravelPackageRecord))
      .sort((a, b) => a.packageName.localeCompare(b.packageName));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.PACKAGES
    );
  }
}

export async function listPublicAvailablePackages(): Promise<TravelPackageRecord[]> {
  const published = await listPublishedPackages();
  return published.filter((p) => p.availability?.isAvailable === true);
}

export async function getPublishedPackageBySlug(
  slug: string
): Promise<TravelPackageRecord | null> {
  try {
    const published = await listPublishedPackages();
    return (
      published.find((p) => p.slug === slug || p.packageId === slug) || null
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.PACKAGES}/${slug}`
    );
  }
}

export async function listPublishedPackagesByDestination(
  destinationId: string
): Promise<TravelPackageRecord[]> {
  const available = await listPublicAvailablePackages();
  return available.filter((p) => p.destinationId === destinationId);
}

export function filterAndSortPackages(
  packages: TravelPackageRecord[],
  options: PackageFilterOptions
): TravelPackageRecord[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  const destinationId = options.destinationId || 'all';
  const stateId = options.stateId || 'all';
  const tier = options.tier || 'all';
  const durationBucket = options.durationBucket || 'all';
  const priceRange = options.priceRange || 'all';
  const transportType = options.transportType || 'all';
  const featuredOnly = Boolean(options.featuredOnly);
  const sortOrder = options.sortOrder || 'featured';

  const filtered = packages.filter((pkg) => {
    if (!pkg.isPublished || !pkg.availability?.isAvailable) return false;
    if (featuredOnly && !pkg.isFeatured) return false;
    if (
      destinationId !== 'all' &&
      pkg.destinationId !== destinationId &&
      pkg.destinationSlug !== destinationId
    ) {
      return false;
    }
    if (stateId !== 'all' && pkg.stateId !== stateId && pkg.stateName !== stateId) {
      return false;
    }
    if (tier !== 'all' && pkg.tier !== tier) return false;

    if (transportType !== 'all') {
      if (!pkg.transport?.availableOptions?.includes(transportType)) return false;
    }

    if (durationBucket !== 'all') {
      const daysList = (pkg.durationOptions || []).map((d) => d.days);
      if (daysList.length === 0) return false;
      const matchesBucket = daysList.some((days) => {
        if (durationBucket === '1-2') return days >= 1 && days <= 2;
        if (durationBucket === '3-4') return days >= 3 && days <= 4;
        if (durationBucket === '5-plus') return days >= 5;
        return true;
      });
      if (!matchesBucket) return false;
    }

    if (priceRange !== 'all') {
      const validPrice = hasValidPackagePrice(pkg) ? pkg.pricing.basePrice : null;
      if (priceRange === 'price-on-request') {
        if (validPrice !== null) return false;
      } else {
        if (validPrice === null) return false;
        if (priceRange === 'under-15000' && validPrice >= 15000) return false;
        if (
          priceRange === '15000-35000' &&
          (validPrice < 15000 || validPrice > 35000)
        ) {
          return false;
        }
        if (priceRange === 'above-35000' && validPrice <= 35000) return false;
      }
    }

    if (q) {
      const hay = [
        pkg.packageName,
        pkg.destinationName,
        pkg.stateName,
        pkg.tier,
        pkg.shortDescription,
        ...(pkg.additionalInclusions || []),
        ...(pkg.sightseeing?.attractions || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortOrder === 'price-asc') {
      const pa = hasValidPackagePrice(a) ? (a.pricing.basePrice as number) : Number.POSITIVE_INFINITY;
      const pb = hasValidPackagePrice(b) ? (b.pricing.basePrice as number) : Number.POSITIVE_INFINITY;
      if (pa !== pb) return pa - pb;
      return a.packageName.localeCompare(b.packageName);
    }
    if (sortOrder === 'price-desc') {
      const pa = hasValidPackagePrice(a) ? (a.pricing.basePrice as number) : -1;
      const pb = hasValidPackagePrice(b) ? (b.pricing.basePrice as number) : -1;
      if (pa !== pb) return pb - pa;
      return a.packageName.localeCompare(b.packageName);
    }
    if (sortOrder === 'duration-asc') {
      const da = getMinDurationDays(a);
      const db = getMinDurationDays(b);
      if (da !== db) return da - db;
      return a.packageName.localeCompare(b.packageName);
    }
    if (sortOrder === 'duration-desc') {
      const da = getMaxDurationDays(a);
      const db = getMaxDurationDays(b);
      if (da !== db) return db - da;
      return a.packageName.localeCompare(b.packageName);
    }
    // featured first
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    return a.packageName.localeCompare(b.packageName);
  });
}

// ---------------------------------------------------------------------------
// Admin Package Operations
// ---------------------------------------------------------------------------

export async function listAllPackagesForAdmin(): Promise<TravelPackageRecord[]> {
  try {
    const q = query(collection(db, FIRESTORE_COLLECTIONS.PACKAGES), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizePackageRecord(d.data() as TravelPackageRecord))
      .sort((a, b) => a.packageName.localeCompare(b.packageName));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.PACKAGES
    );
  }
}

export async function getPackageByIdForAdmin(
  packageId: string
): Promise<TravelPackageRecord | null> {
  if (!isValidDocumentId(packageId)) return null;
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.PACKAGES, packageId)
    );
    return snap.exists()
      ? normalizePackageRecord(snap.data() as TravelPackageRecord)
      : null;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.PACKAGES}/${packageId}`
    );
  }
}

export interface SavePackageInput {
  packageId?: string;
  packageName: string;
  slug: string;
  destinationId: string;
  destinationName: string;
  destinationSlug: string;
  stateId: string;
  stateName: string;
  tier: PackageTier;
  shortDescription: string;
  fullDescription: string;
  coverImage: string;
  galleryImages: string[];
  durationOptions: PackageDurationOption[];
  pricing: PackagePricing;
  accommodation: PackageAccommodation;
  meals: PackageMeals;
  transport: PackageTransport;
  sightseeing: PackageSightseeing;
  additionalInclusions: string[];
  exclusions: string[];
  travelConditions: string[];
  importantNotes: string;
  availability: PackageAvailability;
  isFeatured: boolean;
  isPublished: boolean;
}

export async function savePackageForAdmin(
  input: SavePackageInput
): Promise<TravelPackageRecord> {
  const cleanName = clampText(input.packageName, 140);
  const cleanSlug = toSlug(input.slug || cleanName, 140);
  const id =
    input.packageId && isValidDocumentId(input.packageId)
      ? input.packageId
      : toSlug(cleanSlug || cleanName, 100);

  if (!id || !isValidDocumentId(id)) {
    throw new Error('Please provide a valid package name and URL slug.');
  }
  if (!isValidDocumentId(input.destinationId) || !isValidDocumentId(input.stateId)) {
    throw new Error('Please link this package to an existing Firestore destination.');
  }
  if (!cleanName || !input.shortDescription.trim() || !input.fullDescription.trim()) {
    throw new Error('Package name, short summary, and full overview are required.');
  }

  const normalizedCover = assertApprovedLocalImagePath(input.coverImage, 'Cover image');
  const normalizedGallery = sanitizeStringList(input.galleryImages, 12, 1000).map((img) =>
    assertApprovedLocalImagePath(img, 'Gallery image')
  );

  const cleanDurations = (input.durationOptions || [])
    .map((d) => ({
      days: Math.trunc(Number(d.days)),
      nights: Math.trunc(Number(d.nights)),
    }))
    .filter(
      (d) =>
        Number.isFinite(d.days) &&
        d.days >= 1 &&
        d.days <= 60 &&
        Number.isFinite(d.nights) &&
        d.nights >= 0 &&
        d.nights <= 60
    )
    .slice(0, 10);

  if (cleanDurations.length === 0) {
    throw new Error('Add at least one valid duration option (minimum 1 day).');
  }

  const cleanTransportOpts = Array.from(
    new Set(
      (input.transport.availableOptions || []).filter(
        (opt): opt is PackageTransportOption => opt === 'shared' || opt === 'private'
      )
    )
  );
  if (cleanTransportOpts.length === 0) {
    throw new Error('Enable at least one transport option (Shared or Private).');
  }

  const rawBasePrice = input.pricing.basePrice;
  if (rawBasePrice !== null && (!Number.isFinite(rawBasePrice) || rawBasePrice <= 0)) {
    throw new Error(
      'Selling base price must be greater than ₹0, or choose "Price on request".'
    );
  }
  const rawExtraPrice = input.pricing.additionalTravellerPrice;
  if (rawExtraPrice !== null && (!Number.isFinite(rawExtraPrice) || rawExtraPrice < 0)) {
    throw new Error('Additional traveller price cannot be negative.');
  }
  const rawChildPrice = input.pricing.childPrice;
  if (rawChildPrice !== null && (!Number.isFinite(rawChildPrice) || rawChildPrice < 0)) {
    throw new Error('Child price cannot be negative.');
  }

  const maxTravellers = Math.trunc(Number(input.availability.maxTravellers));
  if (!Number.isFinite(maxTravellers) || maxTravellers < 1 || maxTravellers > 100) {
    throw new Error('Maximum travellers must be between 1 and 100.');
  }

  const docRef = doc(db, FIRESTORE_COLLECTIONS.PACKAGES, id);

  try {
    const existingSnap = await getDoc(docRef);
    const payload = {
      packageId: id,
      packageName: cleanName,
      slug: cleanSlug || id,
      destinationId: input.destinationId,
      destinationName: clampText(input.destinationName, 140),
      destinationSlug: clampText(input.destinationSlug, 140),
      stateId: input.stateId,
      stateName: clampText(input.stateName, 120),
      tier: input.tier,
      shortDescription: clampText(input.shortDescription, 500),
      fullDescription: clampText(input.fullDescription, 5000),
      coverImage: clampText(normalizedCover, 1000),
      galleryImages: normalizedGallery,
      durationOptions: cleanDurations,
      pricing: {
        currency: 'INR' as const,
        pricingType: input.pricing.pricingType,
        basePrice: rawBasePrice !== null ? Math.round(rawBasePrice) : null,
        additionalTravellerPrice:
          rawExtraPrice !== null ? Math.round(rawExtraPrice) : null,
        childPrice: rawChildPrice !== null ? Math.round(rawChildPrice) : null,
        priceIncludesTaxes: Boolean(input.pricing.priceIncludesTaxes),
      },
      accommodation: {
        type: input.accommodation.type,
        description: clampText(input.accommodation.description || '', 1000),
        included: Boolean(input.accommodation.included),
      },
      meals: {
        included: Boolean(input.meals.included),
        description: clampText(input.meals.description || '', 1000),
      },
      transport: {
        availableOptions: cleanTransportOpts,
        pickupIncluded: Boolean(input.transport.pickupIncluded),
        dropIncluded: Boolean(input.transport.dropIncluded),
        description: clampText(input.transport.description || '', 1000),
      },
      sightseeing: {
        included: Boolean(input.sightseeing.included),
        description: clampText(input.sightseeing.description || '', 1000),
        attractions: sanitizeStringList(input.sightseeing.attractions || [], 25, 200),
      },
      additionalInclusions: sanitizeStringList(input.additionalInclusions || [], 20, 240),
      exclusions: sanitizeStringList(input.exclusions || [], 20, 240),
      travelConditions: sanitizeStringList(input.travelConditions || [], 15, 300),
      importantNotes: clampText(input.importantNotes || '', 2000),
      availability: {
        isAvailable: Boolean(input.availability.isAvailable),
        availableFrom: input.availability.availableFrom
          ? clampText(input.availability.availableFrom, 30)
          : null,
        availableUntil: input.availability.availableUntil
          ? clampText(input.availability.availableUntil, 30)
          : null,
        availableDates: sanitizeStringList(input.availability.availableDates || [], 60, 30),
        maxTravellers,
      },
      isFeatured: Boolean(input.isFeatured),
      isPublished: Boolean(input.isPublished),
    };

    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }

    const saved = await getDoc(docRef);
    return normalizePackageRecord(saved.data() as TravelPackageRecord);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.PACKAGES}/${id}`
    );
  }
}

export async function setPackagePublishStatusForAdmin(
  packageId: string,
  isPublished: boolean
): Promise<void> {
  if (!isValidDocumentId(packageId)) {
    throw new Error('Invalid package ID.');
  }
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.PACKAGES, packageId), {
      isPublished: Boolean(isPublished),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.PACKAGES}/${packageId}`
    );
  }
}

export async function setPackageAvailabilityForAdmin(
  packageId: string,
  availability: PackageAvailability
): Promise<void> {
  if (!isValidDocumentId(packageId)) {
    throw new Error('Invalid package ID.');
  }
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.PACKAGES, packageId), {
      availability: {
        isAvailable: Boolean(availability.isAvailable),
        availableFrom: availability.availableFrom || null,
        availableUntil: availability.availableUntil || null,
        availableDates: sanitizeStringList(availability.availableDates || [], 60, 30),
        maxTravellers: Math.max(1, Math.min(100, Math.trunc(availability.maxTravellers || 1))),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.PACKAGES}/${packageId}`
    );
  }
}

export async function deletePackageForAdmin(packageId: string): Promise<void> {
  if (!isValidDocumentId(packageId)) {
    throw new Error('Invalid package ID.');
  }
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.PACKAGES, packageId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.PACKAGES}/${packageId}`
    );
  }
}
