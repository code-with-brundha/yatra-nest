import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Destination } from '../data/destinations';
import { ImageWithFallback } from './ImageWithFallback';

interface DestinationCardProps {
  destination: Destination;
  onExplore: (destination: Destination) => void;
}

export const DestinationCard: React.FC<DestinationCardProps> = ({
  destination,
  onExplore,
}) => {
  return (
    <article className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#174C3C]/12 transition-transform duration-200 hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F7EFE2]">
        <ImageWithFallback
          src={destination.imageUrl}
          alt={destination.imageAlt}
          artworkVariant={destination.artworkVariant}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-col flex-1 p-5">
        {/* Zero-pill metadata line */}
        <p className="text-xs font-medium text-[#525B58] mb-1.5">
          <span>{destination.state}</span>
          <span aria-hidden="true" className="mx-1.5">
            ·
          </span>
          <span className="tabular-nums">{destination.suggestedDuration}</span>
        </p>

        <h3 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
          {destination.name}
        </h3>

        <p className="text-sm text-[#252B29]/80 leading-relaxed flex-1 mb-5">
          {destination.shortDescription}
        </p>

        <div className="pt-3 border-t border-[#174C3C]/10 flex items-center justify-between gap-3">
          <span className="text-xs text-[#525B58]">Best: {destination.bestSeason}</span>
          <button
            type="button"
            onClick={() => onExplore(destination)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-[#174C3C] bg-[#F7EFE2] hover:bg-[#E98B32] hover:text-[#252B29] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
          >
            Explore
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
};
