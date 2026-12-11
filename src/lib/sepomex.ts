export interface SepomexAsentamiento {
  colonia: string;
  tipoAsentamiento: string;
  municipio: string;
  ciudad: string;
  estado: string;
}

export interface SepomexLookupResult {
  codigoPostal: string;
  colonias: SepomexAsentamiento[];
  municipio: string;
  ciudad: string;
  estado: string;
  source: 'sepomex' | 'zippopotam';
}

interface KurennZipItem {
  d_codigo?: string;
  d_asenta?: string;
  d_tipo_asenta?: string;
  d_mnpio?: string;
  d_estado?: string;
  d_ciudad?: string;
}

interface KurennResponse {
  zip_codes?: KurennZipItem[];
  meta?: {
    pagination?: {
      total_pages?: number;
    };
  };
}

interface ZippopotamPlace {
  'place name'?: string;
  state?: string;
}

interface ZippopotamResponse {
  'post code'?: string;
  places?: ZippopotamPlace[];
}

const cpCache = new Map<string, SepomexLookupResult>();

const CDMX_ALCALDIAS_BY_PREFIX: Record<string, string> = {
  '01': 'Álvaro Obregón',
  '02': 'Azcapotzalco',
  '03': 'Benito Juárez',
  '04': 'Coyoacán',
  '05': 'Cuajimalpa de Morelos',
  '06': 'Cuauhtémoc',
  '07': 'Gustavo A. Madero',
  '08': 'Iztacalco',
  '09': 'Iztapalapa',
  '10': 'La Magdalena Contreras',
  '11': 'Miguel Hidalgo',
  '12': 'Milpa Alta',
  '13': 'Tláhuac',
  '14': 'Tlalpan',
  '15': 'Venustiano Carranza',
  '16': 'Xochimilco',
};

const STATE_BY_CP_PREFIX: { min: number; max: number; estado: string; capital: string }[] = [
  { min: 1, max: 16, estado: 'Ciudad de México', capital: 'Ciudad de México' },
  { min: 20, max: 20, estado: 'Aguascalientes', capital: 'Aguascalientes' },
  { min: 21, max: 22, estado: 'Baja California', capital: 'Mexicali' },
  { min: 23, max: 23, estado: 'Baja California Sur', capital: 'La Paz' },
  { min: 24, max: 24, estado: 'Campeche', capital: 'San Francisco de Campeche' },
  { min: 25, max: 27, estado: 'Coahuila de Zaragoza', capital: 'Saltillo' },
  { min: 28, max: 28, estado: 'Colima', capital: 'Colima' },
  { min: 29, max: 30, estado: 'Chiapas', capital: 'Tuxtla Gutiérrez' },
  { min: 31, max: 33, estado: 'Chihuahua', capital: 'Chihuahua' },
  { min: 34, max: 35, estado: 'Durango', capital: 'Victoria de Durango' },
  { min: 36, max: 38, estado: 'Guanajuato', capital: 'Guanajuato' },
  { min: 39, max: 41, estado: 'Guerrero', capital: 'Chilpancingo de los Bravo' },
  { min: 42, max: 43, estado: 'Hidalgo', capital: 'Pachuca de Soto' },
  { min: 44, max: 49, estado: 'Jalisco', capital: 'Guadalajara' },
  { min: 50, max: 57, estado: 'Estado de México', capital: 'Toluca de Lerdo' },
  { min: 58, max: 61, estado: 'Michoacán de Ocampo', capital: 'Morelia' },
  { min: 62, max: 62, estado: 'Morelos', capital: 'Cuernavaca' },
  { min: 63, max: 63, estado: 'Nayarit', capital: 'Tepic' },
  { min: 64, max: 67, estado: 'Nuevo León', capital: 'Monterrey' },
  { min: 68, max: 71, estado: 'Oaxaca', capital: 'Oaxaca de Juárez' },
  { min: 72, max: 75, estado: 'Puebla', capital: 'Heroica Puebla de Zaragoza' },
  { min: 76, max: 76, estado: 'Querétaro', capital: 'Santiago de Querétaro' },
  { min: 77, max: 77, estado: 'Quintana Roo', capital: 'Chetumal' },
  { min: 78, max: 79, estado: 'San Luis Potosí', capital: 'San Luis Potosí' },
  { min: 80, max: 82, estado: 'Sinaloa', capital: 'Culiacán Rosales' },
  { min: 83, max: 85, estado: 'Sonora', capital: 'Hermosillo' },
  { min: 86, max: 86, estado: 'Tabasco', capital: 'Villahermosa' },
  { min: 87, max: 89, estado: 'Tamaulipas', capital: 'Ciudad Victoria' },
  { min: 90, max: 90, estado: 'Tlaxcala', capital: 'Tlaxcala de Xicohténcatl' },
  { min: 91, max: 96, estado: 'Veracruz de Ignacio de la Llave', capital: 'Xalapa-Enríquez' },
  { min: 97, max: 97, estado: 'Yucatán', capital: 'Mérida' },
  { min: 98, max: 99, estado: 'Zacatecas', capital: 'Zacatecas' },
];

