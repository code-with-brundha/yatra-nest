import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  KARNATAKA_SEED_CITIES,
  KARNATAKA_SEED_DESTINATIONS,
  KARNATAKA_SEED_STATE,
} from '../data/karnatakaSeed';
import {
  INDIA_SEED_CITIES,
  INDIA_SEED_DESTINATIONS,
  INDIA_SEED_STATES,
} from '../data/indiaSeed';
import { FIRESTORE_COLLECTIONS, OperationType, db, handleFirestoreError } from './firebase';

export interface SeedResult {
  statesAdded: number;
  citiesAdded: number;
  destinationsAdded: number;
  skippedExisting: number;
}

/**
 * Safely seeds initial Karnataka state, cities, and sample destinations into Firestore
 * without overwriting any admin-edited or existing documents. If an untouched sample-seed
 * document still references legacy /src/assets/images paths, migrates only its image fields
 * to /images/destinations/... paths.
 */
export async function seedInitialKarnatakaCatalog(): Promise<SeedResult> {
  const result: SeedResult = {
    statesAdded: 0,
    citiesAdded: 0,
    destinationsAdded: 0,
    skippedExisting: 0,
  };

  try {
    const stateRef = doc(db, FIRESTORE_COLLECTIONS.STATES, KARNATAKA_SEED_STATE.stateId);
    const stateSnap = await getDoc(stateRef);
    if (!stateSnap.exists()) {
      await setDoc(stateRef, {
        ...KARNATAKA_SEED_STATE,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      result.statesAdded += 1;
    } else {
      const existing = stateSnap.data();
      if (
        existing.isSampleSeed === true &&
        typeof existing.stateImage === 'string' &&
        existing.stateImage.startsWith('/src/assets/images/')
      ) {
        await updateDoc(stateRef, {
          stateImage: KARNATAKA_SEED_STATE.stateImage,
          updatedAt: serverTimestamp(),
        });
      }
      result.skippedExisting += 1;
    }

    for (const city of KARNATAKA_SEED_CITIES) {
      const cityRef = doc(db, FIRESTORE_COLLECTIONS.CITIES, city.cityId);
      const citySnap = await getDoc(cityRef);
      if (!citySnap.exists()) {
        await setDoc(cityRef, {
          ...city,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        result.citiesAdded += 1;
      } else {
        result.skippedExisting += 1;
      }
    }

    for (const dest of KARNATAKA_SEED_DESTINATIONS) {
      const destRef = doc(db, FIRESTORE_COLLECTIONS.DESTINATIONS, dest.destinationId);
      const destSnap = await getDoc(destRef);
      if (!destSnap.exists()) {
        await setDoc(destRef, {
          ...dest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        result.destinationsAdded += 1;
      } else {
        const existing = destSnap.data();
        if (
          existing.isSampleSeed === true &&
          typeof existing.coverImage === 'string' &&
          existing.coverImage.startsWith('/src/assets/images/')
        ) {
          await updateDoc(destRef, {
            coverImage: dest.coverImage,
            galleryImages: dest.galleryImages,
            updatedAt: serverTimestamp(),
          });
        }
        result.skippedExisting += 1;
      }
    }

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedInitialKarnatakaCatalog');
  }
}

/**
 * Safely seeds curated Pan-India states, cities, and 12 Indian tourist places
 * (Munnar, Alleppey, Goa, Jaipur, Udaipur, Manali, Ooty, Varanasi, Rishikesh,
 * Leh-Ladakh, Darjeeling, Andaman Islands) without overwriting existing docs.
 */
export async function seedPanIndiaCatalog(): Promise<SeedResult> {
  const result: SeedResult = {
    statesAdded: 0,
    citiesAdded: 0,
    destinationsAdded: 0,
    skippedExisting: 0,
  };

  try {
    for (const st of INDIA_SEED_STATES) {
      const stateRef = doc(db, FIRESTORE_COLLECTIONS.STATES, st.stateId);
      const stateSnap = await getDoc(stateRef);
      if (!stateSnap.exists()) {
        await setDoc(stateRef, {
          ...st,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        result.statesAdded += 1;
      } else {
        result.skippedExisting += 1;
      }
    }

    for (const city of INDIA_SEED_CITIES) {
      const cityRef = doc(db, FIRESTORE_COLLECTIONS.CITIES, city.cityId);
      const citySnap = await getDoc(cityRef);
      if (!citySnap.exists()) {
        await setDoc(cityRef, {
          ...city,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        result.citiesAdded += 1;
      } else {
        result.skippedExisting += 1;
      }
    }

    for (const dest of INDIA_SEED_DESTINATIONS) {
      const destRef = doc(db, FIRESTORE_COLLECTIONS.DESTINATIONS, dest.destinationId);
      const destSnap = await getDoc(destRef);
      if (!destSnap.exists()) {
        await setDoc(destRef, {
          ...dest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        result.destinationsAdded += 1;
      } else {
        result.skippedExisting += 1;
      }
    }

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedPanIndiaCatalog');
  }
}
