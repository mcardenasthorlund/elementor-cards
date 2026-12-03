import { Directive, HostListener, OnDestroy, output } from '@angular/core';

/**
 * Emite `tripleClick` al tercer clic dentro de una ventana de 800 ms.
 * Se usa para abrir el menú de superadmin sin mostrar ningún control visible.
 */
@Directive({
  selector: '[appTripleClick]',
  standalone: true,
})
export class TripleClickDirective implements OnDestroy {
  readonly tripleClick = output<void>();

  private clicks = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('click')
  onClick(): void {
    this.clicks += 1;
    if (this.timer) clearTimeout(this.timer);

    if (this.clicks >= 3) {
      this.reset();
      this.tripleClick.emit();
      return;
    }

    this.timer = setTimeout(() => this.reset(), 800);
  }

  ngOnDestroy(): void {
    this.reset();
  }

  private reset(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.clicks = 0;
  }
}
