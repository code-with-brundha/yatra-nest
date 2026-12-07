import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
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
  BookingAdminNotesRecord,
  BookingCancellationRequest,
  BookingEmailLogRecord,
  BookingEmergencyContact,
  BookingInitialEstimate,
  BookingProposalBreakdown,
  BookingProposalRecord,
  BookingRecord,
  BookingStatus,
  BookingTimelineEvent,
  BookingTravellerDetail,
  CustomerApprovalStatus,
  PackageTransportOption,
  TravelPackageRecord,
} from '../types/travel';
import { clampText, isValidDocumentId, sanitizeStringList } from '../utils/slug';
import { formatInr } from './packageService';
import {
  BookingEmailTriggerResult,
  triggerBookingEmailEvent,
} from './emailService';

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Pending Request',
  under_review: 'Under Review',
  proposal_sent: 'Proposal Sent',
  awaiting_customer_approval: 'Awaiting Your Approval',
  changes_requested: 'Changes Requested',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
  cancellation_requested: 'Cancellation Requested',
  cancelled: 'Cancelled',
  expired: 'Proposal Expired',
};

export const CUSTOMER_APPROVAL_LABELS: Record<CustomerApprovalStatus, string> = {
  not_applicable: 'Awaiting Quote',
  pending: 'Decision Pending',
  approved: 'Proposal Accepted',
  changes_requested: 'Changes Requested',
  declined: 'Proposal Declined',
  expired: 'Expired',
};

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function makeTimelineEvent(
  type: BookingTimelineEvent['type'],
  title: string,
  description: string,
  actorRole: BookingTimelineEvent['actorRole']
): BookingTimelineEvent {
  const rand = Math.random().toString(36).slice(2, 7);
  return {
    eventId: `evt-${Date.now()}-${rand}`,
    type,
    title: clampText(title, 120),
    description: clampText(description, 400),
    actorRole,
    timestampIso: new Date().toISOString(),
  };
}

function appendTimeline(
  existing: BookingTimelineEvent[] | undefined,
  next: BookingTimelineEvent
): BookingTimelineEvent[] {
  const list = Array.isArray(existing) ? existing : [];
  const combined = [...list, next];
  return combined.slice(-50);
}

function generateBookingDocId(): string {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `bkg-${Date.now()}-${randomSuffix}`;
}

export function isProposalExpired(proposal: BookingProposalRecord | null): boolean {
  if (!proposal) return false;
  return Date.now() >= proposal.expiresAtMs;
}

export function isTripCompleted(booking: BookingRecord): boolean {
  if (booking.status !== 'confirmed') return false;
  const endDate = booking.returnDate || booking.travelDate;
  if (!endDate) return false;
  const today = new Date().toISOString().split('T')[0];
  return endDate < today;
}

export interface CreateBookingRequestInput {
  userId: string;
  pkg: TravelPackageRecord;
  enquiryId?: string | null;
  departureCity: string;
  travelDate: string;
  returnDate: string;
  duration: string;
  adultsCount: number;
  childrenCount: number;
  transportPreference: PackageTransportOption;
  accommodationPreference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  additionalTravellers: BookingTravellerDetail[];
  emergencyContact: BookingEmergencyContact;
  specialRequirements: string;
  dietaryPreferences: string;
  accessibilityRequirements: string;
  initialEstimate: BookingInitialEstimate;
}

export interface CreateBookingResult {
  booking: BookingRecord;
  customerEmailResult: BookingEmailTriggerResult;
  adminEmailResult: BookingEmailTriggerResult;
}

