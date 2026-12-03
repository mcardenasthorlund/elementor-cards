import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { createSpecialCard } from '@shared/index';
import { DebugMenuComponent, type DebugPlayer } from './debug-menu.component';

function players(): DebugPlayer[] {
  const special = createSpecialCard('P1', 0);
  return [
    {
      id: 'P1',
      name: 'Ana',
      hp: 4,
      field: [special],
    },
    {
      id: 'P2',
      name: 'Luis',
      hp: 4,
      field: [],
    },
  ];
}

describe('DebugMenuComponent', () => {
  it('lista las cartas y emite las acciones de superadmin', () => {
    const fixture = TestBed.createComponent(DebugMenuComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('players', players());
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Superadmin');
    expect(fixture.nativeElement.textContent).toContain('Prisma Arcoíris');
    expect(fixture.nativeElement.textContent).toContain('Arcoíris');
    expect(fixture.nativeElement.textContent).toContain('Ana pierde');

    const kill = vi.fn();
    fixture.componentInstance.killCard.subscribe(kill);
    const killButton = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button: HTMLButtonElement) => button.textContent?.trim() === 'Eliminar',
    ) as HTMLButtonElement | undefined;
    killButton?.click();
    expect(kill).toHaveBeenCalledWith({
      playerId: 'P1',
      instanceId: players()[0]!.field[0]!.instanceId,
    });
  });

  it('no renderiza nada cuando está cerrado', () => {
    const fixture = TestBed.createComponent(DebugMenuComponent);
    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
