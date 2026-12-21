import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import type { TranslationKey } from '../../core/i18n/locales';
import {
  AdminService,
  type AdminResult,
  type AdminRoom,
  type AdminUser,
} from '../../core/admin.service';
import { PlayerAvatarComponent } from '../../shared/components/player-avatar.component';

type AdminDialog =
  | { kind: 'create' }
  | { kind: 'password'; user: AdminUser }
  | { kind: 'disable'; user: AdminUser }
  | { kind: 'enable'; user: AdminUser }
  | { kind: 'delete'; user: AdminUser };

const PHASE_KEYS: Record<string, TranslationKey> = {
  PREPARE: 'phase.prepare',
  REVEAL: 'phase.reveal',
  INITIATIVE_TIE: 'phase.tie',
  PLAY: 'phase.play',
  GAME_OVER: 'phase.gameOver',
};

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [RouterLink, PlayerAvatarComponent],
  template: `
    <main class="admin-page min-h-[100dvh] bg-[#050914] text-slate-100">
      <div class="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div class="absolute -left-32 top-[-10rem] h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl"></div>
        <div class="absolute -right-24 top-1/3 h-96 w-96 rounded-full bg-violet-600/10 blur-3xl"></div>
      </div>

      @switch (admin.session()) {
        @case ('loading') {
          <section class="relative z-10 flex min-h-[100dvh] items-center justify-center p-6">
            <div class="glass rounded-3xl px-6 py-8 text-center">
              <div class="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-cyan-300/30 border-t-cyan-300"></div>
              <p class="mt-4 text-sm font-bold text-white">{{ i18n.t('admin.loading') }}</p>
            </div>
          </section>
        }

        @case ('disabled') {
          <section class="relative z-10 flex min-h-[100dvh] items-center justify-center p-4">
            <div class="glass w-full max-w-md rounded-3xl p-7 text-center">
              <p class="text-[10px] font-bold uppercase tracking-[0.3em] text-amber-300">{{ i18n.t('admin.loginEyebrow') }}</p>
              <h1 class="mt-2 text-2xl font-black text-white">{{ i18n.t('admin.disabledTitle') }}</h1>
              <p class="mt-3 text-sm leading-relaxed text-slate-400">{{ i18n.t('admin.disabledText') }}</p>
              <a routerLink="/" class="mt-6 inline-flex rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10">
                {{ i18n.t('admin.backToGame') }}
              </a>
            </div>
          </section>
        }

        @case ('unauthenticated') {
          <section class="relative z-10 flex min-h-[100dvh] items-center justify-center p-4">
            <form class="glass w-full max-w-md rounded-3xl p-6 sm:p-8" (submit)="login($event)">
              <p class="text-[10px] font-bold uppercase tracking-[0.3em] text-cyan-300">{{ i18n.t('admin.loginEyebrow') }}</p>
              <h1 class="mt-2 text-3xl font-black text-white">{{ i18n.t('admin.loginTitle') }}</h1>
              <p class="mt-2 text-sm leading-relaxed text-slate-400">{{ i18n.t('admin.loginText') }}</p>

              <label class="mt-6 block">
                <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('admin.username') }}</span>
                <input
                  type="text"
                  autocomplete="username"
                  [value]="loginUsername()"
                  (input)="setLoginUsername($event)"
                  class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition focus:border-cyan-300/60 focus:bg-white/10"
                />
              </label>

              <label class="mt-4 block">
                <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('admin.password') }}</span>
                <input
                  type="password"
                  autocomplete="current-password"
                  [value]="loginPassword()"
                  (input)="setLoginPassword($event)"
                  class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition focus:border-cyan-300/60 focus:bg-white/10"
                />
              </label>

              @if (loginError(); as error) {
                <p class="mt-4 rounded-xl border border-rose-300/30 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-200">{{ error }}</p>
              }

              <button
                type="submit"
                [disabled]="loginBusy()"
                class="mt-6 w-full rounded-2xl bg-gradient-to-r from-cyan-300 to-violet-300 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/10 transition hover:from-cyan-200 hover:to-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {{ loginBusy() ? i18n.t('admin.loggingIn') : i18n.t('admin.enter') }}
              </button>

              <a routerLink="/" class="mt-4 block text-center text-xs font-bold text-slate-400 transition hover:text-white">
                {{ i18n.t('admin.backToGame') }}
              </a>
            </form>
          </section>
        }

        @case ('authenticated') {
          <div class="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
            <header class="glass flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div class="min-w-0">
                <p class="text-[10px] font-bold uppercase tracking-[0.3em] text-cyan-300">{{ i18n.t('admin.loginEyebrow') }}</p>
                <h1 class="mt-1 text-2xl font-black leading-tight text-white sm:text-3xl">{{ i18n.t('admin.title') }}</h1>
                <p class="mt-1 text-xs text-slate-400">{{ i18n.t('admin.subtitle') }}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                  {{ admin.username() }}
                </span>
                <button
                  type="button"
                  class="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
                  [disabled]="admin.loading()"
                  (click)="manualRefresh()"
                >
                  {{ admin.loading() ? i18n.t('admin.refreshing') : i18n.t('admin.refresh') }}
                </button>
                <button
                  type="button"
                  class="rounded-xl border border-rose-300/25 bg-rose-400/10 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-400/20"
                  (click)="logout()"
                >
                  {{ i18n.t('admin.logout') }}
                </button>
                <a routerLink="/" class="rounded-xl bg-white px-3 py-2 text-xs font-black text-slate-950 transition hover:bg-slate-200">
                  {{ i18n.t('admin.backToGame') }}
                </a>
              </div>
            </header>

            @if (admin.status(); as status) {
              <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <article class="glass rounded-2xl p-4">
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">{{ i18n.t('admin.metricRooms') }}</p>
                  <p class="mt-2 text-3xl font-black text-white">{{ status.rooms.active }}<span class="text-base text-slate-500">/{{ status.settings.maxRooms }}</span></p>
                  <p class="mt-1 text-[10px] text-slate-500">{{ i18n.t('admin.roomsCount', { active: status.rooms.active, max: status.settings.maxRooms }) }}</p>
                </article>
                <article class="glass rounded-2xl p-4">
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">{{ i18n.t('admin.metricUsers') }}</p>
                  <p class="mt-2 text-3xl font-black text-white">{{ status.users.total }}</p>
                  <p class="mt-1 text-[10px] text-slate-500">{{ i18n.t('admin.metricUsersDetail', { active: status.users.active, disabled: status.users.disabled }) }}</p>
                </article>
                <article class="glass rounded-2xl p-4">
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">{{ i18n.t('admin.metricOnline') }}</p>
                  <p class="mt-2 text-3xl font-black text-emerald-300">{{ connectedPlayers() }}</p>
                  <p class="mt-1 text-[10px] text-slate-500">{{ i18n.t('admin.autoRefresh') }}</p>
                </article>
                <article class="glass rounded-2xl p-4">
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">{{ i18n.t('admin.metricUptime') }}</p>
                  <p class="mt-2 text-2xl font-black text-white">{{ formatUptime(status.server.uptime) }}</p>
                  <p class="mt-1 text-[10px] text-slate-500">{{ i18n.t('admin.version', { version: status.server.version }) }}</p>
                </article>
              </section>

              <section class="glass rounded-3xl p-4 sm:p-5">
                <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 class="text-lg font-black text-white">{{ i18n.t('admin.settingsTitle') }}</h2>
                    <p class="text-xs text-slate-400">{{ i18n.t('admin.autoRefresh') }}</p>
                  </div>
                  @if (settingsMessage(); as message) {
                    <p class="text-xs font-bold" [class.text-emerald-300]="message === 'saved'" [class.text-rose-300]="message === 'error'">
                      {{ message === 'saved' ? i18n.t('admin.settingsSaved') : i18n.t('admin.settingsError') }}
                    </p>
                  }
                </div>

                <div class="mt-4 grid gap-4 lg:grid-cols-2">
                  <div class="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <label class="block">
                      <span class="text-xs font-bold text-white">{{ i18n.t('admin.maxRooms') }}</span>
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        [value]="settingsMaxRooms()"
                        (input)="setSettingsMaxRooms($event)"
                        class="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm font-bold text-white outline-none transition focus:border-cyan-300/60"
                      />
                    </label>
                    <p class="mt-2 text-[11px] leading-relaxed text-slate-500">{{ i18n.t('admin.maxRoomsHelp') }}</p>
                  </div>

                  <div class="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div class="flex items-center justify-between gap-3">
                      <div>
                        <p class="text-xs font-bold text-white">{{ i18n.t('admin.maintenance') }}</p>
                        <p class="mt-1 text-[11px] font-bold uppercase tracking-wider" [class.text-amber-300]="maintenanceDraft()" [class.text-slate-500]="!maintenanceDraft()">
                          {{ maintenanceDraft() ? i18n.t('admin.maintenanceOn') : i18n.t('admin.maintenanceOff') }}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="maintenanceDraft()"
                        class="relative h-7 w-12 shrink-0 rounded-full border transition"
                        [class.border-amber-300/60]="maintenanceDraft()"
                        [class.bg-amber-400/70]="maintenanceDraft()"
                        [class.border-white/15]="!maintenanceDraft()"
                        [class.bg-slate-800]="!maintenanceDraft()"
                        (click)="toggleMaintenance()"
                      >
                        <span
                          class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all"
                          [class.left-6]="maintenanceDraft()"
                          [class.left-0.5]="!maintenanceDraft()"
                        ></span>
                      </button>
                    </div>
                    <p class="mt-2 text-[11px] leading-relaxed text-slate-500">{{ i18n.t('admin.maintenanceHelp') }}</p>
                  </div>
                </div>

                <div class="mt-4 flex justify-end">
                  <button
                    type="button"
                    [disabled]="savingSettings()"
                    class="rounded-xl bg-gradient-to-r from-cyan-300 to-violet-300 px-5 py-2.5 text-xs font-black text-slate-950 transition hover:from-cyan-200 hover:to-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
                    (click)="saveSettings()"
                  >
                    {{ savingSettings() ? i18n.t('admin.saving') : i18n.t('admin.saveSettings') }}
                  </button>
                </div>
              </section>

              <section class="glass rounded-3xl p-4 sm:p-5">
                <div class="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 class="text-lg font-black text-white">{{ i18n.t('admin.roomsTitle') }}</h2>
                    <p class="text-xs text-slate-400">{{ i18n.t('admin.roomsCount', { active: status.rooms.active, max: status.settings.maxRooms }) }}</p>
                  </div>
                  <span class="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-bold text-slate-400">
                    {{ i18n.t('admin.autoRefresh') }}
                  </span>
                </div>

                @if (activeRooms().length === 0) {
                  <p class="mt-4 rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
                    {{ i18n.t('admin.roomsEmpty') }}
                  </p>
                } @else {
                  <div class="mt-4 overflow-x-auto">
                    <table class="w-full min-w-[720px] border-separate border-spacing-y-2 text-left text-xs">
                      <thead class="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">
                        <tr>
                          <th class="px-3 py-1">{{ i18n.t('admin.roomCode') }}</th>
                          <th class="px-3 py-1">{{ i18n.t('admin.roomMode') }}</th>
                          <th class="px-3 py-1">{{ i18n.t('admin.roomStatus') }}</th>
                          <th class="px-3 py-1">{{ i18n.t('admin.roomPlayers') }}</th>
                          <th class="px-3 py-1">{{ i18n.t('admin.roomGame') }}</th>
                          <th class="px-3 py-1">{{ i18n.t('admin.roomActivity') }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (room of activeRooms(); track room.code) {
                          <tr class="bg-white/[0.035] align-top">
                            <td class="rounded-l-xl px-3 py-3 font-mono text-sm font-black tracking-wider text-white">{{ room.code }}</td>
                            <td class="px-3 py-3 text-slate-300">
                              {{ room.mode === 'royale' ? i18n.t('admin.roomModeRoyale') : i18n.t('admin.roomModeDuel') }}
                            </td>
                            <td class="px-3 py-3">
                              <span
                                class="inline-flex rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-wider"
                                [class.bg-emerald-400/15]="room.status === 'IN_PROGRESS'"
                                [class.text-emerald-300]="room.status === 'IN_PROGRESS'"
                                [class.bg-amber-400/15]="room.status === 'WAITING'"
                                [class.text-amber-300]="room.status === 'WAITING'"
                                [class.bg-slate-500/20]="room.status === 'FINISHED'"
                                [class.text-slate-400]="room.status === 'FINISHED'"
                              >
                                {{
                                  room.status === 'IN_PROGRESS'
                                    ? i18n.t('admin.roomStatusInProgress')
                                    : room.status === 'WAITING'
                                      ? i18n.t('admin.roomStatusWaiting')
                                      : i18n.t('admin.roomStatusFinished')
                                }}
                              </span>
                            </td>
                            <td class="px-3 py-3">
                              <div class="flex flex-col gap-1">
                                @for (player of room.players; track player.id) {
                                  <span class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                                    <span class="h-1.5 w-1.5 shrink-0 rounded-full" [class.bg-emerald-400]="player.connected" [class.bg-slate-600]="!player.connected"></span>
                                    <span class="truncate">{{ player.name }}</span>
                                    @if (player.id === 'P1') {
                                      <span class="rounded bg-white/10 px-1 text-[8px] font-bold uppercase text-slate-400">{{ i18n.t('admin.roomHost') }}</span>
                                    }
                                  </span>
                                }
                              </div>
                            </td>
                            <td class="px-3 py-3 text-[11px] text-slate-300">
                              @if (room.game; as game) {
                                <span class="block font-semibold">{{ i18n.t('admin.roomGameLine', { turn: game.turnNumber, phase: phaseLabel(game.phase) }) }}</span>
                                @if (room.status === 'FINISHED' && game.winner) {
                                  <span class="mt-0.5 block text-[10px] text-amber-300">{{ winnerLabel(room) }}</span>
                                }
                              } @else {
                                <span class="text-slate-500">{{ i18n.t('admin.roomNoGame') }}</span>
                              }
                            </td>
                            <td class="rounded-r-xl px-3 py-3 text-[11px] text-slate-400">{{ formatDate(room.lastActivity) }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </section>

              <section class="glass rounded-3xl p-4 sm:p-5">
                <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 class="text-lg font-black text-white">{{ i18n.t('admin.usersTitle') }}</h2>
                    <p class="text-xs text-slate-400">{{ i18n.t('admin.metricUsersDetail', { active: status.users.active, disabled: status.users.disabled }) }}</p>
                  </div>
                  <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="search"
                      [value]="userSearch()"
                      (input)="setUserSearch($event)"
                      [attr.placeholder]="i18n.t('admin.searchUsers')"
                      class="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 sm:w-56"
                    />
                    <button
                      type="button"
                      class="rounded-xl bg-gradient-to-r from-cyan-300 to-violet-300 px-4 py-2 text-xs font-black text-slate-950 transition hover:from-cyan-200 hover:to-violet-200"
                      (click)="openDialog({ kind: 'create' })"
                    >
                      + {{ i18n.t('admin.newUser') }}
                    </button>
                  </div>
                </div>

                @if (filteredUsers().length === 0) {
                  <p class="mt-4 rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
                    {{ i18n.t('admin.usersEmpty') }}
                  </p>
                } @else {
                  <div class="mt-4 flex flex-col gap-2">
                    @for (user of filteredUsers(); track user.id) {
                      <article class="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3 lg:flex-row lg:items-center lg:justify-between">
                        <div class="flex min-w-0 items-center gap-3">
                          <div class="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-slate-950/50">
                            <app-player-avatar [avatar]="user.avatar" [size]="42" />
                          </div>
                          <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                              <h3 class="truncate text-sm font-black text-white">{{ user.username }}</h3>
                              <span
                                class="rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-wider"
                                [class.bg-emerald-400/15]="!user.disabled"
                                [class.text-emerald-300]="!user.disabled"
                                [class.bg-rose-400/15]="user.disabled"
                                [class.text-rose-300]="user.disabled"
                              >
                                {{ user.disabled ? i18n.t('admin.userDisabled') : i18n.t('admin.userActive') }}
                              </span>
                              <span class="text-[10px] text-slate-500">{{ i18n.t('admin.userSessions', { count: user.activeSessions }) }}</span>
                            </div>
                            <p class="mt-1 text-[10px] text-slate-500">
                              {{ i18n.t('admin.userCreated') }}: {{ formatDate(user.createdAt) }} ·
                              {{ i18n.t('admin.userLastLogin') }}: {{ user.lastLoginAt ? formatDate(user.lastLoginAt) : i18n.t('admin.userNever') }}
                            </p>
                            <div class="mt-2 flex items-center gap-2">
                              <div class="h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
                                <div class="h-full rounded-full bg-cyan-300" [style.width.%]="progressPercent(user)"></div>
                              </div>
                              <span class="text-[10px] font-semibold text-slate-400">
                                {{ i18n.t('admin.userProgressLine', { completed: user.progress.completed.length, current: elementLabel(user.progress.current) }) }}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2 lg:justify-end">
                          <button
                            type="button"
                            class="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-bold text-slate-200 transition hover:bg-white/10"
                            (click)="openDialog({ kind: 'password', user })"
                          >
                            {{ i18n.t('admin.changePassword') }}
                          </button>
                          <button
                            type="button"
                            class="rounded-xl border px-3 py-2 text-[11px] font-bold transition"
                            [class.border-amber-300/30]="!user.disabled"
                            [class.bg-amber-400/10]="!user.disabled"
                            [class.text-amber-200]="!user.disabled"
                            [class.border-emerald-300/30]="user.disabled"
                            [class.bg-emerald-400/10]="user.disabled"
                            [class.text-emerald-200]="user.disabled"
                            (click)="openDialog({ kind: user.disabled ? 'enable' : 'disable', user })"
                          >
                            {{ user.disabled ? i18n.t('admin.enable') : i18n.t('admin.disable') }}
                          </button>
                          <button
                            type="button"
                            class="rounded-xl border border-rose-300/30 bg-rose-400/10 px-3 py-2 text-[11px] font-bold text-rose-200 transition hover:bg-rose-400/20"
                            (click)="openDialog({ kind: 'delete', user })"
                          >
                            {{ i18n.t('admin.delete') }}
                          </button>
                        </div>
                      </article>
                    }
                  </div>
                }
              </section>
            } @else {
              <section class="glass rounded-3xl p-8 text-center">
                <p class="text-sm font-bold text-slate-300">{{ i18n.t('admin.loadError') }}</p>
                <button type="button" class="mt-4 rounded-xl bg-white px-4 py-2 text-xs font-black text-slate-950" (click)="manualRefresh()">
                  {{ i18n.t('admin.refresh') }}
                </button>
              </section>
            }
          </div>
        }
      }

      @if (dialog(); as current) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" (click)="closeDialog()">
          <div class="glass w-full max-w-md rounded-3xl p-6" (click)="$event.stopPropagation()">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">{{ i18n.t('admin.title') }}</p>
                <h2 class="mt-1 text-xl font-black text-white">{{ dialogTitle() }}</h2>
              </div>
              <button type="button" class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300" (click)="closeDialog()">✕</button>
            </div>

            @switch (current.kind) {
              @case ('create') {
                <p class="mt-3 text-xs leading-relaxed text-slate-400">{{ i18n.t('admin.createText') }}</p>
                <label class="mt-4 block">
                  <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('admin.username') }}</span>
                  <input
                    type="text"
                    maxlength="16"
                    [value]="formUsername()"
                    (input)="setFormUsername($event)"
                    class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition focus:border-cyan-300/60"
                  />
                </label>
                <label class="mt-3 block">
                  <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('admin.password') }}</span>
                  <input
                    type="password"
                    [value]="formPassword()"
                    (input)="setFormPassword($event)"
                    class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition focus:border-cyan-300/60"
                  />
                </label>
              }
              @case ('password') {
                <p class="mt-3 text-xs leading-relaxed text-slate-400">{{ i18n.t('admin.passwordText') }}</p>
                <label class="mt-4 block">
                  <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('admin.newPassword') }}</span>
                  <input
                    type="password"
                    [value]="formPassword()"
                    (input)="setFormPassword($event)"
                    class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition focus:border-cyan-300/60"
                  />
                </label>
                <label class="mt-3 block">
                  <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('admin.repeatPassword') }}</span>
                  <input
                    type="password"
                    [value]="formRepeat()"
                    (input)="setFormRepeat($event)"
                    class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition focus:border-cyan-300/60"
                  />
                </label>
              }
              @case ('disable') {
                <p class="mt-3 text-sm leading-relaxed text-slate-300">{{ i18n.t('admin.disableText', { name: current.user.username }) }}</p>
              }
              @case ('enable') {
                <p class="mt-3 text-sm leading-relaxed text-slate-300">{{ i18n.t('admin.enableText', { name: current.user.username }) }}</p>
              }
              @case ('delete') {
                <p class="mt-3 text-sm leading-relaxed text-rose-200">{{ i18n.t('admin.deleteText', { name: current.user.username }) }}</p>
              }
            }

            @if (dialogError(); as error) {
              <p class="mt-4 rounded-xl border border-rose-300/30 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-200">{{ error }}</p>
            }

            <div class="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                class="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
                [disabled]="dialogBusy()"
                (click)="closeDialog()"
              >
                {{ i18n.t('admin.cancel') }}
              </button>
              <button
                type="button"
                class="rounded-xl px-4 py-2.5 text-xs font-black text-slate-950 transition disabled:cursor-not-allowed disabled:opacity-50"
                [class.bg-rose-400]="current.kind === 'delete'"
                [class.bg-gradient-to-r]="current.kind !== 'delete'"
                [class.from-cyan-300]="current.kind !== 'delete'"
                [class.to-violet-300]="current.kind !== 'delete'"
                [disabled]="dialogBusy()"
                (click)="submitDialog()"
              >
                @switch (current.kind) {
                  @case ('create') {
                    {{ dialogBusy() ? i18n.t('admin.creating') : i18n.t('admin.createSubmit') }}
                  }
                  @case ('password') {
                    {{ dialogBusy() ? i18n.t('admin.saving') : i18n.t('admin.passwordSubmit') }}
                  }
                  @case ('disable') {
                    {{ dialogBusy() ? i18n.t('admin.saving') : i18n.t('admin.confirmDisable') }}
                  }
                  @case ('enable') {
                    {{ dialogBusy() ? i18n.t('admin.saving') : i18n.t('admin.confirmEnable') }}
                  }
                  @case ('delete') {
                    {{ dialogBusy() ? i18n.t('admin.saving') : i18n.t('admin.confirmDelete') }}
                  }
                }
              </button>
            </div>
          </div>
        </div>
      }

      @if (toast(); as message) {
        <div class="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-2xl border border-emerald-300/30 bg-slate-950/95 px-4 py-3 text-xs font-bold text-emerald-200 shadow-2xl" role="status">
          {{ message }}
        </div>
      }
    </main>
  `,
})
export class AdminComponent implements OnInit, OnDestroy {
  protected readonly admin = inject(AdminService);
  protected readonly i18n = inject(I18nService);

