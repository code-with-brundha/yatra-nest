import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Compass, MapPin, RefreshCw } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { listPublishedDestinations } from '../services/destinationService';
import { listActiveStates } from '../services/stateService';
import { StateRecord } from '../types/travel';
import { ImageWithFallback } from '../components/ImageWithFallback';

export const States: React.FC = () => {
  useDocumentTitle('States Across India');
  const { role } = useAuth();
  const [states, setStates] = useState<StateRecord[]>([]);
  const [countsByState, setCountsByState] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStates = async () => {
    setLoading(true);
    setError('');
    try {
      const [activeStates, publishedDestinations] = await Promise.all([
        listActiveStates(),
        listPublishedDestinations(),
      ]);

      const countMap: Record<string, number> = {};
      publishedDestinations.forEach((d) => {
        countMap[d.stateId] = (countMap[d.stateId] || 0) + 1;
      });

      setStates(activeStates);
      setCountsByState(countMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load states.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStates();
  }, []);

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#C96F48] mb-2">
              Browse India Region by Region
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#174C3C] tracking-tight mb-3">
              Explore Indian States
            </h1>
            <p className="text-base text-[#525B58] leading-relaxed">
              Select a state to explore regional cities, highland circuits, heritage monuments, and published YatraNest destinations.
            </p>
          </div>

          <Link
            to="/destinations"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-sm font-semibold text-[#174C3C] hover:bg-[#174C3C] hover:text-[#FFF9EF] transition-colors whitespace-nowrap self-start md:self-auto"
          >
            All Destinations
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl overflow-hidden border border-[#174C3C]/10 animate-pulse"
              >
                <div className="aspect-[16/10] bg-[#F7EFE2]" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-1/2 bg-[#F7EFE2] rounded" />
                  <div className="h-4 w-full bg-[#F7EFE2] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-[#C96F48]/30 p-8 text-center max-w-lg mx-auto">
            <AlertCircle className="w-10 h-10 text-[#C96F48] mx-auto mb-3" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C] mb-2">
              Unable to load states
            </h2>
            <p className="text-sm text-[#525B58] mb-5">
              Please check your connection and try refreshing.
            </p>
            <button
              type="button"
              onClick={() => void loadStates()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : states.length === 0 ? (
          <div className="text-center py-16 px-6 bg-[#F7EFE2] rounded-2xl border border-[#174C3C]/12">
            <Compass className="w-10 h-10 text-[#E98B32] mx-auto mb-3" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#174C3C] mb-2">
              No active states added yet
            </h2>
            <p className="text-sm text-[#525B58] max-w-md mx-auto mb-6">
              Active states published in Cloud Firestore will appear here automatically.
            </p>
            {role === 'admin' && (
              <Link
                to="/admin/destinations"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
              >
                Manage States & Destinations
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {states.map((st) => {
              const destCount = countsByState[st.stateId] || 0;
              return (
                <article
                  key={st.stateId}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#174C3C]/12 flex flex-col transition-transform duration-200 hover:-translate-y-1"
                >
                  <Link
                    to={`/states/${st.stateSlug}`}
                    className="relative aspect-[16/10] bg-[#F7EFE2] overflow-hidden block"
                  >
                    <ImageWithFallback
                      src={st.stateImage}
                      alt={`${st.stateName}, India`}
                      artworkVariant="kodagu-ridges"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </Link>
                  <div className="p-6 flex flex-col flex-1">
                    <p className="text-xs font-medium text-[#C96F48] mb-1.5 flex items-center gap-1.5 tabular-nums">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {destCount} {destCount === 1 ? 'Destination' : 'Destinations'}
                      </span>
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#174C3C] mb-2">
                      <Link
                        to={`/states/${st.stateSlug}`}
                        className="hover:text-[#C96F48] transition-colors"
                      >
                        {st.stateName}
                      </Link>
                    </h2>
                    <p className="text-sm text-[#525B58] leading-relaxed flex-1 mb-5">
                      {st.stateDescription}
                    </p>
                    <Link
                      to={`/states/${st.stateSlug}`}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-[#174C3C] hover:text-[#252B29] text-sm font-semibold transition-colors self-start"
                    >
                      Explore {st.stateName}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
