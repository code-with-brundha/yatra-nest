import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import type {
  NotificationPreferencesRecord,
  NotificationRecord,
  NotificationType,
} from '../types/travel';

export const DEFAULT_NOTIFICATION_PREFERENCES = (
  userId: string
): NotificationPreferencesRecord => ({
  userId,
  emailBookingUpdates: true,
  emailPromotions: false,
  whatsappUpdates: true,
  inAppAlerts: true,
  preferredLanguage: 'en',
});

export const notificationService = {
  async createNotification(params: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
  }): Promise<void> {
    const notificationId = doc(collection(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS)).id;
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS, notificationId), {
        notificationId,
        userId: params.userId,
        type: params.type,
        title: params.title.trim().slice(0, 140),
        message: params.message.trim().slice(0, 600),
        link: (params.link || '/notifications').slice(0, 240),
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking in-app notification creation
    }
  },

  async listUserNotifications(userId: string): Promise<NotificationRecord[]> {
    try {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(40)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as NotificationRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.NOTIFICATIONS);
    }
  },

  async markAsRead(notificationId: string): Promise<void> {
    try {
      await updateDoc(doc(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS, notificationId), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.NOTIFICATIONS}/${notificationId}`
      );
    }
  },

  async markAllAsRead(notifications: NotificationRecord[]): Promise<void> {
    const unread = notifications.filter((n) => !n.isRead);
    await Promise.all(unread.map((n) => notificationService.markAsRead(n.notificationId)));
  },

  async deleteNotification(notificationId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.NOTIFICATIONS, notificationId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.NOTIFICATIONS}/${notificationId}`
      );
    }
  },

  async getPreferences(userId: string): Promise<NotificationPreferencesRecord> {
    try {
      const snap = await getDoc(
        doc(db, FIRESTORE_COLLECTIONS.NOTIFICATION_PREFERENCES, userId)
      );
      if (snap.exists()) {
        return snap.data() as NotificationPreferencesRecord;
      }
      return DEFAULT_NOTIFICATION_PREFERENCES(userId);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.GET,
        `${FIRESTORE_COLLECTIONS.NOTIFICATION_PREFERENCES}/${userId}`
      );
    }
  },

  async savePreferences(
    prefs: Omit<NotificationPreferencesRecord, 'updatedAt'>
  ): Promise<void> {
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.NOTIFICATION_PREFERENCES, prefs.userId), {
        userId: prefs.userId,
        emailBookingUpdates: Boolean(prefs.emailBookingUpdates),
        emailPromotions: Boolean(prefs.emailPromotions),
        whatsappUpdates: Boolean(prefs.whatsappUpdates),
        inAppAlerts: Boolean(prefs.inAppAlerts),
        preferredLanguage: prefs.preferredLanguage,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `${FIRESTORE_COLLECTIONS.NOTIFICATION_PREFERENCES}/${prefs.userId}`
      );
    }
  },
};
