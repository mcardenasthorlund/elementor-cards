import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR } from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  DUEL_PREPARE_MS,
  DuelPrepareFxComponent,
} from './duel-prepare-fx.component';

describe('DuelPrepareFxComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra ambos avatares con sus nombres y el mensaje de preparación', () => {
    vi.useFakeTimers();
    TestBed.inject(I18nService).setLocale('es');
    const fixture = TestBed.createComponent(DuelPrepareFxComponent);
    fixture.componentRef.setInput('left', { name: 'Ana', avatar: DEFAULT_AVATAR });
    fixture.componentRef.setInput('right', { name: 'Luis', avatar: DEFAULT_AVATAR });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-player-avatar')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Ana');
    expect(fixture.nativeElement.textContent).toContain('Luis');
    expect(fixture.nativeElement.textContent).toContain('Preparad vuestras cartas');

    let done = false;
    fixture.componentInstance.done.subscribe(() => {
      done = true;
    });
    vi.advanceTimersByTime(DUEL_PREPARE_MS);
    expect(done).toBe(true);
  });
});
