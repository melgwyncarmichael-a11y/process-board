import type { AccessLevel, Role } from './types';

export const SHOW = ['all', 'yours', 'review', 'approved', 'restricted'] as const;
export type Show = (typeof SHOW)[number];

export type Stage = { kind: 'sources' | 'draft' | 'verify' | 'approved'; label: string };

export type LibraryRow =
  | { access: 'none'; id: string; name: string; level: AccessLevel }
  | {
      access: 'granted';
      id: string;
      name: string;
      area: string;
      stage: Stage;
      level: AccessLevel;
      seenBy: string;
      role: Role;
      owner: string;
      updated: string;
    };

export type Filters = { show: Show; area?: string; query: string };

export type Library = {
  /** The filters in use, after dropping any that don't exist for this person. */
  filters: Filters;
  areas: string[];
  /** Rows behind each choice of `show`, given the current area and search. */
  counts: Record<Show, number>;
  rows: LibraryRow[];
};

/** The library's address with some filters changed. */
export function libraryHref(filters: Filters, change: Partial<Filters>): string {
  const { show, area, query } = { ...filters, ...change };
  const params = new URLSearchParams();
  if (show !== 'all') params.set('show', show);
  if (area) params.set('area', area);
  if (query) params.set('q', query);
  return params.size > 0 ? `/processes?${params}` : '/processes';
}
