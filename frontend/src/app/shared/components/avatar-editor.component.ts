import { Component, effect, inject, input, output, signal } from '@angular/core';
import {
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_PALETTE,
  AVATAR_HAIR_STYLES,
  AVATAR_OUTFITS,
  AVATAR_OUTFIT_PALETTE,
  AVATAR_SEXES,
  AVATAR_SHOES,
  AVATAR_SKIN_PALETTE,
  AVATAR_SKIN_TONES,
  DEFAULT_AVATAR,
  type AvatarConfig,
} from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerAvatarComponent } from './player-avatar.component';

@Component({
  selector: 'app-avatar-editor',
  standalone: true,
  imports: [PlayerAvatarComponent],
  template: `
    <div class="avatar-editor">
      <div class="avatar-editor__preview">
        <app-player-avatar [avatar]="value()" [size]="118" />
        <button
          type="button"
          class="mt-3 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
          (click)="randomize()"
        >
          🎲 {{ i18n.t('avatar.random') }}
        </button>
      </div>

      <div class="avatar-editor__options">
        <div>
          <p class="avatar-editor__label">{{ i18n.t('avatar.sex') }}</p>
          <div class="flex flex-wrap gap-1.5">
            @for (option of sexes; track option) {
              <button
                type="button"
                class="avatar-chip"
                [class.avatar-chip--active]="value().sex === option"
                (click)="update('sex', option)"
              >
                {{ optionLabel('sex', option) }}
              </button>
            }
          </div>
        </div>

        <div>
          <p class="avatar-editor__label">{{ i18n.t('avatar.skin') }}</p>
          <div class="flex flex-wrap gap-1.5">
            @for (tone of skinTones; track tone) {
              <button
                type="button"
                class="avatar-swatch"
                [class.avatar-swatch--active]="value().skinTone === tone"
                [style.background]="skinPalette[tone]"
                [attr.aria-label]="optionLabel('skin', tone)"
                [attr.title]="optionLabel('skin', tone)"
                (click)="update('skinTone', tone)"
              ></button>
            }
          </div>
        </div>

        <div>
          <p class="avatar-editor__label">{{ i18n.t('avatar.hair') }}</p>
          <div class="flex flex-wrap gap-1.5">
            @for (style of hairStyles; track style) {
              <button
                type="button"
                class="avatar-chip"
                [class.avatar-chip--active]="value().hairStyle === style"
                (click)="update('hairStyle', style)"
              >
                {{ optionLabel('hair', style) }}
              </button>
            }
          </div>
        </div>

        <div>
          <p class="avatar-editor__label">{{ i18n.t('avatar.hairColor') }}</p>
          <div class="flex flex-wrap gap-1.5">
            @for (color of hairColors; track color) {
              <button
                type="button"
                class="avatar-swatch"
                [class.avatar-swatch--active]="value().hairColor === color"
                [style.background]="hairPalette[color]"
                [attr.aria-label]="optionLabel('hairColor', color)"
                [attr.title]="optionLabel('hairColor', color)"
                (click)="update('hairColor', color)"
              ></button>
            }
          </div>
        </div>

        <div>
          <p class="avatar-editor__label">{{ i18n.t('avatar.outfit') }}</p>
          <div class="flex flex-wrap gap-1.5">
            @for (outfit of outfits; track outfit) {
              <button
                type="button"
                class="avatar-chip"
                [class.avatar-chip--active]="value().outfit === outfit"
                [style.borderColor]="value().outfit === outfit ? outfitPalette[outfit].accent : null"
                (click)="update('outfit', outfit)"
              >
                <span class="avatar-chip__dot" [style.background]="outfitPalette[outfit].main"></span>
                {{ optionLabel('outfit', outfit) }}
              </button>
            }
          </div>
        </div>

        <div>
          <p class="avatar-editor__label">{{ i18n.t('avatar.shoes') }}</p>
          <div class="flex flex-wrap gap-1.5">
            @for (shoes of shoeTypes; track shoes) {
              <button
                type="button"
                class="avatar-chip"
                [class.avatar-chip--active]="value().shoes === shoes"
                (click)="update('shoes', shoes)"
              >
                {{ optionLabel('shoes', shoes) }}
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AvatarEditorComponent {
  protected readonly i18n = inject(I18nService);

  readonly avatar = input<AvatarConfig>(DEFAULT_AVATAR);
  readonly avatarChange = output<AvatarConfig>();

  protected readonly value = signal<AvatarConfig>({ ...DEFAULT_AVATAR });
  protected readonly sexes = AVATAR_SEXES;
  protected readonly skinTones = AVATAR_SKIN_TONES;
  protected readonly hairStyles = AVATAR_HAIR_STYLES;
  protected readonly hairColors = AVATAR_HAIR_COLORS;
  protected readonly outfits = AVATAR_OUTFITS;
  protected readonly shoeTypes = AVATAR_SHOES;
  protected readonly skinPalette = AVATAR_SKIN_PALETTE;
  protected readonly hairPalette = AVATAR_HAIR_PALETTE;
  protected readonly outfitPalette = AVATAR_OUTFIT_PALETTE;

  constructor() {
    effect(() => {
      this.value.set({ ...this.avatar() });
    });
  }

  protected optionLabel(group: string, value: string): string {
    return this.i18n.td(`avatar.${group}.${value}`);
  }

  protected update<K extends keyof AvatarConfig>(key: K, option: AvatarConfig[K]): void {
    this.patch({ [key]: option } as Pick<AvatarConfig, K>);
  }

  protected randomize(): void {
    const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
    this.patch({
      sex: pick(AVATAR_SEXES),
      skinTone: pick(AVATAR_SKIN_TONES),
      hairStyle: pick(AVATAR_HAIR_STYLES),
      hairColor: pick(AVATAR_HAIR_COLORS),
      outfit: pick(AVATAR_OUTFITS),
      shoes: pick(AVATAR_SHOES),
    });
  }

  private patch(partial: Partial<AvatarConfig>): void {
    const next = { ...this.value(), ...partial };
    this.value.set(next);
    this.avatarChange.emit(next);
  }
}
