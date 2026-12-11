/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Check,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import {
  ALL_ISSSTE_DESTINO_HOSPITALS,
  ISSSTE_HOSPITALES_GENERALES,
  ISSSTE_HOSPITALES_REGIONALES,
} from '../lib/isssteCatalog';
import { DomicilioGeoResult } from '../lib/domicilioGeo';
import { DomicilioInfo } from '../types/serviceSheet';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

const ORIGIN_PRESETS: { label: string; address: string }[] = [
  {
    label: 'Base Central ISSSTEMERGENCIAS (Tlalpan)',
    address:
      'Av. San Fernando 15, Toriello Guerra, Tlalpan, 14050 Ciudad de México, CDMX, México',
  },
  {
    label: 'Hospital Regional 1° de Octubre ISSSTE',
    address:
      'Av. Instituto Politécnico Nacional 1669, Magdalena de las Salinas, Gustavo A. Madero, Ciudad de México, México',
  },
  {
    label: 'Hospital Regional Adolfo López Mateos ISSSTE',
    address:
      'Av. Universidad 1321, Florida, Álvaro Obregón, 01030 Ciudad de México, México',
  },
  {
    label: 'U.M.F. / H.G.Z. Cuautitlán',
    address: 'Cuautitlán Izcalli Centro Urbano, 54700 Cuautitlán Izcalli, Estado de México, México',
  },
];

export interface HospitalCandidate {
  id: string;
  name: string;
  address: string;
  category: 'general' | 'regional';
  location: google.maps.LatLngLiteral;
  distanceFromRefKm: number;
}

export type RouteEstimatorMode = 'traslado' | 'ambulancia';

interface RouteLegSummary {
  fromLabel: string;
  toLabel: string;
  distanceMeters: number;
  durationMillis: number;
  etaClockStr: string;
}

interface RouteMetrics {
  distanceMeters: number;
  durationMillis: number;
  etaClockStr: string;
  legs: RouteLegSummary[];
}

