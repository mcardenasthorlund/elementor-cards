import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  STORY_ENTRY_MS,
  StoryEntryFxComponent,
} from './story-entry-fx.component';

describe('StoryEntryFxComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra la carta y el nombre del mundo sobre el fondo enmascarado, y termina sola', () => {
    vi.useFakeTimers();
    TestBed.inject(I18nService).setLocale('es');

    const fixture = TestBed.createComponent(StoryEntryFxComponent);
    fixture.componentRef.setInput('element', 'fuego');
    fixture.componentRef.setInput('name', 'Fuego eterno');
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector(
      '.story-entry__card img',
    ) as HTMLImageElement | null;
    expect(image?.getAttribute('src')).toBe('assets/cards/fuego.webp');
    expect(fixture.nativeElement.textContent).toContain('Fuego eterno');

    expect(fixture.nativeElement.querySelector('.story-entry__world')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-entry__prelude')).toBeTruthy();
    const letterWindow = fixture.nativeElement.querySelector(
      '.story-entry__letter-window',
    ) as HTMLElement | null;
    expect(letterWindow).toBeTruthy();
    expect(letterWindow?.style.maskImage || letterWindow?.style.webkitMaskImage).toContain(
      'data:image/svg+xml',
    );
    expect(STORY_ENTRY_MS).toBe(5_000);

    let done = false;
    fixture.componentInstance.done.subscribe(() => {
      done = true;
    });

    vi.advanceTimersByTime(STORY_ENTRY_MS);

    expect(done).toBe(true);
  });

  it('se puede saltar y usa la carta prismática en Arcoíris', () => {
    vi.useFakeTimers();
    TestBed.inject(I18nService).setLocale('es');

    const fixture = TestBed.createComponent(StoryEntryFxComponent);
    fixture.componentRef.setInput('element', 'arcoiris');
    fixture.componentRef.setInput('name', 'Arcoíris');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.story-entry__prism')).toBeTruthy();

    let done = false;
    fixture.componentInstance.done.subscribe(() => {
      done = true;
    });

    const skip = fixture.nativeElement.querySelector(
      '.story-entry__skip',
    ) as HTMLButtonElement;
    skip.click();

    expect(done).toBe(true);
  });
});
