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
import { StateRecord } from '../types/travel';
import { clampText, isValidDocumentId, toSlug } from '../utils/slug';
import { assertApprovedLocalImagePath } from './imageService';

export async function listActiveStates(): Promise<StateRecord[]> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.STATES),
      where('isActive', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as StateRecord)
      .sort((a, b) => a.stateName.localeCompare(b.stateName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.STATES);
  }
}

export async function listAllStatesForAdmin(): Promise<StateRecord[]> {
  try {
    const q = query(collection(db, FIRESTORE_COLLECTIONS.STATES), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as StateRecord)
      .sort((a, b) => a.stateName.localeCompare(b.stateName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.STATES);
  }
}

export async function getActiveStateBySlug(stateSlug: string): Promise<StateRecord | null> {
  try {
    const states = await listActiveStates();
    return (
      states.find(
        (s) => s.stateSlug === stateSlug || s.stateId === stateSlug
      ) || null
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.STATES}/${stateSlug}`
    );
  }
}

export async function saveStateForAdmin(input: {
  stateId?: string;
  stateName: string;
  stateSlug?: string;
  stateDescription: string;
  stateImage: string;
  isActive: boolean;
  isSampleSeed?: boolean;
}): Promise<StateRecord> {
  const cleanName = clampText(input.stateName, 120);
  const slug = toSlug(input.stateSlug || cleanName, 120);
  const id = input.stateId && isValidDocumentId(input.stateId) ? input.stateId : slug;

  if (!id || !isValidDocumentId(id)) {
    throw new Error('Please provide a valid state name or slug.');
  }

  const normalizedImage = input.stateImage.trim()
    ? assertApprovedLocalImagePath(input.stateImage, 'State image')
    : '';

  const stateDocRef = doc(db, FIRESTORE_COLLECTIONS.STATES, id);

  try {
    const existingSnap = await getDoc(stateDocRef);
    const basePayload = {
      stateId: id,
      stateName: cleanName,
      stateSlug: slug || id,
      stateDescription: clampText(input.stateDescription, 2000),
      stateImage: clampText(normalizedImage, 1000),
      isActive: Boolean(input.isActive),
      isSampleSeed: Boolean(input.isSampleSeed ?? false),
    };

    if (!existingSnap.exists()) {
      await setDoc(stateDocRef, {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(stateDocRef, {
        ...basePayload,
        updatedAt: serverTimestamp(),
      });
    }

    const updatedSnap = await getDoc(stateDocRef);
    return updatedSnap.data() as StateRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${FIRESTORE_COLLECTIONS.STATES}/${id}`);
  }
}

export async function deleteStateForAdmin(stateId: string): Promise<void> {
  if (!isValidDocumentId(stateId)) {
    throw new Error('Invalid state ID.');
  }

  try {
    const [cityRefs, destRefs] = await Promise.all([
      getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.CITIES),
          where('stateId', '==', stateId),
          limit(1)
        )
      ),
      getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.DESTINATIONS),
          where('stateId', '==', stateId),
          limit(1)
        )
      ),
    ]);

    if (!cityRefs.empty || !destRefs.empty) {
      throw new Error(
        'Cannot delete this state while cities or destinations still belong to it. Remove or reassign linked records first.'
      );
    }

    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.STATES, stateId));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Cannot delete this state')) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.STATES}/${stateId}`
    );
  }
}
