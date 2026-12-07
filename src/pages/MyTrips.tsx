import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarClock,
  Compass,
  Loader2,
  MapPin,
  Package,
  Search,
  Users,
} from 'lucide-react';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  isTripCompleted,
  listMyBookings,
} from '../services/bookingService';
import {
  ENQUIRY_STATUS_LABELS,
  listMyPackageEnquiries,
} from '../services/packageEnquiryService';
import { formatInr } from '../services/packageService';
import { BookingRecord, PackageEnquiryRecord } from '../types/travel';
import { BookingStatusBadge } from '../components/BookingStatusBadge';

type TripFilterTab =
  | 'all'
  | 'pending'
  | 'under_review'
  | 'awaiting_approval'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'closed_other';

export const MyTrips: React.FC = () => {
  useDocumentTitle('My Trips');
  const { currentUser } = useAuth();

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [enquiries, setEnquiries] = useState<PackageEnquiryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TripFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    if (!currentUser?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    Promise.all([
      listMyBookings(currentUser.uid),
      listMyPackageEnquiries(currentUser.uid),
    ])
      .then(([bkgList, enqList]) => {
        if (!active) return;
        setBookings(bkgList);
        setEnquiries(enqList);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load your trips right now.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser?.uid]);

  const counts = useMemo(() => {
    const c = {
      all: bookings.length,
      pending: 0,
      under_review: 0,
      awaiting_approval: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
      closed_other: 0,
    };
    bookings.forEach((b) => {
      if (b.status === 'pending') c.pending += 1;
      else if (b.status === 'under_review' || b.status === 'changes_requested') c.under_review += 1;
      else if (b.status === 'proposal_sent' || b.status === 'awaiting_customer_approval')
        c.awaiting_approval += 1;
      else if (b.status === 'confirmed') {
        if (isTripCompleted(b)) c.completed += 1;
        else c.confirmed += 1;
      } else if (b.status === 'cancelled' || b.status === 'cancellation_requested') {
        c.cancelled += 1;
      } else if (b.status === 'rejected' || b.status === 'expired') {
        c.closed_other += 1;
      }
    });
    return c;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (activeTab === 'pending' && b.status !== 'pending') return false;
      if (
        activeTab === 'under_review' &&
        b.status !== 'under_review' &&
        b.status !== 'changes_requested'
      ) {
        return false;
      }
      if (
        activeTab === 'awaiting_approval' &&
        b.status !== 'proposal_sent' &&
        b.status !== 'awaiting_customer_approval'
      ) {
        return false;
      }
      if (activeTab === 'confirmed' && (b.status !== 'confirmed' || isTripCompleted(b))) {
        return false;
      }
      if (activeTab === 'completed' && (b.status !== 'confirmed' || !isTripCompleted(b))) {
        return false;
      }
      if (
        activeTab === 'cancelled' &&
        b.status !== 'cancelled' &&
        b.status !== 'cancellation_requested'
      ) {
        return false;
      }
      if (activeTab === 'closed_other' && b.status !== 'rejected' && b.status !== 'expired') {
        return false;
      }

      if (q) {
        const hay = [
          b.bookingReference,
          b.packageName,
          b.destinationName,
          b.stateName,
          b.departureCity,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, activeTab, searchQuery]);

  // Enquiries that have not yet been converted into a formal booking request
  const linkedEnquiryIds = useMemo(
    () => new Set(bookings.map((b) => b.enquiryId).filter(Boolean) as string[]),
    [bookings]
  );

  const convertableEnquiries = useMemo(
    () =>
      enquiries.filter(
        (enq) => enq.status !== 'closed' && !linkedEnquiryIds.has(enq.enquiryId)
      ),
    [enquiries, linkedEnquiryIds]
  );

  const tabs: { id: TripFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Trips', count: counts.all },
    { id: 'pending', label: 'Pending Requests', count: counts.pending },
    { id: 'under_review', label: 'Under Review', count: counts.under_review },
    { id: 'awaiting_approval', label: 'Awaiting Approval', count: counts.awaiting_approval },
    { id: 'confirmed', label: 'Confirmed Trips', count: counts.confirmed },
    { id: 'completed', label: 'Completed Trips', count: counts.completed },
    { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
    { id: 'closed_other', label: 'Rejected / Expired', count: counts.closed_other },
  ];

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#C96F48] mb-1.5">
              Traveller Booking Workspace
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C] tracking-tight">
              My Trips & Bookings
            </h1>
            <p className="mt-2 text-sm text-[#525B58] max-w-2xl leading-relaxed">
              Review submitted booking requests, inspect itemised coordinator quotes, approve proposals, view confirmed itineraries, or manage cancellation requests.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/dashboard"
              className="px-4 py-2.5 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors whitespace-nowrap"
            >
              My Enquiries
            </Link>
            <Link
              to="/packages"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Request New Trip
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Status Tabs + Search */}
        <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter trips by status">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#174C3C] text-[#FFF9EF]'
                      : 'bg-[#FFF9EF] text-[#174C3C] border border-[#174C3C]/15 hover:bg-[#F7EFE2]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="relative max-w-md">
            <Search
              className="w-4 h-4 text-[#525B58] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by reference ID, package, or destination..."
              aria-label="Search bookings"
              className="w-full h-10 pl-10 pr-3 rounded-lg border border-[#174C3C]/20 text-sm bg-[#FFF9EF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
          </div>
        </div>

        {/* Booking List */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 py-16 flex items-center justify-center gap-3 text-sm text-[#525B58]">
            <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
            Loading your bookings...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="bg-white rounded-2xl border border-[#C96F48]/40 p-6 flex items-start gap-3 text-sm text-[#9B3B1E]"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 sm:p-12 border border-[#174C3C]/12 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#F7EFE2] text-[#174C3C] flex items-center justify-center">
              <CalendarClock className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#174C3C]">
              {bookings.length === 0 ? 'No booking requests yet' : 'No matching trips in this filter'}
            </h2>
            <p className="text-sm text-[#525B58] max-w-md mx-auto leading-relaxed">
              {bookings.length === 0
                ? 'Choose any Standard, Premium, or Luxury travel package to submit a formal booking request, or convert an existing enquiry below.'
                : 'Switch filter tabs or clear your search query to view all of your booking requests.'}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              {activeTab !== 'all' || searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
                    setSearchQuery('');
                  }}
                  className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold hover:bg-[#F7EFE2] cursor-pointer"
                >
                  Show All Trips
                </button>
              ) : null}
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors"
              >
                Explore Packages
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredBookings.map((booking) => {
              const latestMilestone =
                booking.timeline && booking.timeline.length > 0
                  ? booking.timeline[booking.timeline.length - 1]
                  : null;
              const completed = isTripCompleted(booking);
              const needsProposalDecision =
                (booking.status === 'proposal_sent' ||
                  booking.status === 'awaiting_customer_approval') &&
                booking.customerApprovalStatus === 'pending' &&
                booking.activeProposal;

              return (
                <article
                  key={booking.bookingId}
                  className="bg-white rounded-2xl border border-[#174C3C]/12 p-5 sm:p-6 space-y-4 hover:border-[#174C3C]/25 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-xs font-mono font-semibold text-[#C96F48] tabular-nums">
                          {booking.bookingReference}
                        </span>
                        <BookingStatusBadge
                          status={booking.status}
                          customerApprovalStatus={booking.customerApprovalStatus}
                          compact
                        />
                        {completed && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F7EFE2] text-[#174C3C] text-[11px] font-semibold border border-[#174C3C]/15">
                            Trip Completed
                          </span>
                        )}
                      </div>

                      <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                        <Link
                          to={`/my-trips/${booking.bookingId}`}
                          className="hover:text-[#E98B32] transition-colors"
                        >
                          {booking.packageName}
                        </Link>
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525B58]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
                          {booking.destinationName}, {booking.stateName}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
                          {booking.travelDate}
                          {booking.returnDate ? ` → ${booking.returnDate}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3.5 h-3.5 text-[#174C3C]" aria-hidden="true" />
                          {booking.travellersCount} traveller{booking.travellersCount > 1 ? 's' : ''}
                        </span>
                        <span>
                          {PACKAGE_TIER_LABELS[booking.packageTier]} · {booking.duration}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col sm:items-center lg:items-end justify-between gap-3 shrink-0">
                      <div className="lg:text-right">
                        {booking.customerApprovedAmount !== null ? (
                          <>
                            <p className="text-[11px] font-medium text-[#525B58]">
                              Approved Quote
                            </p>
                            <p className="font-display text-xl font-bold text-[#174C3C] tabular-nums">
                              {formatInr(booking.customerApprovedAmount)}
                            </p>
                          </>
                        ) : booking.finalQuotedAmount !== null ? (
                          <>
                            <p className="text-[11px] font-medium text-[#C96F48]">
                              Coordinator Proposal (v{booking.proposalVersion})
                            </p>
                            <p className="font-display text-xl font-bold text-[#174C3C] tabular-nums">
                              {formatInr(booking.finalQuotedAmount)}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-[11px] font-medium text-[#525B58]">
                              Initial Baseline Estimate
                            </p>
                            <p className="text-sm font-semibold text-[#174C3C] tabular-nums">
                              {booking.initialEstimate?.summaryText || 'Price on request'}
                            </p>
                          </>
                        )}
                      </div>

                      <Link
                        to={`/my-trips/${booking.bookingId}`}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          needsProposalDecision
                            ? 'bg-[#E98B32] hover:bg-[#D47822] text-[#252B29]'
                            : 'bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF]'
                        }`}
                      >
                        {needsProposalDecision ? 'Review & Decide Proposal' : 'View Trip Details'}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  {latestMilestone && (
                    <div className="pt-3 border-t border-[#174C3C]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B58]">
                      <span>
                        <strong className="text-[#174C3C]">Latest Update:</strong>{' '}
                        {latestMilestone.title} — {latestMilestone.description}
                      </span>
                      {booking.itineraryId && (
                        <Link
                          to={`/my-trips/${booking.bookingId}#itinerary`}
                          className="font-semibold text-[#C96F48] hover:text-[#174C3C] whitespace-nowrap"
                        >
                          View Day-by-Day Itinerary →
                        </Link>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Convertable Package Enquiries */}
        {convertableEnquiries.length > 0 && (
          <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                  Package Enquiries Ready to Book
                </h2>
                <p className="text-xs text-[#525B58] mt-1">
                  Enquiries remain exploratory until you explicitly review details and submit a formal booking request.
                </p>
              </div>
              <Link
                to="/dashboard"
                className="text-xs font-semibold text-[#174C3C] hover:text-[#E98B32] whitespace-nowrap"
              >
                Open Full Enquiry History →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {convertableEnquiries.slice(0, 4).map((enq) => (
                <div
                  key={enq.enquiryId}
                  className="rounded-xl border border-[#174C3C]/12 bg-[#FFF9EF] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#C96F48] tabular-nums">
                      {enq.referenceCode} · {ENQUIRY_STATUS_LABELS[enq.status]}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#174C3C]">
                      {enq.packageName}
                    </h3>
                    <p className="text-xs text-[#525B58]">
                      {enq.destinationName} · {enq.preferredTravelDate} · {enq.preferredDuration}
                    </p>
                    {enq.adminResponse && (
                      <p className="text-xs text-[#252B29] bg-white p-2.5 rounded-lg border border-[#174C3C]/10 mt-2">
                        <strong className="text-[#174C3C]">Coordinator:</strong>{' '}
                        {enq.adminResponse}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#174C3C]/10">
                    <span className="text-xs font-semibold text-[#174C3C] tabular-nums">
                      {enq.displayedEstimateSummary}
                    </span>
                    <Link
                      to={`/book/${enq.packageSlug}?enquiryId=${enq.enquiryId}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Proceed to Booking
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick Destination Discovery Footer */}
        <div className="p-5 rounded-2xl bg-[#F7EFE2] border border-[#174C3C]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Compass className="w-5 h-5 text-[#C96F48] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-[#174C3C]">Planning your next Indian journey?</p>
              <p className="text-xs text-[#525B58] mt-0.5">
                Compare curated Standard, Premium, and Luxury packages with transparent coordinator-verified quotes.
              </p>
            </div>
          </div>
          <Link
            to="/packages"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#174C3C]/25 bg-white text-xs font-semibold text-[#174C3C] hover:bg-[#174C3C] hover:text-[#FFF9EF] transition-colors whitespace-nowrap shrink-0"
          >
            Explore All Packages
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};
