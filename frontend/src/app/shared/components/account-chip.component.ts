import { Component, HostListener, inject, signal } from '@angular/core';
import { DEFAULT_AVATAR } from '@shared/index';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { AccountModalComponent } from './account-modal.component';
import { PlayerAvatarComponent } from './player-avatar.component';

@Component({
  selector: 'app-account-chip',
  standalone: true,
  imports: [AccountModalComponent, PlayerAvatarComponent],
  template: `
    @if (auth.user(); as user) {
      <div class="account-chip">
        <button
          type="button"
          class="account-chip__identity"
          [attr.title]="i18n.t('avatar.edit')"
          [attr.aria-label]="i18n.t('avatar.edit') + ': ' + user.username"
          (click)="openAvatar()"
        >
          <app-player-avatar [avatar]="user.avatar" [size]="22" />
          <span class="account-chip__name">{{ user.username }}</span>
        </button>
        <button
          type="button"
          class="account-chip__action"
          (click)="logoutOpen.set(true)"
        >
          {{ i18n.t('account.logout') }}
        </button>
      </div>
    } @else {
      <button type="button" class="account-chip account-chip--login" (click)="openModal('login')">
        {{ i18n.t('account.login') }}
      </button>
    }

    <app-account-modal
      [open]="modalOpen()"
      [initialTab]="initialTab()"
      [avatarOnly]="avatarOnly()"
      [initialAvatar]="auth.user()?.avatar ?? defaultAvatar"
      (closed)="modalOpen.set(false)"
    />

    @if (logoutOpen() && auth.user(); as user) {
      <div
        class="fixed inset-0 z-[245] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="i18n.t('account.logoutConfirmTitle')"
      >
        <div class="glass fade-in w-full max-w-sm rounded-3xl p-5 shadow-2xl">
          <div class="flex items-start justify-between gap-3">
            <h2 class="text-lg font-black text-white">{{ i18n.t('account.logoutConfirmTitle') }}</h2>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
              [attr.aria-label]="i18n.t('common.close')"
              (click)="logoutOpen.set(false)"
            >
              ✕
            </button>
          </div>
          <p class="mt-2 text-sm leading-relaxed text-slate-400">
            {{ i18n.t('account.logoutConfirmText', { name: user.username }) }}
          </p>
          <div class="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
              (click)="logoutOpen.set(false)"
            >
              {{ i18n.t('common.cancel') }}
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-400 px-3 py-2.5 text-xs font-black text-slate-950 transition hover:bg-rose-300"
              (click)="confirmLogout()"
            >
              {{ i18n.t('account.logout') }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AccountChipComponent {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);
  protected readonly defaultAvatar = DEFAULT_AVATAR;

  protected readonly modalOpen = signal(false);
  protected readonly initialTab = signal<'login' | 'register'>('login');
  protected readonly avatarOnly = signal(false);
  protected readonly logoutOpen = signal(false);

  protected openModal(tab: 'login' | 'register'): void {
    this.initialTab.set(tab);
    this.avatarOnly.set(false);
    this.modalOpen.set(true);
  }

  protected openAvatar(): void {
    this.avatarOnly.set(true);
    this.modalOpen.set(true);
  }

  @HostListener('document:keydown.escape')
  protected closeLogoutOnEscape(): void {
    if (this.logoutOpen()) this.logoutOpen.set(false);
  }

  protected confirmLogout(): void {
    this.logoutOpen.set(false);
    void this.auth.logout();
  }
}
