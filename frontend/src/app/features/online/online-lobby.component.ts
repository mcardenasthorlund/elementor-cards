import { Component, HostListener, computed, effect, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { OnlineGameService } from '../../core/online-game.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { AccountChipComponent } from '../../shared/components/account-chip.component';
import { AudioToggleComponent } from '../../shared/components/audio-toggle.component';
import { LanguageToggleComponent } from '../../shared/components/language-toggle.component';
import { ManiacCreditComponent } from '../../shared/components/maniac-credit.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';

@Component({
  selector: 'app-online-lobby',
  standalone: true,
  imports: [
    AccountChipComponent,
    AudioToggleComponent,
    LanguageToggleComponent,
    ManiacCreditComponent,
    RulesModalComponent,
  ],
  template: `
    <main
      [class]="
        modal()
          ? 'flex max-h-[88dvh] flex-col overflow-y-auto p-4 sm:p-5'
          : 'app-shell flex min-h-[100dvh] flex-col'
      "
    >
      @if (!modal()) {
        <header class="flex items-center justify-between">
          <button
            type="button"
            class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-300 transition hover:bg-white/10"
            (click)="goHome()"
          >
            {{ i18n.t('lobby.backHome') }}
          </button>
          <div class="text-center">
            <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-violet-300">
              {{ isRoyale() ? i18n.t('royale.tag') : i18n.t('lobby.modeEyebrow') }}
            </p>
            <h1 class="text-lg font-black text-white">
              {{ isRoyale() ? i18n.t('royale.title') : i18n.t('lobby.roomsTitle') }}
            </h1>
          </div>
          <div class="flex items-center gap-1.5">
            <app-account-chip />
            <app-audio-toggle />
            <app-language-toggle />
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-300 transition hover:bg-white/10"
              (click)="openRules()"
            >
              {{ i18n.t('common.rules') }}
            </button>
          </div>
        </header>
      } @else {
        <header class="flex shrink-0 items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[9px] font-bold uppercase tracking-[0.24em] text-violet-300">
              {{ isRoyale() ? i18n.t('royale.tag') : i18n.t('lobby.modeEyebrow') }}
            </p>
            <h1 class="truncate text-base font-black text-white">
              {{ isRoyale() ? i18n.t('royale.title') : i18n.t('lobby.roomsTitle') }}
            </h1>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
            [attr.aria-label]="i18n.t('common.close')"
            (click)="requestClose()"
          >
            ✕
          </button>
        </header>
      }

      <section
        [class]="
          modal()
            ? 'flex flex-1 flex-col items-center justify-center pt-4'
            : 'flex flex-1 flex-col items-center justify-center py-6'
        "
      >
        @if (!restoring() && (maintenance() || roomsFull())) {
          <div
            class="mb-3 w-full max-w-md rounded-2xl border px-4 py-3 text-left"
            [class.border-amber-300/40]="maintenance()"
            [class.bg-amber-400/10]="maintenance()"
            [class.border-rose-300/40]="!maintenance() && roomsFull()"
            [class.bg-rose-400/10]="!maintenance() && roomsFull()"
            role="status"
          >
            <p
              class="text-[10px] font-black uppercase tracking-[0.2em]"
              [class.text-amber-200]="maintenance()"
              [class.text-rose-200]="!maintenance() && roomsFull()"
            >
              {{
                maintenance()
                  ? i18n.t('online.statusMaintenanceTitle')
                  : i18n.t('online.statusRoomsFullTitle')
              }}
            </p>
            <p class="mt-1 text-xs leading-relaxed text-slate-300">
              {{
                maintenance()
                  ? i18n.t('online.statusMaintenanceText')
                  : i18n.t('online.statusRoomsFullText', {
                      active: serverStatus()?.activeRooms ?? 0,
                      max: serverStatus()?.maxRooms ?? 0,
                    })
              }}
            </p>
          </div>
        }

        @if (restoring()) {
          <div
            [class]="
              modal()
                ? 'w-full rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center'
                : 'glass w-full max-w-md rounded-3xl p-6 text-center'
            "
          >
            <div class="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-violet-300/30 border-t-violet-300"></div>
            <p class="mt-4 text-sm font-bold text-white">{{ i18n.t('lobby.restoring') }}</p>
            <p class="mt-1 text-xs text-slate-400">{{ i18n.t('lobby.reconnectHint') }}</p>
          </div>
        } @else if (game.room(); as room) {
          <div
            [class]="
              modal()
                ? 'w-full rounded-2xl border border-white/10 bg-white/[0.03] p-4'
                : 'glass w-full max-w-md rounded-3xl p-5 sm:p-6'
            "
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300">
                  {{ room.status === 'WAITING' ? i18n.t('lobby.roomCreated') : i18n.t('lobby.gameInProgress') }}
                </p>
                <h2 class="mt-1 text-2xl font-black text-white">{{ i18n.t('lobby.roomCode') }}</h2>
              </div>
              <span class="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-bold text-slate-400">
                {{ connectionLabel() }}
              </span>
            </div>

            <button
              type="button"
              class="mt-4 flex w-full items-center justify-between rounded-2xl border border-violet-300/30 bg-violet-400/10 px-4 py-4 text-left transition hover:bg-violet-400/15"
              (click)="copyCode(room.code)"
            >
              <span class="font-mono text-2xl font-black tracking-[0.18em] text-white">{{ room.code }}</span>
              <span class="text-[10px] font-bold text-violet-200">{{ copied() ? i18n.t('common.copied') : i18n.t('common.copy') }}</span>
            </button>

            <div class="mt-4 space-y-2">
              @for (slot of slots(); track slot.id) {
                <div class="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <div class="flex items-center gap-2">
                    <span class="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-[10px] font-black text-slate-200">
                      {{ slot.id.slice(1) }}
                    </span>
                    @if (slot.player; as player) {
                      <span class="text-sm font-bold text-white">{{ player.name }}</span>
                      @if (player.id === room.hostId) {
                        <span class="rounded-full border border-violet-300/30 bg-violet-400/10 px-1.5 py-0.5 text-[8px] font-bold text-violet-200">
                          {{ i18n.t('royale.host') }}
                        </span>
                      }
                    } @else {
                      <span class="text-xs text-slate-500">{{ i18n.t('royale.slotEmpty') }}</span>
                    }
                  </div>
                  @if (slot.player; as player) {
                    <span
                      class="rounded-full px-2 py-0.5 text-[9px] font-bold"
                      [class.bg-emerald-400/15]="player.connected"
                      [class.text-emerald-300]="player.connected"
                      [class.bg-rose-400/15]="!player.connected"
                      [class.text-rose-300]="!player.connected"
                    >
                      {{ player.connected ? i18n.t('common.connected') : i18n.t('common.disconnected') }}
                    </span>
                  }
                </div>
              } @empty {
                <p class="text-xs text-slate-500">{{ i18n.t('lobby.waitingPlayers') }}</p>
              }
            </div>

            @if (room.status === 'WAITING') {
              <div class="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3 text-center">
                @if (isRoyale()) {
                  <p class="text-xs font-semibold text-slate-300">
                    {{ i18n.t('royale.playersCount', { count: room.players.length, max: room.maxPlayers }) }}
                  </p>
                  @if (game.playerId() === room.hostId) {
                    <button
                      type="button"
                      class="mt-3 w-full rounded-xl bg-amber-300 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
                      [disabled]="!room.canStart || busy() || maintenance()"
                      (click)="startRoom()"
                    >
                      {{ i18n.t('royale.start') }}
                    </button>
                    @if (!room.canStart) {
                      <p class="mt-2 text-[10px] text-slate-500">{{ i18n.t('royale.needPlayers') }}</p>
                    }
                  } @else {
                    <p class="mt-2 text-[10px] text-slate-500">{{ i18n.t('royale.waitingHost') }}</p>
                  }
                } @else {
                  <p class="text-xs font-semibold text-slate-300">{{ i18n.t('lobby.shareCode') }}</p>
                  <p class="mt-1 text-[10px] text-slate-500">{{ i18n.t('lobby.autoStart') }}</p>
                }
              </div>
            } @else {
              <p class="mt-4 text-center text-xs text-slate-400">{{ i18n.t('lobby.enteringGame') }}</p>
            }

            <button
              type="button"
              class="mt-4 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
              (click)="leave()"
            >
              {{ i18n.t('lobby.leaveRoom') }}
            </button>
          </div>
        } @else {
          <div
            [class]="
              modal()
                ? 'w-full rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left'
                : 'glass w-full max-w-md rounded-3xl p-5 text-left sm:p-6'
            "
          >
            <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-violet-300">
              {{ isRoyale() ? i18n.t('royale.tag') : i18n.t('lobby.remoteDuel') }}
            </p>
            <h2 class="mt-1 text-3xl font-black text-white">
              {{ isRoyale() ? i18n.t('royale.title') : i18n.t('lobby.playOnline') }}
            </h2>
            <p class="mt-2 text-xs leading-relaxed text-slate-400">
              {{ isRoyale() ? i18n.t('royale.intro') : i18n.t('lobby.intro') }}
            </p>
            @if (isRoyale()) {
              <p class="mt-2 text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                {{ i18n.t('royale.subtitle') }}
              </p>
            }

            @if (auth.user(); as user) {
              <div class="mt-5">
                <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {{ i18n.t('lobby.yourName') }}
                </span>
                <div class="mt-1 flex items-center justify-between gap-2 rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-3 py-2.5">
                  <span class="truncate text-sm font-bold text-emerald-100">{{ user.username }}</span>
                  <span class="shrink-0 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-emerald-300">
                    {{ i18n.t('account.loggedIn') }}
                  </span>
                </div>
              </div>
            } @else {
              <label class="mt-5 block">
                <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('lobby.yourName') }}</span>
                <input
                  type="text"
                  maxlength="16"
                  [value]="name()"
                  (input)="updateName($event)"
                  class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
                  [attr.placeholder]="i18n.t('home.playerPlaceholder')"
                />
              </label>
            }

            <button
              type="button"
              class="mt-4 w-full rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-violet-500/20 transition hover:from-violet-200 hover:to-fuchsia-200 disabled:cursor-not-allowed disabled:opacity-40"
              [disabled]="busy() || createBlocked()"
              (click)="create()"
            >
              {{ busy() ? i18n.t('lobby.creating') : i18n.t('lobby.createRoom') }}
            </button>
            @if (serverStatus(); as status) {
              <p class="mt-2 text-center text-[10px] font-semibold text-slate-500">
                {{ i18n.t('online.statusRoomsCounter', { active: status.activeRooms, max: status.maxRooms }) }}
              </p>
            }

            <div class="my-5 flex items-center gap-3">
              <span class="h-px flex-1 bg-white/10"></span>
              <span class="text-[9px] font-bold uppercase tracking-widest text-slate-500">{{ i18n.t('lobby.orJoin') }}</span>
              <span class="h-px flex-1 bg-white/10"></span>
            </div>

            <div class="flex gap-2">
              <input
                type="text"
                maxlength="8"
                [value]="code()"
                [disabled]="maintenance()"
                (input)="updateCode($event)"
                class="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 font-mono text-sm font-bold uppercase tracking-[0.16em] text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 focus:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                placeholder="ELM-49K"
                (keydown.enter)="join()"
              />
              <button
                type="button"
                class="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                [disabled]="busy() || maintenance() || code().trim().length < 3"
                (click)="join()"
              >
                {{ i18n.t('lobby.join') }}
              </button>
            </div>

            <p class="mt-3 text-center text-[10px] text-slate-500">
              {{ i18n.t('lobby.serverHelp') }}
            </p>
          </div>
        }
      </section>

      @if (!modal()) {
        <footer class="pb-2 text-center text-[10px] text-slate-600">
          {{ i18n.t('lobby.footer', { connection: connectionLabel() }) }}
        </footer>
      }
    </main>

    @if (game.error(); as message) {
      <div class="toast-in fixed left-1/2 top-3 z-[230] w-[92%] max-w-sm -translate-x-1/2 rounded-xl border border-rose-300/30 bg-rose-950/95 px-4 py-2.5 text-center text-xs font-semibold text-rose-100 shadow-2xl">
        {{ message }}
      </div>
    }

    <app-rules-modal [open]="rulesOpen()" (close)="rulesOpen.set(false)" />
    @if (!modal()) {
      <app-maniac-credit />
    }
  `,
})
export class OnlineLobbyComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly game = inject(OnlineGameService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly audio = inject(AudioService);

  readonly modal = input(false);
  readonly mode = input<'duel' | 'royale' | null>(null);
  readonly closed = output<void>();

  protected readonly name = signal(this.i18n.t('common.player'));
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly restoring = signal(false);
  protected readonly copied = signal(false);
  protected readonly rulesOpen = signal(false);
  protected readonly isRoyale = computed(() =>
    this.mode() ? this.mode() === 'royale' : this.router.url.startsWith('/royale'),
  );
  protected readonly serverStatus = this.game.serverStatus;
  protected readonly maintenance = computed(() => this.game.serverStatus()?.maintenance === true);
  protected readonly roomsFull = computed(() => {
    const status = this.game.serverStatus();
    return Boolean(status && !status.maintenance && status.activeRooms >= status.maxRooms);
  });
  protected readonly createBlocked = computed(() => this.maintenance() || this.roomsFull());

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    if (this.modal() && !this.rulesOpen()) this.requestClose();
  }

  protected readonly slots = computed(() => {
    const room = this.game.room();
    if (!room) return [];
    return Array.from({ length: room.maxPlayers }, (_, index) => ({
      id: `P${index + 1}`,
      player: room.players[index] ?? null,
    }));
  });

  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const savedName =
      typeof localStorage !== 'undefined' ? localStorage.getItem('elemental.online.name') : null;
    if (savedName) this.name.set(savedName);

    this.game.connect();
    void this.game.refreshServerStatus();
    this.restoring.set(true);
    void this.game.restoreSession().finally(() => this.restoring.set(false));

    effect(() => {
      const room = this.game.room();
      const view = this.game.view();
      if (room && view && (room.status === 'IN_PROGRESS' || room.status === 'FINISHED')) {
        void this.router.navigate([room.mode === 'royale' ? '/royale/game' : '/online/game']);
      }
    });
  }

  protected updateName(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.name.set(value);
    if (typeof localStorage !== 'undefined') localStorage.setItem('elemental.online.name', value);
  }

  protected updateCode(event: Event): void {
    this.code.set((event.target as HTMLInputElement).value.toUpperCase());
  }

  protected openRules(): void {
    this.audio.playSfx('ui-open');
    this.rulesOpen.set(true);
  }

  protected async create(): Promise<void> {
    if (this.createBlocked()) {
      void this.game.refreshServerStatus();
      return;
    }
    this.busy.set(true);
    await this.game.createRoom(this.playerName(), {
      mode: this.isRoyale() ? 'royale' : 'duel',
      maxPlayers: this.isRoyale() ? 3 : 2,
    });
    this.busy.set(false);
    this.audio.playSfx(this.game.error() ? 'ui-error' : 'lobby-create');
  }

  protected async startRoom(): Promise<void> {
    if (this.maintenance()) {
      void this.game.refreshServerStatus();
      return;
    }
    this.busy.set(true);
    await this.game.startRoom();
    this.busy.set(false);
    this.audio.playSfx(this.game.error() ? 'ui-error' : 'lobby-start');
  }

  protected async join(): Promise<void> {
    const code = this.code().trim();
    if (code.length < 3 || this.maintenance()) return;
    this.busy.set(true);
    await this.game.joinRoom(code, this.playerName());
    this.busy.set(false);
    this.audio.playSfx(this.game.error() ? 'ui-error' : 'lobby-create');
  }

  private playerName(): string {
    return this.auth.user()?.username ?? (this.name().trim() || this.i18n.t('common.player'));
  }

  protected copyCode(code: string): void {
    const clipboard = navigator.clipboard;
    if (clipboard) void clipboard.writeText(code).catch(() => undefined);
    this.copied.set(true);
    this.audio.playSfx('ui-copy');
    if (this.copyTimer) clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => this.copied.set(false), 1600);
  }

  protected leave(): void {
    this.audio.playSfx('lobby-leave');
    this.game.leave();
  }

  protected requestClose(): void {
    this.audio.playSfx('ui-close');
    this.closed.emit();
  }

  protected goHome(): void {
    this.audio.playSfx('lobby-leave');
    this.game.leave();
    void this.router.navigate(['/']);
  }

  protected connectionLabel(): string {
    switch (this.game.connection()) {
      case 'online':
        return this.i18n.t('common.connected');
      case 'connecting':
        return this.i18n.t('common.connecting');
      case 'reconnecting':
        return this.i18n.t('common.reconnecting');
      default:
        return this.i18n.t('common.disconnected');
    }
  }
}
