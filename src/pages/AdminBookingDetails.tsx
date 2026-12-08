import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Lock,
  Mail,
  Map as MapIcon,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Shield,
  Trash2,
  XCircle,
} from 'lucide-react';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  calculateProposalTotal,
  confirmBookingForAdmin,
  CUSTOMER_APPROVAL_LABELS,
  getAdminBookingNotes,
  getBookingById,
  listBookingEmailLogs,
  markBookingUnderReviewForAdmin,
  processCancellationForAdmin,
  rejectBookingForAdmin,
  saveAdminBookingNotes,
  sendBookingProposalForAdmin,
  syncExpiredProposalIfNeeded,
} from '../services/bookingService';
import { triggerBookingEmailEvent } from '../services/emailService';
import {
  getBookingItinerary,
  saveBookingItineraryForAdmin,
} from '../services/itineraryService';
import { notificationService } from '../services/notificationService';
import {
  formatInr,
  getPackageByIdForAdmin,
} from '../services/packageService';
import { paymentService } from '../services/paymentService';
import {
  BookingEmailLogRecord,
  BookingItineraryRecord,
  BookingProposalBreakdown,
  BookingRecord,
  ItineraryDayItem,
  PaymentRecord,
  TravelPackageRecord,
} from '../types/travel';
import { getTodayIsoDate } from '../utils/validation';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { BookingTimeline } from '../components/BookingTimeline';

function defaultExpiryDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  return d.toISOString().split('T')[0];
}

