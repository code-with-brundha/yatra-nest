import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  Info,
  Loader2,
  Mail,
  MapPin,
  Package,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { hasLocalWelcomeEmailSent, triggerWelcomeEmail } from '../services/emailService';
import {
  ENQUIRY_STATUS_LABELS,
  listMyPackageEnquiries,
} from '../services/packageEnquiryService';
import { PackageEnquiryRecord } from '../types/travel';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export const Dashboard: React.FC = () => {
  useDocumentTitle('Traveller Dashboard');
  const {
    currentUser,
    userProfile,
    welcomeEmailFeedback,
    setWelcomeEmailFeedback,
    refreshAuthAndProfile,
  } = useAuth();

  const [retryingWelcome, setRetryingWelcome] = useState(false);
  const [enquiries, setEnquiries] = useState<PackageEnquiryRecord[]>([]);
  const [loadingEnquiries, setLoadingEnquiries] = useState(true);
  const [enquiryError, setEnquiryError] = useState('');

  useEffect(() => {
    let active = true;
    if (!currentUser?.uid) {
      setLoadingEnquiries(false);
      return;
    }

    setLoadingEnquiries(true);
    setEnquiryError('');
    listMyPackageEnquiries(currentUser.uid)
      .then((list) => {
        if (active) setEnquiries(list);
      })
      .catch((err) => {
        if (active) {
          setEnquiryError(
            err instanceof Error ? err.message : 'Unable to load your package enquiries.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingEnquiries(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser?.uid]);

  const handleRetryWelcomeEmail = async () => {
    if (retryingWelcome) return;
    setRetryingWelcome(true);
    try {
      const res = await triggerWelcomeEmail({ forceRetry: true });
      setWelcomeEmailFeedback(res);
      await refreshAuthAndProfile();
    } finally {
      setRetryingWelcome(false);
    }
  };

  const welcomeStatus =
    userProfile?.welcomeEmailStatus === 'sent' ||
    welcomeEmailFeedback?.delivered ||
    welcomeEmailFeedback?.alreadySent ||
    (currentUser?.uid ? hasLocalWelcomeEmailSent(currentUser.uid) : false)
      ? 'sent'
      : userProfile?.welcomeEmailStatus || 'pending';

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#C96F48] mb-1.5">
              Verified Traveller Account · {userProfile?.role || 'customer'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
              Welcome, {userProfile?.fullName || currentUser?.displayName || 'Traveller'}
            </h1>
            <p className="mt-2 text-sm text-[#525B58]">
              {currentUser?.email} · Account status:{' '}
              <span className="font-semibold text-[#174C3C]">
                {userProfile?.accountStatus || 'active'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/my-trips"
              className="px-4 py-2.5 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors whitespace-nowrap"
            >
              My Trips & Bookings
            </Link>
            <Link
              to="/profile"
              className="px-4 py-2.5 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors whitespace-nowrap"
            >
              Manage Profile
            </Link>
            <Link
              to="/packages"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Browse Travel Packages
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Welcome Email Delivery Feedback (Honest Server State Only) */}
        {welcomeEmailFeedback && (
          <div
            role="status"
            className={`p-4 rounded-2xl border flex items-start gap-3 text-sm ${
              welcomeEmailFeedback.delivered || welcomeEmailFeedback.alreadySent
                ? 'bg-[#F7EFE2] border-[#174C3C]/20 text-[#174C3C]'
                : 'bg-[#E98B32]/12 border-[#E98B32]/40 text-[#7A4B11]'
            }`}
          >
            {welcomeEmailFeedback.delivered || welcomeEmailFeedback.alreadySent ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="flex-1">
              <p className="font-semibold">
                {welcomeEmailFeedback.delivered
                  ? 'Personalised Welcome Email Delivered'
                  : welcomeEmailFeedback.alreadySent
                    ? 'Welcome Email Already Delivered'
                    : welcomeEmailFeedback.status === 'unconfigured'
                      ? 'Welcome Email Delivery Requires Backend Setup'
                      : 'Welcome Email Delivery Failed'}
              </p>
              <p className="text-xs mt-1 leading-relaxed">{welcomeEmailFeedback.message}</p>
            </div>
          </div>
        )}

        {/* Account Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#174C3C]/10 text-[#174C3C] flex items-center justify-center">
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Email Verification
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              Your email address is verified with Firebase Authentication and your profile is active.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#E98B32]/15 text-[#9B5212] flex items-center justify-center">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Welcome Email Status
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              Current delivery record:{' '}
              <span className="font-semibold text-[#174C3C]">{welcomeStatus}</span>
            </p>
            {welcomeStatus !== 'sent' && (
              <button
                type="button"
                onClick={handleRetryWelcomeEmail}
                disabled={retryingWelcome}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32]/25 text-xs font-semibold text-[#174C3C] transition-colors cursor-pointer"
              >
                {retryingWelcome ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Trigger / Retry Welcome Email
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#C96F48]/15 text-[#9B3B1E] flex items-center justify-center">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Your Package Enquiries
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              You currently have{' '}
              <strong className="text-[#174C3C] tabular-nums">{enquiries.length}</strong>{' '}
              submitted package {enquiries.length === 1 ? 'enquiry' : 'enquiries'} stored in your account.
            </p>
            <Link
              to="/packages"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              Explore Standard, Premium & Luxury Packages
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* My Package Enquiries Section */}
        <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                <Package className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                My Package Enquiries
              </h2>
              <p className="text-xs text-[#525B58] mt-1">
                Track coordinator review status and responses for every custom package enquiry you have submitted.
              </p>
            </div>
            <Link
              to="/packages"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              Submit New Enquiry
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loadingEnquiries ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#525B58]">
              <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
              Loading your enquiries...
            </div>
          ) : enquiryError ? (
            <p className="text-sm text-[#9B3B1E]">{enquiryError}</p>
          ) : enquiries.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/10 text-center space-y-3">
              <CalendarClock className="w-8 h-8 text-[#E98B32] mx-auto" aria-hidden="true" />
              <p className="font-display text-lg font-semibold text-[#174C3C]">
                No package enquiries submitted yet
              </p>
              <p className="text-xs text-[#525B58] max-w-md mx-auto leading-relaxed">
                Explore our Standard, Premium, and Luxury travel packages, customise your duration and transport preferences, and send an enquiry directly to our travel coordinators.
              </p>
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold"
              >
                Explore Packages
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {enquiries.map((enq) => (
                <article
                  key={enq.enquiryId}
                  className="rounded-xl border border-[#174C3C]/12 bg-[#FFF9EF] p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#C96F48] tabular-nums">
                        {enq.referenceCode} ·{' '}
                        <span className="text-[#174C3C]">
                          {ENQUIRY_STATUS_LABELS[enq.status]}
                        </span>
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#174C3C] mt-0.5">
                        <Link
                          to={`/packages/${enq.packageSlug}`}
                          className="hover:text-[#E98B32] transition-colors"
                        >
                          {enq.packageName}
                        </Link>
                      </h3>
                      <p className="text-xs text-[#525B58]">
                        {enq.destinationName}, {enq.stateName} ·{' '}
                        {PACKAGE_TIER_LABELS[enq.packageTier]} Tier
                      </p>
                    </div>

                    <div className="text-xs text-[#525B58] sm:text-right">
                      <p className="font-semibold text-[#174C3C]">
                        {enq.displayedEstimateSummary}
                      </p>
                      <p className="mt-0.5 tabular-nums">
                        Preferred date: {enq.preferredTravelDate}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#174C3C]/10 text-xs text-[#252B29]">
                    <p>
                      <strong className="text-[#174C3C]">Duration:</strong>{' '}
                      {enq.preferredDuration}
                    </p>
                    <p className="capitalize">
                      <strong className="text-[#174C3C]">Transport:</strong>{' '}
                      {enq.transportPreference}
                    </p>
                    <p className="tabular-nums">
                      <strong className="text-[#174C3C]">Travellers:</strong>{' '}
                      {enq.travellersCount} ({enq.adultsCount} adults
                      {enq.childrenCount > 0 ? `, ${enq.childrenCount} children` : ''})
                    </p>
                  </div>

                  {enq.adminResponse && (
                    <div className="p-3.5 rounded-xl bg-white border border-[#174C3C]/15 text-xs space-y-1">
                      <p className="font-semibold text-[#174C3C]">
                        YatraNest Coordinator Response
                      </p>
                      <p className="text-[#252B29] leading-relaxed">{enq.adminResponse}</p>
                    </div>
                  )}

                  {enq.status !== 'closed' && (
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-[#525B58]">
                        Enquiries are never auto-booked—review details to submit a formal booking request.
                      </p>
                      <Link
                        to={`/book/${enq.packageSlug}?enquiryId=${enq.enquiryId}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        Proceed to Booking
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Destinations Quick Link */}
        <div className="p-5 rounded-2xl bg-[#F7EFE2] border border-[#174C3C]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-[#C96F48] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-[#174C3C]">
                Looking to discover new Indian destinations?
              </p>
              <p className="text-xs text-[#525B58] mt-0.5">
                Browse destination guides across Karnataka and India, or open My Trips to track booking proposals and itineraries.
              </p>
            </div>
          </div>
          <Link
            to="/destinations"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#174C3C]/25 bg-white text-xs font-semibold text-[#174C3C] hover:bg-[#174C3C] hover:text-[#FFF9EF] transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            Explore Destinations
          </Link>
        </div>
      </div>
    </div>
  );
};

