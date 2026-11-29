import { Component, input, output } from '@angular/core';

const DAMAGE_ROWS: Array<{ atk: number; values: number[]; ca: number }> = [
  { atk: 2, values: [0, 1, 1, 1, 2, 2], ca: 1 },
  { atk: 3, values: [0, 1, 1, 2, 2, 3], ca: 2 },
  { atk: 4, values: [0, 1, 2, 2, 3, 4], ca: 2 },
  { atk: 5, values: [0, 1, 2, 3, 4, 5], ca: 3 },
  { atk: 6, values: [0, 1, 2, 4, 5, 6], ca: 3 },
  { atk: 7, values: [0, 1, 3, 4, 6, 7], ca: 4 },
  { atk: 8, values: [0, 2, 3, 5, 6, 8], ca: 4 },
];

@Component({
  selector: 'app-rules-modal',
  standalone: true,
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-6" (click)="close.emit()">
        <div
          class="fade-in max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-slate-950/95 p-5 shadow-2xl sm:p-7"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-cyan-300">Reglamento rápido</p>
              <h2 class="text-2xl font-black text-white">Cómo jugar</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
              (click)="close.emit()"
            >
              Cerrar
            </button>
          </div>

          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Objetivo</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Reduce a 0 la vida del rival. Cada jugador empieza con 30 de vida y un mazo de 20 cartas
                elementales identico.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Iniciativa</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Despliega 1-3 cartas boca abajo. Quien sume menos Valoración ataca primero. Empate: d6 par
                para el Jugador 1, impar para el Jugador 2.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Combate alterno</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Cada carta ataca una vez por ronda. Si sobrevive, contraataca con d6: 4, 5 o 6 aplica su CA.
                El daño que supere la vida de una carta pasa al jugador rival.
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">Habilidades y CD 3</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                Las pasivas se aplican solas. Las habilidades con CD 3 se activan manualmente y no vuelven
                hasta que la carta pasa por el mazo activo y se descuenta el contador.
              </p>
            </div>
          </div>

          <div class="mt-5">
            <h3 class="text-sm font-bold text-white">Tabla de daño por d6</h3>
            <p class="mt-1 text-[11px] text-slate-500">
              Porcentaje del ATQ base: 1 = 0%, 2 = 20%, 3 = 40%, 4 = 60%, 5 = 80%, 6 = 100%.
            </p>
            <div class="mt-2 overflow-x-auto">
              <table class="w-full min-w-[520px] border-collapse text-center text-xs">
                <thead>
                  <tr class="text-[10px] uppercase tracking-wider text-slate-500">
                    <th class="px-2 py-2 text-left">ATQ</th>
                    <th class="px-2 py-2">1</th>
                    <th class="px-2 py-2">2</th>
                    <th class="px-2 py-2">3</th>
                    <th class="px-2 py-2">4</th>
                    <th class="px-2 py-2">5</th>
                    <th class="px-2 py-2">6</th>
                    <th class="px-2 py-2">CA</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of rows; track row.atk) {
                    <tr class="border-t border-white/5">
                      <td class="px-2 py-1.5 text-left font-black text-white">{{ row.atk }}</td>
                      @for (value of row.values; track $index) {
                        <td class="px-2 py-1.5" [class.text-slate-600]="value === 0" [class.text-slate-300]="value > 0">
                          {{ value }}
                        </td>
                      }
                      <td class="px-2 py-1.5 font-bold text-amber-300">{{ row.ca }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <button
            type="button"
            class="mt-5 w-full rounded-2xl bg-white px-4 py-3 text-sm font-black text-slate-950 hover:bg-slate-200"
            (click)="close.emit()"
          >
            Entendido
          </button>
        </div>
      </div>
    }
  `,
})
export class RulesModalComponent {
  readonly open = input(false);
  readonly close = output<void>();
  protected readonly rows = DAMAGE_ROWS;
}
