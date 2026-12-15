import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { AccountModalComponent } from './account-modal.component';

@Component({
  selector: 'app-account-chip',
  standalone: true,
  imports: [AccountModalComponent],
  template: `
    @if (auth.user(); as user) {
      <div class="account-chip">
        <span class="account-chip__dot" aria-hidden="true"></span>
        <span class="account-chip__name" [attr.title]="user.username">{{ user.username }}</span>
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
      (closed)="modalOpen.set(false)"
    />
  `,
})
export class AccountChipComponent {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);

  protected readonly modalOpen = signal(false);
  protected readonly initialTab = signal<'login' | 'register'>('login');

  protected openModal(tab: 'login' | 'register'): void {
    this.initialTab.set(tab);
    this.modalOpen.set(true);
  }
}
