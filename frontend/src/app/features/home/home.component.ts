import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LocalGameService } from '../../core/local-game.service';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RulesModalComponent],
  template: `
    <main class="app-shell flex min-h-[100dvh] flex-col">
      <header class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-400/10 text-cyan-300">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M13 2 4.5 13.5H10l-1 8.5 9.5-12H13l0-8Z" fill="currentColor" fill-opacity=".2" />
            </svg>
          </span>
          <span class="text-xs font-black uppercase tracking-[0.28em] text-slate-300">Elemental Cards</span>
        </div>
        <button
          type="button"
          class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-white/10"
          (click)="rulesOpen.set(true)"
        >
          Cómo jugar
        </button>
      </header>

      <section class="fade-in flex flex-1 flex-col items-center justify-center py-6 text-center">
        <div class="relative w-[290px] sm:w-[360px]">
          <div class="absolute -inset-4 -z-10 rounded-[2.5rem] bg-cyan-400/20 blur-3xl"></div>
          <div class="overflow-hidden rounded-[1.75rem] border border-white/20 bg-white p-1.5 shadow-2xl sm:p-2">
            <img
              src="assets/logo.png"
              alt="Elemental Cards"
              class="h-auto w-full rounded-[1.4rem] object-contain"
            />
          </div>
        </div>
        <p class="mt-6 text-[10px] font-bold uppercase tracking-[0.38em] text-cyan-300">Duelos primordiales</p>
        <h1 class="mt-2 text-5xl font-black leading-[0.95] tracking-tight text-white sm:text-6xl">
          ELEMENTAL<br /><span class="bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-300 bg-clip-text text-transparent">CARDS</span>
        </h1>
        <p class="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
          Ocho fuerzas primordiales. Veinte cartas. Un solo dispositivo. Gestiona tu mano, gana la
          iniciativa y encadena ataques, bloqueos y contraataques.
        </p>

        <div class="glass mt-7 w-full max-w-md rounded-3xl p-4 text-left sm:p-5">
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="block">
              <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">Jugador 1</span>
              <input
                type="text"
                maxlength="16"
                [value]="p1Name()"
                (input)="updateName('P1', $event)"
                class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 focus:bg-white/10"
                placeholder="Jugador 1"
              />
            </label>
            <label class="block">
              <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">Jugador 2</span>
              <input
                type="text"
                maxlength="16"
                [value]="p2Name()"
                (input)="updateName('P2', $event)"
                class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
                placeholder="Jugador 2"
              />
            </label>
          </div>
          <button
            type="button"
            class="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-300 to-sky-400 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:from-cyan-200 hover:to-sky-300 active:scale-[0.99]"
            (click)="startLocal()"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M8 5v14l11-7L8 5Z" fill="currentColor" />
            </svg>
            Jugar en local
          </button>
          <p class="mt-2 text-center text-[10px] text-slate-500">
            Pass-and-play: dos personas, un móvil o navegador.
          </p>
        </div>

        <div class="mt-4 grid w-full max-w-md grid-cols-2 gap-3">
          <button
            type="button"
            class="glass-soft rounded-2xl p-3 text-left transition hover:border-violet-300/30 hover:bg-violet-400/10"
            (click)="goOnline()"
          >
            <div class="flex items-center gap-2">
              <span class="text-lg">🌐</span>
              <div>
                <div class="text-xs font-bold text-white">Online</div>
                <div class="text-[10px] text-violet-300">Crear o unirse</div>
              </div>
            </div>
            <p class="mt-2 text-[10px] leading-snug text-slate-500">Salas por código y partidas 1v1.</p>
          </button>
          <div class="glass-soft rounded-2xl p-3 text-left">
            <div class="flex items-center gap-2">
              <span class="text-lg">📱</span>
              <div>
                <div class="text-xs font-bold text-white">PWA</div>
                <div class="text-[10px] text-slate-500">Instalable</div>
              </div>
            </div>
            <p class="mt-2 text-[10px] leading-snug text-slate-500">Diseñada para móvil en vertical.</p>
          </div>
        </div>
      </section>

      <footer class="pb-2 text-center text-[10px] text-slate-600">
        Elemental Cards · v0.1.0 · Reglamento oficial
      </footer>
    </main>

    <app-rules-modal [open]="rulesOpen()" (close)="rulesOpen.set(false)" />
  `,
})
export class HomeComponent {
  protected readonly p1Name = signal('Jugador 1');
  protected readonly p2Name = signal('Jugador 2');
  protected readonly rulesOpen = signal(false);

  constructor(
    private readonly game: LocalGameService,
    private readonly router: Router,
  ) {}

  protected updateName(player: 'P1' | 'P2', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (player === 'P1') this.p1Name.set(value);
    else this.p2Name.set(value);
  }

  protected startLocal(): void {
    const p1 = this.p1Name().trim() || 'Jugador 1';
    const p2 = this.p2Name().trim() || 'Jugador 2';
    this.game.startGame(p1, p2);
    void this.router.navigate(['/game']);
  }

  protected goOnline(): void {
    void this.router.navigate(['/online']);
  }
}
