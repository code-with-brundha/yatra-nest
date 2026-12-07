import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BedDouble, Car, Check, Clock, MapPin, Utensils } from 'lucide-react';
import { ArtworkVariant } from '../data/destinations';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import {
  formatDurationOption,
  formatInr,
  getPackageInclusionsPreview,
  hasValidPackagePrice,
} from '../services/packageService';
import { PackageTier, TravelPackageRecord } from '../types/travel';
import { ImageWithFallback } from './ImageWithFallback';
import { WishlistButton } from './WishlistButton';

function inferArtworkVariant(pkg: TravelPackageRecord): ArtworkVariant {
  const key = `${pkg.destinationSlug} ${pkg.slug}`.toLowerCase();
  if (key.includes('hampi')) return 'hampi-chariot';
  if (key.includes('gokarna')) return 'gokarna-bay';
  if (key.includes('mysuru')) return 'palace-domes';
  if (key.includes('jog')) return 'waterfall-gorge';
  if (key.includes('chikkamagaluru') || key.includes('chikmagalur')) return 'coffee-hills';
  if (key.includes('munnar')) return 'tea-terraces';
  if (key.includes('alleppey')) return 'backwater-boat';
  if (key.includes('goa')) return 'goa-coast';
  if (key.includes('jaipur')) return 'jaipur-arch';
  if (key.includes('manali')) return 'himalayan-river';
  if (key.includes('ooty')) return 'nilgiri-peaks';
  return 'kodagu-ridges';
}

const TIER_BADGE_CLASSES: Record<PackageTier, string> = {
  standard: 'bg-[#F7EFE2] text-[#252B29] border-[#174C3C]/20',
  premium: 'bg-[#E98B32] text-[#252B29] border-[#E98B32]',
  luxury: 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]',
};

interface DynamicPackageCardProps {
  pkg: TravelPackageRecord;
}

export const DynamicPackageCard: React.FC<DynamicPackageCardProps> = ({ pkg }) => {
  const validPrice = hasValidPackagePrice(pkg);
  const inclusions = getPackageInclusionsPreview(pkg);
  const durationLabel =
    pkg.durationOptions.length > 0
      ? pkg.durationOptions.length === 1
        ? formatDurationOption(pkg.durationOptions[0])
        : `${formatDurationOption(pkg.durationOptions[0])} (+${pkg.durationOptions.length - 1} more)`
      : 'Custom duration';

  const transportLabel = pkg.transport.availableOptions
    .map((opt) => (opt === 'private' ? 'Private Vehicle' : 'Shared Transport'))
    .join(' · ');

  return (
    <article className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#174C3C]/12 transition-transform duration-200 hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F7EFE2]">
        <Link
          to={`/packages/${pkg.slug}`}
          className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
        >
          <ImageWithFallback
            src={pkg.coverImage}
            alt={`${pkg.packageName} — ${pkg.destinationName}, ${pkg.stateName}`}
            artworkVariant={inferArtworkVariant(pkg)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-semibold border ${TIER_BADGE_CLASSES[pkg.tier]}`}
          >
            {PACKAGE_TIER_LABELS[pkg.tier]}
          </span>
        </Link>
        <WishlistButton
          itemType="package"
          itemId={pkg.packageId}
          slug={pkg.slug}
          title={pkg.packageName}
          subtitle={pkg.shortDescription}
          image={pkg.coverImage}
          stateName={pkg.stateName}
          className="absolute top-3 right-3 z-10"
        />
      </div>

      <div className="flex flex-col flex-1 p-5">
        <p className="text-xs font-medium text-[#525B58] mb-1.5 flex flex-wrap items-center gap-x-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#C96F48] shrink-0" aria-hidden="true" />
          <span>
            {pkg.destinationName}, {pkg.stateName}
          </span>
          {pkg.isFeatured && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#174C3C] font-semibold">Featured</span>
            </>
          )}
        </p>

        <h3 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
          <Link
            to={`/packages/${pkg.slug}`}
            className="hover:text-[#C96F48] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] rounded"
          >
            {pkg.packageName}
          </Link>
        </h3>

        <p className="text-sm text-[#252B29]/80 leading-relaxed mb-4 line-clamp-2">
          {pkg.shortDescription}
        </p>

        <div className="space-y-1.5 text-xs text-[#525B58] pb-4 border-b border-[#174C3C]/10">
          <p className="flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#E98B32] shrink-0" aria-hidden="true" />
            <span>{durationLabel}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Car className="w-3.5 h-3.5 text-[#174C3C] shrink-0" aria-hidden="true" />
            <span>{transportLabel}</span>
          </p>
          <p className="flex items-center gap-3">
            {pkg.accommodation?.included && (
              <span className="inline-flex items-center gap-1">
                <BedDouble className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
                Stay
              </span>
            )}
            {pkg.meals?.included && (
              <span className="inline-flex items-center gap-1">
                <Utensils className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
                Meals
              </span>
            )}
          </p>
        </div>

        {inclusions.length > 0 && (
          <ul className="py-3.5 space-y-1.5 flex-1">
            {inclusions.slice(0, 3).map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs text-[#252B29]/85">
                <Check className="w-3.5 h-3.5 text-[#174C3C] mt-0.5 shrink-0" aria-hidden="true" />
                <span className="line-clamp-1">{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-3.5 border-t border-[#174C3C]/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {validPrice && pkg.pricing.basePrice !== null ? (
              <>
                <p className="text-[11px] text-[#525B58]">Starting from</p>
                <p className="font-display text-lg font-bold text-[#174C3C] tabular-nums">
                  {formatInr(pkg.pricing.basePrice)}
                  <span className="text-xs font-sans font-normal text-[#525B58] ml-1">
                    {pkg.pricing.pricingType === 'per_person' ? '/ person' : '/ package'}
                  </span>
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] text-[#525B58]">Pricing</p>
                <p className="font-display text-base font-semibold text-[#C96F48]">
                  Price on request
                </p>
              </>
            )}
          </div>

          <Link
            to={`/packages/${pkg.slug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-[#FFF9EF] bg-[#174C3C] hover:bg-[#10372B] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
          >
            View Package Details
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
};
