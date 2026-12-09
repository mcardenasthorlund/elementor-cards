import { beforeEach } from 'vitest';
import { LOCALE_STORAGE_KEY } from './app/core/i18n/locale.model';

// Los specs existentes comprueban textos en español: fijamos el idioma por defecto
// para que jsdom (en-US) no active la autodetección inglesa.
beforeEach(() => {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'es');
  } catch {
    // Entorno sin almacenamiento: el servicio usará el fallback.
  }
});