export async function createBookingRequest(
  input: CreateBookingRequestInput
): Promise<CreateBookingResult> {
  if (!isValidDocumentId(input.userId)) {
    throw new Error('A verified signed-in account is required to submit a booking.');
  }
  if (!input.pkg.isPublished || !input.pkg.availability?.isAvailable) {
    throw new Error('This package is currently unavailable for new booking requests.');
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
      `This package supports up to ${input.pkg.availability.maxTravellers} travellers per booking.`
    );
  }
  if (!input.pkg.transport.availableOptions.includes(input.transportPreference)) {
    throw new Error('Selected transport option is not configured for this package.');
  }
  if (
    input.pkg.availability.availableFrom &&
    input.travelDate < input.pkg.availability.availableFrom
  ) {
    throw new Error(
      `Travel date must be on or after ${input.pkg.availability.availableFrom}.`
    );
  }
  if (
    input.pkg.availability.availableUntil &&
    input.travelDate > input.pkg.availability.availableUntil
  ) {
    throw new Error(
      `Travel date must be on or before ${input.pkg.availability.availableUntil}.`
    );
  }
  if (
    input.pkg.availability.availableDates.length > 0 &&
    !input.pkg.availability.availableDates.includes(input.travelDate)
  ) {
    throw new Error('Please choose one of the configured departure dates for this package.');
  }

  const cleanTravellers: BookingTravellerDetail[] = (input.additionalTravellers || [])
    .map((t) => ({
      fullName: clampText(t.fullName || '', 120),
      age:
        t.age !== null && Number.isFinite(Number(t.age)) && Number(t.age) >= 0
          ? Math.min(120, Math.trunc(Number(t.age)))
          : null,
      notes: clampText(t.notes || '', 300),
    }))
    .filter((t) => Boolean(t.fullName))
    .slice(0, 25);

  const cleanEnquiryId =
    input.enquiryId && isValidDocumentId(input.enquiryId) ? input.enquiryId : null;

  const bookingId = generateBookingDocId();
  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const counterRef = doc(db, FIRESTORE_COLLECTIONS.BOOKING_COUNTERS, 'sequence');
  const currentYear = new Date().getFullYear();

  try {
    await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const nextNumber = counterSnap.exists()
        ? (Number(counterSnap.data()?.lastNumber) || 0) + 1
        : 1;

      const bookingReference = `YN-BKG-${currentYear}-${String(nextNumber).padStart(5, '0')}`;

      if (!counterSnap.exists()) {
        tx.set(counterRef, {
          year: currentYear,
          lastNumber: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(counterRef, {
          year: currentYear,
          lastNumber: nextNumber,
          updatedAt: serverTimestamp(),
        });
      }

      const initialTimeline: BookingTimelineEvent[] = [
        makeTimelineEvent(
          'booking_submitted',
          'Booking Request Submitted',
          `${input.customerName.trim()} submitted a booking request for ${input.pkg.packageName} (${travellersCount} ${
            travellersCount === 1 ? 'traveller' : 'travellers'
          }).`,
          'customer'
        ),
      ];

      tx.set(bookingRef, {
        bookingId,
        bookingReference,
        userId: input.userId,
        customerName: clampText(input.customerName, 120),
        customerEmail: clampText(input.customerEmail, 254),
        customerPhone: clampText(input.customerPhone, 30),
        additionalTravellers: cleanTravellers,
        emergencyContact: {
          name: clampText(input.emergencyContact?.name || '', 120),
          phone: clampText(input.emergencyContact?.phone || '', 30),
          relation: clampText(input.emergencyContact?.relation || '', 60),
        },
        packageId: input.pkg.packageId,
        packageName: clampText(input.pkg.packageName, 140),
        packageSlug: clampText(input.pkg.slug, 140),
        packageTier: input.pkg.tier,
        destinationId: input.pkg.destinationId,
        destinationName: clampText(input.pkg.destinationName, 140),
        stateName: clampText(input.pkg.stateName, 120),
        departureCity: clampText(input.departureCity, 120),
        travelDate: clampText(input.travelDate, 30),
        returnDate: clampText(input.returnDate || '', 30),
        duration: clampText(input.duration, 80),
        adultsCount,
        childrenCount,
        travellersCount,
        transportPreference: input.transportPreference,
        accommodationPreference: clampText(input.accommodationPreference || '', 500),
        specialRequirements: clampText(input.specialRequirements || '', 2000),
        dietaryPreferences: clampText(input.dietaryPreferences || '', 500),
        accessibilityRequirements: clampText(input.accessibilityRequirements || '', 500),
        enquiryId: cleanEnquiryId,
        initialEstimate: {
          hasPrice: Boolean(input.initialEstimate.hasPrice),
          amount:
            input.initialEstimate.amount !== null &&
            Number.isFinite(input.initialEstimate.amount)
              ? Math.round(input.initialEstimate.amount)
              : null,
          priceIncludesTaxes: Boolean(input.initialEstimate.priceIncludesTaxes),
          summaryText: clampText(input.initialEstimate.summaryText || 'Price on request', 300),
        },
        finalQuotedAmount: null,
        customerApprovedAmount: null,
        currency: 'INR',
        proposalVersion: 0,
        activeProposal: null,
        proposalHistory: [],
        status: 'pending' as BookingStatus,
        customerApprovalStatus: 'not_applicable' as CustomerApprovalStatus,
        customerChangeOrDeclineReason: '',
        cancellationRequest: null,
        rejectionReason: '',
        itineraryId: null,
        adminNotes: '',
        timeline: initialTimeline,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        confirmedAt: null,
        cancelledAt: null,
      });
    });

    const createdSnap = await getDoc(bookingRef);
    const created = createdSnap.data() as BookingRecord;

    const [customerEmailResult, adminEmailResult] = await Promise.all([
      triggerBookingEmailEvent({
        bookingId: created.bookingId,
        bookingReference: created.bookingReference,
        bookingUserId: created.userId,
        customerEmail: created.customerEmail,
        eventType: 'booking_submitted',
        idempotencyKey: `bkg_${created.bookingId}_submitted_cust`,
        statusLabel: BOOKING_STATUS_LABELS.pending,
        summaryText: `Departure from ${created.departureCity} on ${created.travelDate} (${created.duration}) for ${created.travellersCount} travellers. Initial baseline: ${created.initialEstimate.summaryText}.`,
        nextSteps:
          'Our travel coordinators will review availability and send you a formal price and arrangement proposal for approval.',
      }),
      triggerBookingEmailEvent({
        bookingId: created.bookingId,
        bookingReference: created.bookingReference,
        bookingUserId: created.userId,
        customerEmail: created.customerEmail,
        eventType: 'booking_received_admin',
        idempotencyKey: `bkg_${created.bookingId}_submitted_admin`,
        statusLabel: BOOKING_STATUS_LABELS.pending,
        summaryText: `Traveller: ${created.customerName} (${created.customerPhone}). Departure: ${created.departureCity} on ${created.travelDate}. Travellers: ${created.travellersCount}.`,
        nextSteps:
          'Open the Admin Booking Console to review supplier availability and prepare a versioned proposal.',
      }),
    ]);

    return { booking: created, customerEmailResult, adminEmailResult };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function listMyBookings(userId: string): Promise<BookingRecord[]> {
  if (!isValidDocumentId(userId)) return [];
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.BOOKINGS),
      where('userId', '==', userId),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BookingRecord)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.BOOKINGS
    );
  }
}