const EDOMEX_MUNICIPIO_BY_RANGE: { min: number; max: number; municipio: string; ciudad: string }[] = [
  { min: 50000, max: 50299, municipio: 'Toluca', ciudad: 'Toluca de Lerdo' },
  { min: 52140, max: 52179, municipio: 'Metepec', ciudad: 'Metepec' },
  { min: 52760, max: 52799, municipio: 'Huixquilucan', ciudad: 'Huixquilucan' },
  { min: 52900, max: 52999, municipio: 'Atizapán de Zaragoza', ciudad: 'Ciudad López Mateos' },
  { min: 53000, max: 53999, municipio: 'Naucalpan de Juárez', ciudad: 'Naucalpan de Juárez' },
  { min: 54000, max: 54199, municipio: 'Tlalnepantla de Baz', ciudad: 'Tlalnepantla' },
  { min: 54400, max: 54479, municipio: 'Nicolás Romero', ciudad: 'Ciudad Nicolás Romero' },
  { min: 54700, max: 54769, municipio: 'Cuautitlán Izcalli', ciudad: 'Cuautitlán Izcalli' },
  { min: 54800, max: 54879, municipio: 'Cuautitlán', ciudad: 'Cuautitlán' },
  { min: 54900, max: 54959, municipio: 'Tultitlán', ciudad: 'Buenavista' },
  { min: 55000, max: 55599, municipio: 'Ecatepec de Morelos', ciudad: 'Ecatepec de Morelos' },
  { min: 55700, max: 55739, municipio: 'Coacalco de Berriozábal', ciudad: 'San Francisco Coacalco' },
  { min: 56100, max: 56269, municipio: 'Texcoco', ciudad: 'Texcoco de Mora' },
  { min: 56530, max: 56589, municipio: 'Ixtapaluca', ciudad: 'Ixtapaluca' },
  { min: 56600, max: 56619, municipio: 'Chalco', ciudad: 'Chalco de Díaz Covarrubias' },
  { min: 57000, max: 57999, municipio: 'Nezahualcóyotl', ciudad: 'Ciudad Nezahualcóyotl' },
];

function inferLocationFallback(cp: string, rawEstado: string): {
  municipio: string;
  ciudad: string;
  estado: string;
} {
  const prefix2 = cp.slice(0, 2);
  const cpNum = Number(cp);
  const prefixNum = Number(prefix2);

  const stateEntry = STATE_BY_CP_PREFIX.find(
    (s) => prefixNum >= s.min && prefixNum <= s.max,
  );
  const normalizedEstado = normalizeEstado(rawEstado) || stateEntry?.estado || '';

  if (CDMX_ALCALDIAS_BY_PREFIX[prefix2]) {
    return {
      municipio: CDMX_ALCALDIAS_BY_PREFIX[prefix2],
      ciudad: 'Ciudad de México',
      estado: 'Ciudad de México',
    };
  }

  const edomexMatch = EDOMEX_MUNICIPIO_BY_RANGE.find(
    (r) => cpNum >= r.min && cpNum <= r.max,
  );
  if (edomexMatch) {
    return {
      municipio: edomexMatch.municipio,
      ciudad: edomexMatch.ciudad,
      estado: 'Estado de México',
    };
  }

  return {
    municipio: '',
    ciudad: stateEntry?.capital || '',
    estado: normalizedEstado,
  };
}

