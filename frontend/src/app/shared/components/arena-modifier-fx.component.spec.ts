import { TestBed } from '@angular/core/testing';
import { ARENA_MODIFIER_IDS, type ArenaModifierId } from '@shared/index';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import { modifierFromEvents } from '../../core/modifier-fx';
import { ArenaModifierBadgeComponent } from './arena-modifier-badge.component';
import { ArenaModifierFxComponent } from './arena-modifier-fx.component';

function setupFx(modifier: ArenaModifierId | null) {
  const fixture = TestBed.createComponent(ArenaModifierFxComponent);
  fixture.componentRef.setInput('modifier', modifier);
  fixture.detectChanges();
  return fixture;
}

function setupBadge(modifier: ArenaModifierId | null) {
  const fixture = TestBed.createComponent(ArenaModifierBadgeComponent);
  fixture.componentRef.setInput('modifier', modifier);
  fixture.detectChanges();
  return fixture;
}

describe('Anuncio e indicador de modificador de arena', () => {
  afterEach(() => {
    TestBed.inject(I18nService).setLocale('es');
  });

  it('no renderiza nada sin modificador', () => {
    expect((setupFx(null).nativeElement as HTMLElement).querySelector('.arena-modifier-fx')).toBeNull();
    expect(
      (setupBadge(null).nativeElement as HTMLElement).querySelector('.arena-modifier-badge'),
    ).toBeNull();
  });

  it('muestra el anuncio con icono, nombre y descripción en español', () => {
    const fixture = setupFx('fury');
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.arena-modifier-fx--fury')).toBeTruthy();
    expect(el.querySelector('.modifier-icon--fury')).toBeTruthy();
    expect(el.querySelectorAll('.arena-modifier-fx__particle')).toHaveLength(12);
    expect(el.textContent).toContain('Modificador de arena');
    expect(el.textContent).toContain('Furia elemental');
    expect(el.textContent).toContain('50 % más de daño');
  });

  it('renderiza los cuatro modificadores y cambia al inglés', () => {
    const i18n = TestBed.inject(I18nService);
    for (const modifier of ARENA_MODIFIER_IDS) {
      const fixture = setupFx(modifier);
      expect((fixture.nativeElement as HTMLElement).querySelector(`.arena-modifier-fx--${modifier}`)).toBeTruthy();
      expect((fixture.nativeElement as HTMLElement).querySelector(`.modifier-icon--${modifier}`)).toBeTruthy();
    }

    i18n.setLocale('en');
    const fixture = setupFx('ascension');
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Arena modifier');
    expect(text).toContain('Ascension');
    expect(text).toContain('Lv.2');
  });

  it('el indicador persistente muestra icono y nombre con tooltip descriptivo', () => {
    const fixture = setupBadge('burning-dice');
    const badge = (fixture.nativeElement as HTMLElement).querySelector(
      '.arena-modifier-badge--burning-dice',
    ) as HTMLElement | null;

    expect(badge).toBeTruthy();
    expect(badge?.querySelector('.modifier-icon--burning-dice')).toBeTruthy();
    expect(badge?.textContent).toContain('Dados ardientes');
    expect(badge?.getAttribute('title')).toContain('1 o 2 cuentan como 3');

    TestBed.inject(I18nService).setLocale('en');
    fixture.detectChanges();
    expect(badge?.textContent).toContain('Burning Dice');
    expect(badge?.getAttribute('title')).toContain('rolls of 1 or 2 count as 3');
  });

  it('extrae el modificador de los eventos de la resolución', () => {
    expect(modifierFromEvents([])).toBeNull();
    expect(
      modifierFromEvents([{ type: 'modifier', modifier: 'relentless' }]),
    ).toBe('relentless');
  });
});
