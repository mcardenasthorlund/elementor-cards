import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { createFusedCard, createFusedFireCard, createGame } from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import { FusionFxComponent } from './fusion-fx.component';

function fusionData() {
  const state = createGame({ seed: 71 });
  const first = state.players.P1.field[0]!;
  const second = state.players.P1.field[1]!;
  first.definition.element = 'fuego';
  first.definition.name = 'Fuego';
  second.definition.element = 'fuego';
  second.definition.name = 'Fuego';
  const slot = Number(first.instanceId.split('-')[1]);
  const fused = createFusedFireCard(state, 'P1', slot, first.definition.passive);
  return {
    playerId: 'P1' as const,
    sources: [first, second] as [typeof first, typeof second],
    fused,
    drawn: state.players.P1.field[2]!,
  };
}

describe('FusionFxComponent', () => {
  it('muestra las dos cartas, Magma y la carta robada', () => {
    TestBed.inject(I18nService).setLocale('es');
    const fixture = TestBed.createComponent(FusionFxComponent);
    fixture.componentRef.setInput('data', fusionData());
    fixture.detectChanges();

    const root = fixture.nativeElement.querySelector('.fusion-fx') as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Magma');
    expect(fixture.nativeElement.textContent).not.toContain('Nueva carta');
    expect(fixture.nativeElement.querySelectorAll('.fusion-mini')).toHaveLength(3);
    expect(fixture.nativeElement.querySelectorAll('img')).toHaveLength(3);

    const ability = fixture.nativeElement.querySelector('.fusion-ability') as HTMLElement | null;
    expect(ability).toBeTruthy();
    expect(ability?.textContent).toContain('Habilidad especial');
    expect(ability?.textContent).toContain('Fusión ígnea');
    expect(ability?.textContent).toContain('Aniquilación ígnea');
  });

  it('usa los colores y el sprite de Galaxia para la fusión de gravedad', () => {
    const state = createGame({ seed: 72 });
    const first = state.players.P1.field[0]!;
    const second = state.players.P1.field[1]!;
    first.definition.element = 'gravedad';
    first.definition.name = 'Gravedad';
    second.definition.element = 'gravedad';
    second.definition.name = 'Gravedad';
    const slot = Number(first.instanceId.split('-')[1]);
    const fused = createFusedCard(state, 'P1', slot, 'gravedad', first.definition.passive);

    const fixture = TestBed.createComponent(FusionFxComponent);
    fixture.componentRef.setInput('data', {
      playerId: 'P1' as const,
      sources: [first, second] as [typeof first, typeof second],
      fused,
      drawn: state.players.P1.field[2]!,
    });
    fixture.detectChanges();

    const root = fixture.nativeElement.querySelector('.fusion-fx') as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.style.getPropertyValue('--fusion-accent')).toBe('#d8b4fe');
    expect(fixture.nativeElement.textContent).toContain('Galaxia');
    const images = Array.from(
      fixture.nativeElement.querySelectorAll('img'),
    ) as HTMLImageElement[];
    expect(images.some((img) => img.getAttribute('src') === 'assets/cards/gravedad-nivel2.webp')).toBe(
      true,
    );
  });

  it('no renderiza nada sin datos', () => {
    const fixture = TestBed.createComponent(FusionFxComponent);
    fixture.componentRef.setInput('data', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.fusion-fx')).toBeNull();
  });
});
