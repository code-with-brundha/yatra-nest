import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Compass, MapPin } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getActiveCityBySlug } from '../services/cityService';
import { listPublishedDestinationsByCity } from '../services/destinationService';
import { resolveImageUrl } from '../services/imageService';
import { CityRecord, DestinationRecord } from '../types/travel';
import { DestinationCatalogCard } from '../components/DestinationCatalogCard';
import { ImageWithFallback } from '../components/ImageWithFallback';

export const CityDetails: React.FC = () => {
  const { citySlug = '' } = useParams<{ citySlug: string }>();
  const [city, setCity] = useState<CityRecord | null>(null);
  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(city ? `${city.cityName}, ${city.stateName}` : 'City Guide');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const c = await getActiveCityBySlug(citySlug);
        if (!active) return;
        if (!c) {
          setCity(null);
          setDestinations([]);
          setLoading(false);
          return;
        }

        const destList = await listPublishedDestinationsByCity(c.cityId);
        if (!active) return;
        setCity(c);
        setDestinations(destList);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load city details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [citySlug]);

  const galleryUrls = useMemo(() => {
    const urls = new Set<string>();
    destinations.forEach((d) => {
      const cover = resolveImageUrl(d.coverImage);
      if (cover) urls.add(cover);
      d.galleryImages.forEach((img) => {
        const resolved = resolveImageUrl(img);
        if (resolved) urls.add(resolved);
      });
    });
    return Array.from(urls).slice(0, 6);
  }, [destinations]);

  const aggregatedAttractions = useMemo(() => {
    const items = new Set<string>();
    destinations.forEach((d) => {
      d.popularAttractions.forEach((a) => {
        if (a.trim()) items.add(a.trim());
      });
    });
    return Array.from(items).slice(0, 10);
  }, [destinations]);

  if (loading) {
    return (
      <div className="py-12 bg-[#FFF9EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="h-36 rounded-2xl bg-[#F7EFE2]" />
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
            Unable to load city guide
          </h1>
          <p className="text-sm text-[#525B58]">{error}</p>
          <Link
            to="/destinations"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Destinations
          </Link>
        </div>
      </div>
    );
  }

  if (!city) {
    return (
      <div className="py-20 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <Compass className="w-10 h-10 text-[#E98B32] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            City guide not found
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            This city or regional hub may currently be inactive. Browse our active states and destination catalog.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/states"
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
            >
              Explore States
            </Link>
            <Link
              to="/destinations"
              className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold"
            >
              All Destinations
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Breadcrumbs & City Header */}
        <div>
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#525B58]">
              <li>
                <Link to="/" className="hover:text-[#174C3C]">
                  Home
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to="/states" className="hover:text-[#174C3C]">
                  States
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li>
                <Link to={`/states/${city.stateId}`} className="hover:text-[#174C3C]">
                  {city.stateName}
                </Link>
              </li>
              <li>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </li>
              <li className="text-[#C96F48]" aria-current="page">
                {city.cityName}
              </li>
            </ol>
          </nav>

          <div className="bg-[#174C3C] text-[#FFF9EF] rounded-2xl p-7 sm:p-10">
            <p className="text-xs font-medium text-[#F7D7B2] mb-2">
              {city.stateName} · {destinations.length}{' '}
              {destinations.length === 1 ? 'Published Destination' : 'Published Destinations'}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#FFF9EF] mb-3">
              {city.cityName}
            </h1>
            <p className="text-base text-[#FFF9EF]/85 max-w-3xl leading-relaxed">
              {city.description}
            </p>
          </div>
        </div>

        {/* Destinations in this City */}
        <section>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#174C3C] mb-6">
            Destinations in {city.cityName}
          </h2>
          {destinations.length === 0 ? (
            <div className="bg-[#F7EFE2] rounded-2xl p-8 border border-[#174C3C]/12 text-center">
              <p className="text-sm text-[#525B58]">
                No published destinations are currently listed under {city.cityName}.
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

        {/* Popular Attractions & City Gallery */}
        {(aggregatedAttractions.length > 0 || galleryUrls.length > 0) && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {aggregatedAttractions.length > 0 && (
              <div className="bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                  Notable Attractions
                </h2>
                <ul className="space-y-2.5 text-sm text-[#252B29]/85">
                  {aggregatedAttractions.map((item) => (
                    <li
                      key={item}
                      className="pb-2 border-b border-[#174C3C]/8 last:border-b-0 last:pb-0"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {galleryUrls.length > 0 && (
              <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-[#174C3C]/12">
                <h2 className="font-display text-xl font-bold text-[#174C3C] mb-4">
                  Scenery Across {city.cityName}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {galleryUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F7EFE2]"
                    >
                      <ImageWithFallback
                        src={url}
                        alt={`${city.cityName} landscape view ${idx + 1}`}
                        artworkVariant="kodagu-ridges"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
