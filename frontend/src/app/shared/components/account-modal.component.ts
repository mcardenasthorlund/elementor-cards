import { Component, effect, inject, input, output, signal } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';

type AccountTab = 'login' | 'register';

@Component({
  selector: 'app-account-modal',
  standalone: true,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-[240] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        (click)="closed.emit()"
      >
        <div class="account-modal glass fade-in w-full max-w-sm rounded-3xl p-5" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between gap-2">
            <div class="flex rounded-full border border-white/10 bg-white/5 p-1">
              <button
                type="button"
                class="rounded-full px-3 py-1.5 text-[10px] font-black transition"
                [class.bg-violet-300]="tab() === 'login'"
                [class.text-slate-950]="tab() === 'login'"
                [class.text-slate-400]="tab() !== 'login'"
                (click)="switchTab('login')"
              >
                {{ i18n.t('account.login') }}
              </button>
              <button
                type="button"
                class="rounded-full px-3 py-1.5 text-[10px] font-black transition"
                [class.bg-violet-300]="tab() === 'register'"
                [class.text-slate-950]="tab() === 'register'"
                [class.text-slate-400]="tab() !== 'register'"
                (click)="switchTab('register')"
              >
                {{ i18n.t('account.register') }}
              </button>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
              [attr.aria-label]="i18n.t('common.close')"
              (click)="closed.emit()"
            >
              ✕
            </button>
          </div>

          <h2 class="mt-4 text-2xl font-black text-white">
            {{ tab() === 'login' ? i18n.t('account.loginTitle') : i18n.t('account.registerTitle') }}
          </h2>

          <form class="mt-4 space-y-3" (submit)="submit($event)">
            <label class="block">
              <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {{ i18n.t('account.username') }}
              </span>
              <input
                type="text"
                name="username"
                autocomplete="username"
                maxlength="16"
                [value]="username()"
                (input)="setUsername($event)"
                [attr.placeholder]="i18n.t('account.usernamePlaceholder')"
                class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
              />
            </label>

            <label class="block">
              <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {{ i18n.t('account.password') }}
              </span>
              <input
                type="password"
                name="password"
                [autocomplete]="tab() === 'login' ? 'current-password' : 'new-password'"
                maxlength="64"
                [value]="password()"
                (input)="setPassword($event)"
                [attr.placeholder]="i18n.t('account.passwordPlaceholder')"
                class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
              />
            </label>

            @if (tab() === 'register') {
              <label class="block">
                <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {{ i18n.t('account.confirmPassword') }}
                </span>
                <input
                  type="password"
                  name="confirm"
                  autocomplete="new-password"
                  maxlength="64"
                  [value]="confirm()"
                  (input)="setConfirm($event)"
                  class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
                />
              </label>
            }

            @if (error(); as message) {
              <p class="rounded-lg border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-[11px] font-semibold text-rose-200">
                {{ message }}
              </p>
            }

            <button
              type="submit"
              class="w-full rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-violet-500/20 transition hover:from-violet-200 hover:to-fuchsia-200 disabled:cursor-not-allowed disabled:opacity-50"
              [disabled]="submitting()"
            >
              {{ tab() === 'login' ? i18n.t('account.submitLogin') : i18n.t('account.submitRegister') }}
            </button>
          </form>
        </div>
      </div>
    }
  `,
})
export class AccountModalComponent {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);

  readonly open = input(false);
  readonly initialTab = input<AccountTab>('login');
  readonly closed = output<void>();

  protected readonly tab = signal<AccountTab>('login');
  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly confirm = signal('');
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.tab.set(this.initialTab());
      this.error.set(null);
      this.submitting.set(false);
    });
  }

  protected switchTab(tab: AccountTab): void {
    this.tab.set(tab);
    this.error.set(null);
  }

  protected setUsername(event: Event): void {
    this.username.set((event.target as HTMLInputElement).value);
  }

  protected setPassword(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  protected setConfirm(event: Event): void {
    this.confirm.set((event.target as HTMLInputElement).value);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) return;
    this.error.set(null);

    const username = this.username().trim();
    const password = this.password();
    if (!username || !password) {
      this.error.set(this.i18n.t('error.invalidAction'));
      return;
    }
    if (this.tab() === 'register' && password !== this.confirm()) {
      this.error.set(this.i18n.t('account.passwordMismatch'));
      return;
    }

    this.submitting.set(true);
    const error =
      this.tab() === 'login'
        ? await this.auth.login(username, password)
        : await this.auth.register(username, password);
    this.submitting.set(false);
    if (error) {
      this.error.set(error);
      return;
    }
    this.password.set('');
    this.confirm.set('');
    this.closed.emit();
  }
}