export async function getBookingById(bookingId: string): Promise<BookingRecord | null> {
  if (!isValidDocumentId(bookingId)) return null;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId));
    return snap.exists() ? (snap.data() as BookingRecord) : null;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function listAllBookingsForAdmin(): Promise<BookingRecord[]> {
  try {
    const q = query(collection(db, FIRESTORE_COLLECTIONS.BOOKINGS), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BookingRecord)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.BOOKINGS
    );
  }
}

export async function syncExpiredProposalIfNeeded(bookingId: string): Promise<BookingRecord | null> {
  if (!isValidDocumentId(bookingId)) return null;
  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) return;
      const b = snap.data() as BookingRecord;
      if (
        (b.status === 'proposal_sent' || b.status === 'awaiting_customer_approval') &&
        b.activeProposal &&
        b.activeProposal.expiresAtMs <= Date.now()
      ) {
        const updatedProposal: BookingProposalRecord = {
          ...b.activeProposal,
          customerDecision: 'expired',
        };
        const updatedHistory = (b.proposalHistory || []).map((p) =>
          p.version === updatedProposal.version ? updatedProposal : p
        );
        tx.update(bookingRef, {
          status: 'expired' as BookingStatus,
          customerApprovalStatus: 'expired' as CustomerApprovalStatus,
          activeProposal: updatedProposal,
          proposalHistory: updatedHistory,
          timeline: appendTimeline(
            b.timeline,
            makeTimelineEvent(
              'proposal_expired',
              `Proposal v${updatedProposal.version} Expired`,
              `The quote proposal expired on ${updatedProposal.expiresAt} without customer approval.`,
              'system'
            )
          ),
          updatedAt: serverTimestamp(),
        });
      }
    });
    const updatedSnap = await getDoc(bookingRef);
    return updatedSnap.exists() ? (updatedSnap.data() as BookingRecord) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Customer Proposal & Cancellation Actions (Transaction-Safe)
// ---------------------------------------------------------------------------

