import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ManiacCreditComponent } from './maniac-credit.component';

describe('ManiacCreditComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManiacCreditComponent],
    }).compileComponents();
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  function createFixture() {
    const fixture = TestBed.createComponent(ManiacCreditComponent);
    fixture.detectChanges();
    return fixture;
  }

  function openModal(fixture: ReturnType<typeof createFixture>): HTMLElement {
    const button = fixture.nativeElement.querySelector(
      'button[aria-haspopup="dialog"]',
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
  }

  it('muestra el credito de ManIAcStudio', () => {
    const fixture = createFixture();
    const button = fixture.nativeElement.querySelector(
      'button[aria-haspopup="dialog"]',
    ) as HTMLButtonElement;

    expect(button.textContent).toContain('Realizado por');
    expect(button.textContent).toContain('ManIAcStudio');
  });

  it('abre la modal con el logo y bloquea el scroll de fondo', () => {
    const fixture = createFixture();
    const dialog = openModal(fixture);

    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Creadores de Elemental Fights');
    expect(
      fixture.nativeElement.querySelector('img[src="assets/logo-maniac.webp"]'),
    ).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('cierra con la X y restaura el scroll', () => {
    const fixture = createFixture();
    openModal(fixture);

    const closeX = fixture.nativeElement.querySelector(
      'button[aria-label="Cerrar"]',
    ) as HTMLButtonElement;
    closeX.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('cierra con Escape, con el boton inferior y con el fondo', () => {
    const fixture = createFixture();

    openModal(fixture);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();

    openModal(fixture);
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('[role="dialog"] button'),
    ) as HTMLButtonElement[];
    const closeBottom = buttons.find((button) => button.textContent?.trim() === 'Cerrar');
    closeBottom?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();

    openModal(fixture);
    (fixture.nativeElement.querySelector('[role="presentation"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });
});
