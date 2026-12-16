import { Component, HostListener, effect, inject, input, output, signal } from '@angular/core';
import { DEFAULT_AVATAR, normalizeAvatar, type AvatarConfig } from '@shared/index';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { AvatarEditorComponent } from './avatar-editor.component';

type AccountTab = 'login' | 'register';
type RegisterStep = 'credentials' | 'avatar';

@Component({
  selector: 'app-account-modal',
  standalone: true,
  imports: [AvatarEditorComponent],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-[240] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
      >
        <div
          class="account-modal glass fade-in w-full max-w-sm rounded-3xl p-5"
          [class.account-modal--wide]="avatarOnly() || step() === 'avatar'"
        >
          <div class="flex items-center justify-between gap-2">
            @if (!avatarOnly()) {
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
            } @else {
              <span></span>
            }
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
              [attr.aria-label]="i18n.t('common.close')"
              (click)="closed.emit()"
            >
              ✕
            </button>
          </div>

          <h2 class="mt-4 text-2xl font-black text-white">{{ title() }}</h2>

          @if (avatarOnly()) {
            <div class="mt-4">
              <app-avatar-editor [avatar]="avatar()" (avatarChange)="avatar.set($event)" />
              @if (error(); as message) {
                <p class="mt-3 rounded-lg border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-[11px] font-semibold text-rose-200">
                  {{ message }}
                </p>
              }
              <button
                type="button"
                class="mt-4 w-full rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3 text-sm font-black text-slate-950 transition hover:from-violet-200 hover:to-fuchsia-200 disabled:opacity-50"
                [disabled]="submitting()"
                (click)="saveAvatar()"
              >
                {{ i18n.t('avatar.save') }}
              </button>
            </div>
          } @else if (tab() === 'login' || step() === 'credentials') {
            <form class="mt-4 space-y-3" (submit)="submitCredentials($event)">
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
                {{ submitLabel() }}
              </button>
            </form>
          } @else {
            <div class="mt-4">
              <app-avatar-editor [avatar]="avatar()" (avatarChange)="avatar.set($event)" />
              @if (error(); as message) {
                <p class="mt-3 rounded-lg border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-[11px] font-semibold text-rose-200">
                  {{ message }}
                </p>
              }
              <div class="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  class="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-slate-300 transition hover:bg-white/10"
                  (click)="step.set('credentials')"
                >
                  ← {{ i18n.t('common.back') }}
                </button>
                <button
                  type="button"
                  class="rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-4 py-3 text-xs font-black text-slate-950 transition hover:from-violet-200 hover:to-fuchsia-200 disabled:opacity-50"
                  [disabled]="submitting()"
                  (click)="createAccount()"
                >
                  {{ i18n.t('account.submitRegister') }}
                </button>
              </div>
            </div>
          }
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
  readonly avatarOnly = input(false);
  readonly initialAvatar = input<AvatarConfig>(DEFAULT_AVATAR);
  readonly closed = output<void>();

  protected readonly tab = signal<AccountTab>('login');
  protected readonly step = signal<RegisterStep>('credentials');
  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly confirm = signal('');
  protected readonly avatar = signal<AvatarConfig>({ ...DEFAULT_AVATAR });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly title = () => {
    if (this.avatarOnly()) return this.i18n.t('avatar.edit');
    if (this.tab() === 'login') return this.i18n.t('account.loginTitle');
    if (this.step() === 'avatar') return this.i18n.t('avatar.customize');
    return this.i18n.t('account.registerTitle');
  };

  protected readonly submitLabel = () => {
    if (this.tab() === 'login') return this.i18n.t('account.submitLogin');
    return this.i18n.t('account.next');
  };

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.tab.set(this.initialTab());
      this.step.set('credentials');
      this.error.set(null);
      this.submitting.set(false);
      this.avatar.set(normalizeAvatar(this.initialAvatar()));
    });
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    if (this.open()) this.closed.emit();
  }

  protected switchTab(tab: AccountTab): void {
    this.tab.set(tab);
    this.step.set('credentials');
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

  protected async submitCredentials(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) return;
    this.error.set(null);
    const username = this.username().trim();
    const password = this.password();
    if (!username || !password) {
      this.error.set(this.i18n.t('error.invalidAction'));
      return;
    }
    if (this.tab() === 'register') {
      if (password !== this.confirm()) {
        this.error.set(this.i18n.t('account.passwordMismatch'));
        return;
      }
      this.step.set('avatar');
      return;
    }
    this.submitting.set(true);
    const error = await this.auth.login(username, password);
    this.submitting.set(false);
    if (error) {
      this.error.set(error);
      return;
    }
    this.password.set('');
    this.confirm.set('');
    this.closed.emit();
  }

  protected async createAccount(): Promise<void> {
    if (this.submitting()) return;
    this.error.set(null);
    this.submitting.set(true);
    const error = await this.auth.register(
      this.username().trim(),
      this.password(),
      this.avatar(),
    );
    this.submitting.set(false);
    if (error) {
      this.error.set(error);
      return;
    }
    this.password.set('');
    this.confirm.set('');
    this.closed.emit();
  }

  protected async saveAvatar(): Promise<void> {
    if (this.submitting()) return;
    this.error.set(null);
    this.submitting.set(true);
    const error = await this.auth.updateAvatar(this.avatar());
    this.submitting.set(false);
    if (error) {
      this.error.set(error);
      return;
    }
    this.closed.emit();
  }
}
