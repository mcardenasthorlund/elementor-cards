import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssetPreloadService } from '../../core/asset-preload.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { ElementalCardComponent } from './elemental-card.component';
import { StartGateComponent } from './start-gate.component';

function createPreloadStub(initialDone = false, initialProgress = 0) {
  const done = signal(initialDone);
  const progress = signal(initialProgress);
  return {
    done,
    progress,
    loaded: signal(0),
    total: signal(1),
    failed: signal<readonly string[]>([]),
    ensureLoaded: vi.fn(() => Promise.resolve()),
  };
}

function configure(initialDone = false, initialProgress = 0) {
  const preload = createPreloadStub(initialDone, initialProgress);
  TestBed.configureTestingModule({
    imports: [StartGateComponent],
    providers: [{ provide: AssetPreloadService, useValue: preload }],
  });
  return preload;
}

function cardInstances(fixture: ReturnType<typeof TestBed.createComponent<StartGateComponent>>) {
  return fixture.debugElement
    .queryAll(By.directive(ElementalCardComponent))
    .map((debugElement) => debugElement.componentInstance.card());
}

describe('StartGateComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = '';
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra logo, dos cartas de distinto tipo y el loader mientras precarga', () => {
    const preload = configure(false, 0);
    TestBed.inject(I18nService).setLocale('es');
    const fixture = TestBed.createComponent(StartGateComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.start-gate__hero')).toBeNull();
    const logo = fixture.nativeElement.querySelector('.start-gate__logo') as HTMLImageElement;
    expect(logo.getAttribute('src')).toBe('assets/logo.webp');

    const cards = cardInstances(fixture);
    expect(cards).toHaveLength(2);
    expect(cards[0]!.definition.element).not.toBe(cards[1]!.definition.element);
    expect(preload.ensureLoaded).toHaveBeenCalledOnce();

    const loader = fixture.nativeElement.querySelector('.start-gate__loader');
    expect(loader).toBeTruthy();
    expect(loader.textContent).toContain('Cargando recursos');
    expect(fixture.nativeElement.querySelector('.start-gate__button')).toBeNull();
  });

  it('muestra el botón al terminar la precarga y emite start', () => {
    const preload = configure(false, 65);
    TestBed.inject(I18nService).setLocale('es');
    const fixture = TestBed.createComponent(StartGateComponent);
    fixture.detectChanges();

    let started = false;
    fixture.componentInstance.start.subscribe(() => {
      started = true;
    });

    preload.progress.set(100);
    preload.done.set(true);
    fixture.detectChanges();

    expect(preload.done()).toBe(true);
    expect(fixture.nativeElement.querySelector('.start-gate__loader')).toBeNull();

    const button = fixture.nativeElement.querySelector('.start-gate__button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Comenzar la batalla');
    button.click();
    expect(started).toBe(true);
  });

  it('renueva la pareja cada 3 segundos y anima la salida de las cartas', () => {
    vi.useFakeTimers();
    configure(true, 100);
    const fixture = TestBed.createComponent(StartGateComponent);
    fixture.detectChanges();

    const firstPair = cardInstances(fixture);
    const firstKeys = firstPair.map((card) => `${card.definition.element}-${card.definition.tier}`);
    expect(firstPair[0]!.definition.element).not.toBe(firstPair[1]!.definition.element);

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.start-gate__cards--leaving'),
    ).toBeTruthy();

    vi.advanceTimersByTime(320);
    fixture.detectChanges();
    const secondPair = cardInstances(fixture);
    const secondKeys = secondPair.map((card) => `${card.definition.element}-${card.definition.tier}`);
    expect(secondPair[0]!.definition.element).not.toBe(secondPair[1]!.definition.element);
    expect(secondKeys.some((key) => firstKeys.includes(key))).toBe(false);
    expect(fixture.nativeElement.querySelector('.start-gate__cards--leaving')).toBeNull();
    fixture.destroy();
  });

  it('muestra versión y autor, y abre la modal de información al pulsar', () => {
    configure(true, 100);
    TestBed.inject(I18nService).setLocale('es');
    const fixture = TestBed.createComponent(StartGateComponent);
    fixture.detectChanges();

    const info = fixture.nativeElement.querySelector('.start-gate__info') as HTMLButtonElement;
    expect(info.textContent).toContain('v0.4.0-beta');
    expect(info.textContent).toContain('Realizado por');
    expect(info.textContent).toContain('ManIAcStudio');

    info.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#maniac-title')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('img[src="assets/logo-maniac.webp"]'),
    ).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Creadores de Elemental Fights');
  });
});