function normalizeEstado(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === 'México') return 'Estado de México';
  if (trimmed === 'Distrito Federal') return 'Ciudad de México';
  return trimmed;
}

async function fetchKurennPage(cp: string, page: number, signal: AbortSignal): Promise<KurennResponse> {
  const res = await fetch(
    `https://sepomex.kurenn.dev/api/v1/zip_codes?zip_code=${encodeURIComponent(cp)}&per_page=100&page=${page}`,
    { signal },
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as KurennResponse;
}

export async function lookupCodigoPostal(cpRaw: string): Promise<SepomexLookupResult> {
  const cp = cpRaw.replace(/\D/g, '').slice(0, 5);
  if (!/^\d{5}$/.test(cp)) {
    throw new Error('Ingresa un código postal válido de 5 dígitos.');
  }

  const cached = cpCache.get(cp);
  if (cached) {
    return cached;
  }

  // Fuente principal: Catálogo oficial SEPOMEX
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const firstPage = await fetchKurennPage(cp, 1, controller.signal);
    const allItems: KurennZipItem[] = Array.isArray(firstPage.zip_codes)
      ? [...firstPage.zip_codes]
      : [];

    const totalPages = Math.min(firstPage.meta?.pagination?.total_pages ?? 1, 5);
    if (totalPages > 1) {
      const extraPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, idx) =>
          fetchKurennPage(cp, idx + 2, controller.signal),
        ),
      );
      for (const pageData of extraPages) {
        if (Array.isArray(pageData.zip_codes)) {
          allItems.push(...pageData.zip_codes);
        }
      }
    }
    window.clearTimeout(timer);

    if (allItems.length > 0) {
      const fallbackLoc = inferLocationFallback(cp, allItems[0]?.d_estado || '');
      const colonias: SepomexAsentamiento[] = allItems
        .filter((item) => Boolean(item.d_asenta))
        .map((item) => {
          const estado = normalizeEstado(item.d_estado || '') || fallbackLoc.estado;
          const municipio = (item.d_mnpio || '').trim() || fallbackLoc.municipio;
          const ciudad =
            (item.d_ciudad || '').trim() ||
            (estado === 'Ciudad de México' ? 'Ciudad de México' : '') ||
            municipio ||
            fallbackLoc.ciudad ||
            estado;
          return {
            colonia: (item.d_asenta || '').trim(),
            tipoAsentamiento: (item.d_tipo_asenta || 'Colonia').trim(),
            municipio,
            ciudad,
            estado,
          };
        });

      if (colonias.length > 0) {
        const first = colonias[0];
        const result: SepomexLookupResult = {
          codigoPostal: cp,
          colonias,
          municipio: first.municipio,
          ciudad: first.ciudad,
          estado: first.estado,
          source: 'sepomex',
        };
        cpCache.set(cp, result);
        return result;
      }
    }
  } catch {
    // Continuar con respaldo si falla la fuente principal
  }

  // Fuente de respaldo: Zippopotam MX + enriquecimiento territorial por C.P.
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`https://api.zippopotam.us/mx/${encodeURIComponent(cp)}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as ZippopotamResponse;
      const places = Array.isArray(data.places) ? data.places : [];
      if (places.length > 0) {
        const fallbackLoc = inferLocationFallback(cp, places[0]?.state || '');
        const colonias: SepomexAsentamiento[] = places
          .filter((p) => Boolean(p['place name']))
          .map((p) => {
            const estado = normalizeEstado(p.state || '') || fallbackLoc.estado;
            return {
              colonia: (p['place name'] || '').trim(),
              tipoAsentamiento: 'Colonia',
              municipio: fallbackLoc.municipio,
              ciudad:
                estado === 'Ciudad de México'
                  ? 'Ciudad de México'
                  : fallbackLoc.ciudad || fallbackLoc.municipio || estado,
              estado,
            };
          });
        const first = colonias[0];
        const result: SepomexLookupResult = {
          codigoPostal: cp,
          colonias,
          municipio: first.municipio,
          ciudad: first.ciudad,
          estado: first.estado,
          source: 'zippopotam',
        };
        cpCache.set(cp, result);
        return result;
      }
    }
  } catch {
    // Ignorar y devolver error uniforme abajo
  }

  throw new Error(`No se encontraron colonias en SEPOMEX para el C.P. ${cp}.`);
}
