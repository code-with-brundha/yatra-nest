import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  enableNetwork,
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import appletFirebaseConfig from '../../firebase-applet-config.json';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export const firebaseConfig: FirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletFirebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletFirebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletFirebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletFirebaseConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletFirebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletFirebaseConfig.appId,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    appletFirebaseConfig.firestoreDatabaseId,
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = (() => {
  const databaseId = firebaseConfig.firestoreDatabaseId || undefined;
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      databaseId
    );
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
})();
export const functions = getFunctions(
  app,
  import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1'
);

export const FIRESTORE_COLLECTIONS = {
  STATES: 'states',
  CITIES: 'cities',
  DESTINATIONS: 'destinations',
  PACKAGES: 'packages',
  PACKAGE_ENQUIRIES: 'packageEnquiries',
  BOOKINGS: 'bookings',
  BOOKING_ADMIN_NOTES: 'bookingAdminNotes',
  BOOKING_COUNTERS: 'bookingCounters',
  ITINERARIES: 'itineraries',
  BOOKING_EMAIL_LOGS: 'bookingEmailLogs',
  PAYMENTS: 'payments',
  REVIEWS: 'reviews',
  OFFERS: 'offers',
  NOTIFICATIONS: 'notifications',
  NOTIFICATION_PREFERENCES: 'notificationPreferences',
  SUPPORT_TICKETS: 'supportTickets',
  WISHLISTS: 'wishlists',
  USERS: 'users',
  ADMINS: 'admins',
  WELCOME_EMAILS: 'welcomeEmails',
  BOOKING_REQUESTS: 'bookingRequests',
  INQUIRIES: 'inquiries',
  NEWSLETTER_SUBSCRIBERS: 'newsletterSubscribers',
} as const;

export const CLOUD_FUNCTIONS = {
  SEND_WELCOME_EMAIL: 'sendWelcomeEmail',
  SEND_BOOKING_EMAIL: 'sendBookingNotificationEmail',
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function isOfflineFirestoreError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('unavailable')
  );
}

export async function recoverFirestoreNetwork(): Promise<void> {
  try {
    await enableNetwork(db);
  } catch {
    // Ignore recovery error; subsequent read/write will report structured error
  }
}

// Mandatory startup Firestore connectivity check
async function testConnection(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await recoverFirestoreNetwork();
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration: Firestore client is offline.');
        }
      }
    }
  }
}
void testConnection();

// Phase 1 prepared contracts preserved (booking functionality reserved for next phase)
export interface BookingRequestPayload {
  destinationId: string;
  destinationName: string;
  packageTier: 'standard' | 'premium' | 'luxury';
  departureCity: string;
  travelDate: string;
  duration: string;
  travellers: number;
  transportMode: string;
  travellerName: string;
  travellerEmail: string;
  travellerPhone: string;
  notes?: string;
}

export interface ServiceResult<T = unknown> {
  ok: boolean;
  mode: 'firebase-ready' | 'frontend-preview';
  message: string;
  data?: T;
}

export const bookingService = {
  async submitBookingRequest(
    payload: BookingRequestPayload
  ): Promise<ServiceResult<{ referencePreview: string; payload: BookingRequestPayload }>> {
    const referencePreview = `YN-REQ-${Date.now().toString().slice(-6)}`;
    return {
      ok: true,
      mode: 'frontend-preview',
      message:
        'Booking request preview prepared. Full booking workflow will connect in the upcoming booking phase.',
      data: {
        referencePreview,
        payload,
      },
    };
  },
};

export const newsletterService = {
  async subscribe(email: string): Promise<ServiceResult<{ email: string }>> {
    return {
      ok: true,
      mode: 'frontend-preview',
      message: `Validated "${email}" on the frontend. Newsletter sync will connect in a future update.`,
      data: { email },
    };
  },
};

export const inquiryService = {
  async submitInquiry(payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<ServiceResult> {
    return {
      ok: true,
      mode: 'frontend-preview',
      message:
        'Inquiry validated on the frontend. Inquiry dispatch will connect in a future update.',
      data: payload,
    };
  },
};
