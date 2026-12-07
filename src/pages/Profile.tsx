import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Globe,
  Heart,
  Loader2,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { LANGUAGE_LABELS } from '../data/translations';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  notificationService,
} from '../services/notificationService';
import { updateCustomerProfileDetails } from '../services/userService';
import type { AppLanguage, NotificationPreferencesRecord } from '../types/travel';
import { isValidPhone } from '../utils/validation';

export const Profile: React.FC = () => {
  useDocumentTitle('My Profile');
  const { currentUser, userProfile, refreshAuthAndProfile } = useAuth();
  const { language, setLanguage } = useLanguage();

  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [prefs, setPrefs] = useState<NotificationPreferencesRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName);
      setPhone(userProfile.phone || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!currentUser) return;
    notificationService
      .getPreferences(currentUser.uid)
      .then((pref) => setPrefs(pref))
      .catch(() => setPrefs(DEFAULT_NOTIFICATION_PREFERENCES(currentUser.uid)));
  }, [currentUser?.uid]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || saving) return;

    if (!fullName.trim() || fullName.trim().length < 2) {
      setFeedback({ type: 'error', message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (phone.trim() && !isValidPhone(phone)) {
      setFeedback({
        type: 'error',
        message: 'If provided, phone number should be 10 to 15 digits.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await updateCustomerProfileDetails(currentUser.uid, {
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      if (prefs) {
        await notificationService.savePreferences({
          ...prefs,
          preferredLanguage: language,
        });
      }
      await refreshAuthAndProfile();
      setFeedback({
        type: 'success',
        message: 'Your profile contact details and preferences have been saved.',
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save profile changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#C96F48] mb-1">
              Traveller Profile
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
              Account Settings
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/wishlist"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#174C3C]/20 bg-white text-xs font-semibold text-[#174C3C] hover:border-[#E98B32]"
            >
              <Heart className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
              <span>Wishlist</span>
            </Link>
            <Link
              to="/notifications"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#174C3C]/20 bg-white text-xs font-semibold text-[#174C3C] hover:border-[#E98B32]"
            >
              <Bell className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
              <span>Notifications</span>
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-lg border border-[#174C3C]/25 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2]"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Editable Permitted Fields */}
          <form
            onSubmit={handleSave}
            noValidate
            className="lg:col-span-2 bg-white rounded-2xl p-6 sm:p-8 border border-[#174C3C]/12 space-y-5"
          >
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Personal Details &amp; Preferences
            </h2>

            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <div>
              <label htmlFor="profile-phone" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Phone Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <div>
              <label htmlFor="profile-email" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Email Address (Verified)
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={userProfile?.email || currentUser?.email || ''}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/15 bg-[#F7EFE2]/60 text-sm text-[#525B58] cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="profile-lang" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                <Globe className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                Preferred Language
              </label>
              <select
                id="profile-lang"
                value={language}
                onChange={(e) => {
                  const next = e.target.value as AppLanguage;
                  setLanguage(next);
                  if (prefs) setPrefs({ ...prefs, preferredLanguage: next });
                }}
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              >
                {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code].nativeName}
                  </option>
                ))}
              </select>
            </div>

            {prefs && (
              <div className="pt-2 border-t border-[#174C3C]/10 space-y-2.5">
                <p className="text-xs font-semibold text-[#174C3C]">Quick Alert Settings</p>
                <label className="flex items-center gap-2.5 text-xs text-[#252B29] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.emailBookingUpdates}
                    onChange={(e) =>
                      setPrefs({ ...prefs, emailBookingUpdates: e.target.checked })
                    }
                    className="accent-[#174C3C]"
                  />
                  <span>Receive email updates for quotes, confirmations, and payment receipts</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-[#252B29] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.emailPromotions}
                    onChange={(e) => setPrefs({ ...prefs, emailPromotions: e.target.checked })}
                    className="accent-[#174C3C]"
                  />
                  <span>Receive seasonal coupon offers</span>
                </label>
              </div>
            )}

            {feedback && (
              <div
                role="status"
                className={`flex items-start gap-2 text-xs font-medium rounded-lg px-3.5 py-2.5 border ${
                  feedback.type === 'error'
                    ? 'text-[#9B3B1E] bg-[#C96F48]/10 border-[#C96F48]/30'
                    : 'text-[#174C3C] bg-[#F7EFE2] border-[#174C3C]/20'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] disabled:opacity-60 text-[#FFF9EF] text-sm font-semibold transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              Save Changes
            </button>
          </form>

          {/* Read-only Security Fields */}
          <aside className="bg-[#F7EFE2] rounded-2xl p-6 border border-[#174C3C]/12 space-y-4">
            <div className="flex items-center gap-2 text-[#174C3C]">
              <ShieldCheck className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Protected Fields</h2>
            </div>

            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-[#525B58]">Assigned Role</dt>
                <dd className="font-semibold text-[#174C3C]">{userProfile?.role || 'customer'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#525B58]">Account Status</dt>
                <dd className="font-semibold text-[#174C3C]">{userProfile?.accountStatus || 'active'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#525B58]">Email Verified</dt>
                <dd className="font-semibold text-[#174C3C]">
                  {userProfile?.emailVerified ? 'Verified' : 'Unverified'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#525B58]">Welcome Email Delivery</dt>
                <dd className="font-semibold text-[#174C3C]">
                  {userProfile?.welcomeEmailStatus || 'pending'}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-[#525B58] leading-relaxed pt-2 border-t border-[#174C3C]/10">
              Role, verification, account status, and welcome-email records are enforced by Firestore Security Rules and cannot be altered from the client.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
};
