import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { STICKERS, type StickerId } from '@shared/index';
import { StickerPickerComponent } from './sticker-picker.component';

describe('StickerPickerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StickerPickerComponent],
    }).compileComponents();
  });

  it('no pinta el panel cuando está cerrado', () => {
    const fixture = TestBed.createComponent(StickerPickerComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
  });

  it('lista todos los stickers y emite el elegido', () => {
    const fixture = TestBed.createComponent(StickerPickerComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const tiles = fixture.nativeElement.querySelectorAll('button[data-sticker]');
    expect(tiles).toHaveLength(STICKERS.length);

    let sent: StickerId | null = null;
    fixture.componentInstance.send.subscribe((id) => {
      sent = id;
    });
    (tiles[0] as HTMLButtonElement).click();
    expect(sent).toBe(STICKERS[0]!.id);
  });

  it('emite el cambio de silencio y respeta el cooldown', () => {
    const fixture = TestBed.createComponent(StickerPickerComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('cooldown', true);
    fixture.detectChanges();

    let toggled = 0;
    let sent = 0;
    fixture.componentInstance.toggleMute.subscribe(() => {
      toggled += 1;
    });
    fixture.componentInstance.send.subscribe(() => {
      sent += 1;
    });

    (fixture.nativeElement.querySelector('button[data-action="mute"]') as HTMLButtonElement).click();
    const tile = fixture.nativeElement.querySelector(
      'button[data-sticker]',
    ) as HTMLButtonElement;
    expect(tile.disabled).toBe(true);
    tile.click();

    expect(toggled).toBe(1);
    expect(sent).toBe(0);
  });
});
