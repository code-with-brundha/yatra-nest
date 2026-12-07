import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Shield,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  BOOKING_STATUS_LABELS,
  listAllBookingsForAdmin,
} from '../services/bookingService';
import { formatInr } from '../services/packageService';
import { BookingRecord, BookingStatus } from '../types/travel';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { AdminHeaderNav } from '../components/AdminHeaderNav';

const PAGE_SIZE = 10;

function formatFirestoreDate(ts: unknown): string {
  if (!ts) return 'Recent';
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return 'Recent';
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const AdminBookings: React.FC = () => {
  useDocumentTitle('Booking Queue · Admin');

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [travelDateFilter, setTravelDateFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'travel_asc'>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listAllBookingsForAdmin()
      .then((list) => {
        if (active) setBookings(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load booking requests.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    return {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      underReview: bookings.filter(
        (b) => b.status === 'under_review' || b.status === 'changes_requested'
      ).length,
      awaitingApproval: bookings.filter(
        (b) => b.status === 'proposal_sent' || b.status === 'awaiting_customer_approval'
      ).length,
      confirmed: bookings.filter((b) => b.status === 'confirmed').length,
      cancellations: bookings.filter((b) => b.status === 'cancellation_requested').length,
      rejected: bookings.filter((b) => b.status === 'rejected').length,
    };
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (travelDateFilter && b.travelDate !== travelDateFilter) return false;
      if (q) {
        const hay = [
          b.bookingReference,
          b.customerName,
          b.customerEmail,
          b.customerPhone,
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

    return [...list].sort((a, b) => {
      if (sortOrder === 'oldest') {
        return toMillis(a.createdAt) - toMillis(b.createdAt);
      }
      if (sortOrder === 'travel_asc') {
        return (a.travelDate || '').localeCompare(b.travelDate || '');
      }
      return toMillis(b.createdAt) - toMillis(a.createdAt);
    });
  }, [bookings, searchQuery, statusFilter, travelDateFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, travelDateFilter, sortOrder]);

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Admin Navigation */}
        <div>
          <p className="text-sm font-medium text-[#C96F48] mb-1 inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" aria-hidden="true" />
            Authorised Administrator Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
            Booking Management Queue
          </h1>
        </div>

        <AdminHeaderNav />

        {/* 7 Summary KPI Cards */}
        <section
          aria-label="Booking metrics"
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3"
        >
          {[
            { label: 'Total Requests', value: stats.total, accent: 'text-[#174C3C]' },
            { label: 'Pending', value: stats.pending, accent: 'text-[#C96F48]' },
            { label: 'Under Review', value: stats.underReview, accent: 'text-[#174C3C]' },
            { label: 'Awaiting Approval', value: stats.awaitingApproval, accent: 'text-[#9B5212]' },
            { label: 'Confirmed', value: stats.confirmed, accent: 'text-[#174C3C]' },
            { label: 'Cancellations', value: stats.cancellations, accent: 'text-[#9B3B1E]' },
            { label: 'Rejected', value: stats.rejected, accent: 'text-[#525B58]' },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white rounded-xl border border-[#174C3C]/12 p-4 space-y-1"
            >
              <p className="text-[11px] font-medium text-[#525B58]">{item.label}</p>
              <p className={`font-display text-2xl font-bold tabular-nums ${item.accent}`}>
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* Search & Filter Controls */}
        <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search
              className="w-4 h-4 text-[#525B58] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ref, customer name, email, or destination..."
              aria-label="Search bookings"
              className="w-full h-10 pl-10 pr-3 rounded-lg border border-[#174C3C]/20 text-sm bg-[#FFF9EF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by booking status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'all')}
              className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(BOOKING_STATUS_LABELS) as BookingStatus[]).map((st) => (
                <option key={st} value={st}>
                  {BOOKING_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="Filter by travel date"
              value={travelDateFilter}
              onChange={(e) => setTravelDateFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Sort bookings"
              value={sortOrder}
              onChange={(e) =>
                setSortOrder(e.target.value as 'newest' | 'oldest' | 'travel_asc')
              }
              className="w-full h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="travel_asc">Earliest Travel Date</option>
            </select>
          </div>
        </section>

        {/* Booking Table */}
        <section className="bg-white rounded-2xl border border-[#174C3C]/12 overflow-hidden">
          {loading ? (
            <div className="py-14 flex items-center justify-center gap-3 text-sm text-[#525B58]">
              <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
              Loading booking queue...
            </div>
          ) : error ? (
            <div className="p-6 flex items-start gap-3 text-sm text-[#9B3B1E]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="font-display text-xl font-semibold text-[#174C3C]">
                No booking requests match these filters
              </p>
              <p className="text-xs text-[#525B58]">
                Clear search or date filters to inspect all submitted customer bookings.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FFF9EF] border-b border-[#174C3C]/12 text-[#525B58]">
                      <th className="py-3.5 px-4 font-semibold">Reference</th>
                      <th className="py-3.5 px-4 font-semibold">Customer</th>
                      <th className="py-3.5 px-4 font-semibold">Package & Destination</th>
                      <th className="py-3.5 px-4 font-semibold">Travel Date</th>
                      <th className="py-3.5 px-4 font-semibold">Travellers</th>
                      <th className="py-3.5 px-4 font-semibold">Transport</th>
                      <th className="py-3.5 px-4 font-semibold">Quoted / Est.</th>
                      <th className="py-3.5 px-4 font-semibold">Requested</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#174C3C]/8 text-[#252B29]">
                    {paginated.map((b) => (
                      <tr key={b.bookingId} className="hover:bg-[#FFF9EF]/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#C96F48] tabular-nums whitespace-nowrap">
                          {b.bookingReference}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#174C3C]">{b.customerName}</p>
                          <p className="text-[11px] text-[#525B58]">{b.customerEmail}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#174C3C]">{b.packageName}</p>
                          <p className="text-[11px] text-[#525B58]">
                            {b.destinationName}, {b.stateName}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                          {b.travelDate}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                          {b.travellersCount} ({b.adultsCount}A
                          {b.childrenCount > 0 ? `+${b.childrenCount}C` : ''})
                        </td>
                        <td className="py-3.5 px-4 capitalize whitespace-nowrap">
                          {b.transportPreference}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap font-semibold text-[#174C3C]">
                          {b.finalQuotedAmount !== null
                            ? `${formatInr(b.finalQuotedAmount)} (v${b.proposalVersion})`
                            : b.initialEstimate?.amount !== null &&
                                b.initialEstimate?.amount !== undefined
                              ? `Est. ${formatInr(b.initialEstimate.amount)}`
                              : 'On request'}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap text-[#525B58]">
                          {formatFirestoreDate(b.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <BookingStatusBadge
                            status={b.status}
                            customerApprovalStatus={b.customerApprovalStatus}
                            compact
                          />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Link
                            to={`/admin/bookings/${b.bookingId}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] font-semibold whitespace-nowrap transition-colors"
                          >
                            Manage
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="px-4 py-3.5 bg-[#FFF9EF] border-t border-[#174C3C]/12 flex flex-wrap items-center justify-between gap-3 text-xs text-[#525B58]">
                <span className="tabular-nums">
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}{' '}
                  bookings
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#174C3C]/20 bg-white text-[#174C3C] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <span className="tabular-nums font-semibold text-[#174C3C]">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#174C3C]/20 bg-white text-[#174C3C] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
