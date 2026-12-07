import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { ArtworkVariant } from '../data/destinations';
import { DestinationRecord } from '../types/travel';
import { ImageWithFallback } from './ImageWithFallback';
import { WishlistButton } from './WishlistButton';

function inferArtworkVariant(destination: DestinationRecord): ArtworkVariant {
  const key = `${destination.slug} ${destination.destinationType}`.toLowerCase();
  if (key.includes('hampi')) return 'hampi-chariot';
  if (key.includes('gokarna')) return 'gokarna-bay';
  if (key.includes('mysuru')) return 'palace-domes';
  if (key.includes('jog') || key.includes('waterfall')) return 'waterfall-gorge';
  if (key.includes('chikkamagaluru') || key.includes('coffee')) return 'coffee-hills';
  if (key.includes('munnar') || key.includes('tea')) return 'tea-terraces';
  if (key.includes('alleppey') || key.includes('backwater')) return 'backwater-boat';
  if (key.includes('goa') || key.includes('beach') || key.includes('coast')) return 'goa-coast';
  if (key.includes('jaipur') || key.includes('heritage')) return 'jaipur-arch';
  if (key.includes('manali') || key.includes('himalay')) return 'himalayan-river';
  if (key.includes('ooty') || key.includes('nilgiri')) return 'nilgiri-peaks';
  return 'kodagu-ridges';
}

interface DestinationCatalogCardProps {
  destination: DestinationRecord;
}

export const DestinationCatalogCard: React.FC<DestinationCatalogCardProps> = ({
  destination,
}) => {
  const artworkVariant = inferArtworkVariant(destination);

  return (
    <article className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#174C3C]/12 transition-transform duration-200 hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F7EFE2]">
        <Link
          to={`/destinations/${destination.slug}`}
          className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
        >
          <ImageWithFallback
            src={destination.coverImage}
            alt={`${destination.destinationName}, ${destination.stateName}`}
            artworkVariant={artworkVariant}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        <WishlistButton
          itemType="destination"
          itemId={destination.destinationId}
          slug={destination.slug}
          title={destination.destinationName}
          subtitle={destination.shortDescription}
          image={destination.coverImage}
          stateName={destination.stateName}
          className="absolute top-3 right-3 z-10"
        />
      </div>

      <div className="flex flex-col flex-1 p-5">
        <p className="text-xs font-medium text-[#525B58] mb-1.5 flex flex-wrap items-center gap-x-1.5">
          <span className="text-[#C96F48] font-semibold">
            {destination.destinationType}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {destination.cityName}, {destination.stateName}
          </span>
          {destination.isFeatured && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#174C3C] font-semibold">Featured</span>
            </>
          )}
        </p>

        <h3 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
          <Link
            to={`/destinations/${destination.slug}`}
            className="hover:text-[#C96F48] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] rounded"
          >
            {destination.destinationName}
          </Link>
        </h3>

        <p className="text-sm text-[#252B29]/80 leading-relaxed flex-1 mb-5">
          {destination.shortDescription}
        </p>

        <div className="pt-3 border-t border-[#174C3C]/10 flex items-center justify-between gap-3">
          <div className="text-xs text-[#525B58] space-y-0.5 min-w-0">
            <p className="flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-[#E98B32] shrink-0" aria-hidden="true" />
              <span className="truncate">{destination.bestTimeToVisit}</span>
            </p>
            <p className="flex items-center gap-1.5 tabular-nums truncate">
              <Clock className="w-3.5 h-3.5 text-[#C96F48] shrink-0" aria-hidden="true" />
              <span>{destination.recommendedDuration}</span>
            </p>
          </div>

          <Link
            to={`/destinations/${destination.slug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-[#174C3C] bg-[#F7EFE2] hover:bg-[#E98B32] hover:text-[#252B29] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
          >
            View Details
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
};
