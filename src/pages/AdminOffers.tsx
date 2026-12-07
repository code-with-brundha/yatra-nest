import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Tag, Trash2 } from 'lucide-react';
import { AdminHeaderNav } from '../components/AdminHeaderNav';
import { offerService } from '../services/offerService';
import type { OfferDiscountType, OfferRecord, PackageTier } from '../types/travel';

const EMPTY_FORM = {
  code: '',
  title: '',
  description: '',
  discountType: 'percentage' as OfferDiscountType,
  discountValue: 10,
  minBookingAmount: 5000,
  maxDiscountInr: 5000,
  applicableTier: 'all' as PackageTier | 'all',
  validFrom: new Date().toISOString().slice(0, 10),
  validUntil: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  isActive: true,
  isFeatured: true,
};

export const AdminOffers: React.FC = () => {
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const loadOffers = async () => {
    setLoading(true);
    try {
      const list = await offerService.listAllOffersAdmin();
      setOffers(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Manage Offers & Coupons | YatraNest Admin';
    void loadOffers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await offerService.saveOffer(form, editingId);
      setNotice(editingId ? 'Offer updated.' : 'New promotional offer published.');
      setEditingId(undefined);
      setForm(EMPTY_FORM);
      await loadOffers();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (offer: OfferRecord) => {
    setEditingId(offer.offerId);
    setForm({
      code: offer.code,
      title: offer.title,
      description: offer.description,
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      minBookingAmount: offer.minBookingAmount,
      maxDiscountInr: offer.maxDiscountInr,
      applicableTier: offer.applicableTier,
      validFrom: offer.validFrom,
      validUntil: offer.validUntil,
      isActive: offer.isActive,
      isFeatured: offer.isFeatured,
    });
  };

  const handleDelete = async (offerId: string) => {
    await offerService.deleteOffer(offerId);
    setOffers((prev) => prev.filter((o) => o.offerId !== offerId));
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4">
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            Admin · Offers &amp; Coupon Management
          </h1>
          <p className="text-sm text-[#525B58] mt-1">
            Create and manage percentage or flat INR discount codes verified server-side during Razorpay checkout.
          </p>
        </div>

        <AdminHeaderNav />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-[#174C3C] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
              <span>{editingId ? 'Edit Offer' : 'Create Coupon Offer'}</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                Coupon Code *
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={24}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="KARNATAKA10"
                className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm font-mono uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                Offer Title *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Monsoon Western Ghats Special"
                className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                Description
              </label>
              <textarea
                rows={2}
                maxLength={600}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Discount Type
                </label>
                <select
                  value={form.discountType}
                  onChange={(e) =>
                    setForm({ ...form, discountType: e.target.value as OfferDiscountType })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat INR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Value *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.discountValue}
                  onChange={(e) =>
                    setForm({ ...form, discountValue: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Min Booking (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.minBookingAmount}
                  onChange={(e) =>
                    setForm({ ...form, minBookingAmount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Max Discount (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.maxDiscountInr}
                  onChange={(e) =>
                    setForm({ ...form, maxDiscountInr: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                Applicable Package Tier
              </label>
              <select
                value={form.applicableTier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    applicableTier: e.target.value as PackageTier | 'all',
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
              >
                <option value="all">All Tiers</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
                <option value="luxury">Luxury</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Valid From
                </label>
                <input
                  type="date"
                  required
                  value={form.validFrom}
                  onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                  Valid Until
                </label>
                <input
                  type="date"
                  required
                  value={form.validUntil}
                  onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#174C3C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <span>Active</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#174C3C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                <span>Featured</span>
              </label>
            </div>

            {notice && <p className="text-xs font-medium text-[#174C3C]">{notice}</p>}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update Offer' : 'Save Offer'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(undefined);
                    setForm(EMPTY_FORM);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 space-y-4">
            {loading ? (
              <div className="h-44 rounded-2xl bg-white border border-[#174C3C]/10 animate-pulse" />
            ) : offers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-8 text-center">
                <Tag className="w-8 h-8 text-[#E98B32] mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm text-[#525B58]">No coupon offers created yet.</p>
              </div>
            ) : (
              offers.map((offer) => (
                <div
                  key={offer.offerId}
                  className="bg-white rounded-2xl border border-[#174C3C]/15 p-5 flex flex-wrap items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="px-2.5 py-0.5 rounded bg-[#FFF9EF] border border-[#174C3C]/20 font-mono text-xs font-bold text-[#174C3C]">
                        {offer.code}
                      </code>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          offer.isActive
                            ? 'bg-[#E6F4EE] text-[#174C3C]'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {offer.isActive ? 'Active' : 'Paused'}
                      </span>
                      <span className="text-xs text-[#525B58] capitalize">
                        {offer.applicableTier} tier
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#174C3C]">
                      {offer.title}
                    </h3>
                    <p className="text-xs text-[#525B58]">{offer.description}</p>
                    <p className="text-xs text-[#525B58]">
                      Discount:{' '}
                      <strong>
                        {offer.discountType === 'percentage'
                          ? `${offer.discountValue}%`
                          : `INR ${offer.discountValue}`}
                      </strong>{' '}
                      · Min INR {offer.minBookingAmount.toLocaleString('en-IN')} · {offer.validFrom} to{' '}
                      {offer.validUntil}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(offer)}
                      className="p-2 rounded-lg border border-[#174C3C]/15 text-[#174C3C] hover:border-[#E98B32] cursor-pointer"
                      aria-label={`Edit ${offer.code}`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(offer.offerId)}
                      className="p-2 rounded-lg border border-[#C96F48]/25 text-[#8E3F20] hover:bg-[#FCEEE6] cursor-pointer"
                      aria-label={`Delete ${offer.code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
