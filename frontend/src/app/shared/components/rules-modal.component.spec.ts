import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { RulesModalComponent } from './rules-modal.component';

describe('RulesModalComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  function createOpenFixture() {
    const fixture = TestBed.createComponent(RulesModalComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra el vídeo de ayuda al principio según el idioma y mantiene las reglas', () => {
    TestBed.inject(I18nService).setLocale('es');
    const fixture = createOpenFixture();

    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('assets/video/how-to-play-es.mp4');
    expect(video.getAttribute('poster')).toBe('assets/video/how-to-play-es.webp');
    expect(video.hasAttribute('controls')).toBe(false);
    expect(video.muted).toBe(false);
    expect(fixture.nativeElement.querySelector('.rules-video__play')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Cómo jugar');
    expect(fixture.nativeElement.textContent).toContain('Objetivo');
    expect(fixture.nativeElement.textContent).toContain('Fusión');

    TestBed.inject(I18nService).setLocale('en');
    fixture.detectChanges();
    expect(video.getAttribute('src')).toBe('assets/video/how-to-play-en.mp4');
    expect(video.getAttribute('poster')).toBe('assets/video/how-to-play-en.webp');
  });

  it('pausa la música de la app al reproducir el vídeo y la reanuda al pausarlo', () => {
    const audio = TestBed.inject(AudioService);
    const suspendSpy = vi.spyOn(audio, 'suspendMusic').mockImplementation(() => undefined);
    const resumeSpy = vi.spyOn(audio, 'resumeMusic').mockImplementation(() => undefined);
    const fixture = createOpenFixture();
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;

    video.dispatchEvent(new Event('play'));
    expect(suspendSpy).toHaveBeenCalledTimes(1);

    video.dispatchEvent(new Event('pause'));
    expect(resumeSpy).toHaveBeenCalledTimes(1);
  });

  it('emite close al cerrar desde el botón', () => {
    const fixture = createOpenFixture();
    let closed = false;
    fixture.componentInstance.close.subscribe(() => {
      closed = true;
    });

    const closeButton = fixture.nativeElement.querySelector(
      'button[aria-label="Cerrar"]',
    ) as HTMLButtonElement;
    closeButton.click();
    expect(closed).toBe(true);
  });
});
