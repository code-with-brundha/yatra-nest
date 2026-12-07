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
  DestinationRecord,
  TravelPackageRecord,
  WishlistItemRecord,
  WishlistItemType,
} from '../types/travel';

export function buildWishlistDocId(userId: string, itemType: WishlistItemType, itemId: string) {
  return `${userId}_${itemType}_${itemId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export const wishlistService = {
  async listUserWishlist(userId: string): Promise<WishlistItemRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.WISHLISTS),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(60)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as WishlistItemRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.WISHLISTS);
    }
  },

  async addItem(params: {
    itemType: WishlistItemType;
    itemId: string;
    slug: string;
    title: string;
    subtitle: string;
    image: string;
    stateName: string;
  }): Promise<WishlistItemRecord> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sign in with a verified account to save wishlist items.');
    const wishlistId = buildWishlistDocId(user.uid, params.itemType, params.itemId);

    const record: WishlistItemRecord = {
      wishlistId,
      userId: user.uid,
      itemType: params.itemType,
      itemId: params.itemId,
      slug: params.slug.slice(0, 140),
      title: params.title.slice(0, 140),
      subtitle: params.subtitle.slice(0, 200),
      image: params.image.slice(0, 1000),
      stateName: params.stateName.slice(0, 120),
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.WISHLISTS, wishlistId), record);
      return record;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.WISHLISTS}/${wishlistId}`
      );
    }
  },

  async removeItem(userId: string, itemType: WishlistItemType, itemId: string): Promise<void> {
    const wishlistId = buildWishlistDocId(userId, itemType, itemId);
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.WISHLISTS, wishlistId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.WISHLISTS}/${wishlistId}`
      );
    }
  },

  buildPersonalisedRecommendations(params: {
    wishlist: WishlistItemRecord[];
    destinations: DestinationRecord[];
    packages: TravelPackageRecord[];
  }): {
    recommendedDestinations: DestinationRecord[];
    recommendedPackages: TravelPackageRecord[];
  } {
    const preferredStates = new Set(params.wishlist.map((w) => w.stateName.toLowerCase()));
    const savedIds = new Set(params.wishlist.map((w) => w.itemId));

    const scoredDestinations = params.destinations
      .filter((d) => !savedIds.has(d.destinationId))
      .map((d) => {
        let score = d.isFeatured ? 2 : 0;
        if (preferredStates.has(d.stateName.toLowerCase())) score += 3;
        return { item: d, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((entry) => entry.item);

    const scoredPackages = params.packages
      .filter((p) => !savedIds.has(p.packageId))
      .map((p) => {
        let score = p.isFeatured ? 2 : 0;
        if (preferredStates.has(p.stateName.toLowerCase())) score += 3;
        return { item: p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((entry) => entry.item);

    return {
      recommendedDestinations: scoredDestinations,
      recommendedPackages: scoredPackages,
    };
  },
};
