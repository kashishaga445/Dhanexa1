import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Companion } from '../types';
import {
  getHotelDirectoryCode,
  RECOMMENDED_HOTELS,
  RecommendedHotelVenue,
} from '../data/seedData';
import { BookingPrefill } from './ItineraryPlanner';

type CityName = 'Bhubaneswar' | 'Puri' | 'Cuttack';

interface VerifiedMapPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  position: { lat: number; lng: number };
  viewport?: google.maps.LatLngBounds | null;
  rating?: number | null;
  userRatingCount?: number | null;
  googleMapsURI?: string | null;
  nationalPhoneNumber?: string | null;
  attributions?: { provider?: string | null; providerURI?: string | null }[];
  photoUri?: string;
  photoAuthor?: string | null;
  matchedCuratedHotel?: RecommendedHotelVenue;
}

interface LocationsMapViewProps {
  companions: Companion[];
  initialCity?: CityName;
  onBookAtVenue: (companion: Companion, prefill: BookingPrefill) => void;
}

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const CITIES: CityName[] = ['Bhubaneswar', 'Puri', 'Cuttack'];

// Session-scoped in-memory cache keyed by query string to avoid repeat API calls
const sessionPlaceCache: Record<string, VerifiedMapPlace[]> = {};

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.toLowerCase().includes('quota')
  );
}

interface MarkerWithAnchorProps {
  place: VerifiedMapPlace;
  isSelected: boolean;
  onSelect: (
    place: VerifiedMapPlace,
    marker: google.maps.marker.AdvancedMarkerElement,
  ) => void;
}

