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
    soft: 'rgba(250, 204, 21, 0.14)',
    gradient: 'linear-gradient(135deg, rgba(250, 204, 21, 0.22), rgba(15, 23, 42, 0.9))',
  },
  viento: {
    label: ELEMENT_LABELS.viento,
    color: '#2dd4bf',
    soft: 'rgba(45, 212, 191, 0.14)',
    gradient: 'linear-gradient(135deg, rgba(45, 212, 191, 0.2), rgba(15, 23, 42, 0.9))',
  },
  agua: {
    label: ELEMENT_LABELS.agua,
    color: '#38bdf8',
    soft: 'rgba(56, 189, 248, 0.14)',
    gradient: 'linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(15, 23, 42, 0.9))',
  },
  luz: {
    label: ELEMENT_LABELS.luz,
    color: '#fde047',
    soft: 'rgba(253, 224, 71, 0.14)',
    gradient: 'linear-gradient(135deg, rgba(253, 224, 71, 0.2), rgba(15, 23, 42, 0.9))',
  },
  oscuridad: {
    label: ELEMENT_LABELS.oscuridad,
    color: '#a78bfa',
    soft: 'rgba(167, 139, 250, 0.16)',
    gradient: 'linear-gradient(135deg, rgba(167, 139, 250, 0.22), rgba(15, 23, 42, 0.92))',
  },
  tierra: {
    label: ELEMENT_LABELS.tierra,
    color: '#d97706',
    soft: 'rgba(217, 119, 6, 0.16)',
    gradient: 'linear-gradient(135deg, rgba(217, 119, 6, 0.24), rgba(15, 23, 42, 0.92))',
  },
  hielo: {
    label: ELEMENT_LABELS.hielo,
    color: '#67e8f9',
    soft: 'rgba(103, 232, 249, 0.14)',
    gradient: 'linear-gradient(135deg, rgba(103, 232, 249, 0.22), rgba(15, 23, 42, 0.9))',
  },
  fuego: {
    label: ELEMENT_LABELS.fuego,
    color: '#fb923c',
    soft: 'rgba(251, 146, 60, 0.18)',
    gradient: 'linear-gradient(135deg, rgba(251, 146, 60, 0.26), rgba(15, 23, 42, 0.92))',
  },
  arcoiris: {
    label: ELEMENT_LABELS.arcoiris,
    color: '#f0abfc',
    soft: 'rgba(240, 171, 252, 0.18)',
    gradient:
      'linear-gradient(135deg, rgba(248,113,113,.28), rgba(250,204,21,.24), rgba(74,222,128,.22), rgba(56,189,248,.24), rgba(192,132,252,.28), rgba(15,23,42,.92))',
  },
};

export function themeFor(element: Element): ElementTheme {
  return ELEMENT_THEME[element];
}
