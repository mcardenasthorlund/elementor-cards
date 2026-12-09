import type { CardAbility, CardDefinition } from '@shared/models/card.model';
import type { I18nService, TranslationParams } from './i18n.service';

/** Texto de una habilidad con sus parámetros dinámicos. */
export function abilityName(i18n: I18nService, ability: CardAbility | null | undefined): string {
  if (!ability) return '';
  return ability.nameKey ? i18n.td(ability.nameKey) : ability.name;
}

export function abilityText(i18n: I18nService, ability: CardAbility | null | undefined): string {
  if (!ability) return '';
  return translatedText(i18n, ability.textKey, ability.textParams, ability.text);
}

/** Traduce un texto con clave + parámetros, con fallback al texto original. */
export function translatedText(
  i18n: I18nService,
  key: string | undefined,
  params: CardAbility['textParams'],
  fallback: string,
): string {
  if (!key) return fallback;
  return i18n.td(key, abilityParams(i18n, params));
}

/** Nombre visible de una carta (clave traducida o fallback al texto del estado). */
export function cardName(i18n: I18nService, definition: CardDefinition): string {
  return definition.nameKey ? i18n.td(definition.nameKey) : definition.name;
}

/** Nombre visible de una instancia. */
export function instanceName(i18n: I18nService, card: { definition: CardDefinition }): string {
  return cardName(i18n, card.definition);
}

function abilityParams(
  i18n: I18nService,
  params: CardAbility['textParams'],
): TranslationParams | undefined {
  if (!params) return undefined;
  const result: TranslationParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (key === 'element' && typeof value === 'string') {
      result[key] = i18n.td(`element.${value}`);
    } else if (Array.isArray(value)) {
      result[key] = i18n.list(value, 'disjunction');
    } else {
      result[key] = value;
    }
  }
  return result;
}