  protected readonly loginUsername = signal('');
  protected readonly loginPassword = signal('');
  protected readonly loginError = signal<string | null>(null);
  protected readonly loginBusy = signal(false);

  protected readonly settingsMaxRooms = signal(20);
  protected readonly maintenanceDraft = signal(false);
  protected readonly savingSettings = signal(false);
  protected readonly settingsMessage = signal<'saved' | 'error' | null>(null);

  protected readonly userSearch = signal('');
  protected readonly dialog = signal<AdminDialog | null>(null);
  protected readonly formUsername = signal('');
  protected readonly formPassword = signal('');
  protected readonly formRepeat = signal('');
  protected readonly dialogError = signal<string | null>(null);
  protected readonly dialogBusy = signal(false);
  protected readonly toast = signal<string | null>(null);

  protected readonly activeRooms = computed<AdminRoom[]>(() =>
    (this.admin.status()?.rooms.list ?? []).filter((room) => room.status !== 'FINISHED'),
  );

  protected readonly connectedPlayers = computed(() =>
    this.activeRooms().reduce(
      (total, room) => total + room.players.filter((player) => player.connected).length,
      0,
    ),
  );

  protected readonly filteredUsers = computed(() => {
    const query = this.userSearch().trim().toLowerCase();
    const users = this.admin.users();
    return query ? users.filter((user) => user.username.toLowerCase().includes(query)) : users;
  });

