import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();
  });

  it('no pinta nada cuando está cerrado', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('muestra el mensaje y emite confirmar o cancelar', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('title', 'Salir de la partida');
    fixture.componentRef.setInput('message', 'Se perderá el progreso.');
    fixture.componentRef.setInput('confirmLabel', 'Salir');
    fixture.componentRef.setInput('cancelLabel', 'Cancelar');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Salir de la partida');
    expect(text).toContain('Se perderá el progreso.');

    const confirmed = vi.fn();
    const cancelled = vi.fn();
    fixture.componentInstance.confirm.subscribe(confirmed);
    fixture.componentInstance.cancel.subscribe(cancelled);

    const confirmButton = fixture.nativeElement.querySelector(
      '[data-action="confirm"]',
    ) as HTMLButtonElement;
    const cancelButton = fixture.nativeElement.querySelector(
      '[data-action="cancel"]',
    ) as HTMLButtonElement;

    confirmButton.click();
    cancelButton.click();

    expect(confirmed).toHaveBeenCalledTimes(1);
    expect(cancelled).toHaveBeenCalledTimes(1);
  });

  it('cancela al pulsar el fondo', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const cancelled = vi.fn();
    fixture.componentInstance.cancel.subscribe(cancelled);

    (fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement).click();
    expect(cancelled).toHaveBeenCalledTimes(1);
  });
});
