import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import { StartGateComponent } from './start-gate.component';

describe('StartGateComponent', () => {
  afterEach(() => {
    document.body.style.overflow = '';
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra la imagen de La Muerte y Arcángel con el botón de comenzar', () => {
    TestBed.inject(I18nService).setLocale('es');
    const fixture = TestBed.createComponent(StartGateComponent);
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector('.start-gate__hero') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('assets/start/start-hero.webp');

    const button = fixture.nativeElement.querySelector('.start-gate__button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Comenzar la batalla');
  });

  it('muestra versión y autor, y abre la modal de información al pulsar', () => {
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

  it('emite start al pulsar el botón', () => {
    const fixture = TestBed.createComponent(StartGateComponent);
    fixture.detectChanges();
    let started = false;
    fixture.componentInstance.start.subscribe(() => {
      started = true;
    });

    const button = fixture.nativeElement.querySelector('.start-gate__button') as HTMLButtonElement;
    button.click();
    expect(started).toBe(true);
  });
});
