import type { Element } from '@shared/models/card.model';
import { ELEMENT_LABELS } from '@shared/models/card.model';

export interface ElementTheme {
  label: string;
  color: string;
  soft: string;
  gradient: string;
}

export const ELEMENT_THEME: Record<Element, ElementTheme> = {
  rayo: {
    label: ELEMENT_LABELS.rayo,
    color: '#facc15',
    soft: 'rgba(250, 204, 21, 0.18)',
    gradient:
      'linear-gradient(135deg, rgba(250,204,21,.32), rgba(234,179,8,.10) 45%, rgba(15,23,42,.92))',
  },
  viento: {
    label: ELEMENT_LABELS.viento,
    color: '#10b981',
    soft: 'rgba(16, 185, 129, 0.18)',
    gradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.26), rgba(15, 23, 42, 0.92))',
  },
  agua: {
    label: ELEMENT_LABELS.agua,
    color: '#3b82f6',
    soft: 'rgba(59, 130, 246, 0.18)',
    gradient: 'linear-gradient(135deg, rgba(59, 130, 246, 0.26), rgba(15, 23, 42, 0.92))',
  },
  luz: {
    label: ELEMENT_LABELS.luz,
    color: '#fff7d6',
    soft: 'rgba(255, 247, 214, 0.16)',
    gradient:
      'radial-gradient(circle at 80% 10%, rgba(255,255,255,.55), rgba(255,247,214,.26) 38%, rgba(15,23,42,.92) 78%)',
  },
  oscuridad: {
    label: ELEMENT_LABELS.oscuridad,
    color: '#5b21b6',
    soft: 'rgba(91, 33, 182, 0.24)',
    gradient: 'linear-gradient(135deg, rgba(91, 33, 182, 0.32), rgba(2, 6, 23, 0.95))',
  },
  tierra: {
    label: ELEMENT_LABELS.tierra,
    color: '#78716c',
    soft: 'rgba(120, 113, 108, 0.22)',
    gradient: 'linear-gradient(135deg, rgba(120, 113, 108, 0.30), rgba(15, 23, 42, 0.92))',
  },
  hielo: {
    label: ELEMENT_LABELS.hielo,
    color: '#67e8f9',
    soft: 'rgba(103, 232, 249, 0.16)',
    gradient: 'linear-gradient(135deg, rgba(103, 232, 249, 0.26), rgba(15, 23, 42, 0.90))',
  },
  fuego: {
    label: ELEMENT_LABELS.fuego,
    color: '#ef4444',
    soft: 'rgba(239, 68, 68, 0.20)',
    gradient:
      'linear-gradient(135deg, rgba(239, 68, 68, 0.34), rgba(124, 45, 18, 0.16) 50%, rgba(15, 23, 42, 0.92))',
  },
  gravedad: {
    label: ELEMENT_LABELS.gravedad,
    color: '#a855f7',
    soft: 'rgba(168, 85, 247, 0.18)',
    gradient: 'linear-gradient(135deg, rgba(168, 85, 247, 0.30), #3b0764)',
  },
  arcoiris: {
    label: ELEMENT_LABELS.arcoiris,
    color: '#ff1ad1',
    soft: 'rgba(255, 26, 209, 0.18)',
    gradient:
      'linear-gradient(135deg, rgba(248,113,113,.28), rgba(250,204,21,.24), rgba(74,222,128,.22), rgba(56,189,248,.24), rgba(192,132,252,.28), rgba(15,23,42,.92))',
  },
};

export function themeFor(element: Element): ElementTheme {
  return ELEMENT_THEME[element];
}