  protected readonly dialogTitle = computed(() => {
    const dialog = this.dialog();
    if (!dialog) return '';
    switch (dialog.kind) {
      case 'create':
        return this.i18n.t('admin.createTitle');
      case 'password':
        return this.i18n.t('admin.passwordTitle', { name: dialog.user.username });
      case 'disable':
        return this.i18n.t('admin.disableTitle');
      case 'enable':
        return this.i18n.t('admin.enableTitle');
      case 'delete':
        return this.i18n.t('admin.deleteTitle');
    }
  });

  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private settingsTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.initialize();
    this.pollTimer = setInterval(() => {
      if (this.admin.session() === 'authenticated' && !this.dialog()) {
        void this.admin.refreshStatus();
      }
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.settingsTimer) clearTimeout(this.settingsTimer);
  }

  private async initialize(): Promise<void> {
    await this.admin.checkSession();
    if (this.admin.session() === 'authenticated') {
      await this.admin.refreshAll();
      this.syncSettings();
    }
  }

  private syncSettings(): void {
    const status = this.admin.status();
    if (!status) return;
    this.settingsMaxRooms.set(status.settings.maxRooms);
    this.maintenanceDraft.set(status.settings.maintenance);
  }

  protected setLoginUsername(event: Event): void {
    this.loginUsername.set((event.target as HTMLInputElement).value);
  }

