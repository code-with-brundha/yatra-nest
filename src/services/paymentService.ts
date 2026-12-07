import {
  collection,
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
import type { PaymentRecord } from '../types/travel';

export interface RazorpayOrderResponse {
  orderId: string;
  amountInr: number;
  baseAmountInr: number;
  discountInr: number;
  couponCode: string;
  currency: 'INR';
  keyId: string;
}

export interface RazorpayVerifyResponse {
  verified: boolean;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  amountInr: number;
  discountInr: number;
  couponCode: string;
  receiptNumber: string;
  paidAtIso: string;
  emailDelivered?: boolean;
  message?: string;
}

export const paymentService = {
  async getConfig(): Promise<{ configured: boolean }> {
    try {
      const res = await fetch('/api/payments/config');
      if (!res.ok) return { configured: false };
      return (await res.json()) as { configured: boolean };
    } catch {
      return { configured: false };
    }
  },

  async createOrder(bookingId: string, offerId?: string): Promise<RazorpayOrderResponse> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      throw new Error('Authentication required before initiating payment.');
    }
    const res = await fetch('/api/payments/razorpay/order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ bookingId, offerId: offerId || '' }),
    });
    const data = (await res.json().catch(() => ({}))) as RazorpayOrderResponse & { message?: string };
    if (!res.ok || !data.orderId) {
      throw new Error(data.message || 'Unable to create Razorpay payment order.');
    }
    return data;
  },

  async verifyAndRecordPayment(params: {
    bookingId: string;
    bookingReference: string;
    customerName: string;
    customerEmail: string;
    packageId: string;
    packageName: string;
    destinationName: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    discountInr: number;
    couponCode: string;
  }): Promise<PaymentRecord> {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required.');
    const token = await user.getIdToken();

    const verifyRes = await fetch('/api/payments/razorpay/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookingId: params.bookingId,
        razorpay_order_id: params.razorpay_order_id,
        razorpay_payment_id: params.razorpay_payment_id,
        razorpay_signature: params.razorpay_signature,
        discountInr: params.discountInr,
        couponCode: params.couponCode,
      }),
    });

    const verified = (await verifyRes.json().catch(() => ({}))) as RazorpayVerifyResponse;
    if (!verifyRes.ok || !verified.verified) {
      throw new Error(verified.message || 'Razorpay signature verification failed.');
    }

    const paymentId = `pay_${verified.razorpayPaymentId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60)}`;
    const record: PaymentRecord = {
      paymentId,
      bookingId: params.bookingId,
      bookingReference: params.bookingReference.slice(0, 32),
      userId: user.uid,
      customerName: params.customerName.slice(0, 120) || 'Traveller',
      customerEmail: params.customerEmail.slice(0, 254),
      packageId: params.packageId,
      packageName: params.packageName.slice(0, 140),
      destinationName: params.destinationName.slice(0, 140),
      gateway: 'razorpay',
      razorpayOrderId: verified.razorpayOrderId.slice(0, 80),
      razorpayPaymentId: verified.razorpayPaymentId.slice(0, 80),
      amountInr: verified.amountInr,
      discountInr: Math.max(0, verified.discountInr || 0),
      couponCode: (verified.couponCode || '').slice(0, 40),
      currency: 'INR',
      status: 'paid',
      receiptNumber: verified.receiptNumber.slice(0, 40),
      refundId: '',
      refundAmountInr: 0,
      refundReason: '',
      refundedAtIso: '',
      paidAtIso: verified.paidAtIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.PAYMENTS, paymentId), record);
      return record;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.PAYMENTS}/${paymentId}`
      );
    }
  },

  async listPaymentsByBooking(bookingId: string): Promise<PaymentRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.PAYMENTS),
        where('bookingId', '==', bookingId),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as PaymentRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.PAYMENTS);
    }
  },

  async listUserPayments(userId: string): Promise<PaymentRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.PAYMENTS),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as PaymentRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.PAYMENTS);
    }
  },

  async listAllPayments(): Promise<PaymentRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.PAYMENTS),
        orderBy('createdAt', 'desc'),
        limit(200)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as PaymentRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.PAYMENTS);
    }
  },

  async processRefund(params: {
    paymentId: string;
    refundAmountInr: number;
    reason: string;
  }): Promise<{
    refundId: string;
    refundAmountInr: number;
    status: 'refunded' | 'refund_initiated';
    refundedAtIso: string;
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator authentication required.');

    const res = await fetch('/api/payments/razorpay/refund', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    const data = (await res.json().catch(() => ({}))) as {
      refunded?: boolean;
      refundId?: string;
      refundAmountInr?: number;
      status?: 'refunded' | 'refund_initiated';
      refundedAtIso?: string;
      message?: string;
    };

    if (!res.ok || !data.refunded || !data.refundId || !data.status || !data.refundedAtIso) {
      throw new Error(data.message || 'Refund request failed.');
    }

    try {
      await updateDoc(doc(db, FIRESTORE_COLLECTIONS.PAYMENTS, params.paymentId), {
        status: data.status,
        refundId: data.refundId.slice(0, 80),
        refundAmountInr: data.refundAmountInr ?? params.refundAmountInr,
        refundReason: params.reason.slice(0, 500),
        refundedAtIso: data.refundedAtIso.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.PAYMENTS}/${params.paymentId}`
      );
    }

    return {
      refundId: data.refundId,
      refundAmountInr: data.refundAmountInr ?? params.refundAmountInr,
      status: data.status,
      refundedAtIso: data.refundedAtIso,
    };
  },

  downloadHtmlReceipt(payment: PaymentRecord) {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>YatraNest Receipt ${payment.receiptNumber}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #252B29; margin: 40px auto; max-width: 680px; line-height: 1.6; }
    .card { border: 1px solid #d9d1c2; border-radius: 14px; overflow: hidden; }
    .head { background: #174C3C; color: #FFF9EF; padding: 24px 28px; }
    .body { padding: 24px 28px; background: #FFFFFF; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    td { padding: 10px 6px; border-bottom: 1px solid #EFE6D5; font-size: 14px; }
    td.label { color: #525B58; width: 42%; }
    td.val { font-weight: 600; text-align: right; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div style="font-size:12px;color:#E98B32;font-weight:700;">YATRANEST · OFFICIAL PAYMENT RECEIPT</div>
      <h1 style="margin:6px 0 0 0;font-size:22px;">Receipt #${payment.receiptNumber}</h1>
    </div>
    <div class="body">
      <table>
        <tr><td class="label">Booking Reference</td><td class="val">${payment.bookingReference}</td></tr>
        <tr><td class="label">Traveller</td><td class="val">${payment.customerName} (${payment.customerEmail})</td></tr>
        <tr><td class="label">Package</td><td class="val">${payment.packageName}</td></tr>
        <tr><td class="label">Destination</td><td class="val">${payment.destinationName}</td></tr>
        <tr><td class="label">Razorpay Order ID</td><td class="val">${payment.razorpayOrderId}</td></tr>
        <tr><td class="label">Razorpay Payment ID</td><td class="val">${payment.razorpayPaymentId}</td></tr>
        ${payment.couponCode ? `<tr><td class="label">Coupon Applied</td><td class="val">${payment.couponCode} (-INR ${payment.discountInr.toLocaleString('en-IN')})</td></tr>` : ''}
        <tr><td class="label">Total Paid</td><td class="val">INR ${payment.amountInr.toLocaleString('en-IN')}</td></tr>
        <tr><td class="label">Status</td><td class="val">${payment.status.toUpperCase()}</td></tr>
        <tr><td class="label">Paid At</td><td class="val">${new Date(payment.paidAtIso).toLocaleString('en-IN')}</td></tr>
      </table>
    </div>
  </div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payment.receiptNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
