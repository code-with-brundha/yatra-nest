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
  DestinationFilterOptions,
  DestinationLocation,
  DestinationRecord,
} from '../types/travel';
import {
  clampText,
  isValidDocumentId,
  sanitizeStringList,
  toSlug,
} from '../utils/slug';
import { assertApprovedLocalImagePath } from './imageService';

export async function listPublishedDestinations(): Promise<DestinationRecord[]> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.DESTINATIONS),
      where('isPublished', '==', true),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as DestinationRecord)
      .sort((a, b) => a.destinationName.localeCompare(b.destinationName));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.DESTINATIONS
    );
  }
}

export async function listFeaturedPublishedDestinations(
  maxCount = 6
): Promise<DestinationRecord[]> {
  const published = await listPublishedDestinations();
  const featured = published.filter((d) => d.isFeatured);
  return (featured.length > 0 ? featured : published).slice(0, maxCount);
}

export async function getPublishedDestinationBySlug(
  slug: string
): Promise<DestinationRecord | null> {
  try {
    const published = await listPublishedDestinations();
    return (
      published.find((d) => d.slug === slug || d.destinationId === slug) || null
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.DESTINATIONS}/${slug}`
    );
  }
}

export async function listPublishedDestinationsByState(
  stateId: string
): Promise<DestinationRecord[]> {
  const published = await listPublishedDestinations();
  return published.filter((d) => d.stateId === stateId);
}

export async function listPublishedDestinationsByCity(
  cityId: string
): Promise<DestinationRecord[]> {
  const published = await listPublishedDestinations();
  return published.filter((d) => d.cityId === cityId);
}

export function filterAndSortDestinations(
  destinations: DestinationRecord[],
  options: DestinationFilterOptions
): DestinationRecord[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  const stateId = options.stateId || 'all';
  const cityId = options.cityId || 'all';
  const destinationType = options.destinationType || 'all';
  const featuredOnly = Boolean(options.featuredOnly);
  const sortOrder = options.sortOrder || 'name-asc';

  const filtered = destinations.filter((dest) => {
    if (featuredOnly && !dest.isFeatured) return false;
    if (stateId !== 'all' && dest.stateId !== stateId) return false;
    if (cityId !== 'all' && dest.cityId !== cityId) return false;
    if (destinationType !== 'all' && dest.destinationType !== destinationType) {
      return false;
    }

    if (q) {
      const searchable = [
        dest.destinationName,
        dest.stateName,
        dest.cityName,
        dest.destinationType,
        dest.shortDescription,
        ...dest.popularAttractions,
        ...dest.highlights,
      ]
        .join(' ')
        .toLowerCase();

      if (!searchable.includes(q)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortOrder === 'name-desc') {
      return b.destinationName.localeCompare(a.destinationName);
    }
    if (sortOrder === 'featured-first') {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    }
    return a.destinationName.localeCompare(b.destinationName);
  });
}

export async function listAllDestinationsForAdmin(): Promise<DestinationRecord[]> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.DESTINATIONS),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as DestinationRecord)
      .sort((a, b) => a.destinationName.localeCompare(b.destinationName));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.DESTINATIONS
    );
  }
}

export async function getDestinationByIdForAdmin(
  destinationId: string
): Promise<DestinationRecord | null> {
  if (!isValidDocumentId(destinationId)) return null;
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.DESTINATIONS, destinationId)
    );
    return snap.exists() ? (snap.data() as DestinationRecord) : null;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.DESTINATIONS}/${destinationId}`
    );
  }
}

export interface SaveDestinationInput {
  destinationId?: string;
  destinationName: string;
  slug: string;
  stateId: string;
  stateName: string;
  cityId: string;
  cityName: string;
  shortDescription: string;
  fullDescription: string;
  coverImage: string;
  galleryImages: string[];
  destinationType: string;
  bestTimeToVisit: string;
  recommendedDuration: string;
  highlights: string[];
  activities: string[];
  popularAttractions: string[];
  travelTips: string[];
  location: DestinationLocation;
  isFeatured: boolean;
  isPublished: boolean;
  isSampleSeed?: boolean;
}

export async function saveDestinationForAdmin(
  input: SaveDestinationInput
): Promise<DestinationRecord> {
  const cleanName = clampText(input.destinationName, 140);
  const cleanSlug = toSlug(input.slug || cleanName, 140);
  const id =
    input.destinationId && isValidDocumentId(input.destinationId)
      ? input.destinationId
      : toSlug(cleanSlug || cleanName, 100);

  if (!id || !isValidDocumentId(id)) {
    throw new Error('Please provide a valid destination name and URL slug.');
  }
  if (!isValidDocumentId(input.stateId) || !isValidDocumentId(input.cityId)) {
    throw new Error('Please choose both a state and city for this destination.');
  }

  const normalizedCover = input.coverImage.trim()
    ? assertApprovedLocalImagePath(input.coverImage, 'Cover image')
    : '';
  const normalizedGallery = sanitizeStringList(input.galleryImages, 12, 1000).map((img) =>
    assertApprovedLocalImagePath(img, 'Gallery image')
  );

  const docRef = doc(db, FIRESTORE_COLLECTIONS.DESTINATIONS, id);

  try {
    const existingSnap = await getDoc(docRef);
    const payload = {
      destinationId: id,
      destinationName: cleanName,
      slug: cleanSlug || id,
      stateId: input.stateId,
      stateName: clampText(input.stateName, 120),
      cityId: input.cityId,
      cityName: clampText(input.cityName, 120),
      shortDescription: clampText(input.shortDescription, 500),
      fullDescription: clampText(input.fullDescription, 5000),
      coverImage: clampText(normalizedCover, 1000),
      galleryImages: normalizedGallery,
      destinationType: clampText(input.destinationType, 80),
      bestTimeToVisit: clampText(input.bestTimeToVisit, 120),
      recommendedDuration: clampText(input.recommendedDuration, 80),
      highlights: sanitizeStringList(input.highlights, 12, 240),
      activities: sanitizeStringList(input.activities, 15, 240),
      popularAttractions: sanitizeStringList(input.popularAttractions, 15, 240),
      travelTips: sanitizeStringList(input.travelTips, 12, 320),
      location: {
        region: clampText(input.location.region || '', 120),
        districtOrArea: clampText(input.location.districtOrArea || '', 120),
        nearestHub: clampText(input.location.nearestHub || '', 160),
      },
      isFeatured: Boolean(input.isFeatured),
      isPublished: Boolean(input.isPublished),
      isSampleSeed: Boolean(input.isSampleSeed ?? false),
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
    return saved.data() as DestinationRecord;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.DESTINATIONS}/${id}`
    );
  }
}

export async function setDestinationPublishStatusForAdmin(
  destinationId: string,
  isPublished: boolean
): Promise<void> {
  if (!isValidDocumentId(destinationId)) {
    throw new Error('Invalid destination ID.');
  }

  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.DESTINATIONS, destinationId), {
      isPublished: Boolean(isPublished),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.DESTINATIONS}/${destinationId}`
    );
  }
}

export async function deleteDestinationForAdmin(
  destinationId: string
): Promise<void> {
  if (!isValidDocumentId(destinationId)) {
    throw new Error('Invalid destination ID.');
  }

  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.DESTINATIONS, destinationId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.DESTINATIONS}/${destinationId}`
    );
  }
}
