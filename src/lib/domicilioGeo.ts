import { DomicilioInfo } from '../types/serviceSheet';

export type GeoPrecision = 'exact' | 'approximate' | 'manual';

export interface DomicilioGeoResult {
  location: google.maps.LatLngLiteral;
  formattedAddress: string;
  precision: GeoPrecision;
  queryKey: string;
}

/**
 * Separa un campo combinado `calle` (ej. "Av. 16 de Septiembre #214" o "Calle X No. 15")
 * en nombre de calle y número sin alterar nombres de calles que contienen números (ej. "5 de Mayo").
 */
export function parseCalleNumero(raw: string): { calle: string; numero: string } {
  const value = raw || '';
  const match = value.match(/^(.*?)\s*(?:#|No\.?\s+|Núm\.?\s+|N°\.?\s+)(.+)$/i);
  if (!match) {
    return { calle: value, numero: '' };
  }
  return {
    calle: match[1].trim(),
    numero: match[2].trim(),
  };
}

/**
 * Une calle y número en el formato estándar almacenado en `domicilio.calle`.
 */
export function formatCalleNumero(calle: string, numero: string): string {
  const cleanNumero = numero.trim().replace(/^#+\s*/, '');
  if (!cleanNumero) {
    return calle;
  }
  const cleanCalle = calle.trim();
  return cleanCalle ? `${cleanCalle} #${cleanNumero}` : `#${cleanNumero}`;
}

export function buildDomicilioGeocodeQuery(d: DomicilioInfo): {
  query: string;
  hasStreet: boolean;
  hasPostalOrColonia: boolean;
} {
  const calle = d.calle.trim();
  const colonia = d.colonia.trim();
  const cp = d.codigoPostal.trim();
  const delMun = d.delegacionMunicipio.trim();
  const ciudad = d.ciudad.trim();
  const estado = d.estado.trim();

  const hasStreet = calle.length >= 3;
  const hasPostalOrColonia = cp.length === 5 || colonia.length >= 3;

  const parts = [calle, colonia, cp, delMun, ciudad, estado].filter(Boolean);
  if (parts.length === 0) {
    return { query: '', hasStreet: false, hasPostalOrColonia: false };
  }

  return {
    query: `${parts.join(', ')}, México`,
    hasStreet,
    hasPostalOrColonia,
  };
}
