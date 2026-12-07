import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Calendar, Clock, MapPin, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Destination, EXPERIENCE_CATEGORIES } from '../data/destinations';
import { ImageWithFallback } from './ImageWithFallback';

interface DestinationModalProps {
  destination: Destination | null;
  onClose: () => void;
}

export const DestinationModal: React.FC<DestinationModalProps> = ({
  destination,
  onClose,
}) => {
  const navigate = useNavigate();

  useEffect(() => {
    if (!destination) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [destination, onClose]);

  if (!destination) return null;

  const experienceLabels = destination.experiences
    .map((slug) => EXPERIENCE_CATEGORIES.find((cat) => cat.slug === slug)?.title)
    .filter(Boolean)
    .join(' · ');

  const handlePlanTrip = () => {
    onClose();
    navigate(`/packages?destination=${destination.id}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252B29]/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="destination-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#FFF9EF] text-[#252B29] rounded-2xl overflow-hidden shadow-2xl border border-[#174C3C]/15 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-56 sm:h-64 shrink-0 bg-[#F7EFE2]">
          <ImageWithFallback
            src={destination.imageUrl}
            alt={destination.imageAlt}
            artworkVariant={destination.artworkVariant}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close destination details"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#252B29]/75 text-[#FFF9EF] hover:bg-[#174C3C] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-7 overflow-y-auto space-y-5">
          <div>
            <p className="text-xs font-medium text-[#C96F48] mb-1">
              {destination.state} · {destination.regionGroup}
            </p>
            <h2
              id="destination-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C]"
            >
              {destination.name}
            </h2>
            {experienceLabels && (
              <p className="text-xs text-[#525B58] mt-1">{experienceLabels}</p>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#252B29]/85 leading-relaxed">
            {destination.fullOverview}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3 border-y border-[#174C3C]/10 text-sm">
            <div className="flex items-center gap-2 text-[#252B29]">
              <Calendar className="w-4 h-4 text-[#E98B32] shrink-0" aria-hidden="true" />
              <span>Best Season: {destination.bestSeason}</span>
            </div>
            <div className="flex items-center gap-2 text-[#252B29]">
              <Clock className="w-4 h-4 text-[#E98B32] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">Suggested Stay: {destination.suggestedDuration}</span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#174C3C] mb-2.5 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#C96F48]" aria-hidden="true" />
              Signature Experiences
            </h3>
            <ul className="space-y-2">
              {destination.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-[#252B29]/85">
                  <CheckCircle2 className="w-4 h-4 text-[#174C3C] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <p className="text-xs text-[#525B58]">
              Availability is confirmed by our travel team after your request.
            </p>
            <button
              type="button"
              onClick={handlePlanTrip}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32]"
            >
              Customise This Journey
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