interface AmbulanceRouteEstimatorProps {
  domicilio: DomicilioInfo;
  domicilioGeo?: DomicilioGeoResult | null;
  onDomicilioGeoChange?: (geo: DomicilioGeoResult | null) => void;
  skipApiProvider?: boolean;
  baseAtiende: string;
  destinoTraslado: string;
  isLocked: boolean;
  onApplyDistanceKm: (km: number) => void;
  onApplyEtaTime: (hhmm: string) => void;
  onApplyHospitalTime: (hhmm: string) => void;
  onSelectDestinoHospital: (hospitalName: string) => void;
  onApplyEscalaHospital: (hospitalName: string) => void;
  onHospitalsDiscovered?: (hospitals: HospitalCandidate[]) => void;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;
type SearchByTextPromise = ReturnType<typeof google.maps.places.Place.searchByText>;

function formatDestinationFromDomicilio(d: DomicilioInfo): string {
  const parts = [
    d.calle,
    d.colonia,
    d.codigoPostal,
    d.delegacionMunicipio,
    d.ciudad,
    d.estado,
  ]
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return '';
  return `${parts.join(', ')}, México`;
}

function formatEtaClock(durationMillis: number): string {
  const arrival = new Date(Date.now() + durationMillis);
  const hh = String(arrival.getHours()).padStart(2, '0');
  const mm = String(arrival.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDurationMinutes(durationMillis: number): string {
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

function toLatLngLiteral(
  loc: google.maps.LatLng | google.maps.LatLngLiteral | null | undefined,
): google.maps.LatLngLiteral | null {
  if (!loc) return null;
  if (typeof (loc as google.maps.LatLng).lat === 'function') {
    return {
      lat: (loc as google.maps.LatLng).lat(),
      lng: (loc as google.maps.LatLng).lng(),
    };
  }
  const lit = loc as google.maps.LatLngLiteral;
  if (typeof lit.lat === 'number' && typeof lit.lng === 'number') {
    return { lat: lit.lat, lng: lit.lng };
  }
  return null;
}

function haversineKm(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function isQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const upper = raw.toUpperCase();
  return (
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTA')
  );
}

function mapPlacesToCandidates(
  places: google.maps.places.Place[],
  refPoint: google.maps.LatLngLiteral,
  category: 'general' | 'regional',
  excludeId?: string,
): HospitalCandidate[] {
  const mapped: HospitalCandidate[] = [];
  const seenIds: Record<string, boolean> = {};

  for (const p of places) {
    if (!p.id || p.id === excludeId || seenIds[p.id]) continue;
    const loc = toLatLngLiteral(p.location);
    if (!loc) continue;
    seenIds[p.id] = true;
    mapped.push({
      id: p.id,
      name: p.displayName || 'Hospital sin nombre',
      address: p.formattedAddress || '',
      category,
      location: loc,
      distanceFromRefKm: haversineKm(refPoint, loc),
    });
  }

  const pattern =
    category === 'general'
      ? /general|\bh\.?\s*g\.?\b|\bh\.?\s*g\.?\s*z\.?\b/i
      : /regional|\bh\.?\s*r\.?\b|especialidad|centro médico|20 de noviembre/i;

  const matching = mapped
    .filter((c) => pattern.test(c.name))
    .sort((a, b) => a.distanceFromRefKm - b.distanceFromRefKm);
  const others = mapped
    .filter((c) => !pattern.test(c.name))
    .sort((a, b) => a.distanceFromRefKm - b.distanceFromRefKm);

  return [...matching, ...others];
}

interface DiscoveryPayload {
  domicilioLocation: google.maps.LatLngLiteral;
  generals: HospitalCandidate[];
  regionals: HospitalCandidate[];
}

interface RouteCanvasInnerProps {
  mode: RouteEstimatorMode;
  domicilioAddress: string;
  domicilioGeo: DomicilioGeoResult | null;
  isLocked: boolean;
  hasActiveRoute: boolean;
  ambulanceOrigin: string | google.maps.LatLngLiteral;
  discoverSeq: number;
  routeSeq: number;
  routeOrigin: string | google.maps.LatLngLiteral | null;
  routeIntermediate: google.maps.LatLngLiteral | null;
  routeDestination: string | google.maps.LatLngLiteral | null;
  waypointTitles: string[];
  legPairs: { from: string; to: string }[];
  onDiscoveryComplete: (payload: DiscoveryPayload) => void;
  onDiscoveryStatus: (loading: boolean, error: string | null) => void;
  onMetricsUpdate: (metrics: RouteMetrics | null) => void;
  onRouteStatus: (loading: boolean, error: string | null) => void;
  onDomicilioGeoChange?: (geo: DomicilioGeoResult | null) => void;
}

const PatientDomicileMarker: React.FC<{
  geo: DomicilioGeoResult;
  isLocked: boolean;
  onDragEndLocation: (loc: google.maps.LatLngLiteral) => void;
}> = ({ geo, isLocked, onDragEndLocation }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={geo.location}
        draggable={!isLocked}
        clickable
        onClick={() => setInfoOpen((prev) => !prev)}
        onDragEnd={(e) => {
          const latLng = e.latLng;
          if (!latLng) return;
          onDragEndLocation({ lat: latLng.lat(), lng: latLng.lng() });
        }}
        title={
          geo.precision === 'approximate'
            ? 'Zona aproximada del paciente (C.P. / Colonia)'
            : 'Domicilio del paciente'
        }
      >
        <Pin
          background={geo.precision === 'approximate' ? '#0F5C54' : '#DC2626'}
          borderColor={geo.precision === 'approximate' ? '#0B4640' : '#991B1B'}
          glyphColor="#FFFFFF"
          glyphText="P"
          scale={1.2}
        />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="text-xs text-slate-800 space-y-1">
            <div className="font-semibold text-slate-900">
              {geo.precision === 'manual'
                ? 'Domicilio del paciente (ajustado)'
                : geo.precision === 'exact'
                  ? 'Domicilio del paciente'
                  : 'Zona aproximada (C.P. / Colonia)'}
            </div>
            <div className="text-slate-600">{geo.formattedAddress}</div>
            <div className="font-mono text-[11px] text-slate-500">
              {geo.location.lat.toFixed(5)}, {geo.location.lng.toFixed(5)}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const RouteCanvasInner: React.FC<RouteCanvasInnerProps> = ({
  mode,
  domicilioAddress,
  domicilioGeo,
  isLocked,
  hasActiveRoute,
  ambulanceOrigin,
  discoverSeq,
  routeSeq,
  routeOrigin,
  routeIntermediate,
  routeDestination,
  waypointTitles,
  legPairs,
  onDiscoveryComplete,
  onDiscoveryStatus,
  onMetricsUpdate,
  onRouteStatus,
  onDomicilioGeoChange,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');
  const markerLib = useMapsLibrary('marker');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);

  const lastDiscoveryKeyRef = useRef<string | null>(null);
  const inFlightDiscoveryRef = useRef<{
    key: string;
    promise: Promise<DiscoveryPayload>;
  } | null>(null);

  const lastRouteKeyRef = useRef<string | null>(null);
  const inFlightRouteRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const routeRequestIdRef = useRef(0);
  const discoveryRequestIdRef = useRef(0);

  const onDiscoveryCompleteRef = useRef(onDiscoveryComplete);
  const onDiscoveryStatusRef = useRef(onDiscoveryStatus);
  const onMetricsRef = useRef(onMetricsUpdate);
  const onRouteStatusRef = useRef(onRouteStatus);
  const onDomicilioGeoChangeRef = useRef(onDomicilioGeoChange);
  const waypointTitlesRef = useRef(waypointTitles);
  const legPairsRef = useRef(legPairs);
  const routeOriginRef = useRef(routeOrigin);
  const routeIntermediateRef = useRef(routeIntermediate);
  const routeDestinationRef = useRef(routeDestination);
  const ambulanceOriginRef = useRef(ambulanceOrigin);
  const domicilioAddressRef = useRef(domicilioAddress);
  const domicilioGeoRef = useRef(domicilioGeo);

  useEffect(() => {
    onDiscoveryCompleteRef.current = onDiscoveryComplete;
    onDiscoveryStatusRef.current = onDiscoveryStatus;
    onMetricsRef.current = onMetricsUpdate;
    onRouteStatusRef.current = onRouteStatus;
    onDomicilioGeoChangeRef.current = onDomicilioGeoChange;
    waypointTitlesRef.current = waypointTitles;
    legPairsRef.current = legPairs;
    routeOriginRef.current = routeOrigin;
    routeIntermediateRef.current = routeIntermediate;
    routeDestinationRef.current = routeDestination;
    ambulanceOriginRef.current = ambulanceOrigin;
    domicilioAddressRef.current = domicilioAddress;
    domicilioGeoRef.current = domicilioGeo;
  });

  const clearOverlays = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    markersRef.current.forEach((m) => {
      m.map = null;
    });
    markersRef.current = [];
  }, []);

  // Centrar el mapa automáticamente cuando cambia la dirección geolocalizada del paciente
  const geoLat = domicilioGeo?.location.lat ?? null;
  const geoLng = domicilioGeo?.location.lng ?? null;
  const geoPrecision = domicilioGeo?.precision ?? null;
  const geoQueryKey = domicilioGeo?.queryKey ?? '';
  const lastGeoPanKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!map || geoLat === null || geoLng === null) return;
    const panKey = `${geoLat.toFixed(6)},${geoLng.toFixed(6)}::${geoPrecision}::${geoQueryKey}`;
    if (lastGeoPanKeyRef.current === panKey) return;
    lastGeoPanKeyRef.current = panKey;

    if (geoPrecision !== 'manual') {
      clearOverlays();
      onMetricsRef.current(null);
      map.panTo({ lat: geoLat, lng: geoLng });
      map.setZoom(geoPrecision === 'approximate' ? 14 : 16);
    }
  }, [map, geoLat, geoLng, geoPrecision, geoQueryKey, clearOverlays]);

