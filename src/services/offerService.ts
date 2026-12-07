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
import { db, FIRESTORE_COLLECTIONS, handleFirestoreError, OperationType } from './firebase';
import type { OfferRecord, PackageTier } from '../types/travel';

export const offerService = {
  async listActiveOffers(): Promise<OfferRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.OFFERS),
        where('isActive', '==', true),
        orderBy('validUntil', 'asc'),
        limit(30)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as OfferRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.OFFERS);
    }
  },

  async listAllOffersAdmin(): Promise<OfferRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.OFFERS),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as OfferRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.OFFERS);
    }
  },

  validateCouponForBooking(params: {
    offers: OfferRecord[];
    codeInput: string;
    bookingAmountInr: number;
    packageTier: PackageTier;
  }): { valid: boolean; offer?: OfferRecord; discountInr: number; message: string } {
    const clean = params.codeInput.trim().toUpperCase();
    if (!clean) {
      return { valid: false, discountInr: 0, message: 'Enter a coupon code.' };
    }
    const offer = params.offers.find((o) => o.code.toUpperCase() === clean);
    if (!offer || !offer.isActive) {
      return { valid: false, discountInr: 0, message: 'Coupon code is not active or not found.' };
    }

    const today = new Date().toISOString().slice(0, 10);
    if (offer.validFrom && offer.validFrom > today) {
      return { valid: false, discountInr: 0, message: `Offer starts on ${offer.validFrom}.` };
    }
    if (offer.validUntil && offer.validUntil < today) {
      return { valid: false, discountInr: 0, message: `Offer expired on ${offer.validUntil}.` };
    }
    if (offer.applicableTier !== 'all' && offer.applicableTier !== params.packageTier) {
      return {
        valid: false,
        discountInr: 0,
        message: `Valid only on ${offer.applicableTier} tier packages.`,
      };
    }
    if (params.bookingAmountInr < offer.minBookingAmount) {
      return {
        valid: false,
        discountInr: 0,
        message: `Minimum booking amount of INR ${offer.minBookingAmount.toLocaleString('en-IN')} required.`,
      };
    }

    let discountInr =
      offer.discountType === 'percentage'
        ? Math.round((params.bookingAmountInr * offer.discountValue) / 100)
        : Math.round(offer.discountValue);

    if (offer.discountType === 'percentage' && offer.maxDiscountInr > 0) {
      discountInr = Math.min(discountInr, offer.maxDiscountInr);
    }
    if (discountInr >= params.bookingAmountInr) {
      discountInr = Math.max(0, params.bookingAmountInr - 100);
    }

    return {
      valid: true,
      offer,
      discountInr,
      message: `Applied ${offer.code}: saving INR ${discountInr.toLocaleString('en-IN')}.`,
    };
  },

  async saveOffer(
    input: Omit<OfferRecord, 'offerId' | 'createdAt' | 'updatedAt'>,
    existingOfferId?: string
  ): Promise<OfferRecord> {
    const offerId =
      existingOfferId || doc(collection(db, FIRESTORE_COLLECTIONS.OFFERS)).id;
    const payload = {
      offerId,
      code: input.code.trim().toUpperCase().slice(0, 24),
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 600),
      discountType: input.discountType,
      discountValue: Math.max(1, Number(input.discountValue) || 0),
      minBookingAmount: Math.max(0, Number(input.minBookingAmount) || 0),
      maxDiscountInr: Math.max(0, Number(input.maxDiscountInr) || 0),
      applicableTier: input.applicableTier,
      validFrom: input.validFrom.trim().slice(0, 30),
      validUntil: input.validUntil.trim().slice(0, 30),
      isActive: Boolean(input.isActive),
      isFeatured: Boolean(input.isFeatured),
      updatedAt: serverTimestamp(),
    };

    try {
      if (existingOfferId) {
        await updateDoc(doc(db, FIRESTORE_COLLECTIONS.OFFERS, offerId), payload);
      } else {
        await setDoc(doc(db, FIRESTORE_COLLECTIONS.OFFERS, offerId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      return payload;
    } catch (error) {
      handleFirestoreError(
        error,
        existingOfferId ? OperationType.UPDATE : OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.OFFERS}/${offerId}`
      );
    }
  },

  async deleteOffer(offerId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.OFFERS, offerId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.OFFERS}/${offerId}`
      );
    }
  },
};
