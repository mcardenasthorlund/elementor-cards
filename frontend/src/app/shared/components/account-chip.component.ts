import { Component, inject, signal } from '@angular/core';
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
        <app-player-avatar [avatar]="user.avatar" [size]="20" />
        <span class="account-chip__name" [attr.title]="user.username">{{ user.username }}</span>
        <button
          type="button"
          class="account-chip__action"
          [attr.title]="i18n.t('avatar.edit')"
          (click)="openAvatar()"
        >
          ✎
        </button>
        <button
          type="button"
          class="account-chip__action"
          (click)="auth.logout()"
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
  `,
})
export class AccountChipComponent {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);
  protected readonly defaultAvatar = DEFAULT_AVATAR;

  protected readonly modalOpen = signal(false);
  protected readonly initialTab = signal<'login' | 'register'>('login');
  protected readonly avatarOnly = signal(false);

  protected openModal(tab: 'login' | 'register'): void {
    this.initialTab.set(tab);
    this.avatarOnly.set(false);
    this.modalOpen.set(true);
  }

  protected openAvatar(): void {
    this.avatarOnly.set(true);
    this.modalOpen.set(true);
  }
}