export async function acceptBookingProposal(
  bookingId: string,
  userId: string,
  expectedVersion: number
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  if (!isValidDocumentId(bookingId) || !isValidDocumentId(userId)) {
    throw new Error('Invalid booking or user identifier.');
  }
  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const decidedAtIso = new Date().toISOString();

  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) {
        throw new Error('Booking record was not found.');
      }
      const b = snap.data() as BookingRecord;
      if (b.userId !== userId) {
        throw new Error('You are not authorised to respond to this booking.');
      }
      if (b.status !== 'proposal_sent' && b.status !== 'awaiting_customer_approval') {
        throw new Error('This booking is not currently awaiting proposal approval.');
      }
      if (b.customerApprovalStatus !== 'pending') {
        throw new Error('A decision has already been recorded for this proposal version.');
      }
      if (!b.activeProposal || b.activeProposal.version !== expectedVersion || b.proposalVersion !== expectedVersion) {
        throw new Error('Proposal version mismatch. Refreshing to show the latest proposal.');
      }
      if (b.activeProposal.expiresAtMs <= Date.now()) {
        throw new Error('This proposal has passed its validity date and can no longer be accepted.');
      }

      const approvedProposal: BookingProposalRecord = {
        ...b.activeProposal,
        customerDecision: 'approved',
        customerDecisionNote: 'Accepted by customer',
        decidedAtIso,
        decidedByUid: userId,
      };
      const updatedHistory = (b.proposalHistory || []).map((p) =>
        p.version === expectedVersion ? approvedProposal : p
      );

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          'proposal_approved',
          `Customer Accepted Proposal v${expectedVersion}`,
          `Accepted final quoted amount of ${formatInr(approvedProposal.totalAmount)}. Awaiting final coordinator confirmation.`,
          'customer'
        )
      );

      tx.update(bookingRef, {
        customerApprovalStatus: 'approved' as CustomerApprovalStatus,
        customerApprovedAmount: approvedProposal.totalAmount,
        activeProposal: approvedProposal,
        proposalHistory: updatedHistory,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        ...b,
        customerApprovalStatus: 'approved' as CustomerApprovalStatus,
        customerApprovedAmount: approvedProposal.totalAmount,
        activeProposal: approvedProposal,
        proposalHistory: updatedHistory,
        timeline: nextTimeline,
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'proposal_accepted',
      idempotencyKey: `bkg_${bookingId}_v${expectedVersion}_accepted`,
      statusLabel: 'Proposal Accepted (Awaiting Final Confirmation)',
      summaryText: `${updatedBooking.customerName} accepted Proposal v${expectedVersion} for ${formatInr(
        updatedBooking.customerApprovedAmount || 0
      )}.`,
      nextSteps:
        'Verify supplier bookings and click Confirm Booking in the Admin Booking Console.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function requestProposalChanges(
  bookingId: string,
  userId: string,
  expectedVersion: number,
  reason: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const cleanReason = clampText(reason, 2000);
  if (cleanReason.length < 3) {
    throw new Error('Please describe the requested changes.');
  }

  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const decidedAtIso = new Date().toISOString();

  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;
      if (b.userId !== userId) throw new Error('Unauthorised booking update.');
      if (b.status !== 'proposal_sent' && b.status !== 'awaiting_customer_approval') {
        throw new Error('Changes can only be requested while a proposal is awaiting approval.');
      }
      if (!b.activeProposal || b.activeProposal.version !== expectedVersion) {
        throw new Error('Proposal version mismatch. Please reload.');
      }
      if (b.activeProposal.expiresAtMs <= Date.now()) {
        throw new Error('This proposal has expired. Ask the coordinator for an updated quote.');
      }

      const updatedProposal: BookingProposalRecord = {
        ...b.activeProposal,
        customerDecision: 'changes_requested',
        customerDecisionNote: cleanReason,
        decidedAtIso,
        decidedByUid: userId,
      };
      const updatedHistory = (b.proposalHistory || []).map((p) =>
        p.version === expectedVersion ? updatedProposal : p
      );
      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          'changes_requested',
          `Changes Requested on Proposal v${expectedVersion}`,
          cleanReason,
          'customer'
        )
      );

      tx.update(bookingRef, {
        status: 'changes_requested' as BookingStatus,
        customerApprovalStatus: 'changes_requested' as CustomerApprovalStatus,
        customerChangeOrDeclineReason: cleanReason,
        activeProposal: updatedProposal,
        proposalHistory: updatedHistory,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        ...b,
        status: 'changes_requested' as BookingStatus,
        customerApprovalStatus: 'changes_requested' as CustomerApprovalStatus,
        customerChangeOrDeclineReason: cleanReason,
        activeProposal: updatedProposal,
        proposalHistory: updatedHistory,
        timeline: nextTimeline,
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'changes_requested',
      idempotencyKey: `bkg_${bookingId}_v${expectedVersion}_changes_${Date.now()}`,
      statusLabel: BOOKING_STATUS_LABELS.changes_requested,
      summaryText: `${updatedBooking.customerName} requested modifications to Proposal v${expectedVersion}: "${cleanReason}"`,
      nextSteps: 'Review the modification request and issue a revised proposal version.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function declineBookingProposal(
  bookingId: string,
  userId: string,
  expectedVersion: number,
  reason: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const cleanReason = clampText(reason, 2000);
  if (cleanReason.length < 3) {
    throw new Error('Please share a reason for declining this proposal.');
  }

  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const decidedAtIso = new Date().toISOString();

  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;
      if (b.userId !== userId) throw new Error('Unauthorised booking update.');
      if (b.status !== 'proposal_sent' && b.status !== 'awaiting_customer_approval') {
        throw new Error('This proposal cannot be declined in its current state.');
      }
      if (!b.activeProposal || b.activeProposal.version !== expectedVersion) {
        throw new Error('Proposal version mismatch. Please reload.');
      }

      const updatedProposal: BookingProposalRecord = {
        ...b.activeProposal,
        customerDecision: 'declined',
        customerDecisionNote: cleanReason,
        decidedAtIso,
        decidedByUid: userId,
      };
      const updatedHistory = (b.proposalHistory || []).map((p) =>
        p.version === expectedVersion ? updatedProposal : p
      );
      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          'proposal_declined',
          `Proposal v${expectedVersion} Declined`,
          `Customer declined proposal (${cleanReason}). Returned to coordinator review.`,
          'customer'
        )
      );

      tx.update(bookingRef, {
        status: 'under_review' as BookingStatus,
        customerApprovalStatus: 'declined' as CustomerApprovalStatus,
        customerChangeOrDeclineReason: cleanReason,
        activeProposal: updatedProposal,
        proposalHistory: updatedHistory,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        ...b,
        status: 'under_review' as BookingStatus,
        customerApprovalStatus: 'declined' as CustomerApprovalStatus,
        customerChangeOrDeclineReason: cleanReason,
        activeProposal: updatedProposal,
        proposalHistory: updatedHistory,
        timeline: nextTimeline,
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'proposal_declined',
      idempotencyKey: `bkg_${bookingId}_v${expectedVersion}_declined`,
      statusLabel: 'Proposal Declined · Under Coordinator Review',
      summaryText: `${updatedBooking.customerName} declined Proposal v${expectedVersion}: "${cleanReason}"`,
      nextSteps:
        'Follow up with the customer or revise the package proposal. The booking was not cancelled automatically.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function submitCancellationRequest(
  bookingId: string,
  userId: string,
  reason: string,
  additionalComments: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const cleanReason = clampText(reason, 300);
  const cleanComments = clampText(additionalComments || '', 2000);
  if (cleanReason.length < 3) {
    throw new Error('Please provide a reason for your cancellation request.');
  }

  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const requestedAtIso = new Date().toISOString();

  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;
      if (b.userId !== userId) throw new Error('Unauthorised booking update.');
      if (
        ['cancellation_requested', 'cancelled', 'rejected', 'expired'].includes(b.status)
      ) {
        throw new Error('A cancellation request cannot be submitted in the current booking state.');
      }

      const cancellationRequest: BookingCancellationRequest = {
        reason: cleanReason,
        additionalComments: cleanComments,
        requestedAtIso,
        requestedByUid: userId,
        adminDecision: 'pending',
        adminResponse: '',
        cancellationFeeInr: null,
        cancellationTerms: '',
        processedAtIso: null,
        processedByUid: null,
      };

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          'cancellation_requested',
          'Cancellation Requested',
          `Reason: ${cleanReason}`,
          'customer'
        )
      );

      tx.update(bookingRef, {
        status: 'cancellation_requested' as BookingStatus,
        cancellationRequest,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        ...b,
        status: 'cancellation_requested' as BookingStatus,
        cancellationRequest,
        timeline: nextTimeline,
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'cancellation_requested',
      idempotencyKey: `bkg_${bookingId}_cancel_req_${Date.now()}`,
      statusLabel: BOOKING_STATUS_LABELS.cancellation_requested,
      summaryText: `${updatedBooking.customerName} requested booking cancellation. Reason: ${cleanReason}.`,
      nextSteps:
        'Review cancellation terms, enter any applicable verified cancellation charges, and approve or reject the request.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

// ---------------------------------------------------------------------------
// Admin Booking Operations & Private Notes
// ---------------------------------------------------------------------------

export async function getAdminBookingNotes(
  bookingId: string
): Promise<BookingAdminNotesRecord | null> {
  if (!isValidDocumentId(bookingId)) return null;
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.BOOKING_ADMIN_NOTES, bookingId)
    );
    return snap.exists() ? (snap.data() as BookingAdminNotesRecord) : null;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.BOOKING_ADMIN_NOTES}/${bookingId}`
    );
  }
}

export async function saveAdminBookingNotes(
  bookingId: string,
  adminUid: string,
  notes: string
): Promise<BookingAdminNotesRecord> {
  if (!isValidDocumentId(bookingId) || !isValidDocumentId(adminUid)) {
    throw new Error('Invalid booking or administrator ID.');
  }
  const ref = doc(db, FIRESTORE_COLLECTIONS.BOOKING_ADMIN_NOTES, bookingId);
  const payload = {
    bookingId,
    notes: clampText(notes || '', 5000),
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
    const updated = await getDoc(ref);
    return updated.data() as BookingAdminNotesRecord;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.BOOKING_ADMIN_NOTES}/${bookingId}`
    );
  }
}

