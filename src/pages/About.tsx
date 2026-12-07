import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, ShieldCheck, Users } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { HERO_IMAGE_URL } from '../data/destinations';
import { ImageWithFallback } from '../components/ImageWithFallback';

export const About: React.FC = () => {
  useDocumentTitle('About Us');

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Intro Split */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
          <div className="flex flex-col justify-center">
            <p className="text-sm font-medium text-[#C96F48] mb-2">
              About YatraNest · Every Journey Finds Its Way
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#174C3C] tracking-tight mb-5">
              Thoughtful Indian Travel, Built Around Real Availability.
            </h1>
            <p className="text-base text-[#525B58] leading-relaxed mb-4">
              YatraNest was designed to bridge the gap between inspiring destination discovery and practical trip planning across India. Whether you are planning a coffee-estate weekend in Kodagu, a heritage trail through Hampi, or a mountain escape to Manali, clarity comes first.
            </p>
            <p className="text-base text-[#525B58] leading-relaxed mb-8">
              Rather than showing misleading instant confirmations, YatraNest lets you customise your package tier, transport mode, and dates—then our travel administrators verify live property and vehicle availability before confirming your journey.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/destinations"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Explore Destinations
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#174C3C]/25 text-[#174C3C] hover:bg-[#F7EFE2] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Plan a Package
              </Link>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[#174C3C]/12 min-h-[320px]">
            <ImageWithFallback
              src={HERO_IMAGE_URL}
              alt="Western Ghats morning landscape representing YatraNest journeys across India"
              artworkVariant="kodagu-ridges"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Three Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
            <Compass className="w-6 h-6 text-[#E98B32] mb-4" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
              Regional Depth First
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              Starting with deep coverage across Karnataka’s highlands, ruins, and coastline alongside India’s iconic backwaters, desert forts, and Himalayan valleys.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
            <Users className="w-6 h-6 text-[#E98B32] mb-4" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
              Shared & Private Flexibility
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              Every traveller moves differently—choose shared transfers for budget-friendly exploration or private vehicles with dedicated coordinators.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
            <ShieldCheck className="w-6 h-6 text-[#E98B32] mb-4" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
              Verified Before Confirmation
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              Every booking request is checked by travel coordinators so dates, stays, and pickup schedules align cleanly before you commit.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
