import React, { useEffect, useState } from 'react';
import { Check, Copy, Sparkles, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { offerService } from '../services/offerService';
import type { OfferRecord } from '../types/travel';

export const Offers: React.FC = () => {
  const { t } = useLanguage();
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Travel Offers & Coupon Codes | YatraNest';
    offerService
      .listActiveOffers()
      .then((list) => setOffers(list))
      .catch(() => setOffers([]))
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = async (offer: OfferRecord) => {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopiedId(offer.offerId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="bg-gradient-to-br from-[#174C3C] to-[#10372B] text-[#FFF9EF] rounded-3xl p-8 sm:p-10 shadow-lg">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E98B32] mb-2">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>YatraNest Promotions</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3">
            {t('offers.title', 'Seasonal Offers & Travel Coupons')}
          </h1>
          <p className="text-sm sm:text-base text-[#FFF9EF]/85 max-w-2xl">
            {t(
              'offers.subtitle',
              'Apply verified discount codes when paying for approved YatraNest proposals.'
            )}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-52 rounded-2xl bg-white/80 border border-[#174C3C]/10 animate-pulse"
              />
            ))}
          </div>
        ) : offers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-10 text-center space-y-4">
            <Tag className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#174C3C]">
              No Active Promotional Coupons Published Yet
            </h2>
            <p className="text-sm text-[#525B58] max-w-md mx-auto">
              Administrators publish seasonal coupon codes here when active. Browse curated travel packages and submit a booking request anytime.
            </p>
            <Link
              to="/packages"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B]"
            >
              Browse Travel Packages
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {offers.map((offer) => (
              <article
                key={offer.offerId}
                className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 flex flex-col justify-between shadow-sm hover:border-[#E98B32] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-1 rounded-md bg-[#E98B32]/15 text-[#A15612] text-xs font-bold uppercase">
                      {offer.discountType === 'percentage'
                        ? `${offer.discountValue}% OFF`
                        : `INR ${offer.discountValue.toLocaleString('en-IN')} OFF`}
                    </span>
                    <span className="text-xs font-medium text-[#525B58] capitalize">
                      Tier: {offer.applicableTier}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#174C3C] mb-2">
                    {offer.title}
                  </h2>
                  <p className="text-sm text-[#525B58] leading-relaxed mb-4">
                    {offer.description}
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-[#174C3C]/10">
                  <div className="text-xs text-[#525B58] space-y-1">
                    {offer.minBookingAmount > 0 && (
                      <p>Min booking: INR {offer.minBookingAmount.toLocaleString('en-IN')}</p>
                    )}
                    {offer.maxDiscountInr > 0 && offer.discountType === 'percentage' && (
                      <p>Max savings: INR {offer.maxDiscountInr.toLocaleString('en-IN')}</p>
                    )}
                    <p>
                      Valid: {offer.validFrom} to {offer.validUntil}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#FFF9EF] border border-dashed border-[#174C3C]/30 rounded-xl px-3.5 py-2.5">
                    <code className="font-mono text-sm font-bold text-[#174C3C]">
                      {offer.code}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(offer)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C96F48] hover:text-[#174C3C] cursor-pointer"
                    >
                      {copiedId === offer.offerId ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