export async function markBookingUnderReviewForAdmin(
  bookingId: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;
      if (b.status === 'confirmed' || b.status === 'cancelled' || b.status === 'rejected') {
        throw new Error('Terminal bookings cannot be moved back to Under Review.');
      }

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          'under_review',
          'Admin Review Started',
          'YatraNest coordinators are verifying accommodation, transport, and date availability.',
          'admin'
        )
      );

      tx.update(bookingRef, {
        status: 'under_review' as BookingStatus,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return { ...b, status: 'under_review' as BookingStatus, timeline: nextTimeline };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'under_review',
      idempotencyKey: `bkg_${bookingId}_under_review`,
      statusLabel: BOOKING_STATUS_LABELS.under_review,
      summaryText:
        'A YatraNest coordinator has started reviewing availability, accommodation, and transport arrangements for your trip.',
      nextSteps:
        'No action is needed from you yet. We will email you as soon as your personalised quote proposal is ready.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export interface SendBookingProposalInput {
  breakdown: BookingProposalBreakdown;
  inclusions: string[];
  exclusions: string[];
  importantTerms: string;
  expiresAt: string; // YYYY-MM-DD
  messageToCustomer: string;
}

export function calculateProposalTotal(b: BookingProposalBreakdown): number {
  const gross =
    Number(b.accommodationCost || 0) +
    Number(b.transportationCost || 0) +
    Number(b.mealCost || 0) +
    Number(b.sightseeingCost || 0) +
    Number(b.activityCost || 0) +
    Number(b.additionalCharges || 0) +
    Number(b.taxes || 0);
  const net = gross - Number(b.discount || 0);
  return Math.max(0, Math.round(net));
}

export async function sendBookingProposalForAdmin(
  bookingId: string,
  adminUid: string,
  input: SendBookingProposalInput
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  if (!isValidDocumentId(bookingId) || !isValidDocumentId(adminUid)) {
    throw new Error('Invalid booking or administrator ID.');
  }
  if (!input.expiresAt || input.expiresAt < new Date().toISOString().split('T')[0]) {
    throw new Error('Proposal expiry date must be today or a future date.');
  }

  const cleanBreakdown: BookingProposalBreakdown = {
    accommodationCost: Math.max(0, Math.round(Number(input.breakdown.accommodationCost) || 0)),
    transportationCost: Math.max(0, Math.round(Number(input.breakdown.transportationCost) || 0)),
    mealCost: Math.max(0, Math.round(Number(input.breakdown.mealCost) || 0)),
    sightseeingCost: Math.max(0, Math.round(Number(input.breakdown.sightseeingCost) || 0)),
    activityCost: Math.max(0, Math.round(Number(input.breakdown.activityCost) || 0)),
    additionalCharges: Math.max(0, Math.round(Number(input.breakdown.additionalCharges) || 0)),
    taxes: Math.max(0, Math.round(Number(input.breakdown.taxes) || 0)),
    discount: Math.max(0, Math.round(Number(input.breakdown.discount) || 0)),
  };

  const totalAmount = calculateProposalTotal(cleanBreakdown);
  if (totalAmount <= 0) {
    throw new Error('Final quoted total must be greater than ₹0.');
  }

  const expiresAtMs = new Date(`${input.expiresAt}T23:59:59.999Z`).getTime();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    throw new Error('Proposal expiry timestamp is invalid.');
  }

  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const sentAtIso = new Date().toISOString();

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;

      if (b.status === 'confirmed' || b.status === 'cancelled' || b.status === 'rejected') {
        throw new Error('Cannot issue a proposal for a confirmed, cancelled, or rejected booking.');
      }

      const nextVersion = (Number(b.proposalVersion) || 0) + 1;
      const isRevision = nextVersion > 1;

      const newProposal: BookingProposalRecord = {
        version: nextVersion,
        breakdown: cleanBreakdown,
        totalAmount,
        currency: 'INR',
        inclusions: sanitizeStringList(input.inclusions || [], 25, 240),
        exclusions: sanitizeStringList(input.exclusions || [], 25, 240),
        importantTerms: clampText(input.importantTerms || '', 3000),
        expiresAt: clampText(input.expiresAt, 30),
        expiresAtMs,
        messageToCustomer: clampText(input.messageToCustomer || '', 2000),
        sentAtIso,
        sentByUid: adminUid,
        customerDecision: 'pending',
        customerDecisionNote: '',
        decidedAtIso: null,
        decidedByUid: null,
      };

      const preservedHistory = (b.proposalHistory || []).map((prev) =>
        prev.customerDecision === 'pending'
          ? { ...prev, customerDecision: 'superseded' as const }
          : prev
      );
      const nextHistory = [...preservedHistory, newProposal].slice(-20);

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          isRevision ? 'proposal_revised' : 'proposal_sent',
          isRevision ? `Revised Proposal v${nextVersion} Sent` : `Proposal v${nextVersion} Sent`,
          `Quoted total ${formatInr(totalAmount)} (valid until ${input.expiresAt}). Sent to customer for approval.`,
          'admin'
        )
      );

      tx.update(bookingRef, {
        proposalVersion: nextVersion,
        finalQuotedAmount: totalAmount,
        customerApprovedAmount: null,
        activeProposal: newProposal,
        proposalHistory: nextHistory,
        status: 'awaiting_customer_approval' as BookingStatus,
        customerApprovalStatus: 'pending' as CustomerApprovalStatus,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        isRevision,
        booking: {
          ...b,
          proposalVersion: nextVersion,
          finalQuotedAmount: totalAmount,
          customerApprovedAmount: null,
          activeProposal: newProposal,
          proposalHistory: nextHistory,
          status: 'awaiting_customer_approval' as BookingStatus,
          customerApprovalStatus: 'pending' as CustomerApprovalStatus,
          timeline: nextTimeline,
        },
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: result.booking.bookingId,
      bookingReference: result.booking.bookingReference,
      bookingUserId: result.booking.userId,
      customerEmail: result.booking.customerEmail,
      eventType: result.isRevision ? 'proposal_revised' : 'proposal_sent',
      idempotencyKey: `bkg_${bookingId}_proposal_v${result.booking.proposalVersion}`,
      statusLabel: BOOKING_STATUS_LABELS.awaiting_customer_approval,
      summaryText: `Proposal v${result.booking.proposalVersion} total quote: ${formatInr(
        totalAmount
      )} (valid until ${input.expiresAt}). ${
        input.messageToCustomer ? input.messageToCustomer : ''
      }`,
      nextSteps:
        'Open your booking details to review the itemised quote, inclusions, and terms, then Accept Proposal, Request Changes, or Decline.',
    });

    return { booking: result.booking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function confirmBookingForAdmin(
  bookingId: string,
  confirmationNote?: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;

      if (b.customerApprovalStatus !== 'approved' || b.customerApprovedAmount === null) {
        throw new Error(
          'A booking can only be confirmed after the customer accepts an active proposal version.'
        );
      }
      if (b.status === 'confirmed') {
        throw new Error('This booking is already confirmed.');
      }

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          'booking_confirmed',
          'Booking Confirmed',
          confirmationNote?.trim()
            ? clampText(confirmationNote.trim(), 350)
            : `Final availability verified and booking confirmed at ${formatInr(
                b.customerApprovedAmount
              )}.`,
          'admin'
        )
      );

      tx.update(bookingRef, {
        status: 'confirmed' as BookingStatus,
        confirmedAt: serverTimestamp(),
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return { ...b, status: 'confirmed' as BookingStatus, timeline: nextTimeline };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'booking_confirmed',
      idempotencyKey: `bkg_${bookingId}_confirmed`,
      statusLabel: BOOKING_STATUS_LABELS.confirmed,
      summaryText: `Your booking for ${updatedBooking.packageName} (${updatedBooking.travelDate}) has been confirmed at ${formatInr(
        updatedBooking.customerApprovedAmount || updatedBooking.finalQuotedAmount || 0
      )}.`,
      nextSteps:
        'Visit My Trips to view your confirmed trip summary and itinerary updates.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function rejectBookingForAdmin(
  bookingId: string,
  reason: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const cleanReason = clampText(reason, 2000);
  if (cleanReason.length < 3) {
    throw new Error('Please provide a clear reason before rejecting a booking.');
  }

  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;
      if (b.status === 'confirmed' || b.status === 'cancelled') {
        throw new Error('Confirmed or cancelled bookings cannot be rejected.');
      }

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent('booking_rejected', 'Booking Request Rejected', cleanReason, 'admin')
      );

      tx.update(bookingRef, {
        status: 'rejected' as BookingStatus,
        rejectionReason: cleanReason,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        ...b,
        status: 'rejected' as BookingStatus,
        rejectionReason: cleanReason,
        timeline: nextTimeline,
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: 'booking_rejected',
      idempotencyKey: `bkg_${bookingId}_rejected`,
      statusLabel: BOOKING_STATUS_LABELS.rejected,
      summaryText: `Unfortunately we cannot fulfil your booking request (${updatedBooking.bookingReference}). Reason: ${cleanReason}`,
      nextSteps: 'Explore alternative packages or dates on YatraNest anytime.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function processCancellationForAdmin(
  bookingId: string,
  adminUid: string,
  decision: 'approved' | 'rejected',
  adminResponse: string,
  cancellationFeeInr: number | null,
  cancellationTerms: string
): Promise<{ booking: BookingRecord; emailResult: BookingEmailTriggerResult }> {
  const cleanResponse = clampText(adminResponse, 2000);
  if (cleanResponse.length < 3) {
    throw new Error('Please enter a customer-visible response for this cancellation request.');
  }

  const cleanFee =
    cancellationFeeInr !== null && Number.isFinite(cancellationFeeInr) && cancellationFeeInr >= 0
      ? Math.round(cancellationFeeInr)
      : null;

  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
  const processedAtIso = new Date().toISOString();

  try {
    const updatedBooking = await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const b = snap.data() as BookingRecord;
      if (b.status !== 'cancellation_requested' || !b.cancellationRequest) {
        throw new Error('There is no pending cancellation request on this booking.');
      }

      const nextCancelReq: BookingCancellationRequest = {
        ...b.cancellationRequest,
        adminDecision: decision,
        adminResponse: cleanResponse,
        cancellationFeeInr: cleanFee,
        cancellationTerms: clampText(cancellationTerms || '', 2000),
        processedAtIso,
        processedByUid: adminUid,
      };

      const restoredStatus: BookingStatus = b.confirmedAt
        ? 'confirmed'
        : b.activeProposal
          ? 'awaiting_customer_approval'
          : 'under_review';

      const nextStatus: BookingStatus =
        decision === 'approved' ? 'cancelled' : restoredStatus;

      const nextTimeline = appendTimeline(
        b.timeline,
        makeTimelineEvent(
          decision === 'approved' ? 'cancellation_approved' : 'cancellation_rejected',
          decision === 'approved' ? 'Cancellation Approved' : 'Cancellation Request Declined',
          cleanResponse +
            (cleanFee !== null ? ` (Verified cancellation charge: ${formatInr(cleanFee)})` : ''),
          'admin'
        )
      );

      tx.update(bookingRef, {
        status: nextStatus,
        cancellationRequest: nextCancelReq,
        cancelledAt: decision === 'approved' ? serverTimestamp() : b.cancelledAt || null,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });

      return {
        ...b,
        status: nextStatus,
        cancellationRequest: nextCancelReq,
        timeline: nextTimeline,
      };
    });

    const emailResult = await triggerBookingEmailEvent({
      bookingId: updatedBooking.bookingId,
      bookingReference: updatedBooking.bookingReference,
      bookingUserId: updatedBooking.userId,
      customerEmail: updatedBooking.customerEmail,
      eventType: decision === 'approved' ? 'cancellation_approved' : 'cancellation_rejected',
      idempotencyKey: `bkg_${bookingId}_cancel_${decision}_${Date.now()}`,
      statusLabel: BOOKING_STATUS_LABELS[updatedBooking.status],
      summaryText:
        `${cleanResponse}` +
        (cleanFee !== null ? ` Configured cancellation charge: ${formatInr(cleanFee)}.` : ''),
      nextSteps:
        decision === 'approved'
          ? 'View your cancelled booking summary in My Trips.'
          : 'Your booking remains active. View details and terms in My Trips.',
    });

    return { booking: updatedBooking, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.BOOKINGS}/${bookingId}`
    );
  }
}

export async function listBookingEmailLogs(
  bookingId: string
): Promise<BookingEmailLogRecord[]> {
  if (!isValidDocumentId(bookingId)) return [];
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.BOOKING_EMAIL_LOGS),
      where('bookingId', '==', bookingId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BookingEmailLogRecord)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      FIRESTORE_COLLECTIONS.BOOKING_EMAIL_LOGS
    );
  }
}
