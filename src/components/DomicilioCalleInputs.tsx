/// <reference types="google.maps" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { CheckCircle2, Crosshair, Loader2, MapPin, AlertCircle } from 'lucide-react';
import {
  DomicilioGeoResult,
  buildDomicilioGeocodeQuery,
  formatCalleNumero,
  parseCalleNumero,
} from '../lib/domicilioGeo';
import { DomicilioInfo, FIELD_LIMITS } from '../types/serviceSheet';

interface DomicilioCalleInputsProps {
  domicilio: DomicilioInfo;
  isLocked: boolean;
  inputClassName: string;
  monoInputClassName: string;
  geoResult: DomicilioGeoResult | null;
  geoLoading: boolean;
  geoError: string | null;
  geolocateSeq: number;
  onDomicilioPatch: (patch: Partial<DomicilioInfo>) => void;
  onPostalCodeFromPlace: (cp: string) => void;
  onGeoResult: (res: DomicilioGeoResult | null) => void;
  onGeoStatus: (loading: boolean, error: string | null) => void;
  onRequestGeolocateNow: () => void;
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

function extractAddressParts(components: google.maps.places.AddressComponent[] | undefined) {
  let route = '';
  let streetNumber = '';
  let colonia = '';
  let postalCode = '';
  let municipio = '';
  let ciudad = '';
  let estado = '';

  if (!components) {
    return { route, streetNumber, colonia, postalCode, municipio, ciudad, estado };
  }

  for (const comp of components) {
    const types = comp.types || [];
    const longVal = comp.longText || '';
    const shortVal = comp.shortText || longVal;

    if (types.includes('street_number') && !streetNumber) {
      streetNumber = shortVal;
    } else if (types.includes('route') && !route) {
      route = longVal;
    } else if (
      (types.includes('sublocality_level_1') ||
        types.includes('sublocality') ||
        types.includes('neighborhood')) &&
      !colonia
    ) {
      colonia = longVal;
    } else if (types.includes('postal_code') && !postalCode) {
      postalCode = shortVal.replace(/\D/g, '').slice(0, 5);
    } else if (types.includes('administrative_area_level_2') && !municipio) {
      municipio = longVal;
    } else if (types.includes('locality') && !ciudad) {
      ciudad = longVal;
    } else if (types.includes('administrative_area_level_1') && !estado) {
      estado = longVal;
    }
  }

  return {
    route,
    streetNumber,
    colonia,
    postalCode,
    municipio: municipio || ciudad,
    ciudad: ciudad || municipio,
    estado,
  };
}

const PlainCalleInputs: React.FC<
  Pick<
    DomicilioCalleInputsProps,
    'domicilio' | 'isLocked' | 'inputClassName' | 'monoInputClassName' | 'onDomicilioPatch'
  >
> = ({ domicilio, isLocked, inputClassName, monoInputClassName, onDomicilioPatch }) => {
  const initialParsed = parseCalleNumero(domicilio.calle);
  const [streetText, setStreetText] = useState(initialParsed.calle);
  const [numeroText, setNumeroText] = useState(initialParsed.numero);
  const lastEmittedRef = useRef(domicilio.calle);

  useEffect(() => {
    if (domicilio.calle !== lastEmittedRef.current) {
      const parsed = parseCalleNumero(domicilio.calle);
      setStreetText(parsed.calle);
      setNumeroText(parsed.numero);
      lastEmittedRef.current = domicilio.calle;
    }
  }, [domicilio.calle]);

  const commit = (nextStreet: string, nextNumero: string) => {
    const combined = formatCalleNumero(nextStreet, nextNumero).slice(0, FIELD_LIMITS.calle);
    lastEmittedRef.current = combined;
    onDomicilioPatch({ calle: combined });
  };

  return (
    <div className="md:col-span-12 grid grid-cols-1 sm:grid-cols-12 gap-4">
      <div className="sm:col-span-9">
        <label htmlFor="dom-calle" className="block text-[12px] font-medium text-slate-600 mb-1">
          Calle
        </label>
        <input
          id="dom-calle"
          type="text"
          disabled={isLocked}
          maxLength={FIELD_LIMITS.calle}
          placeholder="Ej. Av. San Fernando"
          value={streetText}
          onChange={(e) => {
            setStreetText(e.target.value);
            commit(e.target.value, numeroText);
          }}
          className={inputClassName}
        />
      </div>
      <div className="sm:col-span-3">
        <label htmlFor="dom-numero" className="block text-[12px] font-medium text-slate-600 mb-1">
          Número (Ext. / Int.)
        </label>
        <input
          id="dom-numero"
          type="text"
          disabled={isLocked}
          maxLength={32}
          placeholder="Ej. 15"
          value={numeroText}
          onChange={(e) => {
            setNumeroText(e.target.value);
            commit(streetText, e.target.value);
          }}
          className={monoInputClassName}
        />
      </div>
    </div>
  );
};

export const DomicilioCalleInputsWithMaps: React.FC<DomicilioCalleInputsProps> = ({
  domicilio,
  isLocked,
  inputClassName,
  monoInputClassName,
  geoResult,
  geoLoading,
  geoError,
  geolocateSeq,
  onDomicilioPatch,
  onPostalCodeFromPlace,
  onGeoResult,
  onGeoStatus,
  onRequestGeolocateNow,
}) => {
  const placesLib = useMapsLibrary('places');

  const initialParsed = parseCalleNumero(domicilio.calle);
  const [streetText, setStreetText] = useState(initialParsed.calle);
  const [numeroText, setNumeroText] = useState(initialParsed.numero);
  const lastEmittedCalleRef = useRef(domicilio.calle);

  // Autocomplete dropdown state
  const [streetFocused, setStreetFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [acLoading, setAcLoading] = useState(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastAcKeyRef = useRef<string | null>(null);
  const skipNextAutoGeoQueryRef = useRef<string | null>(null);

  // Auto-geolocation state refs
  const lastGeoKeyRef = useRef<string | null>(null);
  const inFlightGeoRef = useRef<{
    key: string;
    promise: Promise<DomicilioGeoResult | null>;
  } | null>(null);
  const geoRequestIdRef = useRef(0);

  const onDomicilioPatchRef = useRef(onDomicilioPatch);
  const onPostalCodeFromPlaceRef = useRef(onPostalCodeFromPlace);
  const onGeoResultRef = useRef(onGeoResult);
  const onGeoStatusRef = useRef(onGeoStatus);
  useEffect(() => {
    onDomicilioPatchRef.current = onDomicilioPatch;
    onPostalCodeFromPlaceRef.current = onPostalCodeFromPlace;
    onGeoResultRef.current = onGeoResult;
    onGeoStatusRef.current = onGeoStatus;
  });

  // Sync local street/number when draft.domicilio.calle changes externally
  useEffect(() => {
    if (domicilio.calle !== lastEmittedCalleRef.current) {
      const parsed = parseCalleNumero(domicilio.calle);
      setStreetText(parsed.calle);
      setNumeroText(parsed.numero);
      lastEmittedCalleRef.current = domicilio.calle;
    }
  }, [domicilio.calle]);

  const commitCalleAndNumero = (nextStreet: string, nextNumero: string) => {
    const combined = formatCalleNumero(nextStreet, nextNumero).slice(0, FIELD_LIMITS.calle);
    lastEmittedCalleRef.current = combined;
    onDomicilioPatchRef.current({ calle: combined });
  };

  const resetAcSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastAcKeyRef.current = null;
    setSuggestions([]);
    setAcLoading(false);
  }, []);

  // 1) Autocompletado de Calle y Número usando Places API (New) sesionado por token
  const trimmedStreet = streetText.trim();
  const trimmedNumero = numeroText.trim();
  const acInputQuery = [
    trimmedStreet && trimmedNumero ? `${trimmedStreet} ${trimmedNumero}` : trimmedStreet,
    domicilio.colonia.trim(),
    domicilio.codigoPostal.trim(),
  ]
    .filter(Boolean)
    .join(', ');

  const biasLat = geoResult?.location.lat ?? null;
  const biasLng = geoResult?.location.lng ?? null;

  useEffect(() => {
    if (!placesLib || isLocked || !streetFocused) {
      return;
    }
    if (trimmedStreet.length < 3) {
      lastAcKeyRef.current = null;
      setSuggestions([]);
      setAcLoading(false);
      return;
    }

    const biasKey = biasLat !== null && biasLng !== null ? `${biasLat.toFixed(4)},${biasLng.toFixed(4)}` : '';
    const acKey = `${acInputQuery}::${biasKey}`;
    if (lastAcKeyRef.current === acKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastAcKeyRef.current = acKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest = {
        input: acInputQuery,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['mx'],
        language: 'es',
        region: 'mx',
        ...(biasLat !== null && biasLng !== null
          ? { locationBias: { center: { lat: biasLat, lng: biasLng }, radius: 6000 } }
          : {}),
      };

      setAcLoading(true);
      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setAcLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setAcLoading(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastAcKeyRef.current === acKey) {
          lastAcKeyRef.current = null;
        }
        setAcLoading(false);
      }
    };
  }, [placesLib, isLocked, streetFocused, trimmedStreet, acInputQuery, biasLat, biasLng]);

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;

    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'addressComponents'],
      });

      const loc = toLatLngLiteral(place.location);
      const parts = extractAddressParts(place.addressComponents);

      const resolvedStreet = parts.route || streetText.trim();
      const resolvedNumero = parts.streetNumber || numeroText.trim();
      const combinedCalle = formatCalleNumero(resolvedStreet, resolvedNumero).slice(
        0,
        FIELD_LIMITS.calle,
      );

      setStreetText(resolvedStreet);
      setNumeroText(resolvedNumero);
      lastEmittedCalleRef.current = combinedCalle;

      const patch: Partial<DomicilioInfo> = {
        calle: combinedCalle,
      };
      if (!domicilio.colonia.trim() && parts.colonia) {
        patch.colonia = parts.colonia.slice(0, FIELD_LIMITS.colonia);
      }
      if (!domicilio.codigoPostal.trim() && parts.postalCode) {
        patch.codigoPostal = parts.postalCode;
      }
      if (!domicilio.delegacionMunicipio.trim() && parts.municipio) {
        patch.delegacionMunicipio = parts.municipio.slice(0, FIELD_LIMITS.delegacionMunicipio);
      }
      if (!domicilio.ciudad.trim() && parts.ciudad) {
        patch.ciudad = parts.ciudad.slice(0, FIELD_LIMITS.ciudad);
      }
      if (!domicilio.estado.trim() && parts.estado) {
        patch.estado = parts.estado.slice(0, FIELD_LIMITS.estado);
      }

      const nextDomicilio: DomicilioInfo = { ...domicilio, ...patch };
      const nextQueryInfo = buildDomicilioGeocodeQuery(nextDomicilio);

      if (loc) {
        skipNextAutoGeoQueryRef.current = nextQueryInfo.query;
        lastGeoKeyRef.current = `${nextQueryInfo.query}#${geolocateSeq}`;
        onGeoStatusRef.current(false, null);
        onGeoResultRef.current({
          location: loc,
          formattedAddress: place.formattedAddress || nextQueryInfo.query,
          precision: 'exact',
          queryKey: nextQueryInfo.query,
        });
      }

      onDomicilioPatchRef.current(patch);
      if (!domicilio.codigoPostal.trim() && parts.postalCode.length === 5) {
        onPostalCodeFromPlaceRef.current(parts.postalCode);
      }

      setStreetFocused(false);
      resetAcSession();
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };

  // 2) Geolocalización automática al elegir CP, Colonia, Calle o Número (debounced)
  const { query: geoQuery, hasStreet, hasPostalOrColonia } = buildDomicilioGeocodeQuery(domicilio);

  useEffect(() => {
    if (!placesLib || !geoQuery) return;
    if (!hasPostalOrColonia && !(hasStreet && (domicilio.delegacionMunicipio || domicilio.ciudad))) {
      return;
    }

    const geoKey = `${geoQuery}#${geolocateSeq}`;
    if (skipNextAutoGeoQueryRef.current === geoQuery && geolocateSeq === 0) {
      skipNextAutoGeoQueryRef.current = null;
      lastGeoKeyRef.current = geoKey;
      return;
    }
    if (lastGeoKeyRef.current === geoKey) return;

    let cancelled = false;
    let completed = false;
    const requestId = ++geoRequestIdRef.current;

    const delayMs = geolocateSeq > 0 ? 50 : hasStreet ? 750 : 350;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;

      const runSearch = async (): Promise<DomicilioGeoResult | null> => {
        const { places } = await placesLib.Place.searchByText({
          textQuery: geoQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
          language: 'es',
          region: 'MX',
        });
        const first = places?.[0];
        const loc = toLatLngLiteral(first?.location);
        if (!loc) return null;
        return {
          location: loc,
          formattedAddress: first?.formattedAddress || geoQuery,
          precision: hasStreet ? 'exact' : 'approximate',
          queryKey: geoQuery,
        };
      };

      const activePromise =
        inFlightGeoRef.current?.key === geoKey
          ? inFlightGeoRef.current.promise
          : (() => {
              const p = runSearch();
              inFlightGeoRef.current = { key: geoKey, promise: p };
              return p;
            })();

      onGeoStatusRef.current(true, null);

      activePromise
        .then((res) => {
          if (cancelled || requestId !== geoRequestIdRef.current) return;
          completed = true;
          if (inFlightGeoRef.current?.key === geoKey) {
            inFlightGeoRef.current = null;
          }
          lastGeoKeyRef.current = geoKey;

          if (!res) {
            onGeoStatusRef.current(
              false,
              'No se localizó la dirección exacta; verifica calle, número o código postal.',
            );
            return;
          }
          onGeoStatusRef.current(false, null);
          onGeoResultRef.current(res);
        })
        .catch((err: unknown) => {
          if (cancelled || requestId !== geoRequestIdRef.current) return;
          completed = true;
          if (inFlightGeoRef.current?.key === geoKey) {
            inFlightGeoRef.current = null;
          }
          lastGeoKeyRef.current = geoKey;
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          onGeoStatusRef.current(
            false,
            'No se pudo geolocalizar la dirección en este momento.',
          );
        });
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && inFlightGeoRef.current?.key !== geoKey) {
        onGeoStatusRef.current(false, null);
      }
    };
  }, [
    placesLib,
    geoQuery,
    hasStreet,
    hasPostalOrColonia,
    domicilio.delegacionMunicipio,
    domicilio.ciudad,
    geolocateSeq,
  ]);

  return (
    <div className="md:col-span-12 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
        <div className="sm:col-span-7 relative">
          <label htmlFor="dom-calle" className="block text-[12px] font-medium text-slate-600 mb-1">
            Calle (autocompletado por zona / C.P.)
          </label>
          <input
            id="dom-calle"
            type="text"
            disabled={isLocked}
            maxLength={FIELD_LIMITS.calle}
            autoComplete="off"
            placeholder="Ej. Av. San Fernando"
            value={streetText}
            onFocus={() => setStreetFocused(true)}
            onBlur={() => {
              window.setTimeout(() => setStreetFocused(false), 180);
            }}
            onChange={(e) => {
              const val = e.target.value;
              setStreetText(val);
              commitCalleAndNumero(val, numeroText);
            }}
            className={inputClassName}
          />

          {streetFocused && !isLocked && (acLoading || suggestions.length > 0) && (
            <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
              {acLoading && suggestions.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Buscando calles cercanas...</span>
                </div>
              ) : (
                <ul role="listbox" aria-label="Sugerencias de dirección">
                  {suggestions.map((sug, idx) => {
                    const pred = sug.placePrediction;
                    if (!pred) return null;
                    return (
                      <li key={pred.placeId || `${pred.text.text}-${idx}`}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            void handleSelectSuggestion(sug);
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-slate-800 hover:bg-teal-50 border-b border-slate-100 last:border-b-0 flex items-start gap-2 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5 text-teal-800 shrink-0 mt-0.5" />
                          <span>{pred.text.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="dom-numero" className="block text-[12px] font-medium text-slate-600 mb-1">
            Número (Ext. / Int.)
          </label>
          <input
            id="dom-numero"
            type="text"
            disabled={isLocked}
            maxLength={32}
            placeholder="Ej. 15"
            value={numeroText}
            onChange={(e) => {
              const val = e.target.value;
              setNumeroText(val);
              commitCalleAndNumero(streetText, val);
            }}
            className={monoInputClassName}
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="button"
            disabled={isLocked || geoLoading || !geoQuery}
            onClick={onRequestGeolocateNow}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-900 border border-teal-800/30 bg-teal-50/70 rounded-md hover:bg-teal-100/70 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {geoLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" />
            )}
            <span>Geolocalizar</span>
          </button>
        </div>
      </div>

      {/* Estado de geolocalización en vivo */}
      {(geoLoading || geoResult || geoError) && (
        <div
          className={`rounded-md border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
            geoError
              ? 'bg-red-50 border-red-200 text-red-800'
              : geoLoading
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-emerald-50/60 border-emerald-200 text-slate-800'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {geoLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-teal-800 shrink-0 mt-0.5" />
            ) : geoError ? (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              {geoLoading ? (
                <span>Geolocalizando domicilio del paciente...</span>
              ) : geoError ? (
                <span>{geoError}</span>
              ) : geoResult ? (
                <>
                  <div className="font-medium text-slate-900 break-words">
                    {geoResult.precision === 'manual'
                      ? 'Punto ajustado manualmente en el mapa'
                      : geoResult.precision === 'exact'
                        ? 'Dirección geolocalizada'
                        : 'Zona geolocalizada por Código Postal / Colonia'}
                    {': '}
                    <span className="font-normal text-slate-700">
                      {geoResult.formattedAddress}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {!isLocked &&
                      'El pin rojo en el mapa muestra el domicilio; puedes arrastrarlo para ajustar la ubicación exacta.'}
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {geoResult && !geoError && (
            <div className="font-mono tabular-nums text-[11px] text-slate-700 bg-white border border-slate-200 rounded px-2 py-1 shrink-0">
              {geoResult.location.lat.toFixed(5)}, {geoResult.location.lng.toFixed(5)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const DomicilioCalleInputs: React.FC<
  DomicilioCalleInputsProps & { mapsEnabled: boolean }
> = ({ mapsEnabled, ...props }) => {
  if (!mapsEnabled) {
    return (
      <PlainCalleInputs
        domicilio={props.domicilio}
        isLocked={props.isLocked}
        inputClassName={props.inputClassName}
        monoInputClassName={props.monoInputClassName}
        onDomicilioPatch={props.onDomicilioPatch}
      />
    );
  }
  return <DomicilioCalleInputsWithMaps {...props} />;
};
