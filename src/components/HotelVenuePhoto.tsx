import React, { createContext, useContext, useEffect, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { ShieldCheck } from 'lucide-react';

export interface ResolvedHotelPhoto {
  uri: string;
  placeName: string;
  googleMapsURI?: string | null;
  authors: { displayName: string; uri?: string | null }[];
}

const MapsConfiguredContext = createContext<boolean>(false);

export const MapsAppProvider: React.FC<{
  apiKey?: string;
  children: React.ReactNode;
}> = ({ apiKey, children }) => {
  if (!apiKey) {
    return <MapsConfiguredContext.Provider value={false}>{children}</MapsConfiguredContext.Provider>;
  }

  return (
    <MapsConfiguredContext.Provider value={true}>
      <APIProvider
        apiKey={apiKey}
        libraries={['places', 'marker']}
        language="en"
        region="IN"
      >
        {children}
      </APIProvider>
    </MapsConfiguredContext.Provider>
  );
};

// Session-scoped in-memory cache so navigating between tabs never re-queries the same hotel
const sessionPhotoCache: Record<string, ResolvedHotelPhoto | null> = {};
const inFlightPhotoRequests: Record<string, Promise<ResolvedHotelPhoto | null>> = {};
const failedPhotoQueries = new Set<string>();
let globalQuotaReached = false;

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.toLowerCase().includes('quota')
  );
}

const PlacesPhotoLoader: React.FC<{
  hotelQuery: string;
  onResolve: (photo: ResolvedHotelPhoto | null) => void;
}> = ({ hotelQuery, onResolve }) => {
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    if (!placesLib || !hotelQuery) return;

    if (hotelQuery in sessionPhotoCache) {
      onResolve(sessionPhotoCache[hotelQuery]);
      return;
    }

    if (globalQuotaReached || failedPhotoQueries.has(hotelQuery)) {
      return;
    }

    let cancelled = false;

    const run = async (): Promise<ResolvedHotelPhoto | null> => {
      if (hotelQuery in inFlightPhotoRequests) {
        return inFlightPhotoRequests[hotelQuery];
      }

      const request = {
        textQuery: hotelQuery,
        fields: ['id', 'displayName', 'photos', 'googleMapsURI'],
        region: 'in',
        language: 'en',
        maxResultCount: 1,
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      } as google.maps.places.SearchByTextRequest;

      const promise = placesLib.Place.searchByText(request)
        .then(({ places }: { places: google.maps.places.Place[] }) => {
          const place = places?.[0];
          const firstPhoto = place?.photos?.[0];
          if (!place || !firstPhoto) {
            sessionPhotoCache[hotelQuery] = null;
            return null;
          }
          const uri = firstPhoto.getURI({ maxWidth: 900 });
          const resolved: ResolvedHotelPhoto = {
            uri,
            placeName: place.displayName || hotelQuery,
            googleMapsURI: place.googleMapsURI,
            authors: (firstPhoto.authorAttributions || []).map(
              (a: google.maps.places.AuthorAttribution) => ({
                displayName: a.displayName,
                uri: a.uri,
              }),
            ),
          };
          sessionPhotoCache[hotelQuery] = resolved;
          return resolved;
        })
        .catch((err: unknown) => {
          failedPhotoQueries.add(hotelQuery);
          if (isQuotaError(err)) {
            globalQuotaReached = true;
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          return null;
        })
        .finally(() => {
          delete inFlightPhotoRequests[hotelQuery];
        });

      inFlightPhotoRequests[hotelQuery] = promise;
      return promise;
    };

    run().then((res) => {
      if (!cancelled && res) {
        onResolve(res);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [placesLib, hotelQuery, onResolve]);

  return null;
};

interface HotelVenuePhotoProps {
  hotelQuery: string;
  hotelLabel: string;
  fallbackSrc?: string;
  fallbackInitials?: string;
  fallbackCity?: string;
  className?: string;
  showCaption?: boolean;
}

export const HotelVenuePhoto: React.FC<HotelVenuePhotoProps> = ({
  hotelQuery,
  hotelLabel,
  fallbackSrc,
  fallbackInitials = 'LS',
  fallbackCity = 'Odisha',
  className = 'w-full h-full',
  showCaption = true,
}) => {
  const mapsConfigured = useContext(MapsConfiguredContext);
  const [livePhoto, setLivePhoto] = useState<ResolvedHotelPhoto | null>(
    () => sessionPhotoCache[hotelQuery] ?? null,
  );
  const [liveImgError, setLiveImgError] = useState(false);
  const [fallbackImgError, setFallbackImgError] = useState(false);

  useEffect(() => {
    setLivePhoto(sessionPhotoCache[hotelQuery] ?? null);
    setLiveImgError(false);
  }, [hotelQuery]);

  const activeSrc =
    livePhoto?.uri && !liveImgError
      ? livePhoto.uri
      : !fallbackImgError
        ? fallbackSrc
        : undefined;

  const isGooglePhotoActive = Boolean(livePhoto?.uri && !liveImgError);
  const firstAuthor = livePhoto?.authors?.[0];

  return (
    <div className={`relative overflow-hidden bg-[#EFECE4] ${className}`}>
      {mapsConfigured && (
        <PlacesPhotoLoader hotelQuery={hotelQuery} onResolve={setLivePhoto} />
      )}

      {activeSrc ? (
        <img
          src={activeSrc}
          alt={
            isGooglePhotoActive
              ? `${livePhoto?.placeName || hotelLabel} — original Google Maps photo`
              : `${hotelLabel} — public hotel venue`
          }
          referrerPolicy="no-referrer"
          onError={() => {
            if (isGooglePhotoActive) {
              setLiveImgError(true);
            } else {
              setFallbackImgError(true);
            }
          }}
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EFECE4] to-[#E3DFD4] text-[#1B4D3E] p-4 text-center">
          <ShieldCheck className="w-6 h-6 mb-1.5" />
          <span className="font-display text-lg font-semibold">{fallbackInitials}</span>
          <span className="text-xs text-[#52525B]">{fallbackCity}</span>
        </div>
      )}

      {showCaption && activeSrc && (
        <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white flex items-end justify-between gap-2">
          <p className="text-xs font-medium truncate">
            {isGooglePhotoActive ? livePhoto?.placeName || hotelLabel : hotelLabel}
          </p>
          {isGooglePhotoActive && (
            <span className="text-[10px] text-white/85 whitespace-nowrap shrink-0">
              {firstAuthor?.displayName ? `Photo: ${firstAuthor.displayName} · ` : ''}
              Google Maps
            </span>
          )}
        </div>
      )}
    </div>
  );
};
