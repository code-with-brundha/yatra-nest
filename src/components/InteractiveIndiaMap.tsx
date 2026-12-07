import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { Compass, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveDestinationGeoGuide } from '../data/destinationCoordinates';
import type { DestinationRecord } from '../types/travel';

interface InteractiveIndiaMapProps {
  destinations: DestinationRecord[];
  selectedSlug?: string;
  heightClassName?: string;
  title?: string;
}

export const InteractiveIndiaMap: React.FC<InteractiveIndiaMapProps> = ({
  destinations,
  selectedSlug,
  heightClassName = 'h-[420px]',
  title = 'Interactive YatraNest Travel Map',
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const markers = useMemo(() => {
    return destinations.map((dest) => {
      const guide = resolveDestinationGeoGuide(dest.slug, dest.stateName);
      return {
        dest,
        position: { lat: guide.lat, lng: guide.lng },
        guide,
      };
    });
  }, [destinations]);

  const initialCenter = useMemo(() => {
    if (selectedSlug) {
      const target = markers.find((m) => m.dest.slug === selectedSlug);
      if (target) return target.position;
    }
    if (markers.length === 1) return markers[0].position;
    return { lat: 14.1, lng: 75.7 };
  }, [markers, selectedSlug]);

  const activeMarker = useMemo(
    () => markers.find((m) => m.dest.destinationId === activePinId) || null,
    [markers, activePinId]
  );

  if (!apiKey || quotaExceeded) {
    return (
      <div className="rounded-2xl border border-[#174C3C]/15 bg-[#FFF9EF] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#174C3C] font-display font-bold text-lg">
            <Compass className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
            <span>{title}</span>
          </div>
          <span className="text-xs font-medium text-[#525B58]">
            {quotaExceeded
              ? 'Map quota temporarily reached — coordinate guide shown'
              : 'Regional Coordinate Directory'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {markers.slice(0, 9).map(({ dest, position, guide }) => (
            <Link
              key={dest.destinationId}
              to={`/destinations/${dest.slug}`}
              className="p-3.5 rounded-xl bg-white border border-[#174C3C]/10 hover:border-[#E98B32] transition-colors flex items-start gap-3"
            >
              <MapPin className="w-4 h-4 text-[#C96F48] mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#174C3C] truncate">
                  {dest.destinationName}
                </p>
                <p className="text-xs text-[#525B58] truncate">{dest.stateName}</p>
                <p className="text-[11px] text-[#525B58] mt-1">
                  {position.lat.toFixed(2)}° N, {position.lng.toFixed(2)}° E · {guide.regionLabel}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#174C3C]/15 bg-white overflow-hidden shadow-sm">
      <div className="px-5 py-3.5 bg-[#FFF9EF] border-b border-[#174C3C]/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-[#174C3C]">{title}</h3>
        </div>
        <span className="text-xs text-[#525B58]">
          Click any destination pin to inspect quick travel details
        </span>
      </div>

      <div className={`w-full ${heightClassName} relative`}>
        <APIProvider apiKey={apiKey}>
          <GoogleMap
            defaultCenter={initialCenter}
            defaultZoom={selectedSlug || markers.length === 1 ? 9 : 6}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            disableDefaultUI={false}
          >
            {markers.map(({ dest, position }) => {
              const isSelected = selectedSlug === dest.slug;
              return (
                <AdvancedMarker
                  key={dest.destinationId}
                  position={position}
                  title={dest.destinationName}
                  onClick={() => setActivePinId(dest.destinationId)}
                >
                  <Pin
                    background={isSelected ? '#E98B32' : '#174C3C'}
                    borderColor="#FFF9EF"
                    glyphColor="#FFF9EF"
                  />
                </AdvancedMarker>
              );
            })}

            {activeMarker && (
              <InfoWindow
                position={activeMarker.position}
                onCloseClick={() => setActivePinId(null)}
              >
                <div className="p-1 max-w-[220px] text-[#252B29]">
                  <p className="font-bold text-sm text-[#174C3C]">
                    {activeMarker.dest.destinationName}
                  </p>
                  <p className="text-xs text-[#525B58] mb-1.5">
                    {activeMarker.dest.cityName}, {activeMarker.dest.stateName}
                  </p>
                  <p className="text-xs leading-snug mb-2 line-clamp-2">
                    {activeMarker.dest.shortDescription}
                  </p>
                  <Link
                    to={`/destinations/${activeMarker.dest.slug}`}
                    className="inline-block text-xs font-semibold text-[#C96F48] hover:underline"
                  >
                    Explore Destination →
                  </Link>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>
    </div>
  );
};
