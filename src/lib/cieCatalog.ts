import { CIE10_PART1_ROWS, CieTuple } from './cie10CatalogPart1';
import { CIE10_PART2_ROWS } from './cie10CatalogPart2';
import { CIE10_PART3_ROWS } from './cie10CatalogPart3';
import { CIE10_PART4_ROWS } from './cie10CatalogPart4';
import { CIE9_CATALOG_ROWS } from './cie9CatalogData';
import { CIE9_PART2_ROWS } from './cie9CatalogDataPart2';

export interface CieEntry {
  code: string;
  title: string;
  category: string;
}

interface IndexedCieEntry {
  entry: CieEntry;
  codeNorm: string;
  titleNorm: string;
  catNorm: string;
  combined: string;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function buildUniqueCatalog(groups: CieTuple[][]): CieEntry[] {
  const seen = new Set<string>();
  const result: CieEntry[] = [];
  for (const rows of groups) {
    for (const [rawCode, rawTitle, rawCategory] of rows) {
      const code = rawCode.trim();
      const title = rawTitle.trim();
      const category = rawCategory.trim();
      if (!code || !title) continue;
      const key = code.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ code, title, category });
    }
  }
  return result;
}

export const CIE10_CATALOG: CieEntry[] = buildUniqueCatalog([
  CIE10_PART1_ROWS,
  CIE10_PART2_ROWS,
  CIE10_PART3_ROWS,
  CIE10_PART4_ROWS,
]);

export const CIE9_CATALOG: CieEntry[] = buildUniqueCatalog([
  CIE9_CATALOG_ROWS,
  CIE9_PART2_ROWS,
]);

const searchIndexCache = new WeakMap<CieEntry[], IndexedCieEntry[]>();

function getSearchIndex(catalog: CieEntry[]): IndexedCieEntry[] {
  const cached = searchIndexCache.get(catalog);
  if (cached) return cached;

  const built: IndexedCieEntry[] = catalog.map((entry) => {
    const codeNorm = normalizeSearch(entry.code);
    const titleNorm = normalizeSearch(entry.title);
    const catNorm = normalizeSearch(entry.category);
    return {
      entry,
      codeNorm,
      titleNorm,
      catNorm,
      combined: `${codeNorm} ${titleNorm} ${catNorm}`,
    };
  });
  searchIndexCache.set(catalog, built);
  return built;
}

export function formatCieOption(entry: CieEntry, maxLen = 140): string {
  return `${entry.code} - ${entry.title}`.slice(0, maxLen);
}

export function searchCieCatalog(
  catalog: CieEntry[],
  query: string,
  limit = 50,
): CieEntry[] {
  const q = normalizeSearch(query);
  if (!q) return catalog.slice(0, limit);

  const tokens = q
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => /[a-z0-9]/i.test(t));

  if (tokens.length === 0) return catalog.slice(0, limit);

  const firstToken = tokens[0];
  const indexed = getSearchIndex(catalog);
  const scored: { entry: CieEntry; score: number }[] = [];

  for (const item of indexed) {
    const matchesAll = tokens.every((t) => item.combined.includes(t));
    if (!matchesAll) continue;

    let score = 0;
    if (item.codeNorm === q || item.codeNorm === firstToken) score += 100;
    else if (item.codeNorm.startsWith(firstToken)) score += 60;
    else if (item.codeNorm.includes(firstToken)) score += 35;

    if (item.titleNorm.startsWith(q)) score += 25;
    else if (item.titleNorm.includes(q)) score += 10;

    scored.push({ entry: item.entry, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((item) => item.entry);
}
