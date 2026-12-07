import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  FIRESTORE_COLLECTIONS,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
  recoverFirestoreNetwork,
} from './firebase';

export type UserRole = 'customer' | 'admin';
export type AccountStatus = 'unverified' | 'active' | 'suspended';
export type WelcomeEmailStatus = 'pending' | 'sent' | 'failed';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  emailVerified: boolean;
  accountStatus: AccountStatus;
  welcomeEmailStatus: WelcomeEmailStatus;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `${FIRESTORE_COLLECTIONS.USERS}/${uid}`;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.USERS, uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      await recoverFirestoreNetwork();
      await new Promise((resolve) => setTimeout(resolve, 600));
      try {
        const retrySnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.USERS, uid));
        if (!retrySnap.exists()) return null;
        return retrySnap.data() as UserProfile;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, path);
      }
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

const pendingProfileCreations = new Map<string, Promise<UserProfile>>();

export async function createUserProfile(input: {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const inflight = pendingProfileCreations.get(input.uid);
  if (inflight) {
    return inflight;
  }

  const run = (async (): Promise<UserProfile> => {
    const path = `${FIRESTORE_COLLECTIONS.USERS}/${input.uid}`;
    const userRef = doc(db, FIRESTORE_COLLECTIONS.USERS, input.uid);
    const cleanName = input.fullName.trim().slice(0, 120) || 'YatraNest Traveller';
    const cleanEmail = input.email.trim().slice(0, 254);
    const cleanPhone = (input.phone || '').trim().slice(0, 30);

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as UserProfile;
        if (
          existingData.fullName === 'YatraNest Traveller' &&
          cleanName !== 'YatraNest Traveller'
        ) {
          await updateDoc(userRef, {
            fullName: cleanName,
            phone: cleanPhone || existingData.phone || '',
            updatedAt: serverTimestamp(),
          });
          const refreshed = await getDoc(userRef);
          return (refreshed.exists() ? refreshed.data() : existingData) as UserProfile;
        }
        return existingData;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (auth.currentUser && auth.currentUser.uid === input.uid) {
      await auth.currentUser.getIdToken(true);
    }

    const effectiveVerified =
      Boolean(input.emailVerified) &&
      Boolean(auth.currentUser?.uid === input.uid ? auth.currentUser.emailVerified : input.emailVerified);

    const payload = {
      uid: input.uid,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: 'customer' as const,
      emailVerified: effectiveVerified,
      accountStatus: effectiveVerified ? ('active' as const) : ('unverified' as const),
      welcomeEmailStatus: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, payload);
      const created = await getDoc(userRef);
      return (created.exists() ? created.data() : payload) as UserProfile;
    } catch (error) {
      try {
        const raceCheck = await getDoc(userRef);
        if (raceCheck.exists()) {
          return raceCheck.data() as UserProfile;
        }
      } catch {
        // Fall through to report the original create error
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  })();

  pendingProfileCreations.set(input.uid, run);
  try {
    return await run;
  } finally {
    pendingProfileCreations.delete(input.uid);
  }
}

export async function syncVerifiedUserProfile(uid: string): Promise<void> {
  const path = `${FIRESTORE_COLLECTIONS.USERS}/${uid}`;
  try {
    const ref = doc(db, FIRESTORE_COLLECTIONS.USERS, uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as UserProfile;
    if (!data.emailVerified && data.accountStatus !== 'suspended') {
      await updateDoc(ref, {
        emailVerified: true,
        accountStatus: 'active',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomerProfileDetails(
  uid: string,
  updates: { fullName: string; phone: string }
): Promise<void> {
  const path = `${FIRESTORE_COLLECTIONS.USERS}/${uid}`;
  const cleanName = updates.fullName.trim().slice(0, 120);
  const cleanPhone = updates.phone.trim().slice(0, 30);

  if (!cleanName) {
    throw new Error('Full name cannot be empty.');
  }

  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.USERS, uid), {
      fullName: cleanName,
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUsersForAdmin(maxRows = 50): Promise<UserProfile[]> {
  const path = FIRESTORE_COLLECTIONS.USERS;
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.USERS),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
