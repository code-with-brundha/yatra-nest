import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  FIRESTORE_COLLECTIONS,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  SupportTicketCategory,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../types/travel';

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export const YATRANEST_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Bookings & Quotes',
    question: 'Why does YatraNest review my booking request before confirmation?',
    answer:
      'Every Standard, Premium, or Luxury itinerary is verified with local stays and vehicle partners first so you receive an exact itemised proposal with real availability before paying or locking dates.',
  },
  {
    id: 'faq-2',
    category: 'Payments & Offers',
    question: 'When can I pay online via Razorpay and apply a coupon code?',
    answer:
      'Once you review and accept an administrator price proposal inside My Trips, the Pay Online via Razorpay option unlocks along with coupon code verification for active seasonal offers.',
  },
  {
    id: 'faq-3',
    category: 'Cancellations & Refunds',
    question: 'How do trip cancellations and Razorpay refunds work?',
    answer:
      'You can submit a cancellation request directly from My Trips. After an administrator reviews partner terms and approves the request, any verified Razorpay payment refund can be processed straight back to your original payment method.',
  },
  {
    id: 'faq-4',
    category: 'Packages & Transport',
    question: 'What is the difference between Standard, Premium, and Luxury packages?',
    answer:
      'Standard packages focus on comfortable budget-friendly stays and shared or private transfers; Premium adds boutique resorts and curated guided experiences; Luxury offers flagship properties, private chauffeur transport, and bespoke concierge care.',
  },
  {
    id: 'faq-5',
    category: 'Reviews & Safety',
    question: 'Who can post destination and package reviews on YatraNest?',
    answer:
      'Only travellers with a confirmed YatraNest booking can submit verified reviews, and every submission is checked by moderators before publishing.',
  },
];

export const supportService = {
  async sendGuestContactEmail(params: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }): Promise<{ delivered: boolean; message: string }> {
    const res = await fetch('/api/support/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      delivered?: boolean;
      message?: string;
    };
    if (!res.ok || !data.delivered) {
      throw new Error(data.message || 'Unable to deliver your message right now.');
    }
    return {
      delivered: true,
      message: data.message || 'Message received by YatraNest support.',
    };
  },

  async createTicket(params: {
    customerName: string;
    customerEmail: string;
    category: SupportTicketCategory;
    subject: string;
    message: string;
    bookingReference?: string;
  }): Promise<SupportTicketRecord> {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required.');

    const ticketId = doc(collection(db, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS)).id;
    const ticketNumber = `YN-SUP-${Date.now().toString().slice(-6)}`;

    const record: SupportTicketRecord = {
      ticketId,
      ticketNumber,
      userId: user.uid,
      customerName: params.customerName.trim().slice(0, 120) || 'Traveller',
      customerEmail: params.customerEmail.trim().slice(0, 254),
      category: params.category,
      subject: params.subject.trim().slice(0, 160),
      message: params.message.trim().slice(0, 3000),
      bookingReference: (params.bookingReference || '').trim().slice(0, 40),
      status: 'open',
      adminResponse: '',
      respondedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS, ticketId), record);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.SUPPORT_TICKETS}/${ticketId}`
      );
    }

    const token = await user.getIdToken().catch(() => '');
    if (token) {
      void fetch('/api/support/ticket-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ticketId, eventType: 'created' }),
      }).catch(() => undefined);
    }

    return record;
  },

  async listUserTickets(userId: string): Promise<SupportTicketRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(40)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as SupportTicketRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS);
    }
  },

  async listAllTicketsAdmin(): Promise<SupportTicketRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS),
        orderBy('createdAt', 'desc'),
        limit(120)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as SupportTicketRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS);
    }
  },

  async respondToTicket(params: {
    ticketId: string;
    status: SupportTicketStatus;
    adminResponse: string;
    respondedByUid: string;
  }): Promise<void> {
    try {
      await updateDoc(doc(db, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS, params.ticketId), {
        status: params.status,
        adminResponse: params.adminResponse.trim().slice(0, 3000),
        respondedByUid: params.respondedByUid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.SUPPORT_TICKETS}/${params.ticketId}`
      );
    }

    const token = await auth.currentUser?.getIdToken().catch(() => '');
    if (token) {
      void fetch('/api/support/ticket-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ticketId: params.ticketId, eventType: 'admin_reply' }),
      }).catch(() => undefined);
    }
  },

  async deleteTicket(ticketId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.SUPPORT_TICKETS, ticketId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.SUPPORT_TICKETS}/${ticketId}`
      );
    }
  },
};
