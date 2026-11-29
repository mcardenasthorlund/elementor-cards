import { Component, computed, input, output } from '@angular/core';
import { NgClass } from '@angular/common';
import type { LogEntry } from '@shared/models/game-state.model';

@Component({
  selector: 'app-combat-log',
  standalone: true,
  imports: [NgClass],
  template: `
    <div class="flex h-full flex-col">
      <div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <div class="text-[10px] uppercase tracking-[0.22em] text-slate-400">Registro</div>
          <h2 class="text-lg font-bold text-white">Historial de combate</h2>
        </div>
        <button
          type="button"
          class="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10"
          (click)="close.emit()"
        >
          Cerrar
        </button>
      </div>
      <div class="scrollbar-thin flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
        @for (entry of reversed(); track entry.id) {
          <div class="rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-2" [ngClass]="rowClass(entry)">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Turno {{ entry.turn }} · {{ kindLabel(entry) }}
              </span>
              @if (entry.value !== undefined) {
                <span class="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                  {{ entry.value }}
                </span>
              }
            </div>
            <p class="mt-0.5 text-[11px] leading-snug text-slate-300">{{ entry.text }}</p>
          </div>
        } @empty {
          <p class="px-2 py-8 text-center text-sm text-slate-500">Todavía no hay acciones.</p>
        }
      </div>
    </div>
  `,
})
export class CombatLogComponent {
  readonly entries = input.required<LogEntry[]>();
  readonly close = output<void>();

  readonly reversed = computed(() => [...this.entries()].reverse());

  rowClass(entry: LogEntry): string {
    if (entry.kind === 'death') return 'border-rose-400/20 bg-rose-500/5';
    if (entry.kind === 'damage' || entry.kind === 'counter' || entry.kind === 'attack') {
      return 'border-orange-400/10';
    }
    if (entry.kind === 'heal') return 'border-emerald-400/15 bg-emerald-500/5';
    if (entry.kind === 'ability') return 'border-violet-400/15 bg-violet-500/5';
    if (entry.kind === 'initiative' || entry.kind === 'dice') return 'border-sky-400/10';
    return '';
  }

  kindLabel(entry: LogEntry): string {
    const labels: Record<string, string> = {
      system: 'Sistema',
      initiative: 'Iniciativa',
      attack: 'Ataque',
      dice: 'Dado',
      damage: 'Daño',
      counter: 'Contraataque',
      heal: 'Curación',
      ability: 'Habilidad',
      death: 'Derrota',
      turn: 'Turno',
      swap: 'Cambio',
      game: 'Partida',
    };
    return labels[entry.kind] ?? entry.kind;
  }
}
