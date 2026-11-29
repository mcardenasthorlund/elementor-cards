import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-privacy-screen',
  standalone: true,
  template: `
    <div class="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black px-6 text-center">
      <div class="mb-8 flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-white/5">
        <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="text-slate-300">
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          <circle cx="12" cy="15" r="1.2" fill="currentColor" />
        </svg>
      </div>
      <p class="text-[11px] font-bold uppercase tracking-[0.35em] text-slate-500">Pantalla privada</p>
      <h1 class="mt-3 text-3xl font-black text-white">{{ playerName() }}</h1>
      <p class="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
        Pasa el dispositivo a <span class="font-semibold text-slate-200">{{ playerName() }}</span> y pulsa el botón
        cuando esté listo. La mano del rival permanece oculta.
      </p>
      <button
        type="button"
        class="mt-10 w-full max-w-xs rounded-2xl bg-white px-6 py-4 text-base font-black text-slate-950 transition hover:bg-slate-200 active:scale-[0.98]"
        (click)="continue.emit()"
      >
        Soy {{ playerName() }}, continuar
      </button>
      <p class="mt-6 text-[11px] text-slate-600">Elemental Cards · modo local</p>
    </div>
  `,
})
export class PrivacyScreenComponent {
  readonly playerName = input.required<string>();
  readonly continue = output<void>();
}