  protected setLoginPassword(event: Event): void {
    this.loginPassword.set((event.target as HTMLInputElement).value);
  }

  protected async login(event: Event): Promise<void> {
    event.preventDefault();
    if (this.loginBusy()) return;
    this.loginError.set(null);
    this.loginBusy.set(true);
    const result = await this.admin.login(this.loginUsername().trim(), this.loginPassword());
    this.loginBusy.set(false);
    if (!result.ok) {
      this.loginError.set(
        result.status === 401
          ? this.i18n.t('admin.invalidCredentials')
          : result.status === 503
            ? this.i18n.t('admin.disabledTitle')
            : this.i18n.t('admin.connectionError'),
      );
      return;
    }
    this.loginPassword.set('');
    await this.admin.refreshAll();
    this.syncSettings();
  }

  protected async logout(): Promise<void> {
    await this.admin.logout();
    this.loginPassword.set('');
    this.dialog.set(null);
  }

  protected async manualRefresh(): Promise<void> {
    await this.admin.refreshAll();
    this.syncSettings();
  }

  protected setSettingsMaxRooms(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.settingsMaxRooms.set(Number.isFinite(value) ? value : 0);
  }

  protected toggleMaintenance(): void {
    this.maintenanceDraft.update((value) => !value);
  }

  protected async saveSettings(): Promise<void> {
    if (this.savingSettings()) return;
    const maxRooms = Math.floor(this.settingsMaxRooms());
    if (!Number.isFinite(maxRooms) || maxRooms < 1 || maxRooms > 1000) {
      this.settingsMessage.set('error');
      return;
    }
    this.savingSettings.set(true);
    this.settingsMessage.set(null);
    const result = await this.admin.updateSettings({
      maxRooms,
      maintenance: this.maintenanceDraft(),
    });
    this.savingSettings.set(false);
    this.settingsMessage.set(result.ok ? 'saved' : 'error');
    if (result.ok) {
      this.syncSettings();
      if (this.settingsTimer) clearTimeout(this.settingsTimer);
      this.settingsTimer = setTimeout(() => this.settingsMessage.set(null), 3200);
    }
  }

