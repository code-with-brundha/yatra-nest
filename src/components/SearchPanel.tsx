import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Navigation, Search, Users, AlertCircle } from 'lucide-react';
import { DEPARTURE_CITIES, DESTINATIONS } from '../data/destinations';
import { listPublishedDestinations } from '../services/destinationService';
import { DestinationRecord } from '../types/travel';
import { getTodayIsoDate, validateSearchParams } from '../utils/validation';

export const SearchPanel: React.FC = () => {
  const navigate = useNavigate();
  const [publishedDestinations, setPublishedDestinations] = useState<DestinationRecord[]>([]);
  const [departureCity, setDepartureCity] = useState('Bengaluru');
  const [destination, setDestination] = useState('kodagu');
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [travellers, setTravellers] = useState(2);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    listPublishedDestinations()
      .then((list) => {
        if (!active || list.length === 0) return;
        setPublishedDestinations(list);
        if (!list.some((d) => d.slug === destination || d.destinationId === destination)) {
          setDestination(list[0].slug);
        }
      })
      .catch(() => {
        // Keep graceful static option list if offline or unseeded
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateSearchParams({
      departureCity,
      destination,
      travelDate,
      travellers,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    const matchedLive = publishedDestinations.find(
      (d) => d.slug === destination || d.destinationId === destination
    );
    const searchLabel = matchedLive ? matchedLive.destinationName : destination;

    const params = new URLSearchParams({
      from: departureCity,
      destination: searchLabel,
      date: travelDate,
      travellers: String(travellers),
    });
    navigate(`/destinations?${params.toString()}`);
  };

  const firstError = Object.values(errors)[0];

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Search India destinations"
      className="bg-[#FFF9EF] text-[#252B29] rounded-2xl shadow-xl border border-[#174C3C]/15 p-4 sm:p-5 lg:p-6"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        {/* Departure City */}
        <div>
          <label
            htmlFor="search-departure"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] mb-1.5"
          >
            <Navigation className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
            Departure City
          </label>
          <select
            id="search-departure"
            value={departureCity}
            onChange={(e) => {
              setDepartureCity(e.target.value);
              if (errors.departureCity) setErrors((prev) => ({ ...prev, departureCity: '' }));
            }}
            className={`w-full h-11 px-3 rounded-lg bg-white border text-sm text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32] ${
              errors.departureCity ? 'border-[#C96F48]' : 'border-[#174C3C]/20'
            }`}
          >
            <option value="">Select city</option>
            {DEPARTURE_CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        {/* Destination */}
        <div>
          <label
            htmlFor="search-destination"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] mb-1.5"
          >
            <MapPin className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
            Destination
          </label>
          <select
            id="search-destination"
            value={destination}
            onChange={(e) => {
              setDestination(e.target.value);
              if (errors.destination) setErrors((prev) => ({ ...prev, destination: '' }));
            }}
            className={`w-full h-11 px-3 rounded-lg bg-white border text-sm text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32] ${
              errors.destination ? 'border-[#C96F48]' : 'border-[#174C3C]/20'
            }`}
          >
            <option value="">Choose destination</option>
            {publishedDestinations.length > 0 ? (
              publishedDestinations.map((d) => (
                <option key={d.destinationId} value={d.slug}>
                  {d.destinationName} ({d.stateName})
                </option>
              ))
            ) : (
              <>
                <optgroup label="Karnataka">
                  {DESTINATIONS.filter((d) => d.regionGroup === 'Karnataka').map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Across India">
                  {DESTINATIONS.filter((d) => d.regionGroup === 'Across India').map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </optgroup>
              </>
            )}
          </select>
        </div>

        {/* Travel Date */}
        <div>
          <label
            htmlFor="search-date"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] mb-1.5"
          >
            <Calendar className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
            Travel Date
          </label>
          <input
            id="search-date"
            type="date"
            min={getTodayIsoDate()}
            value={travelDate}
            onChange={(e) => {
              setTravelDate(e.target.value);
              if (errors.travelDate) setErrors((prev) => ({ ...prev, travelDate: '' }));
            }}
            className={`w-full h-11 px-3 rounded-lg bg-white border text-sm text-[#252B29] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E98B32] ${
              errors.travelDate ? 'border-[#C96F48]' : 'border-[#174C3C]/20'
            }`}
          />
        </div>

        {/* Number of Travellers */}
        <div>
          <label
            htmlFor="search-travellers"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] mb-1.5"
          >
            <Users className="w-3.5 h-3.5 text-[#E98B32]" aria-hidden="true" />
            Travellers
          </label>
          <select
            id="search-travellers"
            value={travellers}
            onChange={(e) => {
              setTravellers(Number(e.target.value));
              if (errors.travellers) setErrors((prev) => ({ ...prev, travellers: '' }));
            }}
            className="w-full h-11 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm text-[#252B29] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
          >
            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((count) => (
              <option key={count} value={count}>
                {count} {count === 1 ? 'Traveller' : 'Travellers'}
              </option>
            ))}
          </select>
        </div>

        {/* Search Trips Button */}
        <div>
          <button
            type="submit"
            className="w-full h-11 px-5 rounded-lg bg-[#E98B32] hover:bg-[#D47822] text-[#252B29] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174C3C]"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            Search Trips
          </button>
        </div>
      </div>

      {firstError && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3 py-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{firstError}</span>
        </div>
      )}
    </form>
  );
};
