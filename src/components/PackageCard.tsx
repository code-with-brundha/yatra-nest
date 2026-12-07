import React from 'react';
import { Check } from 'lucide-react';
import { PackageTier } from '../data/packages';

interface PackageCardProps {
  tier: PackageTier;
  onViewDetails: (tier: PackageTier) => void;
  onRequestQuote: (tier: PackageTier) => void;
}

export const PackageCard: React.FC<PackageCardProps> = ({
  tier,
  onViewDetails,
  onRequestQuote,
}) => {
  const isHighlighted = Boolean(tier.highlighted);

  return (
    <article
      className={`flex flex-col rounded-2xl p-6 sm:p-7 border transition-transform duration-200 hover:-translate-y-0.5 ${
        isHighlighted
          ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]'
          : 'bg-white text-[#252B29] border-[#174C3C]/15'
      }`}
    >
      <div className="mb-5">
        <p
          className={`text-xs font-semibold tracking-wide mb-1.5 ${
            isHighlighted ? 'text-[#E98B32]' : 'text-[#C96F48]'
          }`}
        >
          {isHighlighted ? 'Most Balanced Choice' : 'Curated Tier'}
        </p>

        <h3
          className={`font-display text-2xl font-bold mb-2 ${
            isHighlighted ? 'text-[#FFF9EF]' : 'text-[#174C3C]'
          }`}
        >
          {tier.name}
        </h3>

        <p
          className={`text-sm leading-relaxed ${
            isHighlighted ? 'text-[#FFF9EF]/85' : 'text-[#525B58]'
          }`}
        >
          {tier.tagline}
        </p>
      </div>

      <div
        className={`py-4 border-y mb-5 ${
          isHighlighted ? 'border-[#FFF9EF]/15' : 'border-[#174C3C]/10'
        }`}
      >
        <p
          className={`text-xs font-medium mb-3 ${
            isHighlighted ? 'text-[#FFF9EF]/75' : 'text-[#525B58]'
          }`}
        >
          Package inclusions
        </p>
        <ul className="space-y-2.5">
          {tier.inclusions.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm">
              <Check
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  isHighlighted ? 'text-[#E98B32]' : 'text-[#174C3C]'
                }`}
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <p
        className={`text-xs mb-6 ${
          isHighlighted ? 'text-[#FFF9EF]/75' : 'text-[#525B58]'
        }`}
      >
        Ideal for: {tier.idealFor}
      </p>

      <div className="mt-auto flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={() => onViewDetails(tier)}
          className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] ${
            isHighlighted
              ? 'border-[#FFF9EF]/35 text-[#FFF9EF] hover:bg-[#FFF9EF]/10'
              : 'border-[#174C3C]/25 text-[#174C3C] hover:bg-[#F7EFE2]'
          }`}
        >
          View Details
        </button>

        <button
          type="button"
          onClick={() => onRequestQuote(tier)}
          className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF9EF] ${
            isHighlighted
              ? 'bg-[#E98B32] hover:bg-[#D47822] text-[#252B29]'
              : 'bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF]'
          }`}
        >
          Request a Quote
        </button>
      </div>
    </article>
  );
};
