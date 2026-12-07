import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Save,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import {
  ENQUIRY_STATUS_LABELS,
  listAllPackageEnquiriesForAdmin,
  updatePackageEnquiryForAdmin,
} from '../services/packageEnquiryService';
import {
  PackageEnquiryRecord,
  PackageEnquiryStatus,
} from '../types/travel';
import { AdminHeaderNav } from '../components/AdminHeaderNav';

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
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

export const AdminPackageEnquiries: React.FC = () => {
  useDocumentTitle('Package Enquiries · Admin');

  const [enquiries, setEnquiries] = useState<PackageEnquiryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PackageEnquiryStatus | 'all'>('all');
  const [destinationFilter, setDestinationFilter] = useState('all');
  const [packageFilter, setPackageFilter] = useState('all');

  const [activeEnquiry, setActiveEnquiry] = useState<PackageEnquiryRecord | null>(null);
  const [editStatus, setEditStatus] = useState<PackageEnquiryStatus>('pending');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [editAdminResponse, setEditAdminResponse] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await listAllPackageEnquiriesForAdmin();
      setEnquiries(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load customer package enquiries.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const destinationOptions = useMemo(() => {
    const map = new Map<string, string>();
    enquiries.forEach((e) => {
      if (!map.has(e.destinationId)) {
        map.set(e.destinationId, e.destinationName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [enquiries]);

  const packageOptions = useMemo(() => {
    const map = new Map<string, string>();
    enquiries.forEach((e) => {
      if (!map.has(e.packageId)) {
        map.set(e.packageId, e.packageName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [enquiries]);

  const stats = useMemo(() => {
    return {
      total: enquiries.length,
      pending: enquiries.filter((e) => e.status === 'pending').length,
      underReview: enquiries.filter((e) => e.status === 'under_review').length,
      responded: enquiries.filter((e) => e.status === 'responded').length,
      closed: enquiries.filter((e) => e.status === 'closed').length,
    };
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (destinationFilter !== 'all' && item.destinationId !== destinationFilter) {
        return false;
      }
      if (packageFilter !== 'all' && item.packageId !== packageFilter) return false;
      if (q) {
        const hay = `${item.referenceCode} ${item.customerName} ${item.customerEmail} ${item.packageName} ${item.destinationName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enquiries, searchQuery, statusFilter, destinationFilter, packageFilter]);

  const openEditor = (enq: PackageEnquiryRecord) => {
    setActiveEnquiry(enq);
    setEditStatus(enq.status);
    setEditAdminNotes(enq.adminNotes || '');
    setEditAdminResponse(enq.adminResponse || '');
  };

  const handleSaveEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEnquiry) return;
    setSaving(true);
    setFeedback(null);

    try {
      await updatePackageEnquiryForAdmin(activeEnquiry.enquiryId, {
        status: editStatus,
        adminNotes: editAdminNotes.trim(),
        adminResponse: editAdminResponse.trim(),
      });
      setEnquiries((prev) =>
        prev.map((item) =>
          item.enquiryId === activeEnquiry.enquiryId
            ? {
                ...item,
                status: editStatus,
                adminNotes: editAdminNotes.trim(),
                adminResponse: editAdminResponse.trim(),
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: `Updated enquiry ${activeEnquiry.referenceCode} (${ENQUIRY_STATUS_LABELS[editStatus]}).`,
      });
      setActiveEnquiry(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save enquiry update.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Header */}
        <div>
          <p className="text-sm font-medium text-[#C96F48] mb-1 inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" aria-hidden="true" />
            Authorised Administrator Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
            Customer Package Enquiries
          </h1>
        </div>

        <AdminHeaderNav />

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Total Enquiries</p>
            <p className="font-display text-2xl font-bold text-[#174C3C] mt-1 tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Pending Review</p>
            <p className="font-display text-2xl font-bold text-[#C96F48] mt-1 tabular-nums">
              {stats.pending}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Under Review</p>
            <p className="font-display text-2xl font-bold text-[#E98B32] mt-1 tabular-nums">
              {stats.underReview}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Responded</p>
            <p className="font-display text-2xl font-bold text-[#174C3C] mt-1 tabular-nums">
              {stats.responded}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 col-span-2 lg:col-span-1">
            <p className="text-xs font-medium text-[#525B58]">Closed</p>
            <p className="font-display text-2xl font-bold text-[#525B58] mt-1 tabular-nums">
              {stats.closed}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="md:col-span-2 relative">
            <Search
              className="w-4 h-4 text-[#525B58] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reference code, customer, or package..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as PackageEnquiryStatus | 'all')
            }
            aria-label="Filter by status"
            className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Review</option>
            <option value="under_review">Under Review</option>
            <option value="responded">Responded</option>
            <option value="closed">Closed</option>
          </select>

          <select
            value={destinationFilter}
            onChange={(e) => setDestinationFilter(e.target.value)}
            aria-label="Filter by destination"
            className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white"
          >
            <option value="all">All Destinations</option>
            {destinationOptions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={packageFilter}
            onChange={(e) => setPackageFilter(e.target.value)}
            aria-label="Filter by package"
            className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white"
          >
            <option value="all">All Packages</option>
            {packageOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl p-4 border flex items-start gap-2.5 text-sm ${
              feedback.type === 'error'
                ? 'bg-[#C96F48]/10 border-[#C96F48]/40 text-[#9B3B1E]'
                : 'bg-[#174C3C]/8 border-[#174C3C]/25 text-[#174C3C]'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-12 flex items-center justify-center gap-2 text-sm text-[#525B58]">
            <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
            Loading customer enquiries...
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-[#C96F48]/30 p-8 text-center">
            <p className="text-sm text-[#9B3B1E] mb-4">{error}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-10 text-center space-y-3">
            <MessageSquare className="w-9 h-9 text-[#E98B32] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              {enquiries.length === 0
                ? 'No package enquiries submitted yet'
                : 'No enquiries match the selected filters'}
            </h2>
            <p className="text-sm text-[#525B58] max-w-lg mx-auto">
              Verified travellers who submit enquiries from public package detail pages appear here for coordinator review.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((enq) => (
              <article
                key={enq.enquiryId}
                className="bg-white rounded-2xl border border-[#174C3C]/12 p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#C96F48] tabular-nums">
                      {enq.referenceCode} · Submitted {formatTimestamp(enq.createdAt)} ·{' '}
                      <span className="text-[#174C3C]">
                        {ENQUIRY_STATUS_LABELS[enq.status]}
                      </span>
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#174C3C]">
                      <Link
                        to={`/packages/${enq.packageSlug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-[#E98B32] transition-colors"
                      >
                        {enq.packageName}
                      </Link>
                    </h2>
                    <p className="text-xs text-[#525B58]">
                      {enq.destinationName}, {enq.stateName} ·{' '}
                      {PACKAGE_TIER_LABELS[enq.packageTier]} Tier
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditor(enq)}
                    className="px-4 py-2 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-xs font-semibold transition-colors whitespace-nowrap self-start cursor-pointer"
                  >
                    Review & Respond
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#174C3C]/10 text-xs">
                  <div>
                    <p className="text-[#525B58]">Traveller</p>
                    <p className="font-semibold text-[#174C3C] mt-0.5">{enq.customerName}</p>
                    <p className="text-[#525B58] flex items-center gap-1 mt-0.5">
                      <Mail className="w-3 h-3" aria-hidden="true" />
                      {enq.customerEmail}
                    </p>
                    <p className="text-[#525B58] flex items-center gap-1 mt-0.5 tabular-nums">
                      <Phone className="w-3 h-3" aria-hidden="true" />
                      {enq.customerPhone}
                    </p>
                  </div>

                  <div>
                    <p className="text-[#525B58]">Trip Preferences</p>
                    <p className="font-semibold text-[#174C3C] mt-0.5 tabular-nums">
                      Date: {enq.preferredTravelDate}
                    </p>
                    <p className="text-[#252B29] mt-0.5">{enq.preferredDuration}</p>
                    <p className="text-[#525B58] mt-0.5 capitalize">
                      {enq.transportPreference} transport
                    </p>
                  </div>

                  <div>
                    <p className="text-[#525B58]">Group & Estimate</p>
                    <p className="font-semibold text-[#174C3C] mt-0.5 tabular-nums">
                      {enq.travellersCount} travellers ({enq.adultsCount} adults
                      {enq.childrenCount > 0 ? `, ${enq.childrenCount} children` : ''})
                    </p>
                    <p className="text-[#252B29] mt-0.5">{enq.displayedEstimateSummary}</p>
                  </div>

                  <div>
                    <p className="text-[#525B58]">Additional Notes</p>
                    <p className="text-[#252B29] mt-0.5 line-clamp-3">
                      {enq.additionalRequirements || 'None specified'}
                    </p>
                  </div>
                </div>

                {(enq.adminResponse || enq.adminNotes) && (
                  <div className="pt-3 border-t border-[#174C3C]/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {enq.adminResponse && (
                      <div className="p-3 rounded-xl bg-[#F7EFE2]">
                        <p className="font-semibold text-[#174C3C] mb-1">
                          Response Sent to Traveller
                        </p>
                        <p className="text-[#252B29] leading-relaxed">{enq.adminResponse}</p>
                      </div>
                    )}
                    {enq.adminNotes && (
                      <div className="p-3 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/10">
                        <p className="font-semibold text-[#C96F48] mb-1">
                          Internal Admin Notes
                        </p>
                        <p className="text-[#525B58] leading-relaxed">{enq.adminNotes}</p>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Review / Response Modal */}
      {activeEnquiry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252B29]/70 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="enquiry-review-title"
          onClick={() => setActiveEnquiry(null)}
        >
          <div
            className="w-full max-w-lg bg-[#FFF9EF] rounded-2xl p-6 sm:p-7 shadow-2xl border border-[#174C3C]/15 my-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#C96F48] tabular-nums">
                  {activeEnquiry.referenceCode}
                </p>
                <h2
                  id="enquiry-review-title"
                  className="font-display text-2xl font-bold text-[#174C3C]"
                >
                  Update Enquiry Status
                </h2>
                <p className="text-xs text-[#525B58] mt-0.5">
                  {activeEnquiry.customerName} · {activeEnquiry.packageName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEnquiry(null)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg text-[#525B58] hover:bg-[#174C3C]/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEnquiry} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Enquiry Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as PackageEnquiryStatus)}
                  className="w-full h-11 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                >
                  <option value="pending">Pending Review</option>
                  <option value="under_review">Under Review</option>
                  <option value="responded">Responded</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Coordinator Response (Visible to Customer in Dashboard)
                </label>
                <textarea
                  rows={4}
                  value={editAdminResponse}
                  onChange={(e) => setEditAdminResponse(e.target.value)}
                  maxLength={2000}
                  placeholder="Share confirmed availability notes, vehicle options, or next steps for this traveller..."
                  className="w-full p-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Internal Admin Notes (Private to Admins)
                </label>
                <textarea
                  rows={3}
                  value={editAdminNotes}
                  onChange={(e) => setEditAdminNotes(e.target.value)}
                  maxLength={2000}
                  placeholder="Hotel contact notes, seasonal availability checks, or follow-up reminders..."
                  className="w-full p-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveEnquiry(null)}
                  className="px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-4 h-4" aria-hidden="true" />
                  )}
                  Save Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
