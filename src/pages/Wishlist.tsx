import React, { useEffect, useState } from 'react';
import { Compass, Heart, Sparkles, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../contexts/LanguageContext';
import { listPublishedDestinations } from '../services/destinationService';
import { listPublicAvailablePackages } from '../services/packageService';
import { wishlistService } from '../services/wishlistService';
import type {
  DestinationRecord,
  TravelPackageRecord,
  WishlistItemRecord,
} from '../types/travel';

export const Wishlist: React.FC = () => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState<WishlistItemRecord[]>([]);
  const [recDestinations, setRecDestinations] = useState<DestinationRecord[]>([]);
  const [recPackages, setRecPackages] = useState<TravelPackageRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [wishlist, destinations, packages] = await Promise.all([
        wishlistService.listUserWishlist(currentUser.uid),
        listPublishedDestinations().catch(() => []),
        listPublicAvailablePackages().catch(() => []),
      ]);
      setItems(wishlist);
      const recs = wishlistService.buildPersonalisedRecommendations({
        wishlist,
        destinations,
        packages,
      });
      setRecDestinations(recs.recommendedDestinations);
      setRecPackages(recs.recommendedPackages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'My Wishlist & Travel Picks | YatraNest';
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid]);

  const handleRemove = async (item: WishlistItemRecord) => {
    if (!currentUser) return;
    await wishlistService.removeItem(currentUser.uid, item.itemType, item.itemId);
    setItems((prev) => prev.filter((i) => i.wishlistId !== item.wishlistId));
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#174C3C]">
              {t('wishlist.title', 'Your Saved Wishlist & Recommendations')}
            </h1>
            <p className="text-sm text-[#525B58] mt-1">
              Keep favourite destinations and Standard, Premium, or Luxury packages handy.
            </p>
          </div>
          <Link
            to="/packages"
            className="px-4 py-2.5 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B]"
          >
            Explore All Packages
          </Link>
        </div>

        {loading ? (
          <div className="h-44 rounded-2xl bg-white border border-[#174C3C]/10 animate-pulse" />
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-10 text-center space-y-4">
            <Heart className="w-10 h-10 text-[#C96F48] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#174C3C]">
              Your Wishlist is Empty
            </h2>
            <p className="text-sm text-[#525B58] max-w-md mx-auto">
              Tap the heart icon on any destination or package card to save it here and unlock personalised regional suggestions.
            </p>
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E98B32] text-[#252B29] text-sm font-semibold hover:bg-[#D47822]"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Discover Destinations</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => {
              const targetUrl =
                item.itemType === 'destination'
                  ? `/destinations/${item.slug}`
                  : `/packages/${item.slug}`;
              return (
                <article
                  key={item.wishlistId}
                  className="bg-white rounded-2xl border border-[#174C3C]/15 overflow-hidden shadow-sm flex flex-col"
                >
                  <img
                    src={item.image || '/images/destinations/kodagu/cover.jpg'}
                    alt={item.title}
                    className="w-full h-44 object-cover"
                    loading="lazy"
                  />
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#C96F48]">
                        {item.itemType} · {item.stateName}
                      </span>
                      <h2 className="font-display text-lg font-bold text-[#174C3C] mt-1">
                        {item.title}
                      </h2>
                      <p className="text-xs text-[#525B58] mt-1 line-clamp-2">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#174C3C]/10">
                      <Link
                        to={targetUrl}
                        className="text-sm font-semibold text-[#174C3C] hover:text-[#E98B32]"
                      >
                        View Details →
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemove(item)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#8E3F20] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {(recDestinations.length > 0 || recPackages.length > 0) && (
          <section className="space-y-6 pt-4 border-t border-[#174C3C]/10">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                Personalised Recommendations For You
              </h2>
            </div>

            {recPackages.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {recPackages.map((pkg) => (
                  <Link
                    key={pkg.packageId}
                    to={`/packages/${pkg.slug}`}
                    className="bg-white rounded-2xl border border-[#174C3C]/15 overflow-hidden hover:border-[#E98B32] transition-colors"
                  >
                    <img
                      src={pkg.coverImage}
                      alt={pkg.packageName}
                      className="w-full h-36 object-cover"
                      loading="lazy"
                    />
                    <div className="p-4">
                      <p className="text-[11px] font-bold uppercase text-[#E98B32]">
                        {pkg.tier} · {pkg.destinationName}
                      </p>
                      <p className="font-display font-bold text-sm text-[#174C3C] mt-1 line-clamp-1">
                        {pkg.packageName}
                      </p>
                      <p className="text-xs text-[#525B58] mt-1">
                        {pkg.pricing.basePrice
                          ? `From INR ${pkg.pricing.basePrice.toLocaleString('en-IN')}`
                          : 'Custom Coordinator Quote'}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {recDestinations.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {recDestinations.map((dest) => (
                  <Link
                    key={dest.destinationId}
                    to={`/destinations/${dest.slug}`}
                    className="bg-white rounded-2xl border border-[#174C3C]/15 overflow-hidden hover:border-[#E98B32] transition-colors"
                  >
                    <img
                      src={dest.coverImage}
                      alt={dest.destinationName}
                      className="w-full h-36 object-cover"
                      loading="lazy"
                    />
                    <div className="p-4">
                      <p className="text-[11px] font-bold uppercase text-[#C96F48]">
                        {dest.stateName}
                      </p>
                      <p className="font-display font-bold text-sm text-[#174C3C] mt-1">
                        {dest.destinationName}
                      </p>
                      <p className="text-xs text-[#525B58] mt-1 line-clamp-2">
                        {dest.shortDescription}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
