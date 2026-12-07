import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronRight, Compass, MapPin } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { listActiveCitiesByState } from '../services/cityService';
import { listPublishedDestinationsByState } from '../services/destinationService';
import { getActiveStateBySlug } from '../services/stateService';
import { CityRecord, DestinationRecord, StateRecord } from '../types/travel';
import { DestinationCatalogCard } from '../components/DestinationCatalogCard';
import { ImageWithFallback } from '../components/ImageWithFallback';

export const StateDetails: React.FC = () => {
  const { stateSlug = '' } = useParams<{ stateSlug: string }>();
  const [stateRecord, setStateRecord] = useState<StateRecord | null>(null);
  const [cities, setCities] = useState<CityRecord[]>([]);
  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(stateRecord ? `${stateRecord.stateName} Destinations` : 'State Guide');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const st = await getActiveStateBySlug(stateSlug);
        if (!active) return;

        if (!st) {
          setStateRecord(null);
          setCities([]);
          setDestinations([]);
          setLoading(false);
          return;
        }

        const [cityList, destList] = await Promise.all([
          listActiveCitiesByState(st.stateId),
          listPublishedDestinationsByState(st.stateId),
        ]);

        if (!active) return;
        setStateRecord(st);
        setCities(cityList);
        setDestinations(destList);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load state details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [stateSlug]);

  const countsByCity = useMemo(() => {
    const map: Record<string, number> = {};
    destinations.forEach((d) => {
      map[d.cityId] = (map[d.cityId] || 0) + 1;
    });
    return map;
  }, [destinations]);

  if (loading) {
    return (
      <div className="py-12 bg-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="h-64 rounded-2xl bg-[#F7EFE2]" />
          <div className="h-8 w-1/3 bg-[#F7EFE2] rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-72 rounded-2xl bg-[#F7EFE2]" />
            <div className="h-72 rounded-2xl bg-[#F7EFE2]" />
            <div className="h-72 rounded-2xl bg-[#F7EFE2]" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#174C3C]">
            Unable to load state guide
          </h1>
          <p className="text-sm text-[#525B58]">{error}</p>
          <Link
            to="/states"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to States
          </Link>
        </div>
      </div>
    );
  }

  if (!stateRecord) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <Compass className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            State not found
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            This state guide may be inactive or unavailable. Explore our active destinations and regional guides across India.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/states"
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
            >
              Browse States
            </Link>
            <Link
              to="/destinations"
              className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold"
            >
              Explore Destinations
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FFF9EF]">
      {/* State Hero Banner */}
      <section className="relative overflow-hidden bg-[#10372B] text-[#FFF9EF]">
        <div className="absolute inset-0">
          <ImageWithFallback
            src={stateRecord.stateImage}
            alt={`${stateRecord.stateName}, India`}
            artworkVariant="kodagu-ridges"
            priority
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#10372B]/90 via-[#10372B]/65 to-[#10372B]/60"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#FFF9EF]/80">
              <li>
                <Link to="/" className="hover:text-[#E98B32]">
                  Home
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to="/states" className="hover:text-[#E98B32]">
                  States
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li className="text-[#E98B32]" aria-current="page">
                {stateRecord.stateName}
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl">
            <p className="text-sm font-medium text-[#F7D7B2] mb-2 tabular-nums">
              {cities.length} {cities.length === 1 ? 'City' : 'Cities'} · {destinations.length}{' '}
              {destinations.length === 1 ? 'Published Destination' : 'Published Destinations'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#FFF9EF] mb-4">
              {stateRecord.stateName}
            </h1>
            <p className="text-base sm:text-lg text-[#FFF9EF]/90 leading-relaxed">
              {stateRecord.stateDescription}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
        {/* Cities in this State */}
        <section>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-sm font-medium text-[#C96F48] mb-1">Regional Hubs</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C]">
                Cities & Regions in {stateRecord.stateName}
              </h2>
            </div>
          </div>

          {cities.length === 0 ? (
            <p className="text-sm text-[#525B58] bg-[#F7EFE2] rounded-xl p-6 border border-[#174C3C]/10">
              No active cities have been added under {stateRecord.stateName} yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {cities.map((city) => {
                const count = countsByCity[city.cityId] || 0;
                return (
                  <Link
                    key={city.cityId}
                    to={`/cities/${city.citySlug}`}
                    className="group bg-white rounded-2xl p-5 border border-[#174C3C]/12 hover:border-[#E98B32] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#C96F48] mb-1 flex items-center gap-1.5 tabular-nums">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {count} {count === 1 ? 'Destination' : 'Destinations'}
                        </span>
                      </p>
                      <h3 className="font-display text-xl font-semibold text-[#174C3C] group-hover:text-[#C96F48] transition-colors mb-2">
                        {city.cityName}
                      </h3>
                      <p className="text-sm text-[#525B58] leading-relaxed">
                        {city.description}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] group-hover:text-[#E98B32]">
                      Explore {city.cityName}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Destinations in this State */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-sm font-medium text-[#C96F48] mb-1">Curated Places</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C]">
                Published Destinations in {stateRecord.stateName}
              </h2>
            </div>
            <Link
              to={`/destinations?state=${stateRecord.stateId}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              Filter in Directory
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {destinations.length === 0 ? (
            <div className="bg-[#F7EFE2] rounded-2xl p-8 border border-[#174C3C]/12 text-center">
              <p className="text-sm text-[#525B58]">
                No published destinations are currently listed under {stateRecord.stateName}.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinations.map((dest) => (
                <DestinationCatalogCard key={dest.destinationId} destination={dest} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
