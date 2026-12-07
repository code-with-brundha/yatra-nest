import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  FIRESTORE_COLLECTIONS,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import {
  BookingItineraryRecord,
  BookingRecord,
  ItineraryDayItem,
} from '../types/travel';
import { clampText, isValidDocumentId, sanitizeStringList } from '../utils/slug';
import {
  BookingEmailTriggerResult,
  triggerBookingEmailEvent,
} from './emailService';

export async function getBookingItinerary(
  bookingId: string
): Promise<BookingItineraryRecord | null> {
  if (!isValidDocumentId(bookingId)) return null;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.ITINERARIES, bookingId));
    return snap.exists() ? (snap.data() as BookingItineraryRecord) : null;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.ITINERARIES}/${bookingId}`
    );
  }
}

export async function saveBookingItineraryForAdmin(params: {
  booking: BookingRecord;
  summary: string;
  days: ItineraryDayItem[];
}): Promise<{ itinerary: BookingItineraryRecord; emailResult: BookingEmailTriggerResult }> {
  const { booking } = params;
  if (!isValidDocumentId(booking.bookingId)) {
    throw new Error('Invalid booking identifier.');
  }

  const cleanDays: ItineraryDayItem[] = (params.days || [])
    .slice(0, 45)
    .map((day, index) => ({
      dayId: day.dayId || `day-${index + 1}-${Date.now()}`,
      dayNumber: index + 1,
      date: clampText(day.date || '', 30),
      title: clampText(day.title || `Day ${index + 1}`, 140),
      description: clampText(day.description || '', 2000),
      location: clampText(day.location || booking.destinationName, 140),
      activities: sanitizeStringList(day.activities || [], 20, 200),
      meals: clampText(day.meals || '', 300),
      transport: clampText(day.transport || '', 300),
      accommodation: clampText(day.accommodation || '', 300),
      notes: clampText(day.notes || '', 1000),
    }));

  const itineraryRef = doc(db, FIRESTORE_COLLECTIONS.ITINERARIES, booking.bookingId);
  const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, booking.bookingId);
  const cleanSummary = clampText(params.summary || '', 2000);

  try {
    await runTransaction(db, async (tx) => {
      const [itinSnap, bSnap] = await Promise.all([
        tx.get(itineraryRef),
        tx.get(bookingRef),
      ]);
      if (!bSnap.exists()) {
        throw new Error('Associated booking was not found.');
      }
      const bData = bSnap.data() as BookingRecord;

      if (!itinSnap.exists()) {
        tx.set(itineraryRef, {
          itineraryId: booking.bookingId,
          bookingId: booking.bookingId,
          bookingReference: booking.bookingReference,
          userId: booking.userId,
          packageName: clampText(booking.packageName, 140),
          destinationName: clampText(booking.destinationName, 140),
          summary: cleanSummary,
          days: cleanDays,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(itineraryRef, {
          summary: cleanSummary,
          days: cleanDays,
          updatedAt: serverTimestamp(),
        });
      }

      const rand = Math.random().toString(36).slice(2, 7);
      const nextTimeline = [
        ...(Array.isArray(bData.timeline) ? bData.timeline : []),
        {
          eventId: `evt-${Date.now()}-${rand}`,
          type: 'itinerary_updated',
          title: 'Trip Itinerary Updated',
          description: `${cleanDays.length} day${
            cleanDays.length === 1 ? '' : 's'
          } configured in your trip itinerary.`,
          actorRole: 'admin' as const,
          timestampIso: new Date().toISOString(),
        },
      ].slice(-50);

      tx.update(bookingRef, {
        itineraryId: booking.bookingId,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });
    });

    const savedSnap = await getDoc(itineraryRef);
    const savedItinerary = savedSnap.data() as BookingItineraryRecord;

    const emailResult = await triggerBookingEmailEvent({
      bookingId: booking.bookingId,
      bookingReference: booking.bookingReference,
      bookingUserId: booking.userId,
      customerEmail: booking.customerEmail,
      eventType: 'itinerary_updated',
      idempotencyKey: `bkg_${booking.bookingId}_itinerary_${Date.now()}`,
      statusLabel: 'Itinerary Updated',
      summaryText: `Your trip itinerary for ${booking.packageName} has been updated with ${cleanDays.length} scheduled day${
        cleanDays.length === 1 ? '' : 's'
      }.`,
      nextSteps:
        'Open your booking details in My Trips to review daily schedules, activities, stay details, and transfers.',
    });

    return { itinerary: savedItinerary, emailResult };
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) throw error;
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.ITINERARIES}/${booking.bookingId}`
    );
  }
}
