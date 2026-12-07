import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  Info,
  Loader2,
  Mail,
  Map as MapIcon,
  MapPin,
  MessageSquareWarning,
  ShieldAlert,
  Star,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  acceptBookingProposal,
  CUSTOMER_APPROVAL_LABELS,
  declineBookingProposal,
  getBookingById,
  isProposalExpired,
  isTripCompleted,
  requestProposalChanges,
  submitCancellationRequest,
  syncExpiredProposalIfNeeded,
} from '../services/bookingService';
import { getBookingItinerary } from '../services/itineraryService';
import { notificationService } from '../services/notificationService';
import { offerService } from '../services/offerService';
import { formatInr } from '../services/packageService';
import { paymentService } from '../services/paymentService';
import { reviewService } from '../services/reviewService';
import {
  BookingItineraryRecord,
  BookingRecord,
  OfferRecord,
  PaymentRecord,
  ReviewRecord,
  ReviewTargetType,
} from '../types/travel';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { BookingTimeline } from '../components/BookingTimeline';

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface LocationState {
  justSubmitted?: boolean;
  customerEmailDelivered?: boolean;
  customerEmailError?: string;
}

export const MyTripDetails: React.FC = () => {
  const { bookingId = '' } = useParams<{ bookingId: string }>();
  const location = useLocation();
  const routeState = (location.state || null) as LocationState | null;
  const { currentUser } = useAuth();

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [itinerary, setItinerary] = useState<BookingItineraryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Customer Action UI States
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [decisionMode, setDecisionMode] = useState<'none' | 'changes' | 'decline'>('none');
  const [decisionReason, setDecisionReason] = useState('');

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelComments, setCancelComments] = useState('');

  // Phase 6 Payments, Coupons & Verified Reviews State
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentConfigured, setPaymentConfigured] = useState(false);
  const [activeOffers, setActiveOffers] = useState<OfferRecord[]>([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedOffer, setAppliedOffer] = useState<{
    offer: OfferRecord;
    discountInr: number;
  } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState('');

  const [existingReviews, setExistingReviews] = useState<ReviewRecord[]>([]);
  const [reviewTargetType, setReviewTargetType] = useState<ReviewTargetType>('package');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState('');

  useDocumentTitle(
    booking ? `${booking.bookingReference} · ${booking.packageName}` : 'Trip Details'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        let b = await getBookingById(bookingId);
        if (
          b &&
          (b.status === 'proposal_sent' || b.status === 'awaiting_customer_approval') &&
          b.activeProposal &&
          isProposalExpired(b.activeProposal)
        ) {
          const synced = await syncExpiredProposalIfNeeded(bookingId);
          if (synced) b = synced;
        }

        if (!active) return;
        setBooking(b);

        if (b && (b.itineraryId || b.status === 'confirmed')) {
          const itin = await getBookingItinerary(bookingId);
          if (active) setItinerary(itin);
        }

        if (b) {
          Promise.all([
            paymentService.listPaymentsByBooking(bookingId).catch(() => []),
            paymentService.getConfig().catch(() => ({ configured: false })),
            offerService.listActiveOffers().catch(() => []),
            currentUser
              ? reviewService.listUserReviews(currentUser.uid).catch(() => [])
              : Promise.resolve([]),
          ])
            .then(([payList, cfg, offersList, myRevs]) => {
              if (!active) return;
              setPayments(payList);
              setPaymentConfigured(cfg.configured);
              setActiveOffers(offersList);
              setExistingReviews(myRevs.filter((r) => r.bookingId === bookingId));
            })
            .catch(() => undefined);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load booking details.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [bookingId, currentUser?.uid]);

  if (loading) {
    return (
      <div className="py-16 bg-[#FFF9EF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center gap-3 text-sm text-[#525B58]">
          <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
          Loading booking details...
        </div>
      </div>
    );
  }

  if (loadError || !booking) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-[#C96F48] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            {loadError ? 'Unable to Access Booking' : 'Booking Not Found'}
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            {loadError ||
              'This booking could not be found or you do not have permission to view it.'}
          </p>
          <Link
            to="/my-trips"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to My Trips
          </Link>
        </div>
      </div>
    );
  }

  const activeProposal = booking.activeProposal;
  const expired = isProposalExpired(activeProposal);
  const completed = isTripCompleted(booking);
  const canRespondToProposal =
    Boolean(currentUser) &&
    currentUser?.uid === booking.userId &&
    (booking.status === 'proposal_sent' || booking.status === 'awaiting_customer_approval') &&
    booking.customerApprovalStatus === 'pending' &&
    Boolean(activeProposal) &&
    !expired;

  const canRequestCancellation =
    Boolean(currentUser) &&
    currentUser?.uid === booking.userId &&
    !['cancellation_requested', 'cancelled', 'rejected', 'expired'].includes(booking.status);

  const handleAcceptProposal = async () => {
    if (!currentUser || !activeProposal || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await acceptBookingProposal(
        booking.bookingId,
        currentUser.uid,
        activeProposal.version
      );
      setBooking(res.booking);
      setDecisionMode('none');
      const emailNotice =
        res.emailResult.delivered || res.emailResult.alreadySent
          ? ' Confirmation notice sent to our coordinator team.'
          : ' (Saved to your booking record; coordinator email alert could not be sent automatically.)';
      setActionFeedback({
        type: 'success',
        text: `You accepted Proposal v${activeProposal.version} at ${formatInr(
          activeProposal.totalAmount
        )}. Our administrator will now verify final supplier allocations and confirm your booking.${emailNotice}`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to record proposal acceptance.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitDecisionNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeProposal || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      if (decisionMode === 'changes') {
        const res = await requestProposalChanges(
          booking.bookingId,
          currentUser.uid,
          activeProposal.version,
          decisionReason
        );
        setBooking(res.booking);
        setActionFeedback({
          type: 'success',
          text: `Your modification request for Proposal v${activeProposal.version} has been sent to our travel coordinators.`,
        });
      } else if (decisionMode === 'decline') {
        const res = await declineBookingProposal(
          booking.bookingId,
          currentUser.uid,
          activeProposal.version,
          decisionReason
        );
        setBooking(res.booking);
        setActionFeedback({
          type: 'success',
          text: `Proposal v${activeProposal.version} has been declined. Your request remains under coordinator review rather than auto-cancelled.`,
        });
      }
      setDecisionMode('none');
      setDecisionReason('');
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit your response.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancellationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await submitCancellationRequest(
        booking.bookingId,
        currentUser.uid,
        cancelReason,
        cancelComments
      );
      setBooking(res.booking);
      setCancelOpen(false);
      setCancelReason('');
      setCancelComments('');
      setActionFeedback({
        type: 'success',
        text: 'Your cancellation request has been logged for administrator review. An administrator will review applicable cancellation terms and respond.',
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit cancellation request.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <Link
              to="/my-trips"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to My Trips
            </Link>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-mono font-bold text-[#C96F48] tabular-nums">
                {booking.bookingReference}
              </span>
              <BookingStatusBadge
                status={booking.status}
                customerApprovalStatus={booking.customerApprovalStatus}
              />
              {completed && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#F7EFE2] text-[#174C3C] text-xs font-semibold border border-[#174C3C]/15">
                  Trip Completed
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
              {booking.packageName}
            </h1>
            <p className="text-sm text-[#525B58] flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-4 h-4 text-[#C96F48]" aria-hidden="true" />
                {booking.destinationName}, {booking.stateName}
              </span>
              <span>{PACKAGE_TIER_LABELS[booking.packageTier]} Package</span>
              <span>{booking.duration}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to={`/packages/${booking.packageSlug}`}
              className="px-4 py-2.5 rounded-lg border border-[#174C3C]/25 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] whitespace-nowrap"
            >
              View Package Page
            </Link>
            {canRequestCancellation && !cancelOpen && (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="px-4 py-2.5 rounded-lg border border-[#C96F48]/40 text-xs font-semibold text-[#9B3B1E] hover:bg-[#C96F48]/10 cursor-pointer whitespace-nowrap"
              >
                Request Cancellation
              </button>
            )}
          </div>
        </div>

        {/* Submission Banner (Honest Email Feedback) */}
        {routeState?.justSubmitted && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-[#F7EFE2] border border-[#174C3C]/20 flex items-start gap-3 text-sm text-[#174C3C]"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">
                Booking Request {booking.bookingReference} Received
              </p>
              <p className="text-xs text-[#252B29] leading-relaxed">
                Your booking is currently <strong>Pending Request</strong>. Our travel coordinator will review availability and send an itemised quote proposal for your explicit approval before confirming your booking.
              </p>
              {routeState.customerEmailDelivered ? (
                <p className="text-xs text-[#174C3C] inline-flex items-center gap-1.5 font-medium">
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  A confirmation copy has been sent to {booking.customerEmail}.
                </p>
              ) : (
                <p className="text-xs text-[#9B3B1E]">
                  Note: Your booking request is saved safely, though the automated email confirmation could not be delivered right now
                  {routeState.customerEmailError ? ` (${routeState.customerEmailError})` : ''}.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Action Feedback */}
        {actionFeedback && (
          <div
            role="status"
            className={`p-4 rounded-2xl border flex items-start gap-3 text-sm ${
              actionFeedback.type === 'success'
                ? 'bg-[#F7EFE2] border-[#174C3C]/25 text-[#174C3C]'
                : 'bg-[#C96F48]/12 border-[#C96F48]/40 text-[#9B3B1E]'
            }`}
          >
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{actionFeedback.text}</span>
          </div>
        )}

        {/* Cancellation Request Modal / Panel */}
        {cancelOpen && canRequestCancellation && (
          <form
            onSubmit={handleCancellationSubmit}
            className="bg-white rounded-2xl border border-[#C96F48]/40 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#9B3B1E]">
                  Submit Cancellation Request
                </h2>
                <p className="text-xs text-[#525B58] mt-1">
                  Cancellation requests require coordinator review. Any verified cancellation charges or terms configured by the administrator will appear here once processed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                className="text-xs font-semibold text-[#525B58] hover:text-[#174C3C] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div>
              <label htmlFor="cancel-reason" className="block text-xs font-semibold text-[#174C3C] mb-1">
                Primary Reason *
              </label>
              <input
                id="cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                maxLength={300}
                required
                placeholder="e.g. Change in travel dates, personal emergency"
                className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <div>
              <label htmlFor="cancel-comments" className="block text-xs font-semibold text-[#174C3C] mb-1">
                Additional Comments
              </label>
              <textarea
                id="cancel-comments"
                rows={3}
                value={cancelComments}
                onChange={(e) => setCancelComments(e.target.value)}
                maxLength={2000}
                placeholder="Share any context or if you prefer rescheduling options..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={actionBusy}
                className="px-5 py-2.5 rounded-lg bg-[#9B3B1E] hover:bg-[#7A2D15] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {actionBusy ? 'Submitting...' : 'Confirm Cancellation Request'}
              </button>
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                className="px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] cursor-pointer"
              >
                Keep Booking
              </button>
            </div>
          </form>
        )}

        {/* Rejection Notice */}
        {booking.status === 'rejected' && booking.rejectionReason && (
          <div className="p-5 rounded-2xl bg-[#C96F48]/10 border border-[#C96F48]/35 space-y-1.5">
            <p className="text-sm font-semibold text-[#9B3B1E] flex items-center gap-2">
              <XCircle className="w-4 h-4" aria-hidden="true" />
              Booking Request Could Not Be Fulfilled
            </p>
            <p className="text-sm text-[#252B29]">{booking.rejectionReason}</p>
          </div>
        )}

        {/* Cancellation Request Status Display */}
        {booking.cancellationRequest && (
          <section className="bg-white rounded-2xl border border-[#C96F48]/35 p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#174C3C]">
                Cancellation Request Record
              </h2>
              <span className="text-xs font-semibold text-[#9B3B1E] uppercase tracking-wider">
                Admin Decision: {booking.cancellationRequest.adminDecision}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#525B58]">Your Reason</p>
                <p className="font-semibold text-[#252B29] mt-0.5">
                  {booking.cancellationRequest.reason}
                </p>
                {booking.cancellationRequest.additionalComments && (
                  <p className="text-[#525B58] mt-1">
                    {booking.cancellationRequest.additionalComments}
                  </p>
                )}
              </div>

              <div>
                <p className="text-[#525B58]">Coordinator Response</p>
                <p className="font-semibold text-[#252B29] mt-0.5">
                  {booking.cancellationRequest.adminResponse ||
                    'Pending coordinator review.'}
                </p>
                {booking.cancellationRequest.cancellationFeeInr !== null && (
                  <p className="text-[#9B3B1E] font-semibold mt-1 tabular-nums">
                    Verified Cancellation Charge:{' '}
                    {formatInr(booking.cancellationRequest.cancellationFeeInr)}
                  </p>
                )}
                {booking.cancellationRequest.cancellationTerms && (
                  <p className="text-[#525B58] mt-1">
                    Terms: {booking.cancellationRequest.cancellationTerms}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Main Left 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            {/* Active Proposal & Approval Controls */}
            {activeProposal ? (
              <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 sm:p-7 space-y-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#174C3C]/10">
                  <div>
                    <p className="text-xs font-semibold text-[#C96F48] tabular-nums">
                      Coordinator Quote Proposal · Version {activeProposal.version}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#174C3C] mt-0.5">
                      Itemised Trip Proposal
                    </h2>
                    <p className="text-xs text-[#525B58] mt-1 tabular-nums">
                      Valid until {activeProposal.expiresAt} · Approval Status:{' '}
                      <strong className="text-[#174C3C]">
                        {CUSTOMER_APPROVAL_LABELS[booking.customerApprovalStatus]}
                      </strong>
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-xs text-[#525B58]">Final Proposed Total</p>
                    <p className="font-display text-3xl font-bold text-[#174C3C] tabular-nums">
                      {formatInr(activeProposal.totalAmount)}
                    </p>
                    <p className="text-[11px] text-[#525B58]">
                      Currency: {activeProposal.currency}
                    </p>
                  </div>
                </div>

                {expired && booking.customerApprovalStatus === 'pending' && (
                  <div className="p-4 rounded-xl bg-[#252B29]/5 border border-[#252B29]/20 text-xs text-[#252B29] flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#9B3B1E] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      This proposal passed its validity date ({activeProposal.expiresAt}) and can no longer be accepted. Please wait for our coordinator to send a revised quote or submit a fresh request.
                    </span>
                  </div>
                )}

                {activeProposal.messageToCustomer && (
                  <div className="rounded-xl bg-[#F7EFE2] p-4 border border-[#174C3C]/12 text-xs space-y-1">
                    <p className="font-semibold text-[#174C3C]">Message from YatraNest Coordinator</p>
                    <p className="text-[#252B29] leading-relaxed whitespace-pre-line">
                      {activeProposal.messageToCustomer}
                    </p>
                  </div>
                )}

                {/* Cost Breakdown Table */}
                <div className="rounded-xl border border-[#174C3C]/12 overflow-hidden">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-[#FFF9EF] border-b border-[#174C3C]/12 text-[#525B58]">
                      <tr>
                        <th className="py-2.5 px-4 text-left font-semibold">Cost Component</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#174C3C]/8 text-[#252B29] tabular-nums">
                      <tr>
                        <td className="py-2.5 px-4">Accommodation</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatInr(activeProposal.breakdown.accommodationCost)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4">Transportation & Transfers</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatInr(activeProposal.breakdown.transportationCost)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4">Meals</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatInr(activeProposal.breakdown.mealCost)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4">Sightseeing</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatInr(activeProposal.breakdown.sightseeingCost)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4">Activities & Experiences</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatInr(activeProposal.breakdown.activityCost)}
                        </td>
                      </tr>
                      {activeProposal.breakdown.additionalCharges > 0 && (
                        <tr>
                          <td className="py-2.5 px-4">Additional Charges</td>
                          <td className="py-2.5 px-4 text-right">
                            {formatInr(activeProposal.breakdown.additionalCharges)}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td className="py-2.5 px-4">Applicable Taxes & Fees</td>
                        <td className="py-2.5 px-4 text-right">
                          {formatInr(activeProposal.breakdown.taxes)}
                        </td>
                      </tr>
                      {activeProposal.breakdown.discount > 0 && (
                        <tr className="text-[#174C3C] font-medium">
                          <td className="py-2.5 px-4">Discount Applied</td>
                          <td className="py-2.5 px-4 text-right">
                            - {formatInr(activeProposal.breakdown.discount)}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-[#F7EFE2] font-bold text-sm text-[#174C3C]">
                        <td className="py-3 px-4">Final Quoted Total</td>
                        <td className="py-3 px-4 text-right">
                          {formatInr(activeProposal.totalAmount)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Inclusions & Exclusions */}
                {(activeProposal.inclusions.length > 0 ||
                  activeProposal.exclusions.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {activeProposal.inclusions.length > 0 && (
                      <div className="rounded-xl bg-[#FFF9EF] p-4 border border-[#174C3C]/10 space-y-2">
                        <p className="font-semibold text-[#174C3C]">Proposed Inclusions</p>
                        <ul className="space-y-1.5 text-[#252B29]">
                          {activeProposal.inclusions.map((inc) => (
                            <li key={inc} className="flex items-start gap-2">
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-[#174C3C] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeProposal.exclusions.length > 0 && (
                      <div className="rounded-xl bg-[#FFF9EF] p-4 border border-[#174C3C]/10 space-y-2">
                        <p className="font-semibold text-[#9B3B1E]">Exclusions</p>
                        <ul className="space-y-1.5 text-[#252B29]">
                          {activeProposal.exclusions.map((exc) => (
                            <li key={exc} className="flex items-start gap-2">
                              <XCircle
                                className="w-3.5 h-3.5 text-[#C96F48] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{exc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {activeProposal.importantTerms && (
                  <div className="text-xs text-[#525B58] bg-[#FFF9EF] rounded-xl p-4 border border-[#174C3C]/10 space-y-1">
                    <p className="font-semibold text-[#174C3C]">Important Terms & Notes</p>
                    <p className="leading-relaxed whitespace-pre-line">
                      {activeProposal.importantTerms}
                    </p>
                  </div>
                )}

                {/* Customer Decision Actions */}
                {canRespondToProposal && (
                  <div className="pt-4 border-t border-[#174C3C]/12 space-y-4">
                    <p className="text-xs text-[#525B58] flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#C96F48] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Review this proposal carefully. Accepting locks your approval at{' '}
                        <strong className="text-[#174C3C] tabular-nums">
                          {formatInr(activeProposal.totalAmount)}
                        </strong>
                        ; final confirmation still completes only after an administrator verifies arrangements.
                      </span>
                    </p>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleAcceptProposal}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Accept Proposal
                      </button>

                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => {
                          setDecisionMode('changes');
                          setDecisionReason('');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#174C3C]/25 text-[#174C3C] hover:bg-[#F7EFE2] text-sm font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
                        Request Changes
                      </button>

                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => {
                          setDecisionMode('decline');
                          setDecisionReason('');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#C96F48]/40 text-[#9B3B1E] hover:bg-[#C96F48]/10 text-sm font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        Decline Proposal
                      </button>
                    </div>

                    {decisionMode !== 'none' && (
                      <form
                        onSubmit={handleSubmitDecisionNote}
                        className="rounded-xl bg-[#FFF9EF] border border-[#174C3C]/15 p-4 space-y-3"
                      >
                        <label
                          htmlFor="decision-reason"
                          className="block text-xs font-semibold text-[#174C3C]"
                        >
                          {decisionMode === 'changes'
                            ? 'Describe the modifications you would like *'
                            : 'Reason for declining this proposal *'}
                        </label>
                        <textarea
                          id="decision-reason"
                          rows={3}
                          required
                          value={decisionReason}
                          onChange={(e) => setDecisionReason(e.target.value)}
                          maxLength={2000}
                          placeholder={
                            decisionMode === 'changes'
                              ? 'e.g. Please adjust room type or switch to private transport...'
                              : 'e.g. Quote exceeds planned budget, looking at different dates...'
                          }
                          className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={actionBusy}
                            className="px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {actionBusy ? 'Saving...' : 'Submit Response'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDecisionMode('none')}
                            className="px-4 py-2 rounded-lg border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-2">
                <h2 className="font-display text-xl font-bold text-[#174C3C] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                  Quote Proposal Pending
                </h2>
                <p className="text-sm text-[#525B58] leading-relaxed">
                  Our coordinator team has not issued a formal quote proposal yet. Your initial baseline estimate was{' '}
                  <strong className="text-[#174C3C] tabular-nums">
                    {booking.initialEstimate?.summaryText || 'Price on request'}
                  </strong>
                  . Once verified, your itemised proposal will appear here for your decision.
                </p>
              </section>
            )}

            {/* Day-by-Day Trip Itinerary */}
            <section
              id="itinerary"
              className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-7 space-y-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                    <MapIcon className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                    Trip Itinerary
                  </h2>
                  <p className="text-xs text-[#525B58] mt-1">
                    Day-by-day schedule curated by your YatraNest coordinator.
                  </p>
                </div>
              </div>

              {itinerary && itinerary.days.length > 0 ? (
                <div className="space-y-4">
                  {itinerary.summary && (
                    <p className="text-sm text-[#252B29] bg-[#FFF9EF] rounded-xl p-4 border border-[#174C3C]/10 leading-relaxed">
                      {itinerary.summary}
                    </p>
                  )}

                  <div className="space-y-3">
                    {itinerary.days.map((day) => (
                      <article
                        key={day.dayId || day.dayNumber}
                        className="rounded-xl border border-[#174C3C]/12 bg-[#FFF9EF] p-4 sm:p-5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="font-display text-lg font-bold text-[#174C3C]">
                            Day {day.dayNumber}: {day.title}
                          </h3>
                          <span className="text-xs font-medium text-[#C96F48] tabular-nums">
                            {day.location}
                            {day.date ? ` · ${day.date}` : ''}
                          </span>
                        </div>

                        {day.description && (
                          <p className="text-sm text-[#252B29] leading-relaxed whitespace-pre-line">
                            {day.description}
                          </p>
                        )}

                        {day.activities.length > 0 && (
                          <p className="text-xs text-[#174C3C]">
                            <strong>Activities:</strong> {day.activities.join(' · ')}
                          </p>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#174C3C]/10 text-xs text-[#525B58]">
                          {day.meals && (
                            <p>
                              <strong className="text-[#174C3C]">Meals:</strong> {day.meals}
                            </p>
                          )}
                          {day.transport && (
                            <p>
                              <strong className="text-[#174C3C]">Transport:</strong> {day.transport}
                            </p>
                          )}
                          {day.accommodation && (
                            <p>
                              <strong className="text-[#174C3C]">Stay:</strong> {day.accommodation}
                            </p>
                          )}
                        </div>

                        {day.notes && (
                          <p className="text-xs text-[#525B58] italic">Notes: {day.notes}</p>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#525B58]">
                  Your detailed day-by-day itinerary has not been published yet. It will appear here as soon as our coordinator finalises your schedule.
                </p>
              )}
            </section>

            {/* Proposal History */}
            {booking.proposalHistory && booking.proposalHistory.length > 1 && (
              <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#174C3C]">
                  Proposal Version History
                </h2>
                <div className="space-y-3">
                  {[...booking.proposalHistory]
                    .sort((a, b) => b.version - a.version)
                    .map((prop) => (
                      <div
                        key={prop.version}
                        className="rounded-xl bg-[#FFF9EF] border border-[#174C3C]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#174C3C] tabular-nums">
                            Proposal v{prop.version} · {formatInr(prop.totalAmount)}
                          </p>
                          <p className="text-[#525B58] mt-0.5 tabular-nums">
                            Valid until {prop.expiresAt} · Decision: {prop.customerDecision}
                          </p>
                          {prop.customerDecisionNote && (
                            <p className="text-[#252B29] mt-1">
                              Note: {prop.customerDecisionNote}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* Submitted Trip & Traveller Configuration */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#174C3C]">
                Submitted Trip & Traveller Information
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-[#525B58]">Departure City</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5">{booking.departureCity}</dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Travel & Return Dates</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    {booking.travelDate}
                    {booking.returnDate ? ` → ${booking.returnDate}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Travellers</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    {booking.travellersCount} ({booking.adultsCount} adult
                    {booking.adultsCount > 1 ? 's' : ''}
                    {booking.childrenCount > 0
                      ? `, ${booking.childrenCount} child${booking.childrenCount > 1 ? 'ren' : ''}`
                      : ''}
                    )
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Preferred Transport</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5 capitalize">
                    <Car className="w-3.5 h-3.5 inline mr-1 text-[#E98B32]" aria-hidden="true" />
                    {booking.transportPreference}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Primary Contact</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5">
                    {booking.customerName} · {booking.customerEmail} · {booking.customerPhone}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Accommodation Preference</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5">
                    {booking.accommodationPreference || 'Standard package arrangement'}
                  </dd>
                </div>
              </dl>

              {booking.additionalTravellers && booking.additionalTravellers.length > 0 && (
                <div className="pt-3 border-t border-[#174C3C]/10 text-xs space-y-1.5">
                  <p className="font-semibold text-[#174C3C]">Co-Travellers Listed</p>
                  <ul className="space-y-1 text-[#252B29]">
                    {booking.additionalTravellers.map((t, i) => (
                      <li key={`${t.fullName}-${i}`} className="tabular-nums">
                        {t.fullName}
                        {t.age !== null ? ` (Age ${t.age})` : ''}
                        {t.notes ? ` — ${t.notes}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(booking.dietaryPreferences ||
                booking.accessibilityRequirements ||
                booking.specialRequirements) && (
                <div className="pt-3 border-t border-[#174C3C]/10 text-xs space-y-1.5 text-[#252B29]">
                  {booking.dietaryPreferences && (
                    <p>
                      <strong className="text-[#174C3C]">Dietary:</strong>{' '}
                      {booking.dietaryPreferences}
                    </p>
                  )}
                  {booking.accessibilityRequirements && (
                    <p>
                      <strong className="text-[#174C3C]">Accessibility:</strong>{' '}
                      {booking.accessibilityRequirements}
                    </p>
                  )}
                  {booking.specialRequirements && (
                    <p>
                      <strong className="text-[#174C3C]">Special Requests:</strong>{' '}
                      {booking.specialRequirements}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Razorpay Payment, Coupon & Receipts Section */}
            {booking.customerApprovalStatus === 'approved' &&
              booking.customerApprovedAmount !== null &&
              booking.customerApprovedAmount > 0 && (
                <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                      <span>Payment &amp; Official Receipts</span>
                    </h2>
                    <span className="text-xs font-semibold text-[#525B58]">
                      Approved Total: {formatInr(booking.customerApprovedAmount)}
                    </span>
                  </div>

                  {payments.length > 0 && (
                    <div className="space-y-3">
                      {payments.map((p) => (
                        <div
                          key={p.paymentId}
                          className="rounded-xl bg-[#FFF9EF] border border-[#174C3C]/15 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <p className="font-bold text-[#174C3C]">
                              Receipt #{p.receiptNumber} · {formatInr(p.amountInr)}
                              <span className="ml-2 uppercase text-[#C96F48]">{p.status}</span>
                            </p>
                            <p className="text-[#525B58]">
                              Razorpay Payment ID: <code className="font-mono">{p.razorpayPaymentId}</code>
                              {p.couponCode ? ` · Coupon: ${p.couponCode} (-${formatInr(p.discountInr)})` : ''}
                            </p>
                            {p.refundAmountInr > 0 && (
                              <p className="text-[#9B3B1E] font-medium">
                                Refunded: {formatInr(p.refundAmountInr)} ({p.refundId})
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => paymentService.downloadHtmlReceipt(p)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] font-semibold hover:bg-[#10372B] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Download Receipt</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {!payments.some((p) => p.status === 'paid') &&
                    booking.status !== 'cancelled' &&
                    booking.status !== 'rejected' && (
                      <div className="space-y-4 pt-2 border-t border-[#174C3C]/10">
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <div className="relative flex-1">
                            <Tag className="w-4 h-4 text-[#C96F48] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                            <input
                              type="text"
                              value={couponInput}
                              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                              placeholder="Enter coupon code (optional)"
                              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#174C3C]/20 bg-[#FFF9EF] text-sm font-mono uppercase"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const check = offerService.validateCouponForBooking({
                                offers: activeOffers,
                                codeInput: couponInput,
                                bookingAmountInr: booking.customerApprovedAmount || 0,
                                packageTier: booking.packageTier,
                              });
                              setCouponFeedback(check.message);
                              if (check.valid && check.offer) {
                                setAppliedOffer({
                                  offer: check.offer,
                                  discountInr: check.discountInr,
                                });
                              } else {
                                setAppliedOffer(null);
                              }
                            }}
                            className="px-4 h-10 rounded-lg border border-[#174C3C]/25 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] cursor-pointer"
                          >
                            Apply Coupon
                          </button>
                        </div>

                        {couponFeedback && (
                          <p
                            className={`text-xs font-medium ${
                              appliedOffer ? 'text-[#174C3C]' : 'text-[#9B3B1E]'
                            }`}
                          >
                            {couponFeedback}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#F7EFE2] p-4 border border-[#174C3C]/12">
                          <div className="text-xs space-y-0.5">
                            <p className="text-[#525B58]">Net Payable via Razorpay</p>
                            <p className="font-display text-xl font-bold text-[#174C3C] tabular-nums">
                              {formatInr(
                                Math.max(
                                  1,
                                  (booking.customerApprovedAmount || 0) -
                                    (appliedOffer?.discountInr || 0)
                                )
                              )}
                            </p>
                          </div>

                          {paymentConfigured ? (
                            <button
                              type="button"
                              disabled={paymentBusy}
                              onClick={async () => {
                                if (!currentUser || paymentBusy) return;
                                setPaymentBusy(true);
                                setPaymentNotice('');
                                try {
                                  const okScript = await loadRazorpayCheckoutScript();
                                  if (!okScript) {
                                    throw new Error('Failed to load Razorpay Checkout script.');
                                  }
                                  const order = await paymentService.createOrder(
                                    booking.bookingId,
                                    appliedOffer?.offer.offerId
                                  );
                                  const RazorpayCtor = (
                                    window as unknown as {
                                      Razorpay: new (opts: Record<string, unknown>) => {
                                        open: () => void;
                                      };
                                    }
                                  ).Razorpay;
                                  const rzp = new RazorpayCtor({
                                    key: order.keyId,
                                    amount: order.amountInr * 100,
                                    currency: 'INR',
                                    name: 'YatraNest',
                                    description: `${booking.bookingReference} · ${booking.packageName}`,
                                    order_id: order.orderId,
                                    prefill: {
                                      name: booking.customerName,
                                      email: booking.customerEmail,
                                      contact: booking.customerPhone,
                                    },
                                    theme: { color: '#174C3C' },
                                    handler: async (resp: {
                                      razorpay_order_id: string;
                                      razorpay_payment_id: string;
                                      razorpay_signature: string;
                                    }) => {
                                      try {
                                        const recorded =
                                          await paymentService.verifyAndRecordPayment({
                                            bookingId: booking.bookingId,
                                            bookingReference: booking.bookingReference,
                                            customerName: booking.customerName,
                                            customerEmail: booking.customerEmail,
                                            packageId: booking.packageId,
                                            packageName: booking.packageName,
                                            destinationName: booking.destinationName,
                                            razorpay_order_id: resp.razorpay_order_id,
                                            razorpay_payment_id: resp.razorpay_payment_id,
                                            razorpay_signature: resp.razorpay_signature,
                                            discountInr: order.discountInr,
                                            couponCode: order.couponCode,
                                          });
                                        setPayments((prev) => [recorded, ...prev]);
                                        setPaymentNotice(
                                          `Payment verified! Receipt #${recorded.receiptNumber} generated.`
                                        );
                                        void notificationService.createNotification({
                                          userId: currentUser.uid,
                                          type: 'payment',
                                          title: `Payment Confirmed (${booking.bookingReference})`,
                                          message: `INR ${recorded.amountInr.toLocaleString('en-IN')} paid via Razorpay (${recorded.receiptNumber}).`,
                                          link: `/my-trips/${booking.bookingId}`,
                                        });
                                      } catch (verifyErr) {
                                        setPaymentNotice(
                                          verifyErr instanceof Error
                                            ? verifyErr.message
                                            : 'Signature verification failed.'
                                        );
                                      } finally {
                                        setPaymentBusy(false);
                                      }
                                    },
                                    modal: {
                                      ondismiss: () => setPaymentBusy(false),
                                    },
                                  });
                                  rzp.open();
                                } catch (payErr) {
                                  setPaymentNotice(
                                    payErr instanceof Error
                                      ? payErr.message
                                      : 'Unable to initiate Razorpay payment.'
                                  );
                                  setPaymentBusy(false);
                                }
                              }}
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-sm font-bold cursor-pointer disabled:opacity-60"
                            >
                              <CreditCard className="w-4 h-4" aria-hidden="true" />
                              <span>{paymentBusy ? 'Opening Razorpay...' : 'Pay Online via Razorpay'}</span>
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-[#9B3B1E]">
                              Online Razorpay payment awaits server API key configuration (`RAZORPAY_KEY_ID` &amp; `RAZORPAY_KEY_SECRET`).
                            </span>
                          )}
                        </div>

                        {paymentNotice && (
                          <p className="text-xs font-semibold text-[#174C3C]">{paymentNotice}</p>
                        )}
                      </div>
                    )}
                </section>
              )}

            {/* Submit Verified Traveller Review (Confirmed Bookings Only) */}
            {booking.status === 'confirmed' && currentUser?.uid === booking.userId && (
              <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                  <Star className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                  <span>Share Your Verified Trip Review</span>
                </h2>
                {existingReviews.length > 0 && (
                  <div className="space-y-2">
                    {existingReviews.map((rev) => (
                      <div
                        key={rev.reviewId}
                        className="rounded-xl bg-[#FFF9EF] border border-[#174C3C]/10 p-3.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-[#174C3C]">
                            {rev.rating}/5 · {rev.title} ({rev.targetType})
                          </strong>
                          <span className="uppercase font-bold text-[#C96F48]">{rev.status}</span>
                        </div>
                        <p className="text-[#525B58]">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!currentUser || reviewSubmitting) return;
                    setReviewSubmitting(true);
                    setReviewFeedback('');
                    try {
                      const created = await reviewService.submitVerifiedReview({
                        authorName: booking.customerName,
                        bookingId: booking.bookingId,
                        targetType: reviewTargetType,
                        targetId:
                          reviewTargetType === 'package'
                            ? booking.packageId
                            : booking.destinationId,
                        targetSlug:
                          reviewTargetType === 'package'
                            ? booking.packageSlug
                            : booking.destinationName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                        targetName:
                          reviewTargetType === 'package'
                            ? booking.packageName
                            : booking.destinationName,
                        rating: reviewRating,
                        title: reviewTitle,
                        comment: reviewComment,
                        travelMonth: booking.travelDate.slice(0, 7),
                      });
                      setExistingReviews((prev) => [created, ...prev]);
                      setReviewTitle('');
                      setReviewComment('');
                      setReviewFeedback(
                        'Review submitted! It is queued for moderator verification before appearing publicly.'
                      );
                    } catch (err) {
                      setReviewFeedback(
                        err instanceof Error ? err.message : 'Unable to submit review.'
                      );
                    } finally {
                      setReviewSubmitting(false);
                    }
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                        Review Target
                      </label>
                      <select
                        value={reviewTargetType}
                        onChange={(e) => setReviewTargetType(e.target.value as ReviewTargetType)}
                        className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 bg-[#FFF9EF] text-xs font-semibold"
                      >
                        <option value="package">Package: {booking.packageName}</option>
                        <option value="destination">Destination: {booking.destinationName}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                        Star Rating
                      </label>
                      <select
                        value={reviewRating}
                        onChange={(e) => setReviewRating(Number(e.target.value))}
                        className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 bg-[#FFF9EF] text-xs font-semibold"
                      >
                        <option value={5}>5 Stars — Outstanding</option>
                        <option value={4}>4 Stars — Very Good</option>
                        <option value={3}>3 Stars — Good</option>
                        <option value={2}>2 Stars — Fair</option>
                        <option value={1}>1 Star — Needs Improvement</option>
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Headline of your review..."
                    className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 bg-white text-sm"
                  />
                  <textarea
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your honest experience with stays, coordinator support, and sightseeing..."
                    className="w-full p-3 rounded-lg border border-[#174C3C]/20 bg-white text-sm"
                  />
                  {reviewFeedback && (
                    <p className="text-xs font-semibold text-[#174C3C]">{reviewFeedback}</p>
                  )}
                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold hover:bg-[#10372B] disabled:opacity-60 cursor-pointer"
                  >
                    {reviewSubmitting ? 'Submitting...' : 'Submit Verified Review'}
                  </button>
                </form>
              </section>
            )}
          </div>

          {/* Right Column: Price Summary & Chronological Timeline */}
          <aside className="space-y-6 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#174C3C]">
                Pricing & Approval Summary
              </h2>
              <dl className="space-y-3 text-xs">
                <div className="flex justify-between gap-2 pb-2.5 border-b border-[#174C3C]/10">
                  <dt className="text-[#525B58]">Initial Baseline Estimate</dt>
                  <dd className="font-semibold text-[#174C3C] text-right tabular-nums">
                    {booking.initialEstimate?.summaryText || 'Price on request'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 pb-2.5 border-b border-[#174C3C]/10">
                  <dt className="text-[#525B58]">Latest Coordinator Proposal</dt>
                  <dd className="font-semibold text-[#174C3C] text-right tabular-nums">
                    {booking.finalQuotedAmount !== null
                      ? `${formatInr(booking.finalQuotedAmount)} (v${booking.proposalVersion})`
                      : 'Not quoted yet'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#525B58]">Customer-Approved Amount</dt>
                  <dd className="font-bold text-[#174C3C] text-right tabular-nums">
                    {booking.customerApprovedAmount !== null
                      ? formatInr(booking.customerApprovedAmount)
                      : 'Pending customer approval'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#174C3C]">
                Booking Timeline
              </h2>
              <BookingTimeline events={booking.timeline || []} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