export const AdminBookingDetails: React.FC = () => {
  const { bookingId = '' } = useParams<{ bookingId: string }>();
  const { currentUser } = useAuth();

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [pkg, setPkg] = useState<TravelPackageRecord | null>(null);
  const [itinerary, setItinerary] = useState<BookingItineraryRecord | null>(null);
  const [emailLogs, setEmailLogs] = useState<BookingEmailLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Private Admin Notes State
  const [adminNotesText, setAdminNotesText] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Proposal Builder State
  const [breakdown, setBreakdown] = useState<BookingProposalBreakdown>({
    accommodationCost: 0,
    transportationCost: 0,
    mealCost: 0,
    sightseeingCost: 0,
    activityCost: 0,
    additionalCharges: 0,
    taxes: 0,
    discount: 0,
  });
  const [inclusionsText, setInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [importantTerms, setImportantTerms] = useState('');
  const [proposalExpiry, setProposalExpiry] = useState(defaultExpiryDate);
  const [messageToCustomer, setMessageToCustomer] = useState('');
  const [sendingProposal, setSendingProposal] = useState(false);

  // Lifecycle Confirm / Reject State
  const [confirmationNote, setConfirmationNote] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  // Cancellation Decision State
  const [cancelResponse, setCancelResponse] = useState('');
  const [cancelFeeInput, setCancelFeeInput] = useState('');
  const [cancelTerms, setCancelTerms] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  // Itinerary Editor State
  const [itinerarySummary, setItinerarySummary] = useState('');
  const [itineraryDays, setItineraryDays] = useState<ItineraryDayItem[]>([]);
  const [savingItinerary, setSavingItinerary] = useState(false);

  // Retry Email State
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);

  // Payment & Refund Management State
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [refundReasons, setRefundReasons] = useState<Record<string, string>>({});
  const [refundBusyId, setRefundBusyId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useDocumentTitle(
    booking ? `${booking.bookingReference} · Admin Booking` : 'Manage Booking · Admin'
  );

  const refreshEmailLogs = async (id: string) => {
    try {
      const logs = await listBookingEmailLogs(id);
      setEmailLogs(logs);
    } catch {
      // ignore non-critical log refresh errors
    }
  };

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
          b.activeProposal.expiresAtMs <= Date.now()
        ) {
          const synced = await syncExpiredProposalIfNeeded(bookingId);
          if (synced) b = synced;
        }
        if (!active) return;
        setBooking(b);

        if (b) {
          const [notesRec, itinRec, pkgRec, logsRec, payRec] = await Promise.all([
            getAdminBookingNotes(bookingId).catch(() => null),
            getBookingItinerary(bookingId).catch(() => null),
            getPackageByIdForAdmin(b.packageId).catch(() => null),
            listBookingEmailLogs(bookingId).catch(() => []),
            paymentService.listPaymentsByBooking(bookingId).catch(() => []),
          ]);
          if (!active) return;

          setAdminNotesText(notesRec?.notes || '');
          setItinerary(itinRec);
          setPkg(pkgRec);
          setEmailLogs(logsRec);
          setPayments(payRec);

          if (itinRec) {
            setItinerarySummary(itinRec.summary || '');
            setItineraryDays(itinRec.days || []);
          }

          if (b.activeProposal) {
            setBreakdown({ ...b.activeProposal.breakdown });
            setInclusionsText((b.activeProposal.inclusions || []).join('\n'));
            setExclusionsText((b.activeProposal.exclusions || []).join('\n'));
            setImportantTerms(b.activeProposal.importantTerms || '');
            setProposalExpiry(
              b.activeProposal.expiresAt >= getTodayIsoDate()
                ? b.activeProposal.expiresAt
                : defaultExpiryDate()
            );
            setMessageToCustomer(b.activeProposal.messageToCustomer || '');
          } else if (pkgRec) {
            const inc: string[] = [];
            if (pkgRec.accommodation?.included) {
              inc.push(
                pkgRec.accommodation.description ||
                  `${PACKAGE_TIER_LABELS[pkgRec.accommodation.type]} accommodation`
              );
            }
            if (pkgRec.meals?.included) {
              inc.push(pkgRec.meals.description || 'Configured meal plan');
            }
            if (pkgRec.sightseeing?.included) {
              inc.push(pkgRec.sightseeing.description || 'Guided sightseeing');
            }
            inc.push(...(pkgRec.additionalInclusions || []));
            setInclusionsText(inc.filter(Boolean).join('\n'));
            setExclusionsText((pkgRec.exclusions || []).join('\n'));
            setImportantTerms(
              [...(pkgRec.travelConditions || []), pkgRec.importantNotes || '']
                .filter(Boolean)
                .join('\n')
            );
          }
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load booking record.'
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
  }, [bookingId]);

  const computedTotal = useMemo(() => calculateProposalTotal(breakdown), [breakdown]);

  if (loading) {
    return (
      <div className="py-16 bg-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center gap-3 text-sm text-[#525B58]">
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
          <AlertCircle className="w-10 h-10 text-[#9B3B1E] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            {loadError ? 'Unable to Open Booking' : 'Booking Not Found'}
          </h1>
          <p className="text-sm text-[#525B58]">
            {loadError || 'This booking ID does not exist.'}
          </p>
          <Link
            to="/admin/bookings"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Booking Queue
          </Link>
        </div>
      </div>
    );
  }

  const isTerminal =
    booking.status === 'confirmed' ||
    booking.status === 'cancelled' ||
    booking.status === 'rejected';
  const canConfirm =
    booking.customerApprovalStatus === 'approved' &&
    booking.customerApprovedAmount !== null &&
    booking.status !== 'confirmed' &&
    booking.status !== 'cancelled' &&
    booking.status !== 'rejected';

  const handleSaveNotes = async () => {
    if (!currentUser || savingNotes) return;
    setSavingNotes(true);
    setFeedback(null);
    try {
      await saveAdminBookingNotes(booking.bookingId, currentUser.uid, adminNotesText);
      setFeedback({
        type: 'success',
        text: 'Private admin notes saved to isolated admin-only storage.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save private admin notes.',
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleMarkUnderReview = async () => {
    if (lifecycleBusy) return;
    setLifecycleBusy(true);
    setFeedback(null);
    try {
      const res = await markBookingUnderReviewForAdmin(booking.bookingId);
      setBooking(res.booking);
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: 'success',
        text: `Status moved to Under Review.${
          res.emailResult.delivered || res.emailResult.alreadySent
            ? ' Customer notified by email.'
            : ` Note: Email delivery failed (${res.emailResult.errorMessage || 'check email service'}).`
        }`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    } finally {
      setLifecycleBusy(false);
    }
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || sendingProposal || isTerminal) return;
    setSendingProposal(true);
    setFeedback(null);
    try {
      const inclusions = inclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const exclusions = exclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await sendBookingProposalForAdmin(booking.bookingId, currentUser.uid, {
        breakdown,
        inclusions,
        exclusions,
        importantTerms,
        expiresAt: proposalExpiry,
        messageToCustomer,
      });
      setBooking(res.booking);
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: 'success',
        text: `Proposal v${res.booking.proposalVersion} (${formatInr(
          res.booking.finalQuotedAmount || 0
        )}) saved and sent for customer approval.${
          res.emailResult.delivered || res.emailResult.alreadySent
            ? ' Customer email delivered.'
            : ` Email status: ${res.emailResult.errorMessage || 'Failed to send'}.`
        }`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send proposal.',
      });
    } finally {
      setSendingProposal(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (lifecycleBusy || !canConfirm) return;
    setLifecycleBusy(true);
    setFeedback(null);
    try {
      const res = await confirmBookingForAdmin(booking.bookingId, confirmationNote);
      setBooking(res.booking);
      setConfirmationNote('');
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: 'success',
        text: `Booking ${booking.bookingReference} is now CONFIRMED.${
          res.emailResult.delivered || res.emailResult.alreadySent
            ? ' Confirmation email sent to customer.'
            : ` Note: Email delivery failed (${res.emailResult.errorMessage || 'check logs'}).`
        }`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to confirm booking.',
      });
    } finally {
      setLifecycleBusy(false);
    }
  };

  const handleRejectBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleBusy) return;
    setLifecycleBusy(true);
    setFeedback(null);
    try {
      const res = await rejectBookingForAdmin(booking.bookingId, rejectReason);
      setBooking(res.booking);
      setRejectOpen(false);
      setRejectReason('');
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: 'success',
        text: `Booking ${booking.bookingReference} marked Rejected.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to reject booking.',
      });
    } finally {
      setLifecycleBusy(false);
    }
  };

  const handleProcessCancellation = async (decision: 'approved' | 'rejected') => {
    if (!currentUser || cancelBusy) return;
    setCancelBusy(true);
    setFeedback(null);
    try {
      const parsedFee = cancelFeeInput.trim() === '' ? null : Number(cancelFeeInput);
      const res = await processCancellationForAdmin(
        booking.bookingId,
        currentUser.uid,
        decision,
        cancelResponse,
        parsedFee,
        cancelTerms
      );
      setBooking(res.booking);
      setCancelResponse('');
      setCancelFeeInput('');
      setCancelTerms('');
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: 'success',
        text:
          decision === 'approved'
            ? 'Cancellation approved and booking updated to Cancelled.'
            : 'Cancellation request declined and booking restored to active status.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to process cancellation.',
      });
    } finally {
      setCancelBusy(false);
    }
  };

  const addItineraryDay = () => {
    const nextNum = itineraryDays.length + 1;
    let suggestedDate = '';
    if (booking.travelDate) {
      const base = new Date(`${booking.travelDate}T00:00:00Z`);
      if (!Number.isNaN(base.getTime())) {
        base.setUTCDate(base.getUTCDate() + (nextNum - 1));
        suggestedDate = base.toISOString().split('T')[0];
      }
    }
    setItineraryDays((prev) => [
      ...prev,
      {
        dayId: `day-${Date.now()}-${nextNum}`,
        dayNumber: nextNum,
        date: suggestedDate,
        title: `Day ${nextNum} in ${booking.destinationName}`,
        description: '',
        location: booking.destinationName,
        activities: [],
        meals: '',
        transport: '',
        accommodation: '',
        notes: '',
      },
    ]);
  };

  const moveItineraryDay = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= itineraryDays.length) return;
    const copy = [...itineraryDays];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setItineraryDays(copy.map((d, i) => ({ ...d, dayNumber: i + 1 })));
  };

  const removeItineraryDay = (index: number) => {
    setItineraryDays((prev) =>
      prev.filter((_, i) => i !== index).map((d, i) => ({ ...d, dayNumber: i + 1 }))
    );
  };

  const updateItineraryDay = (index: number, patch: Partial<ItineraryDayItem>) => {
    setItineraryDays((prev) =>
      prev.map((d, i) => (i === index ? { ...d, ...patch } : d))
    );
  };

  const handleSaveItinerary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingItinerary) return;
    setSavingItinerary(true);
    setFeedback(null);
    try {
      const res = await saveBookingItineraryForAdmin({
        booking,
        summary: itinerarySummary,
        days: itineraryDays,
      });
      setItinerary(res.itinerary);
      const updatedBooking = await getBookingById(booking.bookingId);
      if (updatedBooking) setBooking(updatedBooking);
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: 'success',
        text: `Itinerary (${res.itinerary.days.length} days) saved and visible to the customer.${
          res.emailResult.delivered || res.emailResult.alreadySent
            ? ' Customer notified by email.'
            : ''
        }`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save trip itinerary.',
      });
    } finally {
      setSavingItinerary(false);
    }
  };

  const handleRetryEmail = async (log: BookingEmailLogRecord) => {
    if (retryingLogId) return;
    setRetryingLogId(log.logId);
    setFeedback(null);
    try {
      const res = await triggerBookingEmailEvent({
        bookingId: booking.bookingId,
        bookingReference: booking.bookingReference,
        bookingUserId: booking.userId,
        customerEmail: booking.customerEmail,
        eventType: log.eventType,
        idempotencyKey: log.idempotencyKey,
        statusLabel: booking.status,
        summaryText: `Retry delivery for ${booking.bookingReference} (${booking.packageName})`,
        nextSteps: 'View the latest updates in YatraNest My Trips.',
        forceRetry: true,
      });
      await refreshEmailLogs(booking.bookingId);
      setFeedback({
        type: res.delivered || res.alreadySent ? 'success' : 'error',
        text:
          res.delivered || res.alreadySent
            ? `Email retry succeeded for ${log.eventType}.`
            : `Email retry failed: ${res.errorMessage || 'Email service unavailable.'}`,
      });
    } finally {
      setRetryingLogId(null);
    }
  };

  const costField = (
    label: string,
    key: keyof BookingProposalBreakdown,
    isDiscount = false
  ) => (
    <div>
      <label className="block text-[11px] font-semibold text-[#174C3C] mb-1">
        {label}
      </label>
      <input
        type="number"
        min={0}
        step={100}
        disabled={isTerminal}
        value={breakdown[key]}
        onChange={(e) => {
          const val = Math.max(0, Math.round(Number(e.target.value) || 0));
          setBreakdown((prev) => ({ ...prev, [key]: val }));
        }}
        className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32] ${
          isDiscount ? 'border-[#C96F48]/40 text-[#9B3B1E]' : 'border-[#174C3C]/20'
        }`}
      />
    </div>
  );

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <Link
              to="/admin/bookings"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Booking Queue
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C96F48]">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                Admin Console
              </span>
              <span className="text-sm font-mono font-bold text-[#174C3C] tabular-nums">
                {booking.bookingReference}
              </span>
              <BookingStatusBadge
                status={booking.status}
                customerApprovalStatus={booking.customerApprovalStatus}
              />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
              {booking.customerName} — {booking.packageName}
            </h1>
            <p className="text-xs text-[#525B58] tabular-nums">
              {booking.destinationName}, {booking.stateName} · {booking.travelDate}
              {booking.returnDate ? ` → ${booking.returnDate}` : ''} · {booking.travellersCount}{' '}
              travellers · Proposal v{booking.proposalVersion} (
              {CUSTOMER_APPROVAL_LABELS[booking.customerApprovalStatus]})
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!isTerminal && booking.status === 'pending' && (
              <button
                type="button"
                disabled={lifecycleBusy}
                onClick={handleMarkUnderReview}
                className="px-4 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Mark Under Review
              </button>
            )}
            {!isTerminal && (
              <button
                type="button"
                disabled={lifecycleBusy}
                onClick={() => setRejectOpen((v) => !v)}
                className="px-4 py-2.5 rounded-lg border border-[#C96F48]/40 text-[#9B3B1E] hover:bg-[#C96F48]/10 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Reject Request
              </button>
            )}
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`p-4 rounded-2xl border flex items-start gap-3 text-sm ${
              feedback.type === 'success'
                ? 'bg-[#F7EFE2] border-[#174C3C]/25 text-[#174C3C]'
                : 'bg-[#C96F48]/12 border-[#C96F48]/40 text-[#9B3B1E]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Reject Form */}
        {rejectOpen && !isTerminal && (
          <form
            onSubmit={handleRejectBooking}
            className="bg-white rounded-2xl border border-[#C96F48]/40 p-6 space-y-3"
          >
            <h2 className="font-display text-lg font-bold text-[#9B3B1E]">
              Reject Booking Request
            </h2>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              maxLength={2000}
              placeholder="Provide a transparent reason visible to the customer (e.g. Dates sold out at partner lodge)..."
              className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={lifecycleBusy}
                className="px-4 py-2 rounded-lg bg-[#9B3B1E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Confirm Rejection
              </button>
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Final Confirmation Bar */}
        {booking.status !== 'confirmed' &&
          booking.status !== 'cancelled' &&
          booking.status !== 'rejected' && (
            <section
              className={`rounded-2xl border p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                canConfirm
                  ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]'
                  : 'bg-white text-[#174C3C] border-[#174C3C]/15'
              }`}
            >
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold">
                  Final Booking Confirmation Gate
                </h2>
                <p
                  className={`text-xs leading-relaxed ${
                    canConfirm ? 'text-[#FFF9EF]/85' : 'text-[#525B58]'
                  }`}
                >
                  {canConfirm
                    ? `Customer accepted Proposal v${booking.proposalVersion} for ${formatInr(
                        booking.customerApprovedAmount || 0
                      )}. Verify arrangements and click Confirm Booking.`
                    : 'A booking cannot be confirmed until you issue an itemised proposal and the customer explicitly accepts it.'}
                </p>
              </div>

              {canConfirm && (
                <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                  <input
                    type="text"
                    value={confirmationNote}
                    onChange={(e) => setConfirmationNote(e.target.value)}
                    placeholder="Optional confirmation note..."
                    maxLength={350}
                    className="h-10 px-3 rounded-lg bg-white text-[#252B29] text-xs min-w-[220px]"
                  />
                  <button
                    type="button"
                    disabled={lifecycleBusy}
                    onClick={handleConfirmBooking}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Confirm Booking
                  </button>
                </div>
              )}
            </section>
          )}

        {/* Cancellation Processing Panel */}
        {(booking.status === 'cancellation_requested' || booking.cancellationRequest) && (
          <section className="bg-white rounded-2xl border border-[#C96F48]/40 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#9B3B1E]">
                Cancellation Request Review
              </h2>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9B3B1E]">
                Decision: {booking.cancellationRequest?.adminDecision || 'pending'}
              </span>
            </div>

            {booking.cancellationRequest && (
              <div className="rounded-xl bg-[#FFF9EF] border border-[#174C3C]/12 p-4 text-xs space-y-1">
                <p>
                  <strong className="text-[#174C3C]">Customer Reason:</strong>{' '}
                  {booking.cancellationRequest.reason}
                </p>
                {booking.cancellationRequest.additionalComments && (
                  <p className="text-[#525B58]">
                    Comments: {booking.cancellationRequest.additionalComments}
                  </p>
                )}
              </div>
            )}

            {booking.status === 'cancellation_requested' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="adm-cancel-fee"
                      className="block text-xs font-semibold text-[#174C3C] mb-1"
                    >
                      Verified Cancellation Charge (INR, optional)
                    </label>
                    <input
                      id="adm-cancel-fee"
                      type="number"
                      min={0}
                      value={cancelFeeInput}
                      onChange={(e) => setCancelFeeInput(e.target.value)}
                      placeholder="Leave blank if none / ₹0"
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adm-cancel-terms"
                      className="block text-xs font-semibold text-[#174C3C] mb-1"
                    >
                      Cancellation Terms Note
                    </label>
                    <input
                      id="adm-cancel-terms"
                      type="text"
                      value={cancelTerms}
                      onChange={(e) => setCancelTerms(e.target.value)}
                      maxLength={2000}
                      placeholder="e.g. Supplier refund processing timeline or credit terms"
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="adm-cancel-resp"
                    className="block text-xs font-semibold text-[#174C3C] mb-1"
                  >
                    Customer-Visible Response *
                  </label>
                  <textarea
                    id="adm-cancel-resp"
                    rows={2}
                    value={cancelResponse}
                    onChange={(e) => setCancelResponse(e.target.value)}
                    maxLength={2000}
                    placeholder="Explain approval or why cancellation cannot be approved under package terms..."
                    className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={cancelBusy}
                    onClick={() => void handleProcessCancellation('approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#9B3B1E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Approve Cancellation
                  </button>
                  <button
                    type="button"
                    disabled={cancelBusy}
                    onClick={() => void handleProcessCancellation('rejected')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-xs font-semibold hover:bg-[#F7EFE2] cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    Reject Cancellation Request
                  </button>
                </div>
              </div>
            ) : (
              booking.cancellationRequest?.adminResponse && (
                <div className="text-xs space-y-1 text-[#252B29]">
                  <p>
                    <strong>Admin Response:</strong>{' '}
                    {booking.cancellationRequest.adminResponse}
                  </p>
                  {booking.cancellationRequest.cancellationFeeInr !== null && (
                    <p className="tabular-nums font-semibold text-[#9B3B1E]">
                      Configured Cancellation Charge:{' '}
                      {formatInr(booking.cancellationRequest.cancellationFeeInr)}
                    </p>
                  )}
                </div>
              )
            )}
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left 2 Columns: Customer Request, Proposal Builder, Itinerary Editor */}
          <div className="lg:col-span-2 space-y-6">
            {/* Request & Package Verification Overview */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                  Booking Request Details
                </h2>
                {booking.enquiryId && (
                  <span className="text-xs font-mono text-[#C96F48] font-semibold">
                    Linked Enquiry: {booking.enquiryId}
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-[#525B58]">Customer Contact</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5">
                    {booking.customerName} · {booking.customerEmail} · {booking.customerPhone}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Package & Configured Tier</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5">
                    {booking.packageName} ({PACKAGE_TIER_LABELS[booking.packageTier]})
                    {pkg?.pricing?.basePrice
                      ? ` · Catalog Base ${formatInr(pkg.pricing.basePrice)}`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Departure & Dates</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5 tabular-nums">
                    From {booking.departureCity} · {booking.travelDate}
                    {booking.returnDate ? ` → ${booking.returnDate}` : ''} ({booking.duration})
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Travellers & Transport</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5 tabular-nums capitalize">
                    {booking.travellersCount} ({booking.adultsCount} adults,{' '}
                    {booking.childrenCount} children) · {booking.transportPreference}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Accommodation Preference</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5">
                    {booking.accommodationPreference || 'Standard package stay'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#525B58]">Initial Customer Baseline Estimate</dt>
                  <dd className="font-semibold text-[#174C3C] mt-0.5 tabular-nums">
                    {booking.initialEstimate?.summaryText || 'Price on request'}
                  </dd>
                </div>
              </dl>

              {booking.additionalTravellers.length > 0 && (
                <div className="pt-3 border-t border-[#174C3C]/10 text-xs">
                  <p className="font-semibold text-[#174C3C] mb-1">Co-Travellers</p>
                  <ul className="space-y-1 text-[#252B29]">
                    {booking.additionalTravellers.map((t, i) => (
                      <li key={i} className="tabular-nums">
                        {t.fullName}
                        {t.age !== null ? ` · Age ${t.age}` : ''}
                        {t.notes ? ` · ${t.notes}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(booking.emergencyContact?.name || booking.emergencyContact?.phone) && (
                <p className="text-xs text-[#525B58]">
                  <strong className="text-[#174C3C]">Emergency Contact:</strong>{' '}
                  {booking.emergencyContact.name} ({booking.emergencyContact.relation || 'Contact'}
                  ) · {booking.emergencyContact.phone}
                </p>
              )}

              {(booking.dietaryPreferences ||
                booking.accessibilityRequirements ||
                booking.specialRequirements) && (
                <div className="pt-3 border-t border-[#174C3C]/10 text-xs space-y-1 text-[#252B29]">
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

              {booking.customerChangeOrDeclineReason && (
                <div className="p-3.5 rounded-xl bg-[#E98B32]/12 border border-[#E98B32]/35 text-xs">
                  <p className="font-semibold text-[#7A4B11]">
                    Latest Customer Feedback on Proposal
                  </p>
                  <p className="text-[#252B29] mt-0.5">
                    {booking.customerChangeOrDeclineReason}
                  </p>
                </div>
              )}
            </section>

            {/* Quote & Proposal Builder */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                    Quote & Proposal Builder (Next: v{booking.proposalVersion + 1})
                  </h2>
                  <p className="text-xs text-[#525B58] mt-1">
                    Submitting creates a versioned quote proposal and emails the customer for explicit approval.
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] text-[#525B58]">Calculated Total</p>
                  <p className="font-display text-2xl font-bold text-[#174C3C] tabular-nums">
                    {formatInr(computedTotal)}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSendProposal} className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {costField('Accommodation (₹)', 'accommodationCost')}
                  {costField('Transportation (₹)', 'transportationCost')}
                  {costField('Meals (₹)', 'mealCost')}
                  {costField('Sightseeing (₹)', 'sightseeingCost')}
                  {costField('Activities (₹)', 'activityCost')}
                  {costField('Additional Charges (₹)', 'additionalCharges')}
                  {costField('Taxes & Fees (₹)', 'taxes')}
                  {costField('Discount (₹)', 'discount', true)}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="prop-inc"
                      className="block text-xs font-semibold text-[#174C3C] mb-1"
                    >
                      Inclusions (one per line)
                    </label>
                    <textarea
                      id="prop-inc"
                      rows={4}
                      disabled={isTerminal}
                      value={inclusionsText}
                      onChange={(e) => setInclusionsText(e.target.value)}
                      className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prop-exc"
                      className="block text-xs font-semibold text-[#174C3C] mb-1"
                    >
                      Exclusions (one per line)
                    </label>
                    <textarea
                      id="prop-exc"
                      rows={4}
                      disabled={isTerminal}
                      value={exclusionsText}
                      onChange={(e) => setExclusionsText(e.target.value)}
                      className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="prop-exp"
                      className="block text-xs font-semibold text-[#174C3C] mb-1"
                    >
                      Proposal Expiry Date *
                    </label>
                    <input
                      id="prop-exp"
                      type="date"
                      min={getTodayIsoDate()}
                      disabled={isTerminal}
                      value={proposalExpiry}
                      onChange={(e) => setProposalExpiry(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prop-msg"
                      className="block text-xs font-semibold text-[#174C3C] mb-1"
                    >
                      Message to Customer
                    </label>
                    <input
                      id="prop-msg"
                      type="text"
                      disabled={isTerminal}
                      value={messageToCustomer}
                      onChange={(e) => setMessageToCustomer(e.target.value)}
                      maxLength={2000}
                      placeholder="Summary of confirmed lodges, vehicle type, or adjustments..."
                      className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="prop-terms"
                    className="block text-xs font-semibold text-[#174C3C] mb-1"
                  >
                    Important Terms & Notes
                  </label>
                  <textarea
                    id="prop-terms"
                    rows={2}
                    disabled={isTerminal}
                    value={importantTerms}
                    onChange={(e) => setImportantTerms(e.target.value)}
                    maxLength={3000}
                    className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                  />
                </div>

                {!isTerminal && (
                  <button
                    type="submit"
                    disabled={sendingProposal || computedTotal <= 0}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    {sendingProposal
                      ? 'Sending Proposal...'
                      : booking.proposalVersion > 0
                        ? `Send Revised Proposal v${booking.proposalVersion + 1}`
                        : 'Send Proposal v1 to Customer'}
                  </button>
                )}
              </form>
            </section>

            {/* Day-by-Day Itinerary Manager */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                    <MapIcon className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                    Trip Itinerary Manager
                  </h2>
                  <p className="text-xs text-[#525B58] mt-1">
                    Add, edit, or reorder daily schedule entries published directly to the customer’s trip view.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addItineraryDay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32]/20 text-[#174C3C] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Day {itineraryDays.length + 1}
                </button>
              </div>

              <form onSubmit={handleSaveItinerary} className="space-y-4">
                <div>
                  <label
                    htmlFor="itin-summary"
                    className="block text-xs font-semibold text-[#174C3C] mb-1"
                  >
                    Overall Itinerary Summary
                  </label>
                  <textarea
                    id="itin-summary"
                    rows={2}
                    value={itinerarySummary}
                    onChange={(e) => setItinerarySummary(e.target.value)}
                    maxLength={2000}
                    placeholder="High-level route summary, pickup notes, or seasonal guidance..."
                    className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                  />
                </div>

                {itineraryDays.length === 0 ? (
                  <p className="text-xs text-[#525B58] bg-[#FFF9EF] rounded-xl p-4 border border-[#174C3C]/10">
                    No days configured yet. Click “Add Day 1” above to create a day-by-day itinerary.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {itineraryDays.map((day, index) => (
                      <div
                        key={day.dayId || index}
                        className="rounded-xl border border-[#174C3C]/15 bg-[#FFF9EF] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[#174C3C]">
                            Day {day.dayNumber}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveItineraryDay(index, -1)}
                              aria-label={`Move Day ${day.dayNumber} up`}
                              className="p-1.5 rounded border border-[#174C3C]/15 bg-white text-[#174C3C] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === itineraryDays.length - 1}
                              onClick={() => moveItineraryDay(index, 1)}
                              aria-label={`Move Day ${day.dayNumber} down`}
                              className="p-1.5 rounded border border-[#174C3C]/15 bg-white text-[#174C3C] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItineraryDay(index)}
                              aria-label={`Remove Day ${day.dayNumber}`}
                              className="p-1.5 rounded border border-[#C96F48]/30 bg-white text-[#9B3B1E] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            placeholder="Day Title *"
                            value={day.title}
                            onChange={(e) =>
                              updateItineraryDay(index, { title: e.target.value })
                            }
                            maxLength={140}
                            className="sm:col-span-2 h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                          />
                          <input
                            type="date"
                            value={day.date}
                            onChange={(e) =>
                              updateItineraryDay(index, { date: e.target.value })
                            }
                            className="h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs tabular-nums bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Location"
                            value={day.location}
                            onChange={(e) =>
                              updateItineraryDay(index, { location: e.target.value })
                            }
                            maxLength={140}
                            className="h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Activities (comma-separated)"
                            value={day.activities.join(', ')}
                            onChange={(e) =>
                              updateItineraryDay(index, {
                                activities: e.target.value
                                  .split(',')
                                  .map((a) => a.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                          />
                        </div>

                        <textarea
                          rows={2}
                          placeholder="Day description & sightseeing details"
                          value={day.description}
                          onChange={(e) =>
                            updateItineraryDay(index, { description: e.target.value })
                          }
                          maxLength={2000}
                          className="w-full p-2.5 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            placeholder="Meals (e.g. Breakfast & Dinner)"
                            value={day.meals}
                            onChange={(e) =>
                              updateItineraryDay(index, { meals: e.target.value })
                            }
                            maxLength={300}
                            className="h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Transport (e.g. Private Innova)"
                            value={day.transport}
                            onChange={(e) =>
                              updateItineraryDay(index, { transport: e.target.value })
                            }
                            maxLength={300}
                            className="h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Accommodation"
                            value={day.accommodation}
                            onChange={(e) =>
                              updateItineraryDay(index, { accommodation: e.target.value })
                            }
                            maxLength={300}
                            className="h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                          />
                        </div>

                        <input
                          type="text"
                          placeholder="Optional day notes (e.g. check-in timings)"
                          value={day.notes}
                          onChange={(e) =>
                            updateItineraryDay(index, { notes: e.target.value })
                          }
                          maxLength={1000}
                          className="w-full h-9 px-3 rounded-lg border border-[#174C3C]/20 text-xs bg-white"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingItinerary}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  {savingItinerary
                    ? 'Saving Itinerary...'
                    : itinerary
                      ? 'Update & Publish Itinerary'
                      : 'Publish Itinerary'}
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: Private Admin Notes, Email Logs, Timeline */}
          <aside className="space-y-6">
            {/* Private Admin Notes */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-[#174C3C] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#C96F48]" aria-hidden="true" />
                  Private Admin Notes
                </h2>
                <span className="text-[11px] font-semibold text-[#C96F48]">
                  Admin Only
                </span>
              </div>
              <p className="text-[11px] text-[#525B58] leading-relaxed">
                Stored in an admin-restricted Firestore collection (`bookingAdminNotes`). Never readable or visible to customers.
              </p>
              <textarea
                rows={4}
                value={adminNotesText}
                onChange={(e) => setAdminNotesText(e.target.value)}
                maxLength={5000}
                placeholder="Supplier quotes, hotel confirmation IDs, margin notes, call summaries..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-xs bg-[#FFF9EF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
              <button
                type="button"
                disabled={savingNotes}
                onClick={handleSaveNotes}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                {savingNotes ? 'Saving Notes...' : 'Save Private Notes'}
              </button>
            </section>

            {/* Proposal History Summary */}
            {booking.proposalHistory.length > 0 && (
              <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#174C3C]">
                  Proposal History
                </h2>
                <div className="space-y-2.5 text-xs">
                  {[...booking.proposalHistory]
                    .sort((a, b) => b.version - a.version)
                    .map((p) => (
                      <div
                        key={p.version}
                        className="rounded-xl bg-[#FFF9EF] p-3 border border-[#174C3C]/10"
                      >
                        <div className="flex justify-between font-semibold text-[#174C3C] tabular-nums">
                          <span>Version {p.version}</span>
                          <span>{formatInr(p.totalAmount)}</span>
                        </div>
                        <p className="text-[11px] text-[#525B58] mt-0.5 tabular-nums">
                          Expires {p.expiresAt} · Decision: {p.customerDecision}
                        </p>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* Email Delivery Log & Retry */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-3">
              <h2 className="font-display text-xl font-bold text-[#174C3C] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                Email Delivery Log
              </h2>
              {emailLogs.length === 0 ? (
                <p className="text-xs text-[#525B58]">
                  No email notification records logged yet for this booking.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {emailLogs.map((log) => (
                    <div
                      key={log.logId}
                      className="rounded-xl bg-[#FFF9EF] p-3 border border-[#174C3C]/10 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#174C3C]">{log.eventType}</span>
                        <span
                          className={`font-semibold uppercase text-[10px] ${
                            log.status === 'sent' ? 'text-[#174C3C]' : 'text-[#9B3B1E]'
                          }`}
                        >
                          {log.status} ({log.attempts}x)
                        </span>
                      </div>
                      <p className="text-[11px] text-[#525B58] truncate">
                        To: {log.recipientEmail}
                      </p>
                      {log.status === 'failed' && (
                        <>
                          {log.errorMessage && (
                            <p className="text-[11px] text-[#9B3B1E]">{log.errorMessage}</p>
                          )}
                          <button
                            type="button"
                            disabled={retryingLogId === log.logId}
                            onClick={() => void handleRetryEmail(log)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#E98B32] text-[#252B29] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            {retryingLogId === log.logId ? 'Retrying...' : 'Retry Email'}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Payments & Razorpay Refunds */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-3">
              <h2 className="font-display text-xl font-bold text-[#174C3C] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                Razorpay Payments &amp; Refunds
              </h2>
              {payments.length === 0 ? (
                <p className="text-xs text-[#525B58]">
                  No Razorpay payments recorded for this booking yet.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  {payments.map((p) => (
                    <div
                      key={p.paymentId}
                      className="rounded-xl bg-[#FFF9EF] p-3.5 border border-[#174C3C]/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#174C3C]">
                          {formatInr(p.amountInr)} · #{p.receiptNumber}
                        </strong>
                        <span className="uppercase font-bold text-[#C96F48]">{p.status}</span>
                      </div>
                      <p className="text-[11px] text-[#525B58] break-all">
                        ID: {p.razorpayPaymentId}
                      </p>
                      <button
                        type="button"
                        onClick={() => paymentService.downloadHtmlReceipt(p)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#174C3C] hover:text-[#E98B32] cursor-pointer"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        Download Receipt
                      </button>

                      {p.status === 'paid' && (
                        <div className="pt-2 border-t border-[#174C3C]/10 space-y-2">
                          <input
                            type="text"
                            placeholder="Refund reason (optional)..."
                            value={refundReasons[p.paymentId] || ''}
                            onChange={(e) =>
                              setRefundReasons({
                                ...refundReasons,
                                [p.paymentId]: e.target.value,
                              })
                            }
                            className="w-full h-8 px-2.5 rounded border border-[#174C3C]/20 bg-white text-xs"
                          />
                          <button
                            type="button"
                            disabled={refundBusyId === p.paymentId}
                            onClick={async () => {
                              setRefundBusyId(p.paymentId);
                              setFeedback(null);
                              try {
                                const res = await paymentService.processRefund({
                                  paymentId: p.paymentId,
                                  refundAmountInr: p.amountInr,
                                  reason:
                                    refundReasons[p.paymentId] ||
                                    'Administrator approved refund',
                                });
                                setPayments((prev) =>
                                  prev.map((item) =>
                                    item.paymentId === p.paymentId
                                      ? {
                                          ...item,
                                          status: res.status,
                                          refundId: res.refundId,
                                          refundAmountInr: res.refundAmountInr,
                                          refundedAtIso: res.refundedAtIso,
                                        }
                                      : item
                                  )
                                );
                                void notificationService.createNotification({
                                  userId: booking.userId,
                                  type: 'payment',
                                  title: `Refund Processed (${booking.bookingReference})`,
                                  message: `INR ${res.refundAmountInr.toLocaleString('en-IN')} refund initiated via Razorpay (${res.refundId}).`,
                                  link: `/my-trips/${booking.bookingId}`,
                                });
                                setFeedback({
                                  type: 'success',
                                  text: `Razorpay refund ${res.refundId} processed (${formatInr(
                                    res.refundAmountInr
                                  )}).`,
                                });
                              } catch (err) {
                                setFeedback({
                                  type: 'error',
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to process Razorpay refund.',
                                });
                              } finally {
                                setRefundBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#9B3B1E] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            {refundBusyId === p.paymentId
                              ? 'Refunding...'
                              : 'Issue Full Razorpay Refund'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Timeline */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#174C3C]">
                Booking Timeline
              </h2>
              <BookingTimeline events={booking.timeline || []} />
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
};
