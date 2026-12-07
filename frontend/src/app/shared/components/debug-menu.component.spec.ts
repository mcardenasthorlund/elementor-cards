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

  it('emite el cambio con el elemento elegido', () => {
    const fixture = TestBed.createComponent(DebugMenuComponent);
    const data = players();
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('players', data);
    fixture.componentRef.setInput('activePlayer', 'P1');
    fixture.detectChanges();

    const swap = vi.fn();
    fixture.componentInstance.swapWithElement.subscribe(swap);

    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    const fire = buttons.find((button) => button.textContent?.trim() === 'Fuego');
    fire?.click();
    fixture.detectChanges();

    const change = buttons.find((button) => button.textContent?.trim() === 'Cambiar');
    change?.click();

    expect(swap).toHaveBeenCalledWith({
      playerId: 'P1',
      instanceId: data[0]!.field[0]!.instanceId,
      element: 'fuego',
    });
  });

  it('emite dos cartas del elemento elegido para probar la fusión', () => {
    const fixture = TestBed.createComponent(DebugMenuComponent);
    const data = players();
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('players', data);
    fixture.componentRef.setInput('activePlayer', 'P1');
    fixture.detectChanges();

    const two = vi.fn();
    fixture.componentInstance.twoOfElement.subscribe(two);

    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    buttons.find((button) => button.textContent?.trim() === 'Rayo')?.click();
    fixture.detectChanges();

    const put = buttons.find((button) => button.textContent?.includes('Poner 2 en Ana'));
    put?.click();

    expect(two).toHaveBeenCalledWith({ playerId: 'P1', element: 'rayo' });
  });

  it('deshabilita el cambio para el jugador sin turno', () => {
    const fixture = TestBed.createComponent(DebugMenuComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('players', players());
    fixture.componentRef.setInput('activePlayer', 'P2');
    fixture.detectChanges();

    const change = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button: HTMLButtonElement) => button.textContent?.trim() === 'Cambiar',
    ) as HTMLButtonElement | undefined;
    expect(change?.disabled).toBe(true);
  });

  it('no renderiza nada cuando está cerrado', () => {
    const fixture = TestBed.createComponent(DebugMenuComponent);
    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
