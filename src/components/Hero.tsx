import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Compass } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/destinations';
import { ImageWithFallback } from './ImageWithFallback';
import { SearchPanel } from './SearchPanel';

export const Hero: React.FC = () => {
  return (
    <section className="relative overflow-hidden bg-[#10372B] text-[#FFF9EF]">
      {/* Full-bleed Indian travel landscape backdrop */}
      <div className="absolute inset-0">
        <ImageWithFallback
          src={HERO_IMAGE_URL}
          alt="Misty Western Ghats coffee valleys and winding hill road in Kodagu, India at sunrise"
          artworkVariant="kodagu-ridges"
          priority
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#10372B]/75 via-[#10372B]/55 to-[#10372B]/90"
          aria-hidden="true"
        />
      </div>

      {/* Hero Foreground Content */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12 sm:pt-24 sm:pb-16 lg:pt-28 lg:pb-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl"
        >
          <p className="text-sm font-medium tracking-wide text-[#F7D7B2] mb-4">
            YatraNest · Every Journey Finds Its Way
          </p>

          <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.85rem)] font-bold leading-[1.1] tracking-tight text-[#FFF9EF] mb-5">
            Discover India, One Journey at a Time.
          </h1>

          <p className="text-base sm:text-lg text-[#FFF9EF]/90 leading-relaxed max-w-2xl mb-8">
            From misty mountain escapes to golden deserts and peaceful coastlines, discover
            unforgettable experiences across India with YatraNest.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/destinations"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] font-semibold text-sm sm:text-base transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF9EF]"
            >
              Explore Destinations
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <Link
              to="/packages"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#FFF9EF]/10 hover:bg-[#FFF9EF]/20 border border-[#FFF9EF]/40 text-[#FFF9EF] font-semibold text-sm sm:text-base backdrop-blur-sm transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
            >
              <Compass className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
              Plan Your Journey
            </Link>
          </div>
        </motion.div>

        {/* Prominent Destination Search Panel */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 sm:mt-12"
        >
          <SearchPanel />
        </motion.div>
      </div>
    </section>
  );
};
