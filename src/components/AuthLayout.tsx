import React from 'react';
import { motion } from 'motion/react';
import { ImageWithFallback } from './ImageWithFallback';

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
  imageAlt?: string;
  quote?: string;
  quoteLocation?: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  eyebrow,
  title,
  subtitle,
  imageUrl = '/images/destinations/hampi/cover.jpg',
  imageAlt = 'Sunrise over ancient stone heritage landscapes in India',
  quote = 'From misty Western Ghats plantations to sunlit Himalayan valleys, every journey finds its way.',
  quoteLocation = 'YatraNest · India Travel Community',
  children,
}) => {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FFF9EF] py-8 sm:py-12 px-4 sm:px-6 lg:px-8 flex items-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-5xl w-full mx-auto bg-white rounded-3xl overflow-hidden border border-[#174C3C]/12 grid grid-cols-1 lg:grid-cols-12 shadow-sm"
      >
        {/* Left Editorial Visual Panel */}
        <div className="relative lg:col-span-5 min-h-[220px] lg:min-h-[600px] bg-[#10372B] text-[#FFF9EF] flex flex-col justify-end overflow-hidden">
          <ImageWithFallback
            src={imageUrl}
            alt={imageAlt}
            artworkVariant="hampi-chariot"
            priority
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#10372B]/90 via-[#10372B]/45 to-[#10372B]/25"
            aria-hidden="true"
          />
          <div className="relative p-6 sm:p-8 space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#E98B32]">
              {quoteLocation}
            </p>
            <p className="font-display text-lg sm:text-xl font-semibold leading-snug text-[#FFF9EF]">
              “{quote}”
            </p>
            <p className="text-xs text-[#FFF9EF]/75">
              Every Journey Finds Its Way.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <p className="text-xs font-semibold text-[#C96F48] mb-1.5">{eyebrow}</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C] tracking-tight">
              {title}
            </h1>
            <p className="mt-2 text-sm text-[#525B58] leading-relaxed">{subtitle}</p>
          </div>

          {children}
        </div>
      </motion.div>
    </div>
  );
};