const MarkerWithAnchor: React.FC<MarkerWithAnchorProps> = ({
  place,
  isSelected,
  onSelect,
}) => {
  const [marker, setMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const markerRef = useCallback(
    (m: google.maps.marker.AdvancedMarkerElement | null) => {
      setMarker(m);
    },
    [],
  );

  return (
    <AdvancedMarker
      ref={markerRef}
      position={place.position}
      title={place.displayName}
      zIndex={isSelected ? 1000 : 10}
      onClick={() => {
        if (marker) {
          onSelect(place, marker);
        }
      }}
    >
      <Pin
        background={isSelected ? '#1B4D3E' : '#18181B'}
        borderColor="#FFFFFF"
        glyphColor="#FFFFFF"
      />
    </AdvancedMarker>
  );
};

interface MapWorkspaceProps {
  companions: Companion[];
  selectedCity: CityName;
  onSelectCity: (city: CityName) => void;
  onBookAtVenue: (companion: Companion, prefill: BookingPrefill) => void;
}

const MapWorkspace: React.FC<MapWorkspaceProps> = ({
  companions,
  selectedCity,
  onSelectCity,
  onBookAtVenue,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');
  const isApiLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();

  const [tierFilter, setTierFilter] = useState<'All' | 'Normal Price' | 'Luxury'>('All');
  const [searchInput, setSearchInput] = useState('');
  const [activeQueryKey, setActiveQueryKey] = useState<string>('');
  const [activeQueryLabel, setActiveQueryLabel] = useState<string>('');
  const [retryNonce, setRetryNonce] = useState(0);

  const [places, setPlaces] = useState<VerifiedMapPlace[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<VerifiedMapPlace | null>(null);
  const [selectedMarker, setSelectedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [infoWindowOpen, setInfoWindowOpen] = useState(false);

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);

  const handleCopyPhone = (key: string, phone: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(phone).catch(() => {});
    }
    setCopiedPhone(key);
    setTimeout(() => setCopiedPhone(null), 1600);
  };

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<VerifiedMapPlace[]>;
  } | null>(null);
  const activeCuratedHotelRef = useRef<RecommendedHotelVenue | undefined>(undefined);

  const cityHotels = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return RECOMMENDED_HOTELS.filter((h) => {
      if (h.city !== selectedCity) return false;
      if (tierFilter !== 'All' && h.priceTier !== tierFilter) return false;
      if (q) {
        const hay = `${getHotelDirectoryCode(h.hotelName)} ${h.hotelName} ${h.locality} ${h.publicArea} ${h.brandNote} ${h.contactPhone || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [selectedCity, tierFilter, searchInput]);

  const cityCompanion = useMemo(
    () =>
      companions.find((c) => c.city === selectedCity && c.verificationStatus === 'verified') ||
      companions.find((c) => c.verificationStatus === 'verified') ||
      companions[0],
    [companions, selectedCity],
  );

  const fitMapToPlaces = useCallback(
    (items: VerifiedMapPlace[]) => {
      if (!map || !coreLib || items.length === 0) return;
      if (items.length === 1) {
        if (items[0].viewport) {
          map.fitBounds(items[0].viewport);
        } else {
          map.panTo(items[0].position);
          map.setZoom(15);
        }
        return;
      }
      const bounds = new coreLib.LatLngBounds();
      for (const item of items) {
        bounds.extend(item.position);
      }
      map.fitBounds(bounds);
    },
    [map, coreLib],
  );

  // Sync active query whenever city changes
  useEffect(() => {
    activeCuratedHotelRef.current = undefined;
    setActiveQueryKey(`city:${selectedCity}`);
    setActiveQueryLabel(`Public hotels and lounges in ${selectedCity}, Odisha, India`);
    setSelectedPlace(null);
    setSelectedMarker(null);
    setInfoWindowOpen(false);
    setSearchError(null);
  }, [selectedCity]);

  // Execute Places Text Search (New) with request-key deduplication & error latching
  useEffect(() => {
    if (!placesLib || !activeQueryKey || !activeQueryLabel) return;

    const fullKey = `${activeQueryKey}#${retryNonce}`;
    if (lastFetchedKeyRef.current === fullKey) return;

    if (sessionPlaceCache[activeQueryKey]) {
      lastFetchedKeyRef.current = fullKey;
      const cached = sessionPlaceCache[activeQueryKey];
      setPlaces(cached);
      setSearchError(null);
      setIsSearching(false);
      if (cached.length > 0) {
        setSelectedPlace(cached[0]);
        fitMapToPlaces(cached);
      }
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setSearchError(null);

    const runSearch = async (): Promise<VerifiedMapPlace[]> => {
      if (inFlightRef.current && inFlightRef.current.key === fullKey) {
        return inFlightRef.current.promise;
      }

      const curatedMatch = activeCuratedHotelRef.current;
      const request = {
        textQuery: activeQueryLabel,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'viewport',
          'rating',
          'userRatingCount',
          'googleMapsURI',
          'nationalPhoneNumber',
          'photos',
        ],
        region: 'in',
        language: 'en',
        maxResultCount: curatedMatch ? 3 : 10,
        internalUsageAttributionIds: ATTRIBUTION_IDS,
      } as google.maps.places.SearchByTextRequest;

      const promise = placesLib.Place.searchByText(request).then(
        ({ places: results }: { places: google.maps.places.Place[] }) => {
          const mapped: VerifiedMapPlace[] = [];
          for (const p of results ?? []) {
            if (!p.location) continue;
            const json = p.location.toJSON();
            const firstPhoto = p.photos?.[0];
            const matchedCurated =
              mapped.length === 0 && curatedMatch
                ? curatedMatch
                : RECOMMENDED_HOTELS.find(
                    (h) =>
                      h.city === selectedCity &&
                      (p.displayName || '').toLowerCase().includes(h.hotelName.toLowerCase()),
                  );
            mapped.push({
              id: p.id || `${json.lat},${json.lng}`,
              displayName: p.displayName || activeQueryLabel,
              formattedAddress: p.formattedAddress || `${selectedCity}, Odisha, India`,
              position: { lat: json.lat, lng: json.lng },
              viewport: p.viewport,
              rating: p.rating,
              userRatingCount: p.userRatingCount,
              googleMapsURI: p.googleMapsURI,
              nationalPhoneNumber:
                p.nationalPhoneNumber || matchedCurated?.contactPhone || null,
              attributions: p.attributions?.map((a: google.maps.places.Attribution) => ({
                provider: a.provider,
                providerURI: a.providerURI,
              })),
              photoUri: firstPhoto?.getURI({ maxWidth: 800 }),
              photoAuthor: firstPhoto?.authorAttributions?.[0]?.displayName || null,
              matchedCuratedHotel: matchedCurated,
            });
          }
          sessionPlaceCache[activeQueryKey] = mapped;
          return mapped;
        },
      );

      inFlightRef.current = { key: fullKey, promise };
      return promise;
    };

    runSearch()
      .then((mapped) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = fullKey;
        setPlaces(mapped);
        setIsSearching(false);
        if (mapped.length > 0) {
          setSelectedPlace(mapped[0]);
          fitMapToPlaces(mapped);
        } else {
          setSearchError(`No map locations returned for "${activeQueryLabel}".`);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = fullKey;
        setIsSearching(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setSearchError('Google Maps quota limit reached. Please try again later.');
        } else {
          setSearchError('Unable to load map locations right now. Use Retry below.');
        }
      })
      .finally(() => {
        if (inFlightRef.current?.key === fullKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, activeQueryKey, activeQueryLabel, retryNonce, selectedCity, fitMapToPlaces]);

  // Refit map once map & coreLib become ready after places already loaded
  useEffect(() => {
    if (map && coreLib && places.length > 0 && !selectedMarker) {
      fitMapToPlaces(places);
    }
  }, [map, coreLib, places, selectedMarker, fitMapToPlaces]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      activeCuratedHotelRef.current = undefined;
      setActiveQueryKey(`city:${selectedCity}`);
      setActiveQueryLabel(`Public hotels and lounges in ${selectedCity}, Odisha, India`);
      return;
    }
    activeCuratedHotelRef.current = undefined;
    setInfoWindowOpen(false);
    setSelectedMarker(null);
    setActiveQueryKey(`search:${selectedCity}:${q.toLowerCase()}`);
    setActiveQueryLabel(`${q}, ${selectedCity}, Odisha, India`);
  };

  const handleLocateCuratedHotel = (hotel: RecommendedHotelVenue) => {
    const key = `hotel:${hotel.city}:${hotel.hotelName.toLowerCase()}`;
    activeCuratedHotelRef.current = hotel;
    setInfoWindowOpen(false);
    setSelectedMarker(null);
    if (key === activeQueryKey && sessionPlaceCache[key]?.length) {
      const cached = sessionPlaceCache[key];
      setPlaces(cached);
      setSelectedPlace(cached[0]);
      fitMapToPlaces(cached);
      return;
    }
    setActiveQueryKey(key);
    setActiveQueryLabel(`${hotel.hotelName}, ${hotel.locality}, ${hotel.city}, Odisha, India`);
  };

  const handleMarkerSelect = useCallback(
    (place: VerifiedMapPlace, marker: google.maps.marker.AdvancedMarkerElement) => {
      setSelectedPlace(place);
      setSelectedMarker(marker);
      setInfoWindowOpen(true);
      if (map) {
        map.panTo(place.position);
      }
    },
    [map],
  );

  const handleBookFromPlace = (place: VerifiedMapPlace) => {
    if (!cityCompanion) return;
    const curated = place.matchedCuratedHotel;
    onBookAtVenue(cityCompanion, {
      eventType: cityCompanion.eventTypes[0] || 'Public Dinners & Galas',
      venueLabel: curated
        ? curated.fullVenueLabel
        : `${place.displayName} — Public Lobby / Dining Area, ${place.formattedAddress}`,
      durationHours: cityCompanion.minHours,
      notes: `Public venue meetup at ${place.displayName} (${place.formattedAddress}).`,
    });
  };

  return (
    <div className="space-y-6">
      {/* City Switcher & Search Bar */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl w-fit">
            {CITIES.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => {
                  onSelectCity(city);
                  setSearchInput('');
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCity === city
                    ? 'bg-[#1B4D3E] text-white'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {city} Map
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  selectedCity === 'Puri'
                    ? 'Search hotel or area in Puri (e.g., Taj Puri, Regenta, Empires, Sterling)...'
                    : selectedCity === 'Cuttack'
                      ? 'Search hotel or area in Cuttack (e.g., Pramod, Krishna Courtyard, Vira, Akbari)...'
                      : 'Search hotel or area in Bhubaneswar (e.g., Pearl, Midland, Smile, Trident)...'
                }
                aria-label={`Search hotel or area in ${selectedCity}`}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg text-[#18181B] placeholder:text-[#71717A]"
              />
            </div>
            <button
              type="submit"
              disabled={!isApiLoaded || isSearching}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              Find on Map
            </button>
          </form>
        </div>

        {(loadingStatus === APILoadingStatus.FAILED ||
          loadingStatus === APILoadingStatus.AUTH_FAILURE ||
          searchError) && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {searchError ||
                  'Unable to load map data. Please check your network connection or API key quota.'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                lastFetchedKeyRef.current = null;
                setRetryNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-white border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        )}
      </div>

      {/* Main Split Grid: Left Hotel Picker + Right Live Google Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Curated Hotel Directory for Active City */}
        <div className="lg:col-span-5 bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F1EC] pb-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#18181B]">
                {selectedCity} Public Hotels ({cityHotels.length})
              </h2>
              <p className="text-xs text-[#52525B]">
                Click any hotel to locate its public lobby on the map
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg border border-[#E5E1D8]">
              {(['All', 'Normal Price', 'Luxury'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    tierFilter === tier
                      ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {tier === 'Luxury' ? '5-Star' : tier}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 max-h-[470px] overflow-y-auto pr-1">
            {cityHotels.length === 0 ? (
              <p className="text-xs text-[#52525B] py-6 text-center">
                No listed hotel matched &ldquo;{searchInput}&rdquo; in {selectedCity}. Click
                &ldquo;Find on Map&rdquo; to search Google Maps directly.
              </p>
            ) : (
              cityHotels.map((hotel) => {
                const hotelNo = getHotelDirectoryCode(hotel.hotelName);
                const isPinned =
                  selectedPlace?.matchedCuratedHotel?.hotelName === hotel.hotelName ||
                  selectedPlace?.displayName
                    .toLowerCase()
                    .includes(hotel.hotelName.toLowerCase());
                return (
                  <div
                    key={hotel.hotelName}
                    className={`p-3.5 rounded-xl border transition-colors space-y-1.5 ${
                      isPinned
                        ? 'border-[#1B4D3E] bg-[#F3F1EC]/70'
                        : 'border-[#E5E1D8] bg-[#FAF9F6]/60 hover:bg-[#F3F1EC]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#18181B]">
                          <span className="font-mono text-xs text-[#1B4D3E] mr-1.5 tabular-nums">
                            #{hotelNo}
                          </span>
                          {hotel.hotelName}
                        </p>
                        <p className="text-xs text-[#3F3F46]">{hotel.publicArea}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] tabular-nums shrink-0">
                        <Star className="w-3 h-3 fill-[#B45309] text-[#B45309]" />
                        {hotel.rating.toFixed(1)}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#52525B] flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#1B4D3E] shrink-0 mt-0.5" />
                      <span>{hotel.locality}</span>
                    </p>

                    {hotel.contactPhone && (
                      <div className="text-[11px] text-[#18181B] flex items-center justify-between gap-2 font-mono tabular-nums">
                        <a
                          href={`tel:${hotel.contactPhone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1.5 text-[#1B4D3E] hover:underline"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{hotel.contactPhone}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyPhone(hotel.hotelName, hotel.contactPhone!)}
                          aria-label={`Copy phone number for ${hotel.hotelName}`}
                          className="inline-flex items-center gap-1 font-sans text-[10px] font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                        >
                          {copiedPhone === hotel.hotelName ? (
                            <>
                              <Check className="w-3 h-3 text-[#1B4D3E]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy No.
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    <div className="pt-1.5 border-t border-[#E5E1D8]/70 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#71717A] tabular-nums">
                        {hotel.priceTier} · {hotel.cafeSpendNote}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleLocateCuratedHotel(hotel)}
                          className="font-medium text-[#18181B] hover:text-[#1B4D3E] underline cursor-pointer"
                        >
                          Locate on Map
                        </button>
                        {cityCompanion && (
                          <button
                            type="button"
                            onClick={() =>
                              onBookAtVenue(cityCompanion, {
                                eventType:
                                  cityCompanion.eventTypes[0] || 'Public Dinners & Galas',
                                venueLabel: hotel.fullVenueLabel,
                                durationHours: cityCompanion.minHours,
                                notes: `Public session hosted at ${hotel.hotelName} (${hotel.publicArea}).`,
                              })
                            }
                            className="font-semibold text-[#1B4D3E] hover:underline cursor-pointer"
                          >
                            Book
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Interactive Google Map + Selected Venue Info */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
            <div className="relative w-full h-[460px] lg:h-[520px] bg-[#EFECE4]">
              <GoogleMap
                defaultCenter={{ lat: 20.3, lng: 85.8 }}
                defaultZoom={9}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={ATTRIBUTION_IDS}
                onClick={() => setInfoWindowOpen(false)}
                style={{ width: '100%', height: '100%' }}
              >
                {places.map((place) => (
                  <MarkerWithAnchor
                    key={place.id}
                    place={place}
                    isSelected={selectedPlace?.id === place.id}
                    onSelect={handleMarkerSelect}
                  />
                ))}

                {infoWindowOpen && selectedPlace && selectedMarker && (
                  <InfoWindow
                    anchor={selectedMarker}
                    pixelOffset={[0, -4]}
                    onCloseClick={() => setInfoWindowOpen(false)}
                  >
                    <div className="p-1 max-w-[240px] space-y-1.5 text-[#18181B]">
                      {selectedPlace.photoUri && (
                        <div className="relative rounded-md overflow-hidden h-24 w-full bg-[#EFECE4]">
                          <img
                            src={selectedPlace.photoUri}
                            alt={`${selectedPlace.displayName} — Google Maps photo`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px]">
                            {selectedPlace.photoAuthor ? `${selectedPlace.photoAuthor} · ` : ''}
                            Google Maps
                          </span>
                        </div>
                      )}
                      <p className="font-semibold text-sm leading-snug">
                        {selectedPlace.matchedCuratedHotel
                          ? `#${getHotelDirectoryCode(selectedPlace.matchedCuratedHotel.hotelName)} `
                          : ''}
                        {selectedPlace.displayName}
                      </p>
                      <p className="text-xs text-[#52525B] leading-snug">
                        {selectedPlace.formattedAddress}
                      </p>
                      {selectedPlace.nationalPhoneNumber && (
                        <p className="text-xs font-mono font-medium text-[#1B4D3E] tabular-nums">
                          <a
                            href={`tel:${selectedPlace.nationalPhoneNumber.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            {selectedPlace.nationalPhoneNumber}
                          </a>
                        </p>
                      )}
                      {selectedPlace.rating != null && (
                        <p className="text-xs font-medium text-[#B45309] tabular-nums">
                          ★ {selectedPlace.rating.toFixed(1)}
                          {selectedPlace.userRatingCount
                            ? ` (${selectedPlace.userRatingCount} Google reviews)`
                            : ''}
                        </p>
                      )}
                      {selectedPlace.attributions && selectedPlace.attributions.length > 0 && (
                        <p className="text-[10px] text-[#71717A]">
                          Source:{' '}
                          {selectedPlace.attributions
                            .map((a) => a.provider)
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      )}
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {cityCompanion && (
                          <button
                            type="button"
                            onClick={() => handleBookFromPlace(selectedPlace)}
                            className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#1B4D3E] rounded hover:bg-[#143B2F] cursor-pointer"
                          >
                            Book Here
                          </button>
                        )}
                        {selectedPlace.googleMapsURI && (
                          <a
                            href={selectedPlace.googleMapsURI}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-medium text-[#1B4D3E] underline"
                          >
                            Open in Maps
                          </a>
                        )}
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>

              {isSearching && (
                <div className="absolute top-3 left-3 px-3 py-1.5 bg-white/95 border border-[#E5E1D8] rounded-lg text-xs font-medium text-[#18181B] shadow-xs">
                  Locating verified venues in {selectedCity}...
                </div>
              )}
            </div>
          </div>

          {/* Live Map Results & Selected Venue Card */}
          {selectedPlace && (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                {selectedPlace.photoUri && (
                  <div className="relative w-full sm:w-28 h-32 sm:h-20 rounded-xl overflow-hidden bg-[#EFECE4] border border-[#E5E1D8] shrink-0">
                    <img
                      src={selectedPlace.photoUri}
                      alt={`${selectedPlace.displayName} — original Google Maps photo`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 bg-black/65 text-white text-[9px] truncate text-center">
                      {selectedPlace.photoAuthor ? `${selectedPlace.photoAuthor} · ` : ''}
                      Google Maps
                    </span>
                  </div>
                )}
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#1B4D3E] shrink-0" />
                    <h3 className="font-display text-lg font-semibold text-[#18181B]">
                      {selectedPlace.matchedCuratedHotel
                        ? `#${getHotelDirectoryCode(selectedPlace.matchedCuratedHotel.hotelName)} · `
                        : ''}
                      {selectedPlace.displayName}
                    </h3>
                    {selectedPlace.rating != null && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#B45309] text-[#B45309]" />
                        {selectedPlace.rating.toFixed(1)}
                        {selectedPlace.userRatingCount
                          ? ` (${selectedPlace.userRatingCount})`
                          : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#52525B]">{selectedPlace.formattedAddress}</p>
                  {selectedPlace.nationalPhoneNumber && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums pt-0.5">
                      <a
                        href={`tel:${selectedPlace.nationalPhoneNumber.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 font-medium text-[#1B4D3E] hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>Hotel Desk: {selectedPlace.nationalPhoneNumber}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyPhone('selected-place', selectedPlace.nationalPhoneNumber!)
                        }
                        className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                      >
                        {copiedPhone === 'selected-place' ? (
                          <>
                            <Check className="w-3 h-3 text-[#1B4D3E]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] text-[#1B4D3E] flex items-center gap-1.5 pt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    Public ground-floor lobby, cafe, or dining courtyard meetings only
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {selectedPlace.googleMapsURI && (
                  <a
                    href={selectedPlace.googleMapsURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F3F1EC] border border-[#D6D1C7] rounded-lg hover:bg-[#E7E3DA] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Directions
                  </a>
                )}
                {cityCompanion && (
                  <button
                    type="button"
                    onClick={() => handleBookFromPlace(selectedPlace)}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
                  >
                    Book Public Session Here
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick Pills/List of Live Pins Returned by Google Maps */}
          {places.length > 1 && (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#18181B] tabular-nums">
                Pinned Locations on {selectedCity} Map ({places.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {places.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlace(p);
                      setInfoWindowOpen(false);
                      if (map) {
                        if (p.viewport) {
                          map.fitBounds(p.viewport);
                        } else {
                          map.panTo(p.position);
                          map.setZoom(15);
                        }
                      }
                    }}
                    className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      selectedPlace?.id === p.id
                        ? 'border-[#1B4D3E] bg-[#F3F1EC]'
                        : 'border-[#E5E1D8] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#18181B] truncate">
                      {p.displayName}
                    </p>
                    <p className="text-[11px] text-[#52525B] truncate">{p.formattedAddress}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const LocationsMapView: React.FC<LocationsMapViewProps> = ({
  companions,
  initialCity = 'Bhubaneswar',
  onBookAtVenue,
}) => {
  const [selectedCity, setSelectedCity] = useState<CityName>(initialCity);
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
      <div className="border-b border-[#E5E1D8] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#1B4D3E]">
            Interactive City Map · Bhubaneswar, Puri &amp; Cuttack
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#18181B] tracking-tight mt-1">
            Verified Public Hotel &amp; Venue Location Map
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Explore verified public hotel lobbies, tea lounges, and dining courtyards across
            Bhubaneswar, Puri, and Cuttack. Pin any luxury or normal-price hotel to check its exact
            location and book a compliant public-venue session.
          </p>
        </div>
      </div>

      {!apiKey ? (
        <div className="p-8 bg-white border border-[#E5E1D8] rounded-2xl text-center space-y-3">
          <MapPin className="w-8 h-8 text-[#1B4D3E] mx-auto" />
          <h2 className="font-display text-xl font-semibold text-[#18181B]">
            Google Maps API Key Required
          </h2>
          <p className="text-sm text-[#52525B] max-w-md mx-auto">
            Configure <code className="font-mono text-xs">VITE_GOOGLE_MAPS_API_KEY</code> in the
            environment secrets to enable the interactive Bhubaneswar, Puri, and Cuttack location
            map.
          </p>
        </div>
      ) : (
        <MapWorkspace
          companions={companions}
          selectedCity={selectedCity}
          onSelectCity={setSelectedCity}
          onBookAtVenue={onBookAtVenue}
        />
      )}
    </section>
  );
};
