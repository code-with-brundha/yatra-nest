import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Settings2, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  notificationService,
} from '../services/notificationService';
import type {
  NotificationPreferencesRecord,
  NotificationRecord,
} from '../types/travel';

export const Notifications: React.FC = () => {
  const { currentUser } = useAuth();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferencesRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'Notifications & Preferences | YatraNest';
    if (!currentUser) return;
    setLoading(true);
    Promise.all([
      notificationService.listUserNotifications(currentUser.uid).catch(() => []),
      notificationService
        .getPreferences(currentUser.uid)
        .catch(() => DEFAULT_NOTIFICATION_PREFERENCES(currentUser.uid)),
    ])
      .then(([list, prefDoc]) => {
        setNotifications(list);
        setPrefs(prefDoc);
      })
      .finally(() => setLoading(false));
  }, [currentUser?.uid]);

  const handleMarkAllRead = async () => {
    await notificationService.markAllAsRead(notifications);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleMarkOne = async (id: string) => {
    await notificationService.markAsRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n))
    );
  };

  const handleDelete = async (id: string) => {
    await notificationService.deleteNotification(id);
    setNotifications((prev) => prev.filter((n) => n.notificationId !== id));
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs) return;
    setSavingPrefs(true);
    setNotice('');
    try {
      await notificationService.savePreferences(prefs);
      setNotice('Notification preferences updated.');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#174C3C]">
              Notifications &amp; Alert Preferences
            </h1>
            <p className="text-sm text-[#525B58] mt-1">
              Track booking updates, payment receipts, support responses, and choose how we contact you.
            </p>
          </div>
          {notifications.some((n) => !n.isRead) && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold hover:bg-[#10372B] cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              <span>Mark All as Read</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {loading ? (
              <div className="h-40 rounded-2xl bg-white border border-[#174C3C]/10 animate-pulse" />
            ) : notifications.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-8 text-center space-y-3">
                <Bell className="w-9 h-9 text-[#E98B32] mx-auto" aria-hidden="true" />
                <p className="font-display text-lg font-bold text-[#174C3C]">
                  You&apos;re All Caught Up
                </p>
                <p className="text-sm text-[#525B58]">
                  In-app alerts appear here when booking statuses, payments, or support tickets update.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.notificationId}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                    item.isRead
                      ? 'bg-white border-[#174C3C]/10'
                      : 'bg-[#FFFDF8] border-[#E98B32]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#C96F48]">
                        {item.type}
                      </span>
                      <h2 className="font-display text-base font-bold text-[#174C3C] mt-0.5">
                        {item.title}
                      </h2>
                      <p className="text-sm text-[#525B58] mt-1">{item.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.notificationId)}
                      aria-label="Delete notification"
                      className="text-[#525B58] hover:text-[#8E3F20] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 mt-3 pt-2 border-t border-[#174C3C]/10 text-xs">
                    {item.link && (
                      <Link
                        to={item.link}
                        className="font-semibold text-[#174C3C] hover:text-[#E98B32]"
                      >
                        Open Details →
                      </Link>
                    )}
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkOne(item.notificationId)}
                        className="font-medium text-[#525B58] hover:text-[#174C3C] cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {prefs && (
            <form
              onSubmit={handleSavePrefs}
              className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-4 h-fit"
            >
              <div className="flex items-center gap-2 text-[#174C3C]">
                <Settings2 className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold">Preferences</h2>
              </div>

              <label className="flex items-start gap-3 text-sm text-[#252B29] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.emailBookingUpdates}
                  onChange={(e) =>
                    setPrefs({ ...prefs, emailBookingUpdates: e.target.checked })
                  }
                  className="mt-1 accent-[#174C3C]"
                />
                <span>Email updates for proposals, confirmations &amp; receipts</span>
              </label>

              <label className="flex items-start gap-3 text-sm text-[#252B29] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.emailPromotions}
                  onChange={(e) =>
                    setPrefs({ ...prefs, emailPromotions: e.target.checked })
                  }
                  className="mt-1 accent-[#174C3C]"
                />
                <span>Seasonal travel coupons &amp; new destination releases</span>
              </label>

              <label className="flex items-start gap-3 text-sm text-[#252B29] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.whatsappUpdates}
                  onChange={(e) =>
                    setPrefs({ ...prefs, whatsappUpdates: e.target.checked })
                  }
                  className="mt-1 accent-[#174C3C]"
                />
                <span>Allow coordinator updates via WhatsApp</span>
              </label>

              <label className="flex items-start gap-3 text-sm text-[#252B29] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.inAppAlerts}
                  onChange={(e) =>
                    setPrefs({ ...prefs, inAppAlerts: e.target.checked })
                  }
                  className="mt-1 accent-[#174C3C]"
                />
                <span>In-app bell alerts</span>
              </label>

              <button
                type="submit"
                disabled={savingPrefs}
                className="w-full py-2.5 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] disabled:opacity-60 cursor-pointer"
              >
                {savingPrefs ? 'Saving...' : 'Save Preferences'}
              </button>

              {notice && (
                <p className="text-xs font-medium text-[#174C3C]">{notice}</p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
