import React, { useEffect, useState } from 'react';
import { CheckCircle2, Star, Trash2, XCircle } from 'lucide-react';
import { AdminHeaderNav } from '../components/AdminHeaderNav';
import { reviewService } from '../services/reviewService';
import type { ReviewRecord, ReviewStatus } from '../types/travel';

export const AdminReviews: React.FC = () => {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | ReviewStatus>('all');
  const [loading, setLoading] = useState(true);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const list = await reviewService.listAllReviewsAdmin();
      setReviews(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Moderate Reviews | YatraNest Admin';
    void loadReviews();
  }, []);

  const handleModerate = async (reviewId: string, status: ReviewStatus) => {
    await reviewService.moderateReview(reviewId, status);
    setReviews((prev) =>
      prev.map((r) => (r.reviewId === reviewId ? { ...r, status } : r))
    );
  };

  const handleDelete = async (reviewId: string) => {
    await reviewService.deleteReview(reviewId);
    setReviews((prev) => prev.filter((r) => r.reviewId !== reviewId));
  };

  const visible =
    filterStatus === 'all' ? reviews : reviews.filter((r) => r.status === filterStatus);

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#174C3C]">
              Admin · Verified Customer Reviews
            </h1>
            <p className="text-sm text-[#525B58] mt-1">
              Approve or reject customer reviews linked to confirmed YatraNest bookings before they appear publicly.
            </p>
          </div>
          <select
            aria-label="Filter reviews by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | ReviewStatus)}
            className="px-3.5 py-2 rounded-xl border border-[#174C3C]/15 bg-white text-sm font-semibold text-[#174C3C]"
          >
            <option value="all">All ({reviews.length})</option>
            <option value="pending">
              Pending ({reviews.filter((r) => r.status === 'pending').length})
            </option>
            <option value="approved">
              Approved ({reviews.filter((r) => r.status === 'approved').length})
            </option>
            <option value="rejected">
              Rejected ({reviews.filter((r) => r.status === 'rejected').length})
            </option>
          </select>
        </div>

        <AdminHeaderNav />

        {loading ? (
          <div className="h-44 rounded-2xl bg-white border border-[#174C3C]/10 animate-pulse" />
        ) : visible.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-10 text-center text-sm text-[#525B58]">
            No reviews match the selected filter.
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((rev) => (
              <div
                key={rev.reviewId}
                className="bg-white rounded-2xl border border-[#174C3C]/15 p-5 sm:p-6 flex flex-col sm:flex-row justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFF9EF] text-[#A15612] text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-[#E98B32] text-[#E98B32]" />
                      {rev.rating}/5
                    </span>
                    <span className="text-xs font-semibold text-[#174C3C]">
                      {rev.targetName} ({rev.targetType})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                        rev.status === 'approved'
                          ? 'bg-[#E6F4EE] text-[#174C3C]'
                          : rev.status === 'rejected'
                            ? 'bg-[#FCEEE6] text-[#8E3F20]'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {rev.status}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#174C3C]">
                    {rev.title}
                  </h2>
                  <p className="text-sm text-[#252B29] leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-[#525B58]">
                    By <strong>{rev.authorName}</strong> · Booking ID: {rev.bookingId} ·{' '}
                    {rev.travelMonth || 'Confirmed Trip'}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                  {rev.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleModerate(rev.reviewId, 'approved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold hover:bg-[#10372B] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  )}
                  {rev.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => handleModerate(rev.reviewId, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C96F48]/40 text-[#8E3F20] text-xs font-semibold hover:bg-[#FCEEE6] cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(rev.reviewId)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[#525B58] hover:text-[#8E3F20] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
