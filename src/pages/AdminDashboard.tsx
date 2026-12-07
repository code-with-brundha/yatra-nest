import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Download,
  IndianRupee,
  Loader2,
  MapPin,
  Shield,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { UserProfile, listUsersForAdmin } from '../services/userService';
import {
  AdminAnalyticsSnapshot,
  analyticsService,
  downloadCsvFile,
} from '../services/analyticsService';
import { formatInr } from '../services/packageService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AdminHeaderNav } from '../components/AdminHeaderNav';

export const AdminDashboard: React.FC<{ section?: 'overview' | 'bookings' }> = ({
  section = 'overview',
}) => {
  useDocumentTitle('Admin Workspace · Analytics & Overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (section !== 'overview') {
      setLoading(false);
      return;
    }

    let active = true;
    async function load() {
      try {
        const [userList, snapshot] = await Promise.all([
          listUsersForAdmin(50),
          analyticsService.loadAdminAnalytics(),
        ]);
        if (active) {
          setUsers(userList);
          setAnalytics(snapshot);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load admin analytics and directory.'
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
  }, [section]);

  const handleExportBookingsCsv = () => {
    if (!analytics) return;
    downloadCsvFile(
      `yatranest-bookings-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Reference',
        'Customer Name',
        'Customer Email',
        'Package',
        'Destination',
        'Travel Date',
        'Travellers',
        'Status',
        'Quoted INR',
        'Payment Status',
      ],
      analytics.bookings.map((b) => {
        const tx = analytics.payments.find((p) => p.bookingId === b.bookingId);
        return [
          b.bookingReference,
          b.customerName,
          b.customerEmail,
          b.packageName,
          b.destinationName,
          b.travelDate,
          b.travellersCount,
          b.status,
          b.finalQuotedAmount ?? b.initialEstimate?.amount ?? '',
          tx ? tx.status : 'unpaid',
        ];
      })
    );
  };

  const handleExportPaymentsCsv = () => {
    if (!analytics) return;
    downloadCsvFile(
      `yatranest-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Receipt Number',
        'Booking Ref',
        'Customer Name',
        'Customer Email',
        'Destination',
        'Package',
        'Amount INR',
        'Refund INR',
        'Status',
        'Razorpay Payment ID',
        'Paid At',
      ],
      analytics.payments.map((p) => [
        p.receiptNumber,
        p.bookingReference,
        p.customerName,
        p.customerEmail,
        p.destinationName,
        p.packageName,
        p.amountInr,
        p.refundAmountInr ?? 0,
        p.status,
        p.razorpayPaymentId || '',
        p.paidAtIso || '',
      ])
    );
  };

  const handleExportCustomersCsv = () => {
    if (!analytics) return;
    downloadCsvFile(
      `yatranest-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Customer Name', 'Email', 'Total Bookings', 'Confirmed Trips', 'Net Spend INR'],
      analytics.customerInsights.map((c) => [
        c.customerName,
        c.customerEmail,
        c.bookingsCount,
        c.confirmedCount,
        c.totalSpentInr,
      ])
    );
  };

  const maxMonthlyBookings = Math.max(
    1,
    ...(analytics?.monthlyMetrics.map((m) => m.bookingsCount) || [1])
  );
  const maxMonthlyRevenue = Math.max(
    1,
    ...(analytics?.monthlyMetrics.map((m) => m.paidInr) || [1])
  );

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <p className="text-sm font-medium text-[#C96F48] mb-1 inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" aria-hidden="true" />
            Authorised Administrator Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
            YatraNest Admin Portal
          </h1>
        </div>

        <AdminHeaderNav />

        {section === 'overview' && (
          <>
            {loading ? (
              <div className="bg-white rounded-2xl border border-[#174C3C]/12 py-14 flex items-center justify-center gap-2 text-sm text-[#525B58]">
                <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
                Loading live Firestore analytics & accounts...
              </div>
            ) : loadError ? (
              <div className="bg-white rounded-2xl border border-[#C96F48]/30 p-6">
                <p className="text-sm text-[#9B3B1E]">{loadError}</p>
              </div>
            ) : (
              <>
                {/* Revenue & Operations KPIs */}
                {analytics && (
                  <section aria-label="Revenue and booking analytics" className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                        Revenue & Booking Intelligence
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleExportBookingsCsv}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          Bookings CSV
                        </button>
                        <button
                          type="button"
                          onClick={handleExportPaymentsCsv}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          Payments CSV
                        </button>
                        <button
                          type="button"
                          onClick={handleExportCustomersCsv}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          Customers CSV
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 space-y-1">
                        <p className="text-[11px] font-medium text-[#525B58] flex items-center gap-1">
                          <IndianRupee className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
                          Net Revenue
                        </p>
                        <p className="font-display text-2xl font-bold text-[#174C3C] tabular-nums">
                          {formatInr(analytics.netRevenueInr)}
                        </p>
                      </div>

                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 space-y-1">
                        <p className="text-[11px] font-medium text-[#525B58]">Gross Paid</p>
                        <p className="font-display text-2xl font-bold text-[#174C3C] tabular-nums">
                          {formatInr(analytics.grossPaidInr)}
                        </p>
                      </div>

                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 space-y-1">
                        <p className="text-[11px] font-medium text-[#525B58]">Refunded</p>
                        <p className="font-display text-2xl font-bold text-[#9B3B1E] tabular-nums">
                          {formatInr(analytics.refundedInr)}
                        </p>
                      </div>

                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 space-y-1">
                        <p className="text-[11px] font-medium text-[#525B58] flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5 text-[#174C3C]" aria-hidden="true" />
                          Confirmed / Conv.
                        </p>
                        <p className="font-display text-2xl font-bold text-[#174C3C] tabular-nums">
                          {analytics.confirmedBookings}/{analytics.totalBookings}{' '}
                          <span className="text-sm font-semibold text-[#C96F48]">
                            ({analytics.conversionRatePercent}%)
                          </span>
                        </p>
                      </div>

                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 space-y-1">
                        <p className="text-[11px] font-medium text-[#525B58]">Avg Order Value</p>
                        <p className="font-display text-2xl font-bold text-[#174C3C] tabular-nums">
                          {formatInr(analytics.averageOrderValueInr)}
                        </p>
                      </div>

                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 space-y-1">
                        <p className="text-[11px] font-medium text-[#525B58] flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
                          Verified Reviews
                        </p>
                        <p className="font-display text-2xl font-bold text-[#174C3C] tabular-nums">
                          {analytics.approvedReviewsCount}
                        </p>
                      </div>
                    </div>

                    {/* Monthly Trends + Top Destinations */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-lg font-bold text-[#174C3C]">
                            Monthly Bookings & Net Revenue (Last 6 Months)
                          </h3>
                          <span className="text-[11px] text-[#525B58]">Live Firestore</span>
                        </div>
                        {analytics.monthlyMetrics.length === 0 ? (
                          <p className="text-sm text-[#525B58] py-6">
                            No monthly booking or payment records yet.
                          </p>
                        ) : (
                          <div className="space-y-3.5">
                            {analytics.monthlyMetrics.map((m) => (
                              <div key={m.monthKey} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[#174C3C]">{m.label}</span>
                                  <span className="text-[#525B58] tabular-nums">
                                    {m.bookingsCount} booking{m.bookingsCount === 1 ? '' : 's'} ·{' '}
                                    <strong className="text-[#174C3C]">
                                      {formatInr(m.paidInr)}
                                    </strong>
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div className="h-2.5 rounded-full bg-[#F7EFE2] overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#174C3C]"
                                      style={{
                                        width: `${Math.max(
                                          6,
                                          Math.round((m.bookingsCount / maxMonthlyBookings) * 100)
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                  <div className="h-2.5 rounded-full bg-[#F7EFE2] overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#E98B32]"
                                      style={{
                                        width: `${
                                          m.paidInr > 0
                                            ? Math.max(
                                                6,
                                                Math.round((m.paidInr / maxMonthlyRevenue) * 100)
                                              )
                                            : 0
                                        }%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                            <div className="flex items-center gap-4 pt-2 text-[11px] text-[#525B58]">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#174C3C]" />
                                Bookings volume
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#E98B32]" />
                                Net INR collected
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-lg font-bold text-[#174C3C] flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                            Top Destinations by Demand
                          </h3>
                          <span className="text-[11px] text-[#525B58] tabular-nums">
                            {analytics.pendingBookings} active · {analytics.cancelledBookings}{' '}
                            closed/cancelled
                          </span>
                        </div>
                        {analytics.topDestinations.length === 0 ? (
                          <p className="text-sm text-[#525B58] py-6">
                            Destination demand metrics will appear once customers submit bookings.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-[#174C3C]/12 text-[#525B58]">
                                  <th className="py-2 pr-3 font-semibold">Destination</th>
                                  <th className="py-2 pr-3 font-semibold">Requests</th>
                                  <th className="py-2 pr-3 font-semibold">Confirmed</th>
                                  <th className="py-2 font-semibold text-right">Net Paid</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#174C3C]/8">
                                {analytics.topDestinations.map((d) => (
                                  <tr key={d.destinationName}>
                                    <td className="py-2.5 pr-3 font-semibold text-[#174C3C]">
                                      {d.destinationName}
                                    </td>
                                    <td className="py-2.5 pr-3 tabular-nums">{d.bookingsCount}</td>
                                    <td className="py-2.5 pr-3 tabular-nums">{d.confirmedCount}</td>
                                    <td className="py-2.5 font-semibold text-right tabular-nums text-[#174C3C]">
                                      {formatInr(d.paidInr)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Customer Insights Table */}
                    {analytics.customerInsights.length > 0 && (
                      <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-display text-lg font-bold text-[#174C3C]">
                            Top Customer Insights
                          </h3>
                          <span className="text-xs text-[#525B58] tabular-nums">
                            Top {analytics.customerInsights.length} travellers by spend & bookings
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-[#174C3C]/12 text-[#525B58]">
                                <th className="py-2.5 pr-4 font-semibold">Traveller</th>
                                <th className="py-2.5 pr-4 font-semibold">Email</th>
                                <th className="py-2.5 pr-4 font-semibold">Bookings</th>
                                <th className="py-2.5 pr-4 font-semibold">Confirmed</th>
                                <th className="py-2.5 font-semibold text-right">Total Spent</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#174C3C]/8">
                              {analytics.customerInsights.map((c) => (
                                <tr key={c.userId}>
                                  <td className="py-2.5 pr-4 font-semibold text-[#174C3C]">
                                    {c.customerName}
                                  </td>
                                  <td className="py-2.5 pr-4 text-[#525B58]">{c.customerEmail}</td>
                                  <td className="py-2.5 pr-4 tabular-nums">{c.bookingsCount}</td>
                                  <td className="py-2.5 pr-4 tabular-nums">{c.confirmedCount}</td>
                                  <td className="py-2.5 font-semibold text-right tabular-nums text-[#174C3C]">
                                    {formatInr(c.totalSpentInr)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}
                  </section>
                )}

                {/* Registered Accounts Directory */}
                <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-xl font-semibold text-[#174C3C] flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                      Registered Accounts
                    </h2>
                    <span className="text-xs text-[#525B58] tabular-nums">
                      Showing up to 50 recent profiles
                    </span>
                  </div>

                  {users.length === 0 ? (
                    <p className="text-sm text-[#525B58]">No user profiles found yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-[#174C3C]/12 text-xs text-[#525B58]">
                            <th className="py-3 pr-4 font-semibold">Full Name</th>
                            <th className="py-3 pr-4 font-semibold">Email</th>
                            <th className="py-3 pr-4 font-semibold">Role</th>
                            <th className="py-3 pr-4 font-semibold">Status</th>
                            <th className="py-3 font-semibold">Welcome Email</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#174C3C]/8">
                          {users.map((u) => (
                            <tr key={u.uid}>
                              <td className="py-3 pr-4 font-medium text-[#174C3C]">{u.fullName}</td>
                              <td className="py-3 pr-4 text-[#525B58]">{u.email}</td>
                              <td className="py-3 pr-4">{u.role}</td>
                              <td className="py-3 pr-4">{u.accountStatus}</td>
                              <td className="py-3">{u.welcomeEmailStatus}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {section === 'bookings' && (
          <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#174C3C]">
              Booking Management Queue
            </h2>
            <p className="text-sm text-[#525B58] max-w-2xl leading-relaxed">
              Manage submitted customer booking requests, send versioned quote proposals, confirm
              customer-approved bookings, handle cancellation requests, and publish trip itineraries.
            </p>
            <NavLink
              to="/admin/bookings"
              className="inline-flex items-center px-4 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors"
            >
              Open Booking Management Queue
            </NavLink>
          </section>
        )}
      </div>
    </div>
  );
};
