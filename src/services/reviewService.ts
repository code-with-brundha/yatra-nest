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
import type { ReviewRecord, ReviewStatus, ReviewTargetType } from '../types/travel';

export const reviewService = {
  async listApprovedReviews(
    targetType?: ReviewTargetType,
    targetId?: string
  ): Promise<ReviewRecord[]> {
    try {
      const constraints = [where('status', '==', 'approved')];
      if (targetType) constraints.push(where('targetType', '==', targetType));
      if (targetId) constraints.push(where('targetId', '==', targetId));
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.REVIEWS),
        ...constraints,
        orderBy('createdAt', 'desc'),
        limit(40)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ReviewRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.REVIEWS);
    }
  },

  async listUserReviews(userId: string): Promise<ReviewRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.REVIEWS),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(40)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ReviewRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.REVIEWS);
    }
  },

  async listAllReviewsAdmin(): Promise<ReviewRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.REVIEWS),
        orderBy('createdAt', 'desc'),
        limit(150)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ReviewRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.REVIEWS);
    }
  },

  async submitVerifiedReview(params: {
    authorName: string;
    bookingId: string;
    targetType: ReviewTargetType;
    targetId: string;
    targetSlug: string;
    targetName: string;
    rating: number;
    title: string;
    comment: string;
    travelMonth: string;
  }): Promise<ReviewRecord> {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required.');

    const reviewId = doc(collection(db, FIRESTORE_COLLECTIONS.REVIEWS)).id;
    const record: ReviewRecord = {
      reviewId,
      userId: user.uid,
      authorName: params.authorName.trim().slice(0, 120) || 'Verified Traveller',
      bookingId: params.bookingId,
      targetType: params.targetType,
      targetId: params.targetId,
      targetSlug: params.targetSlug.slice(0, 140),
      targetName: params.targetName.slice(0, 140),
      rating: Math.min(5, Math.max(1, Math.round(params.rating))),
      title: params.title.trim().slice(0, 140),
      comment: params.comment.trim().slice(0, 2000),
      travelMonth: params.travelMonth.trim().slice(0, 40),
      status: 'pending',
      adminNote: '',
      isVerifiedBooking: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.REVIEWS, reviewId), record);
      return record;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.REVIEWS}/${reviewId}`
      );
    }
  },

  async moderateReview(reviewId: string, status: ReviewStatus, adminNote = ''): Promise<void> {
    try {
      await updateDoc(doc(db, FIRESTORE_COLLECTIONS.REVIEWS, reviewId), {
        status,
        adminNote: adminNote.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.REVIEWS}/${reviewId}`
      );
    }
  },

  async deleteReview(reviewId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.REVIEWS, reviewId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.REVIEWS}/${reviewId}`
      );
    }
  },
};
