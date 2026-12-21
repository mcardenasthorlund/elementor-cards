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

  it('muestra los créditos musicales con enlaces clicables', () => {
    const fixture = createFixture();
    const dialog = openModal(fixture);

    expect(dialog.textContent).toContain('Créditos musicales');
    expect(dialog.textContent).toContain('DOORS Roblox OST: Elevator Jam');
    expect(dialog.textContent).toContain('Ssebvy');
    expect(dialog.textContent).toContain("ARENA OF DEATH (V2) - Jetdroid's Chase Theme | Die Of Death OST");
    expect(dialog.textContent).toContain('Imperfect');
    expect(dialog.textContent).toContain('Sudden death');
    expect(dialog.textContent).toContain('ONE BOUNCE (8 Killers Vs 1 Survivor) | Die Of Death OST');
    expect(dialog.textContent).toContain('Intro de historia');
    expect(dialog.textContent).toContain('Acheron Full Showcase');
    expect(dialog.textContent).toContain('Riot');
    expect(dialog.textContent).toContain('Strength of the Titans');
    expect(dialog.textContent).toContain('Kevin MacLeod');
    expect(dialog.textContent).toContain('Licencia CC BY 4.0');

    const links = Array.from(dialog.querySelectorAll('a')) as HTMLAnchorElement[];
    const hrefs = links.map((link) => link.getAttribute('href'));
    expect(hrefs).toContain('https://www.youtube.com/watch?v=GUPtSENNsdg');
    expect(hrefs).toContain('https://www.youtube.com/watch?v=4DFbFDcE_Bg');
    expect(hrefs).toContain('https://www.youtube.com/watch?v=Ut7sGK_vUR4');
    expect(hrefs).toContain('https://www.youtube.com/watch?v=WsP98Tu0YSo');
    expect(hrefs).toContain('https://creativecommons.org/licenses/by/4.0/');
    for (const link of links) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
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
