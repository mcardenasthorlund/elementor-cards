import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '@shared/index';
import { AttackConfirmComponent } from './attack-confirm.component';

function cards() {
  const game = createGame({ seed: 51 });
  const attacker = game.players.P1.field[0]!;
  const target = game.players.P2.field[0]!;
  attacker.definition.element = 'fuego';
  target.definition.element = 'fuego';
  return { attacker, target };
}

describe('AttackConfirmComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AttackConfirmComponent],
    }).compileComponents();
  });

  it('muestra atacante, objetivo y el aviso de tirada automática', () => {
    const { attacker, target } = cards();
    const fixture = TestBed.createComponent(AttackConfirmComponent);
    fixture.componentRef.setInput('attacker', attacker);
    fixture.componentRef.setInput('targets', [target]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Confirmar ataque');
    expect(text).toContain(attacker.definition.name);
    expect(text).toContain(target.definition.name);
    expect(text).toContain('El dado se lanzará automáticamente');
    const images = fixture.nativeElement.querySelectorAll('img');
    expect(images).toHaveLength(2);
    expect(images[0]?.getAttribute('src')).toBe('assets/cards/fuego.webp');
  });

  it('emite confirmar y cancelar', () => {
    const { attacker, target } = cards();
    const fixture = TestBed.createComponent(AttackConfirmComponent);
    fixture.componentRef.setInput('attacker', attacker);
    fixture.componentRef.setInput('targets', [target]);
    fixture.detectChanges();

    const confirmed = vi.fn();
    const cancelled = vi.fn();
    fixture.componentInstance.confirm.subscribe(confirmed);
    fixture.componentInstance.cancel.subscribe(cancelled);

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const confirmButton = buttons.find(
      (button) => button.textContent?.trim() === 'Confirmar ataque',
    );
    const cancelButton = buttons.find(
      (button) => button.textContent?.trim() === 'Cancelar',
    );

    confirmButton?.click();
    expect(confirmed).toHaveBeenCalledTimes(1);

    cancelButton?.click();
    expect(cancelled).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toHaveBeenCalledTimes(2);
  });

  it('muestra dos objetivos y avisa del reparto', () => {
    const game = createGame({ seed: 52 });
    const fixture = TestBed.createComponent(AttackConfirmComponent);
    fixture.componentRef.setInput('attacker', game.players.P1.field[0]!);
    fixture.componentRef.setInput('targets', [
      game.players.P2.field[0]!,
      game.players.P2.field[1]!,
    ]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Confirmar ataque dividido');
    expect(text).toContain('repartirá entre las dos cartas');
    expect(fixture.nativeElement.querySelectorAll('img')).toHaveLength(3);
  });
});
