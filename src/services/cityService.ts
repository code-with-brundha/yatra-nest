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
import { CityRecord } from '../types/travel';
import { clampText, isValidDocumentId, toSlug } from '../utils/slug';

export async function listActiveCities(): Promise<CityRecord[]> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.CITIES),
      where('isActive', '==', true),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CityRecord)
      .sort((a, b) => a.cityName.localeCompare(b.cityName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.CITIES);
  }
}

export async function listActiveCitiesByState(stateId: string): Promise<CityRecord[]> {
  const cities = await listActiveCities();
  return cities.filter((c) => c.stateId === stateId);
}

export async function getActiveCityBySlug(citySlug: string): Promise<CityRecord | null> {
  try {
    const cities = await listActiveCities();
    return (
      cities.find((c) => c.citySlug === citySlug || c.cityId === citySlug) || null
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.CITIES}/${citySlug}`
    );
  }
}

export async function listAllCitiesForAdmin(): Promise<CityRecord[]> {
  try {
    const q = query(collection(db, FIRESTORE_COLLECTIONS.CITIES), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CityRecord)
      .sort((a, b) => a.cityName.localeCompare(b.cityName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.CITIES);
  }
}

export async function saveCityForAdmin(input: {
  cityId?: string;
  cityName: string;
  citySlug?: string;
  stateId: string;
  stateName: string;
  description: string;
  isActive: boolean;
  isSampleSeed?: boolean;
}): Promise<CityRecord> {
  const cleanName = clampText(input.cityName, 120);
  const slug = toSlug(input.citySlug || cleanName, 120);
  const id = input.cityId && isValidDocumentId(input.cityId) ? input.cityId : slug;

  if (!id || !isValidDocumentId(id)) {
    throw new Error('Please provide a valid city name or slug.');
  }
  if (!isValidDocumentId(input.stateId)) {
    throw new Error('Please select a valid state for this city.');
  }

  const cityDocRef = doc(db, FIRESTORE_COLLECTIONS.CITIES, id);

  try {
    const existingSnap = await getDoc(cityDocRef);
    const basePayload = {
      cityId: id,
      cityName: cleanName,
      citySlug: slug || id,
      stateId: input.stateId,
      stateName: clampText(input.stateName, 120),
      description: clampText(input.description, 2000),
      isActive: Boolean(input.isActive),
      isSampleSeed: Boolean(input.isSampleSeed ?? false),
    };

    if (!existingSnap.exists()) {
      await setDoc(cityDocRef, {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(cityDocRef, {
        ...basePayload,
        updatedAt: serverTimestamp(),
      });
    }

    const updatedSnap = await getDoc(cityDocRef);
    return updatedSnap.data() as CityRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${FIRESTORE_COLLECTIONS.CITIES}/${id}`);
  }
}

export async function deleteCityForAdmin(cityId: string): Promise<void> {
  if (!isValidDocumentId(cityId)) {
    throw new Error('Invalid city ID.');
  }

  try {
    const destRefs = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.DESTINATIONS),
        where('cityId', '==', cityId),
        limit(1)
      )
    );

    if (!destRefs.empty) {
      throw new Error(
        'Cannot delete this city while destinations are still assigned to it. Reassign or remove linked destinations first.'
      );
    }

    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.CITIES, cityId));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Cannot delete this city')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, `${FIRESTORE_COLLECTIONS.CITIES}/${cityId}`);
  }
}