  protected setUserSearch(event: Event): void {
    this.userSearch.set((event.target as HTMLInputElement).value);
  }

  protected openDialog(dialog: AdminDialog): void {
    this.formUsername.set('');
    this.formPassword.set('');
    this.formRepeat.set('');
    this.dialogError.set(null);
    this.dialog.set(dialog);
  }

  protected closeDialog(): void {
    if (this.dialogBusy()) return;
    this.dialog.set(null);
    this.dialogError.set(null);
  }

  protected setFormUsername(event: Event): void {
    this.formUsername.set((event.target as HTMLInputElement).value);
  }

  protected setFormPassword(event: Event): void {
    this.formPassword.set((event.target as HTMLInputElement).value);
  }

  protected setFormRepeat(event: Event): void {
    this.formRepeat.set((event.target as HTMLInputElement).value);
  }

  protected async submitDialog(): Promise<void> {
    const dialog = this.dialog();
    if (!dialog || this.dialogBusy()) return;
    this.dialogError.set(null);

    if (dialog.kind === 'create') {
      const username = this.formUsername().trim();
      if (username.length < 3) {
        this.dialogError.set(this.i18n.t('admin.actionError'));
        return;
      }
      if (this.formPassword().length < 6) {
        this.dialogError.set(this.i18n.t('admin.passwordTooShort'));
        return;
      }
    }
    if (dialog.kind === 'password') {
      if (this.formPassword().length < 6) {
        this.dialogError.set(this.i18n.t('admin.passwordTooShort'));
        return;
      }
      if (this.formPassword() !== this.formRepeat()) {
        this.dialogError.set(this.i18n.t('admin.passwordMismatch'));
        return;
      }
    }

    this.dialogBusy.set(true);
    let result: AdminResult | undefined;
    switch (dialog.kind) {
      case 'create':
        result = await this.admin.createUser(this.formUsername().trim(), this.formPassword());
        if (result.ok) {
          this.dialog.set(null);
          this.showToast(this.i18n.t('admin.createSuccess', { name: this.formUsername().trim() }));
        }
        break;
      case 'password':
        result = await this.admin.updateUser(dialog.user.id, { password: this.formPassword() });
        if (result.ok) {
          this.dialog.set(null);
          this.showToast(this.i18n.t('admin.passwordSuccess'));
        }
        break;
      case 'disable':
        result = await this.admin.updateUser(dialog.user.id, { disabled: true });
        if (result.ok) {
          this.dialog.set(null);
          this.showToast(this.i18n.t('admin.userUpdated'));
        }
        break;
      case 'enable':
        result = await this.admin.updateUser(dialog.user.id, { disabled: false });
        if (result.ok) {
          this.dialog.set(null);
          this.showToast(this.i18n.t('admin.userUpdated'));
        }
        break;
      case 'delete':
        result = await this.admin.deleteUser(dialog.user.id);
        if (result.ok) {
          this.dialog.set(null);
          this.showToast(this.i18n.t('admin.userDeleted'));
        }
        break;
    }
    this.dialogBusy.set(false);
    if (result && !result.ok) {
      this.dialogError.set(
        result.status === 409
          ? result.message ?? this.i18n.t('admin.actionError')
          : dialog.kind === 'create'
            ? this.i18n.t('admin.createError')
            : dialog.kind === 'password'
              ? this.i18n.t('admin.passwordError')
              : this.i18n.t('admin.actionError'),
      );
    }
  }

  private showToast(message: string): void {
    this.toast.set(message);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3200);
  }

  protected progressPercent(user: AdminUser): number {
    return Math.min(100, user.progress.completed.length * 10);
  }

  protected elementLabel(id: string): string {
    return this.i18n.t(`element.${id}` as TranslationKey);
  }

  protected phaseLabel(phase: string): string {
    const key = PHASE_KEYS[phase];
    return key ? this.i18n.t(key) : phase;
  }

  protected winnerLabel(room: AdminRoom): string {
    const winner = room.game?.winner;
    if (!winner) return '';
    if (winner === 'draw') return this.i18n.t('game.draw');
    const player = room.players.find((entry) => entry.id === winner);
    return this.i18n.t('admin.roomWinner', { name: player?.name ?? winner });
  }

  protected formatDate(value: string | number): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(this.i18n.locale() === 'es' ? 'es-ES' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  protected formatUptime(seconds: number): string {
    const totalMinutes = Math.max(0, Math.floor(seconds / 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return this.i18n.t('admin.uptimeFormat', { h: hours, m: minutes });
  }
}
