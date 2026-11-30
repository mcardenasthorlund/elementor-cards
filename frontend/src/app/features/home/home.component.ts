import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LocalGameService } from '../../core/local-game.service';
import { OnlineGameService } from '../../core/online-game.service';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { AmbientBackdropComponent } from './ambient-backdrop.component';
import { AmbientDuelComponent } from './ambient-duel.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [AmbientBackdropComponent, AmbientDuelComponent, RulesModalComponent],
  template: `
    <app-ambient-backdrop />
    <app-ambient-duel />
    <main class="app-shell relative z-10 flex min-h-[100dvh] flex-col">
      <header class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-400/10 text-cyan-300">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M13 2 4.5 13.5H10l-1 8.5 9.5-12H13l0-8Z" fill="currentColor" fill-opacity=".2" />
            </svg>
          </span>
          <span class="text-xs font-black uppercase tracking-[0.28em] text-slate-300">Element Fights</span>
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
        <div class="relative w-[210px] sm:w-[280px]">
          <div class="absolute inset-0 -z-10 rounded-full bg-cyan-400/20 blur-3xl"></div>
          <img
            src="assets/logo.png"
            alt="Element Fights"
            class="h-auto w-full object-contain drop-shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
          />
        </div>
        <p class="mt-3 text-[10px] font-bold uppercase tracking-[0.38em] text-cyan-300">Duelos primordiales</p>
        <p class="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          Tres cartas, diez puntos de vida y un tablero que no se detiene. Juega online con salas o
          comparte el dispositivo en local.
        </p>

        <div class="glass relative mt-6 w-full max-w-md overflow-hidden rounded-3xl border-violet-300/20 p-4 text-left sm:p-5">
          <div class="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-violet-400/20 blur-3xl"></div>
          <div class="relative">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-violet-300">Modo principal</p>
                <h2 class="text-2xl font-black text-white">Jugar online</h2>
              </div>
              <span class="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-200">
                Salas ELM
              </span>
            </div>
            <p class="mt-1 text-[11px] leading-relaxed text-slate-400">
              Crea una sala y comparte el código, o entra con el código de tu rival. Cada uno desde su
              dispositivo.
            </p>

            <label class="mt-4 block">
              <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">Tu nombre</span>
              <input
                type="text"
                maxlength="16"
                [value]="onlineName()"
                (input)="updateOnlineName($event)"
                class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
                placeholder="Jugador"
              />
            </label>

            <button
              type="button"
              class="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-violet-500/20 transition hover:from-violet-200 hover:to-fuchsia-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              [disabled]="busy()"
              (click)="createOnline()"
            >
              {{ busy() ? 'Creando…' : 'Crear sala' }}
            </button>

            @if (game.hasSession()) {
              <button
                type="button"
                class="mt-2 w-full rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-3 py-2 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-400/20"
                (click)="continueSession()"
              >
                Continuar partida anterior
              </button>
            }

            <div class="my-4 flex items-center gap-3">
              <span class="h-px flex-1 bg-white/10"></span>
              <span class="text-[9px] font-bold uppercase tracking-widest text-slate-500">o únete</span>
              <span class="h-px flex-1 bg-white/10"></span>
            </div>

            <div class="flex gap-2">
              <input
                type="text"
                maxlength="8"
                [value]="joinCode()"
                (input)="updateCode($event)"
                class="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 font-mono text-sm font-bold uppercase tracking-[0.16em] text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 focus:bg-white/10"
                placeholder="ELM-49K"
                (keydown.enter)="joinOnline()"
              />
              <button
                type="button"
                class="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                [disabled]="busy() || joinCode().trim().length < 3"
                (click)="joinOnline()"
              >
                Unirse
              </button>
            </div>

            @if (game.error(); as message) {
              <p class="mt-2 rounded-lg border border-rose-300/20 bg-rose-400/10 px-2.5 py-1.5 text-[10px] font-semibold text-rose-200">
                {{ message }}
              </p>
            }
          </div>
        </div>

        <div class="glass-soft mt-3 w-full max-w-md rounded-2xl p-3 text-left">
          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">Modo secundario</p>
              <h3 class="text-sm font-black text-white">Jugar en local</h3>
            </div>
            <span class="text-lg">📱</span>
          </div>
          <p class="mt-1 text-[10px] leading-snug text-slate-500">
            Pass-and-play: dos personas, un solo dispositivo.
          </p>
          <div class="mt-2 grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              maxlength="16"
              [value]="localP1()"
              (input)="updateLocalName('P1', $event)"
              class="w-full rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60"
              placeholder="Jugador 1"
            />
            <input
              type="text"
              maxlength="16"
              [value]="localP2()"
              (input)="updateLocalName('P2', $event)"
              class="w-full rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60"
              placeholder="Jugador 2"
            />
          </div>
          <button
            type="button"
            class="mt-2 w-full rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-2.5 text-xs font-black text-cyan-100 transition hover:bg-cyan-400/20"
            (click)="startLocal()"
          >
            Jugar en local
          </button>
        </div>
      </section>

      <footer class="pb-2 text-center text-[10px] text-slate-600">
        Element Fights · v0.2.0 · Modo tablero
      </footer>
    </main>

    <app-rules-modal [open]="rulesOpen()" (close)="rulesOpen.set(false)" />
  `,
})
export class HomeComponent {
  protected readonly game = inject(OnlineGameService);
  private readonly local = inject(LocalGameService);
  private readonly router = inject(Router);

  protected readonly onlineName = signal(this.readName());
  protected readonly joinCode = signal('');
  protected readonly busy = signal(false);
  protected readonly rulesOpen = signal(false);
  protected readonly localP1 = signal('Jugador 1');
  protected readonly localP2 = signal('Jugador 2');

  protected updateOnlineName(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.onlineName.set(value);
    if (typeof localStorage !== 'undefined') localStorage.setItem('elemental.online.name', value);
  }

  protected updateCode(event: Event): void {
    this.joinCode.set((event.target as HTMLInputElement).value.toUpperCase());
  }

  protected updateLocalName(player: 'P1' | 'P2', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (player === 'P1') this.localP1.set(value);
    else this.localP2.set(value);
  }

  protected async createOnline(): Promise<void> {
    this.busy.set(true);
    this.game.connect();
    const ok = await this.game.createRoom(this.onlineName().trim() || 'Jugador');
    this.busy.set(false);
    if (ok) void this.router.navigate(['/online']);
  }

  protected async joinOnline(): Promise<void> {
    const code = this.joinCode().trim();
    if (code.length < 3) return;
    this.busy.set(true);
    this.game.connect();
    const ok = await this.game.joinRoom(code, this.onlineName().trim() || 'Jugador');
    this.busy.set(false);
    if (ok) void this.router.navigate(['/online']);
  }

  protected continueSession(): void {
    void this.router.navigate(['/online']);
  }

  protected startLocal(): void {
    const p1 = this.localP1().trim() || 'Jugador 1';
    const p2 = this.localP2().trim() || 'Jugador 2';
    this.local.startGame(p1, p2);
    void this.router.navigate(['/game']);
  }

  private readName(): string {
    if (typeof localStorage === 'undefined') return 'Jugador';
    return localStorage.getItem('elemental.online.name') ?? 'Jugador';
  }
}