  // 1) Descubrimiento de Domicilio -> Hospital General más cercano -> Hospital Regional más cercano
  const domicilioKey = domicilioAddress.trim();

  useEffect(() => {
    if (discoverSeq === 0 || !domicilioKey) return;
    if (!placesLib) return;

    const discoveryKey = `${domicilioKey}#${discoverSeq}`;
    if (lastDiscoveryKeyRef.current === discoveryKey) return;

    let cancelled = false;
    const requestId = ++discoveryRequestIdRef.current;

    const runDiscovery = async (): Promise<DiscoveryPayload> => {
      const existingGeo = domicilioGeoRef.current;
      let domLoc: google.maps.LatLngLiteral | null =
        existingGeo && (existingGeo.precision === 'exact' || existingGeo.precision === 'manual')
          ? existingGeo.location
          : null;

      if (!domLoc) {
        const domSearch: SearchByTextPromise = placesLib.Place.searchByText({
          textQuery: domicilioAddressRef.current,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
          language: 'es',
          region: 'MX',
        });
        const { places: domPlaces } = await domSearch;
        domLoc = toLatLngLiteral(domPlaces?.[0]?.location);
      }

      if (!domLoc) {
        throw new Error('DOMICILIO_NOT_FOUND');
      }

      // Buscar Hospitales Generales cercanos al domicilio
      const genSearch = await placesLib.Place.searchByText({
        textQuery: 'Hospital General',
        includedType: 'hospital',
        locationBias: { center: domLoc, radius: 35000 },
        rankPreference: 'DISTANCE',
        maxResultCount: 8,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        language: 'es',
        region: 'MX',
      });

      let generals = mapPlacesToCandidates(genSearch.places ?? [], domLoc, 'general');

      // Respaldo con searchNearby si no hubo coincidencias por texto
      if (generals.length === 0) {
        const nearbyRes = await placesLib.Place.searchNearby({
          includedPrimaryTypes: ['hospital'],
          locationRestriction: { center: domLoc, radius: 40000 },
          rankPreference: 'DISTANCE',
          maxResultCount: 8,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          language: 'es',
        });
        generals = mapPlacesToCandidates(nearbyRes.places ?? [], domLoc, 'general');
      }

      if (generals.length === 0) {
        throw new Error('NO_GENERAL_HOSPITAL');
      }

      const nearestGeneral = generals[0];

      // Buscar Hospitales Regionales cercanos a partir del Hospital General más cercano
      const regSearch = await placesLib.Place.searchByText({
        textQuery: 'Hospital Regional',
        includedType: 'hospital',
        locationBias: { center: nearestGeneral.location, radius: 50000 },
        rankPreference: 'DISTANCE',
        maxResultCount: 8,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        language: 'es',
        region: 'MX',
      });

      let regionals = mapPlacesToCandidates(
        regSearch.places ?? [],
        nearestGeneral.location,
        'regional',
        nearestGeneral.id,
      );

      if (regionals.length === 0) {
        const regFallback = await placesLib.Place.searchByText({
          textQuery: 'Hospital de Especialidades',
          includedType: 'hospital',
          locationBias: { center: nearestGeneral.location, radius: 50000 },
          rankPreference: 'DISTANCE',
          maxResultCount: 6,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          language: 'es',
          region: 'MX',
        });
        regionals = mapPlacesToCandidates(
          regFallback.places ?? [],
          nearestGeneral.location,
          'regional',
          nearestGeneral.id,
        );
      }

      return {
        domicilioLocation: domLoc,
        generals,
        regionals,
      };
    };

    const activePromise =
      inFlightDiscoveryRef.current?.key === discoveryKey
        ? inFlightDiscoveryRef.current.promise
        : (() => {
            const p = runDiscovery();
            inFlightDiscoveryRef.current = { key: discoveryKey, promise: p };
            return p;
          })();

    onDiscoveryStatusRef.current(true, null);

    activePromise
      .then((payload) => {
        if (cancelled || requestId !== discoveryRequestIdRef.current) return;
        if (inFlightDiscoveryRef.current?.key === discoveryKey) {
          inFlightDiscoveryRef.current = null;
        }
        lastDiscoveryKeyRef.current = discoveryKey;
        onDiscoveryStatusRef.current(false, null);
        onDiscoveryCompleteRef.current(payload);
      })
      .catch((err: unknown) => {
        if (cancelled || requestId !== discoveryRequestIdRef.current) return;
        if (inFlightDiscoveryRef.current?.key === discoveryKey) {
          inFlightDiscoveryRef.current = null;
        }
        lastDiscoveryKeyRef.current = discoveryKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        const msg =
          err instanceof Error && err.message === 'DOMICILIO_NOT_FOUND'
            ? 'No se pudo localizar el domicilio en el mapa. Verifica calle, colonia o código postal.'
            : err instanceof Error && err.message === 'NO_GENERAL_HOSPITAL'
              ? 'No se encontraron hospitales cercanos para esta ubicación.'
              : 'No se pudieron consultar los hospitales cercanos. Intenta nuevamente.';
        onDiscoveryStatusRef.current(false, msg);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, domicilioKey, discoverSeq]);

  // 2) Cálculo de ruta (tanto multi-tramo de traslado hospitalario como ambulancia -> domicilio)
  const serializedOriginKey =
    mode === 'ambulancia'
      ? typeof ambulanceOrigin === 'string'
        ? ambulanceOrigin.trim()
        : `${ambulanceOrigin.lat.toFixed(6)},${ambulanceOrigin.lng.toFixed(6)}`
      : routeOrigin
        ? typeof routeOrigin === 'string'
          ? routeOrigin.trim()
          : `${routeOrigin.lat.toFixed(6)},${routeOrigin.lng.toFixed(6)}`
        : '';

  const serializedIntermediateKey =
    mode === 'traslado' && routeIntermediate
      ? `${routeIntermediate.lat.toFixed(6)},${routeIntermediate.lng.toFixed(6)}`
      : '';

  const serializedDestKey =
    mode === 'ambulancia'
      ? domicilioKey
      : routeDestination
        ? typeof routeDestination === 'string'
          ? routeDestination.trim()
          : `${routeDestination.lat.toFixed(6)},${routeDestination.lng.toFixed(6)}`
        : '';

  useEffect(() => {
    if (routeSeq === 0 || !serializedOriginKey || !serializedDestKey) {
      return;
    }
    if (!routesLib || !markerLib || !map) {
      return;
    }

    const requestKey = `${mode}:${serializedOriginKey}|${serializedIntermediateKey}|${serializedDestKey}#${routeSeq}`;
    if (lastRouteKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRouteRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRouteRef.current) {
      activePromise = inFlightRouteRef.current.promise;
    } else {
      clearOverlays();
      const originVal =
        mode === 'ambulancia' ? ambulanceOriginRef.current : routeOriginRef.current!;
      const destVal =
        mode === 'ambulancia' ? domicilioAddressRef.current : routeDestinationRef.current!;
      const interVal = mode === 'traslado' ? routeIntermediateRef.current : null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originVal,
        destination: destVal,
        ...(interVal ? { intermediates: [{ location: interVal }] } : {}),
        travelMode: 'DRIVING',
        routingPreference: 'TRAFFIC_AWARE',
        fields: ['path', 'legs', 'distanceMeters', 'durationMillis', 'viewport'],
        language: 'es',
        region: 'MX',
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRouteRef.current = { key: requestKey, promise: activePromise };
    }

    const requestId = ++routeRequestIdRef.current;
    onRouteStatusRef.current(true, null);

    activePromise
      .then(async ({ routes }) => {
        if (cancelled || requestId !== routeRequestIdRef.current) return;
        if (inFlightRouteRef.current?.key === requestKey) {
          inFlightRouteRef.current = null;
        }
        lastRouteKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onMetricsRef.current(null);
          onRouteStatusRef.current(
            false,
            'No se encontró una ruta vehicular entre los puntos seleccionados.',
          );
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#0F5C54',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        try {
          const titles = waypointTitlesRef.current;
          const markerOptionsMaker = (
            defaultOptions: google.maps.marker.AdvancedMarkerElementOptions,
            details: google.maps.routes.WaypointMarkerDetails,
          ): google.maps.marker.AdvancedMarkerElementOptions => {
            const { index, totalMarkers } = details;
            const isOrigin = index === 0;
            const isDestination = index === totalMarkers - 1;
            const bgColor = isOrigin ? '#0F5C54' : isDestination ? '#047857' : '#B45309';
            const borderCol = isOrigin ? '#0B4640' : isDestination ? '#065F46' : '#92400E';

            const pin = new markerLib.PinElement({
              glyphText: String(index + 1),
              glyphColor: '#FFFFFF',
              background: bgColor,
              borderColor: borderCol,
              scale: 1.2,
            });

            return {
              ...defaultOptions,
              map,
              title: titles[index] || defaultOptions.title,
              content: pin,
            };
          };

          const newMarkers =
            await primaryRoute.createWaypointAdvancedMarkers(markerOptionsMaker);

          if (!cancelled && requestId === routeRequestIdRef.current) {
            newMarkers.forEach((marker: google.maps.marker.AdvancedMarkerElement) => {
              marker.map = map;
            });
            markersRef.current = newMarkers;
          } else {
            newMarkers.forEach((m: google.maps.marker.AdvancedMarkerElement) => {
              m.map = null;
            });
          }
        } catch {
          // Si fallan los marcadores avanzados, la ruta en polilínea permanece visible
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        const totalDistance = primaryRoute.distanceMeters ?? 0;
        const totalDuration = primaryRoute.durationMillis ?? 0;
        const pairs = legPairsRef.current;

        let cumulativeDuration = 0;
        const legsSummary: RouteLegSummary[] = (primaryRoute.legs ?? []).map((leg, idx) => {
          const legDur = leg.durationMillis ?? 0;
          cumulativeDuration += legDur;
          return {
            fromLabel: pairs[idx]?.from ?? `Punto ${idx + 1}`,
            toLabel: pairs[idx]?.to ?? `Punto ${idx + 2}`,
            distanceMeters: leg.distanceMeters ?? 0,
            durationMillis: legDur,
            etaClockStr: formatEtaClock(cumulativeDuration),
          };
        });

        onMetricsRef.current({
          distanceMeters: totalDistance,
          durationMillis: totalDuration,
          etaClockStr: formatEtaClock(totalDuration),
          legs: legsSummary,
        });
        onRouteStatusRef.current(false, null);
      })
      .catch((err: unknown) => {
        if (cancelled || requestId !== routeRequestIdRef.current) return;
        if (inFlightRouteRef.current?.key === requestKey) {
          inFlightRouteRef.current = null;
        }
        lastRouteKeyRef.current = requestKey;
        onMetricsRef.current(null);

        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteStatusRef.current(
          false,
          'No se pudo calcular la ruta vehicular. Verifica las direcciones seleccionadas.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    markerLib,
    map,
    mode,
    serializedOriginKey,
    serializedIntermediateKey,
    serializedDestKey,
    routeSeq,
    clearOverlays,
  ]);

  useEffect(() => {
    return () => {
      clearOverlays();
    };
  }, [clearOverlays]);

  if (!domicilioGeo || hasActiveRoute) {
    return null;
  }

  return (
    <PatientDomicileMarker
      geo={domicilioGeo}
      isLocked={isLocked}
      onDragEndLocation={(newLoc) => {
        onDomicilioGeoChangeRef.current?.({
          location: newLoc,
          formattedAddress:
            domicilioAddressRef.current || domicilioGeo.formattedAddress,
          precision: 'manual',
          queryKey: domicilioGeo.queryKey,
        });
      }}
    />
  );
};

export const AmbulanceRouteEstimator: React.FC<AmbulanceRouteEstimatorProps> = ({
  domicilio,
  domicilioGeo = null,
  onDomicilioGeoChange,
  skipApiProvider = false,
  baseAtiende,
  destinoTraslado,
  isLocked,
  onApplyDistanceKm,
  onApplyEtaTime,
  onApplyHospitalTime,
  onSelectDestinoHospital,
  onApplyEscalaHospital,
  onHospitalsDiscovered,
}) => {
  const [mode, setMode] = useState<RouteEstimatorMode>('traslado');

  // Estado Modo Ambulancia -> Domicilio
  const [originText, setOriginText] = useState<string>(ORIGIN_PRESETS[0].address);
  const [gpsOrigin, setGpsOrigin] = useState<google.maps.LatLngLiteral | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Estado Modo Traslado Hospitalario (Domicilio -> Hospital General -> Hospital Regional)
  const [domicilioLocation, setDomicilioLocation] =
    useState<google.maps.LatLngLiteral | null>(null);
  const [generalHospitals, setGeneralHospitals] = useState<HospitalCandidate[]>([]);
  const [regionalHospitals, setRegionalHospitals] = useState<HospitalCandidate[]>([]);
  const [selectedGeneralId, setSelectedGeneralId] = useState<string>('');
  const [selectedDestinoId, setSelectedDestinoId] = useState<string>('');

  const [discoverSeq, setDiscoverSeq] = useState(0);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const [routeSeq, setRouteSeq] = useState(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<RouteMetrics | null>(null);

  const domicilioAddress = useMemo(
    () => formatDestinationFromDomicilio(domicilio),
    [domicilio],
  );

  // Sugerir base si el usuario escribió "Norte" o "Cuautitlán" en Personal
  useEffect(() => {
    if (!baseAtiende || gpsOrigin) return;
    const lower = baseAtiende.toLowerCase();
    if (lower.includes('cuautitl')) {
      setOriginText(ORIGIN_PRESETS[3].address);
    } else if (lower.includes('1° de octubre') || lower.includes('norte')) {
      setOriginText(ORIGIN_PRESETS[1].address);
    }
  }, [baseAtiende, gpsOrigin]);

  const allHospitals = useMemo(
    () => [...regionalHospitals, ...generalHospitals],
    [regionalHospitals, generalHospitals],
  );

  const selectedGeneral = useMemo(
    () => generalHospitals.find((h) => h.id === selectedGeneralId) ?? null,
    [generalHospitals, selectedGeneralId],
  );

  const selectedDiscoveredDestino = useMemo(
    () => allHospitals.find((h) => h.id === selectedDestinoId) ?? null,
    [allHospitals, selectedDestinoId],
  );

  const selectedCatalogDestino = useMemo(
    () =>
      ALL_ISSSTE_DESTINO_HOSPITALS.find(
        (h) => `catalog:${h.id}` === selectedDestinoId || h.name === destinoTraslado,
      ) ?? null,
    [selectedDestinoId, destinoTraslado],
  );

  const selectedDestinoName =
    selectedDiscoveredDestino?.name ??
    selectedCatalogDestino?.name ??
    destinoTraslado ??
    '';

  const hasIntermediateGeneral = Boolean(
    selectedGeneral &&
      (selectedDiscoveredDestino
        ? selectedGeneral.id !== selectedDiscoveredDestino.id
        : selectedGeneral.name !== selectedDestinoName),
  );

  const handleDiscoveryComplete = useCallback(
    (payload: DiscoveryPayload) => {
      setDomicilioLocation(payload.domicilioLocation);
      setGeneralHospitals(payload.generals);
      setRegionalHospitals(payload.regionals);

      const nearestGen = payload.generals[0] ?? null;
      const nearestReg = payload.regionals[0] ?? null;
      const defaultDestino = nearestReg ?? nearestGen;

      setSelectedGeneralId(nearestGen ? nearestGen.id : '');
      setSelectedDestinoId(defaultDestino ? defaultDestino.id : '');

      const combined = [...payload.regionals, ...payload.generals];
      onHospitalsDiscovered?.(combined);

      if (!isLocked && defaultDestino) {
        onSelectDestinoHospital(defaultDestino.name);
      }

      setRouteError(null);
      setRouteSeq((s) => s + 1);
    },
    [isLocked, onHospitalsDiscovered, onSelectDestinoHospital],
  );

  const handleDiscoveryStatus = useCallback((loading: boolean, error: string | null) => {
    setDiscoverLoading(loading);
    setDiscoverError(error);
  }, []);

  const handleRouteStatus = useCallback((loading: boolean, error: string | null) => {
    setRouteLoading(loading);
    setRouteError(error);
  }, []);

  const handleSearchAndRouteTraslado = () => {
    if (!domicilioAddress) {
      setDiscoverError('Completa al menos el código postal, colonia o calle del domicilio.');
      return;
    }
    setDiscoverError(null);
    setRouteError(null);
    setMode('traslado');
    setDiscoverSeq((s) => s + 1);
  };

  const handleSelectDestinoFromDropdown = (nextId: string) => {
    setSelectedDestinoId(nextId);
    const discovered = allHospitals.find((h) => h.id === nextId);
    const catalog = ALL_ISSSTE_DESTINO_HOSPITALS.find(
      (h) => `catalog:${h.id}` === nextId,
    );
    const resolvedName = discovered?.name ?? catalog?.name;
    if (!resolvedName) return;
    if (!isLocked) {
      onSelectDestinoHospital(resolvedName);
    }
    if (domicilioLocation || domicilioAddress) {
      setRouteError(null);
      setRouteSeq((s) => s + 1);
    }
  };

  const handleSelectGeneralFromDropdown = (nextId: string) => {
    setSelectedGeneralId(nextId);
    if ((domicilioLocation || domicilioAddress) && (selectedDiscoveredDestino || selectedCatalogDestino)) {
      setRouteError(null);
      setRouteSeq((s) => s + 1);
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Tu navegador no soporta geolocalización.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: google.maps.LatLngLiteral = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsOrigin(coords);
        setOriginText(`GPS (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`);
        setGpsLoading(false);
        if (domicilioAddress && mode === 'ambulancia') {
          setRouteSeq((s) => s + 1);
        }
      },
      () => {
        setGpsLoading(false);
        setGpsError('No se pudo obtener la ubicación actual de la unidad.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleCalculateAmbulanceRoute = () => {
    if (!domicilioAddress) {
      setRouteError('Completa al menos el código postal, colonia o calle del domicilio.');
      return;
    }
    if (!originText.trim() && !gpsOrigin) {
      setRouteError('Ingresa o selecciona el punto de salida de la ambulancia.');
      return;
    }
    setRouteError(null);
    setMode('ambulancia');
    setRouteSeq((s) => s + 1);
  };

  if (!MAPS_API_KEY) {
    return (
      <div className="pt-4 border-t border-slate-200 text-xs text-slate-500">
        Configura la clave de Google Maps para habilitar el cálculo de ruta y hospitales cercanos.
      </div>
    );
  }

  const distanceKm = metrics ? Number((metrics.distanceMeters / 1000).toFixed(1)) : 0;
  const waypointTitles =
    mode === 'ambulancia'
      ? ['Salida de ambulancia', 'Domicilio del paciente']
      : hasIntermediateGeneral && selectedGeneral && selectedDestinoName
        ? ['Domicilio del paciente', selectedGeneral.name, selectedDestinoName]
        : ['Domicilio del paciente', selectedDestinoName || 'Hospital de destino'];

  const legPairs =
    mode === 'ambulancia'
      ? [{ from: 'Ubicación de ambulancia', to: 'Domicilio del paciente' }]
      : hasIntermediateGeneral && selectedGeneral && selectedDestinoName
        ? [
            { from: 'Domicilio', to: selectedGeneral.name },
            { from: selectedGeneral.name, to: selectedDestinoName },
          ]
        : [{ from: 'Domicilio', to: selectedDestinoName || 'Hospital de destino' }];

  const isBusy = discoverLoading || routeLoading;

  return (
    <div className="pt-5 border-t border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Rutas de Traslado Hospitalario y Llegada al Domicilio
          </h3>
          <p className="text-xs text-slate-500">
            Cálculo referencial vehicular considerando tráfico actual desde el domicilio hacia el Hospital General y Hospital Regional más cercanos.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode('traslado');
              setRouteError(null);
              if ((domicilioLocation || domicilioAddress) && (selectedDiscoveredDestino || selectedCatalogDestino)) {
                setRouteSeq((s) => s + 1);
              }
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'traslado'
                ? 'bg-teal-900 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Traslado: Domicilio → Gral. → Regional
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('ambulancia');
              setRouteError(null);
              setDiscoverError(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'ambulancia'
                ? 'bg-teal-900 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Ambulancia → Domicilio
          </button>
        </div>
      </div>

      {mode === 'traslado' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-md px-4 py-3">
            <div className="text-xs text-slate-700 min-w-0 flex-1">
              <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-teal-900 shrink-0" />
                Origen (Domicilio):{' '}
              </span>
              <span className="break-words">
                {domicilioAddress ||
                  'Ingresa código postal, colonia o calle arriba para localizar hospitales cercanos.'}
              </span>
            </div>

            <button
              type="button"
              disabled={isBusy || !domicilioAddress}
              onClick={handleSearchAndRouteTraslado}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>
                {discoverLoading
                  ? 'Buscando hospitales...'
                  : routeLoading
                    ? 'Trazando ruta...'
                    : 'Buscar hospitales y trazar traslado'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-6">
              <label
                htmlFor="hospital-general-select"
                className="block text-[12px] font-medium text-slate-600 mb-1"
              >
                1.ª Escala — Hospital General más cercano (desde Domicilio)
              </label>
              <select
                id="hospital-general-select"
                value={selectedGeneralId}
                onChange={(e) => handleSelectGeneralFromDropdown(e.target.value)}
                disabled={generalHospitals.length === 0}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                {generalHospitals.length === 0 ? (
                  <option value="">
                    Presiona &ldquo;Buscar hospitales y trazar traslado&rdquo; para detectar
                  </option>
                ) : (
                  <>
                    {generalHospitals.map((h, i) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.distanceFromRefKm.toFixed(1)} km
                        {i === 0 ? ' — Más cercano' : ''})
                      </option>
                    ))}
                    <option value="">Sin escala previa (traslado directo al destino)</option>
                  </>
                )}
              </select>
            </div>

            <div className="lg:col-span-6">
              <label
                htmlFor="hospital-destino-select"
                className="block text-[12px] font-medium text-slate-600 mb-1"
              >
                2.º Destino — Hospital de destino (Regionales y Generales ISSSTE)
              </label>
              <select
                id="hospital-destino-select"
                value={
                  selectedDiscoveredDestino
                    ? selectedDiscoveredDestino.id
                    : selectedCatalogDestino
                      ? `catalog:${selectedCatalogDestino.id}`
                      : ''
                }
                onChange={(e) => handleSelectDestinoFromDropdown(e.target.value)}
                disabled={isLocked}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                <option value="">
                  {destinoTraslado && !selectedDiscoveredDestino && !selectedCatalogDestino
                    ? `Actual en hoja: ${destinoTraslado}`
                    : 'Seleccionar Hospital Regional o General ISSSTE...'}
                </option>
                {regionalHospitals.length > 0 && (
                  <optgroup label="Hospitales Regionales cercanos (desde Hospital General)">
                    {regionalHospitals.map((h, i) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.distanceFromRefKm.toFixed(1)} km del Gral.
                        {i === 0 ? ' — Más cercano' : ''})
                      </option>
                    ))}
                  </optgroup>
                )}
                {generalHospitals.length > 0 && (
                  <optgroup label="Hospitales Generales cercanos (desde Domicilio)">
                    {generalHospitals.map((h, i) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.distanceFromRefKm.toFixed(1)} km
                        {i === 0 ? ' — Más cercano' : ''})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Hospitales Regionales y Alta Especialidad ISSSTE">
                  {ISSSTE_HOSPITALES_REGIONALES.filter(
                    (h) =>
                      !allHospitals.some((d) => d.name.toLowerCase() === h.name.toLowerCase()),
                  ).map((h) => (
                    <option key={`reg-${h.id}`} value={`catalog:${h.id}`}>
                      {h.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Hospitales Generales ISSSTE">
                  {ISSSTE_HOSPITALES_GENERALES.filter(
                    (h) =>
                      !allHospitals.some((d) => d.name.toLowerCase() === h.name.toLowerCase()),
                  ).map((h) => (
                    <option key={`gen-${h.id}`} value={`catalog:${h.id}`}>
                      {h.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-4">
              <label
                htmlFor="route-preset"
                className="block text-[12px] font-medium text-slate-600 mb-1"
              >
                Base o punto de salida predefinido
              </label>
              <select
                id="route-preset"
                value={
                  ORIGIN_PRESETS.some((p) => p.address === originText) ? originText : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    setGpsOrigin(null);
                    setOriginText(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                {ORIGIN_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.address}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">Dirección personalizada / GPS</option>
              </select>
            </div>

            <div className="lg:col-span-6">
              <label
                htmlFor="route-origin"
                className="block text-[12px] font-medium text-slate-600 mb-1"
              >
                Ubicación actual de la ambulancia (Origen)
              </label>
              <div className="flex gap-1.5">
                <input
                  id="route-origin"
                  type="text"
                  value={originText}
                  onChange={(e) => {
                    setGpsOrigin(null);
                    setOriginText(e.target.value);
                  }}
                  placeholder="Ej. Av. Insurgentes Sur 1400, CDMX"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
                />
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={handleUseCurrentGps}
                  title="Usar ubicación GPS actual del dispositivo"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {gpsLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5" />
                  )}
                  <span>Mi ubicación</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                disabled={routeLoading || !domicilioAddress}
                onClick={handleCalculateAmbulanceRoute}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                {routeLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Navigation className="w-3.5 h-3.5" />
                )}
                <span>{routeLoading ? 'Calculando...' : 'Calcular llegada'}</span>
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">Destino (Domicilio): </span>
            {domicilioAddress ||
              'Ingresa código postal, colonia o calle arriba para habilitar el destino.'}
          </div>
        </div>
      )}

      {gpsError && <div className="text-xs text-red-700">{gpsError}</div>}
      {discoverError && <div className="text-xs text-red-700">{discoverError}</div>}
      {routeError && <div className="text-xs text-red-700">{routeError}</div>}

      {metrics && (
        <div className="space-y-3">
          {mode === 'traslado' && metrics.legs.length > 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {metrics.legs.map((leg, idx) => (
                <div
                  key={`${leg.fromLabel}-${leg.toLabel}`}
                  className="bg-white border border-slate-200 rounded-md p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-teal-900">
                      Tramo {idx + 1}: {idx === 0 ? 'Domicilio → Hospital General' : 'Hospital General → Hospital Regional'}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-700">
                      {(leg.distanceMeters / 1000).toFixed(1)} km ·{' '}
                      {formatDurationMinutes(leg.durationMillis)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 truncate" title={leg.toLabel}>
                    <Building2 className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                    {leg.toLabel}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Llegada estimada al punto: {leg.etaClockStr} hrs
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-md p-4">
            <div>
              <div className="text-xs text-slate-500">
                {mode === 'traslado' && metrics.legs.length > 1
                  ? 'Distancia total del traslado'
                  : 'Distancia estimada'}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {distanceKm} km
              </div>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => onApplyDistanceKm(Math.round(distanceKm))}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-teal-900 hover:underline cursor-pointer"
                >
                  <RouteIcon className="w-3 h-3" />
                  <span>Aplicar a Km recorridos</span>
                </button>
              )}
            </div>

            <div>
              <div className="text-xs text-slate-500">Tiempo total de traslado</div>
              <div className="text-lg font-bold font-mono tabular-nums text-teal-900">
                {formatDurationMinutes(metrics.durationMillis)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Con tráfico actual</div>
            </div>

            <div>
              <div className="text-xs text-slate-500">Hora estimada de llegada</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {metrics.etaClockStr} hrs
              </div>
              {!isLocked && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() =>
                      mode === 'ambulancia'
                        ? onApplyEtaTime(metrics.etaClockStr)
                        : onApplyHospitalTime(metrics.etaClockStr)
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-900 hover:underline cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    <span>
                      {mode === 'ambulancia'
                        ? 'Aplicar a hora en Escena'
                        : 'Aplicar a hora en Hospital'}
                    </span>
                  </button>
                  {mode === 'traslado' && selectedGeneral && hasIntermediateGeneral && (
                    <button
                      type="button"
                      onClick={() => onApplyEscalaHospital(selectedGeneral.name)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-teal-900 hover:underline cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Aplicar Hospital (Reporte)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="h-[340px] w-full rounded-md overflow-hidden border border-slate-200">
        {(() => {
          const mapContent = (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={domicilioGeo?.location ?? { lat: 19.4326, lng: -99.1332 }}
              defaultZoom={domicilioGeo ? (domicilioGeo.precision === 'approximate' ? 14 : 16) : 11}
              gestureHandling="greedy"
              fullscreenControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <RouteCanvasInner
                mode={mode}
                domicilioAddress={domicilioAddress}
                domicilioGeo={domicilioGeo}
                isLocked={isLocked}
                hasActiveRoute={Boolean(metrics)}
                ambulanceOrigin={gpsOrigin ?? originText}
                discoverSeq={discoverSeq}
                routeSeq={routeSeq}
                routeOrigin={
                  domicilioGeo?.location ?? domicilioLocation ?? (domicilioAddress || null)
                }
                routeIntermediate={
                  hasIntermediateGeneral && selectedGeneral ? selectedGeneral.location : null
                }
                routeDestination={
                  selectedDiscoveredDestino
                    ? selectedDiscoveredDestino.location
                    : selectedCatalogDestino
                      ? `${selectedCatalogDestino.name}, México`
                      : null
                }
                waypointTitles={waypointTitles}
                legPairs={legPairs}
                onDiscoveryComplete={handleDiscoveryComplete}
                onDiscoveryStatus={handleDiscoveryStatus}
                onMetricsUpdate={setMetrics}
                onRouteStatus={handleRouteStatus}
                onDomicilioGeoChange={onDomicilioGeoChange}
              />
            </GoogleMap>
          );

          if (skipApiProvider) {
            return mapContent;
          }

          return (
            <APIProvider apiKey={MAPS_API_KEY} language="es" region="MX">
              {mapContent}
            </APIProvider>
          );
        })()}
      </div>
    </div>
  );
};
