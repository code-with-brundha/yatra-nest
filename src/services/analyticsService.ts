import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db, FIRESTORE_COLLECTIONS, handleFirestoreError, OperationType } from './firebase';
import type { BookingRecord, PaymentRecord, ReviewRecord } from '../types/travel';

export interface MonthlyMetric {
  monthKey: string;
  label: string;
  bookingsCount: number;
  paidInr: number;
}

export interface DestinationMetric {
  destinationName: string;
  bookingsCount: number;
  confirmedCount: number;
  paidInr: number;
}

export interface CustomerInsightRow {
  userId: string;
  customerName: string;
  customerEmail: string;
  bookingsCount: number;
  confirmedCount: number;
  totalSpentInr: number;
}

export interface AdminAnalyticsSnapshot {
  totalBookings: number;
  confirmedBookings: number;
  pendingBookings: number;
  cancelledBookings: number;
  conversionRatePercent: number;
  grossPaidInr: number;
  refundedInr: number;
  netRevenueInr: number;
  averageOrderValueInr: number;
  approvedReviewsCount: number;
  monthlyMetrics: MonthlyMetric[];
  topDestinations: DestinationMetric[];
  customerInsights: CustomerInsightRow[];
  bookings: BookingRecord[];
  payments: PaymentRecord[];
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const analyticsService = {
  async loadAdminAnalytics(): Promise<AdminAnalyticsSnapshot> {
    try {
      const [bookingsSnap, paymentsSnap, reviewsSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.BOOKINGS),
            orderBy('createdAt', 'desc'),
            limit(250)
          )
        ),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.PAYMENTS),
            orderBy('createdAt', 'desc'),
            limit(250)
          )
        ),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.REVIEWS),
            orderBy('createdAt', 'desc'),
            limit(250)
          )
        ),
      ]);

      const bookings = bookingsSnap.docs.map((d) => d.data() as BookingRecord);
      const payments = paymentsSnap.docs.map((d) => d.data() as PaymentRecord);
      const reviews = reviewsSnap.docs.map((d) => d.data() as ReviewRecord);

      const confirmedBookings = bookings.filter((b) => b.status === 'confirmed').length;
      const cancelledBookings = bookings.filter(
        (b) => b.status === 'cancelled' || b.status === 'rejected'
      ).length;
      const pendingBookings = bookings.filter((b) =>
        ['pending', 'under_review', 'proposal_sent', 'awaiting_customer_approval', 'changes_requested'].includes(
          b.status
        )
      ).length;

      const paidPayments = payments.filter((p) => p.status !== 'failed');
      const grossPaidInr = paidPayments.reduce((sum, p) => sum + (Number(p.amountInr) || 0), 0);
      const refundedInr = payments.reduce(
        (sum, p) => sum + (Number(p.refundAmountInr) || 0),
        0
      );
      const netRevenueInr = Math.max(0, grossPaidInr - refundedInr);
      const averageOrderValueInr =
        paidPayments.length > 0 ? Math.round(grossPaidInr / paidPayments.length) : 0;

      const monthMap = new Map<string, MonthlyMetric>();
      const destMap = new Map<string, DestinationMetric>();
      const custMap = new Map<string, CustomerInsightRow>();

      const getMonthKey = (isoOrTs: unknown): string => {
        if (typeof isoOrTs === 'string' && isoOrTs.length >= 7) {
          return isoOrTs.slice(0, 7);
        }
        if (
          isoOrTs &&
          typeof isoOrTs === 'object' &&
          'toDate' in isoOrTs &&
          typeof (isoOrTs as { toDate: () => Date }).toDate === 'function'
        ) {
          return (isoOrTs as { toDate: () => Date }).toDate().toISOString().slice(0, 7);
        }
        return new Date().toISOString().slice(0, 7);
      };

      const ensureMonth = (key: string) => {
        if (!monthMap.has(key)) {
          const [y, m] = key.split('-');
          const labelDate = new Date(Number(y), Math.max(0, Number(m) - 1), 1);
          const label = Number.isNaN(labelDate.getTime())
            ? key
            : labelDate.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
          monthMap.set(key, { monthKey: key, label, bookingsCount: 0, paidInr: 0 });
        }
        return monthMap.get(key)!;
      };

      for (const b of bookings) {
        const m = ensureMonth(getMonthKey(b.createdAt));
        m.bookingsCount += 1;

        const dName = b.destinationName || 'Unspecified';
        if (!destMap.has(dName)) {
          destMap.set(dName, {
            destinationName: dName,
            bookingsCount: 0,
            confirmedCount: 0,
            paidInr: 0,
          });
        }
        const dEntry = destMap.get(dName)!;
        dEntry.bookingsCount += 1;
        if (b.status === 'confirmed') dEntry.confirmedCount += 1;

        if (!custMap.has(b.userId)) {
          custMap.set(b.userId, {
            userId: b.userId,
            customerName: b.customerName,
            customerEmail: b.customerEmail,
            bookingsCount: 0,
            confirmedCount: 0,
            totalSpentInr: 0,
          });
        }
        const cEntry = custMap.get(b.userId)!;
        cEntry.bookingsCount += 1;
        if (b.status === 'confirmed') cEntry.confirmedCount += 1;
      }

      for (const p of paidPayments) {
        const netTx = Math.max(0, (Number(p.amountInr) || 0) - (Number(p.refundAmountInr) || 0));
        const m = ensureMonth(getMonthKey(p.paidAtIso || p.createdAt));
        m.paidInr += netTx;

        const dName = p.destinationName || 'Unspecified';
        if (destMap.has(dName)) {
          destMap.get(dName)!.paidInr += netTx;
        }
        if (custMap.has(p.userId)) {
          custMap.get(p.userId)!.totalSpentInr += netTx;
        }
      }

      const monthlyMetrics = Array.from(monthMap.values())
        .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
        .slice(-6);

      const topDestinations = Array.from(destMap.values())
        .sort((a, b) => b.bookingsCount - a.bookingsCount || b.paidInr - a.paidInr)
        .slice(0, 6);

      const customerInsights = Array.from(custMap.values())
        .sort((a, b) => b.totalSpentInr - a.totalSpentInr || b.bookingsCount - a.bookingsCount)
        .slice(0, 15);

      return {
        totalBookings: bookings.length,
        confirmedBookings,
        pendingBookings,
        cancelledBookings,
        conversionRatePercent:
          bookings.length > 0 ? Math.round((confirmedBookings / bookings.length) * 100) : 0,
        grossPaidInr,
        refundedInr,
        netRevenueInr,
        averageOrderValueInr,
        approvedReviewsCount: reviews.filter((r) => r.status === 'approved').length,
        monthlyMetrics,
        topDestinations,
        customerInsights,
        bookings,
        payments,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.BOOKINGS);
    }
  },
};
