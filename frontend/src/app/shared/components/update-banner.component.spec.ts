import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppUpdateService } from '../../core/app-update.service';
import { UpdateBannerComponent } from './update-banner.component';

describe('UpdateBannerComponent', () => {
  let updates: {
    updateAvailable: ReturnType<typeof signal<boolean>>;
    acceptUpdate: ReturnType<typeof vi.fn>;
    dismissUpdate: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    updates = {
      updateAvailable: signal(false),
      acceptUpdate: vi.fn(),
      dismissUpdate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [UpdateBannerComponent],
      providers: [{ provide: AppUpdateService, useValue: updates }],
    }).compileComponents();
  });

  it('no muestra nada si no hay actualizacion', () => {
    const fixture = TestBed.createComponent(UpdateBannerComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });

  it('muestra el aviso y permite actualizar o posponer', () => {
    const fixture = TestBed.createComponent(UpdateBannerComponent);
    fixture.detectChanges();

    updates.updateAvailable.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Nueva version disponible');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    buttons.find((button) => button.textContent?.trim() === 'Actualizar')?.click();
    expect(updates.acceptUpdate).toHaveBeenCalledTimes(1);

    buttons.find((button) => button.textContent?.trim() === 'Ahora no')?.click();
    expect(updates.dismissUpdate).toHaveBeenCalledTimes(1);
  });
});
