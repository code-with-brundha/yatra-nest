import {
  collection,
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
  PackageEnquiryRecord,
  PackageEnquiryStatus,
  PackageTransportOption,
  TravelPackageRecord,
} from '../types/travel';
import { clampText, isValidDocumentId } from '../utils/slug';

export interface CreatePackageEnquiryInput {
  userId: string;
  pkg: TravelPackageRecord;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  preferredTravelDate: string;
  preferredDuration: string;
  transportPreference: PackageTransportOption;
  adultsCount: number;
  childrenCount: number;
  additionalRequirements: string;
  displayedEstimateSummary: string;
}

function generateEnquiryId(): string {
  const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `enq-${Date.now()}-${randomSuffix.toLowerCase()}`;
}

function generateReferenceCode(): string {
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  const timePart = Date.now().toString().slice(-5);
  return `YN-ENQ-${timePart}${randomPart}`;
}

function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function createPackageEnquiry(
  input: CreatePackageEnquiryInput
): Promise<PackageEnquiryRecord> {
  if (!isValidDocumentId(input.userId)) {
    throw new Error('A verified signed-in account is required to submit an enquiry.');
  }
  if (!input.pkg.isPublished || !input.pkg.availability?.isAvailable) {
    throw new Error('This package is currently unavailable for new enquiries.');
  }

  const adultsCount = Math.trunc(Number(input.adultsCount));
  const childrenCount = Math.trunc(Number(input.childrenCount));
  const travellersCount = adultsCount + childrenCount;

  if (!Number.isFinite(adultsCount) || adultsCount < 1) {
    throw new Error('At least 1 adult traveller is required.');
  }
  if (!Number.isFinite(childrenCount) || childrenCount < 0) {
    throw new Error('Children count cannot be negative.');
  }
  if (travellersCount > input.pkg.availability.maxTravellers) {
    throw new Error(
      `This package accepts a maximum of ${input.pkg.availability.maxTravellers} travellers per enquiry.`
    );
  }
  if (!input.pkg.transport.availableOptions.includes(input.transportPreference)) {
    throw new Error('Selected transport option is not configured for this package.');
  }

  const enquiryId = generateEnquiryId();
  const referenceCode = generateReferenceCode();
  const docRef = doc(db, FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES, enquiryId);

  try {
    await setDoc(docRef, {
      enquiryId,
      referenceCode,
      userId: input.userId,
      packageId: input.pkg.packageId,
      packageName: clampText(input.pkg.packageName, 140),
      packageSlug: clampText(input.pkg.slug, 140),
      packageTier: input.pkg.tier,
      destinationId: input.pkg.destinationId,
      destinationName: clampText(input.pkg.destinationName, 140),
      stateName: clampText(input.pkg.stateName, 120),
      customerName: clampText(input.customerName, 120),
      customerEmail: clampText(input.customerEmail, 254),
      customerPhone: clampText(input.customerPhone, 30),
      preferredTravelDate: clampText(input.preferredTravelDate, 30),
      preferredDuration: clampText(input.preferredDuration, 80),
      transportPreference: input.transportPreference,
      adultsCount,
      childrenCount,
      travellersCount,
      additionalRequirements: clampText(input.additionalRequirements || '', 2000),
      displayedEstimateSummary: clampText(input.displayedEstimateSummary || 'Price on request', 300),
      status: 'pending' as PackageEnquiryStatus,
      adminNotes: '',
      adminResponse: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const snap = await getDoc(docRef);
    return snap.data() as PackageEnquiryRecord;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES}/${enquiryId}`
    );
  }
}

export async function listMyPackageEnquiries(
  userId: string
): Promise<PackageEnquiryRecord[]> {
  if (!isValidDocumentId(userId)) return [];
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES),
      where('userId', '==', userId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PackageEnquiryRecord)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES
    );
  }
}

export async function listAllPackageEnquiriesForAdmin(): Promise<PackageEnquiryRecord[]> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PackageEnquiryRecord)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES
    );
  }
}

export async function updatePackageEnquiryForAdmin(
  enquiryId: string,
  updates: {
    status: PackageEnquiryStatus;
    adminNotes: string;
    adminResponse: string;
  }
): Promise<void> {
  if (!isValidDocumentId(enquiryId)) {
    throw new Error('Invalid enquiry ID.');
  }
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES, enquiryId), {
      status: updates.status,
      adminNotes: clampText(updates.adminNotes || '', 2000),
      adminResponse: clampText(updates.adminResponse || '', 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.PACKAGE_ENQUIRIES}/${enquiryId}`
    );
  }
}

export const ENQUIRY_STATUS_LABELS: Record<PackageEnquiryStatus, string> = {
  pending: 'Pending Review',
  under_review: 'Under Review',
  responded: 'Responded',
  closed: 'Closed',
};
