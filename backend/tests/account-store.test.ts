import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AccountError, AccountStore } from '../src/account-store';

let dataDir = '';

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'elemental-accounts-'));
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

describe('AccountStore', () => {
  it('registra, inicia sesión y persiste la cuenta en disco', async () => {
    const store = new AccountStore(dataDir);
    const created = await store.register('Ana', 'secreto123');
    expect(created.user.username).toBe('Ana');
    expect(await store.userForToken(created.token)).toEqual(created.user);

    const reloaded = new AccountStore(dataDir);
    const session = await reloaded.userForToken(created.token);
    expect(session?.username).toBe('Ana');

    const login = await reloaded.login('ana', 'secreto123');
    expect(login.user.id).toBe(created.user.id);
    expect(await reloaded.userForToken(login.token)).toEqual(created.user);
  });

  it('rechaza usuarios duplicados y contraseñas incorrectas', async () => {
    const store = new AccountStore(dataDir);
    await store.register('Luis', 'secreto123');

    await expect(store.register('luis', 'otra12345')).rejects.toMatchObject({
      code: 'USERNAME_TAKEN',
    });
    await expect(store.login('Luis', 'incorrecta')).rejects.toBeInstanceOf(AccountError);
  });

  it('cierra sesión invalidando el token', async () => {
    const store = new AccountStore(dataDir);
    const { token } = await store.register('Eva', 'secreto123');
    await store.logout(token);
    expect(await store.userForToken(token)).toBeNull();
  });

  it('guarda, actualiza y persiste el avatar', async () => {
    const store = new AccountStore(dataDir);
    const created = await store.register('Nora', 'secreto123', {
      sex: 'female',
      skinTone: 'tan',
      hairStyle: 'long',
      hairColor: 'purple',
      outfit: 'mage',
      shoes: 'sandals',
    });
    expect(created.user.avatar).toMatchObject({
      sex: 'female',
      hairStyle: 'long',
      outfit: 'mage',
    });

    const updated = await store.updateAvatar(created.user.id, {
      sex: 'male',
      skinTone: 'deep',
      hairStyle: 'spiky',
      hairColor: 'blue',
      outfit: 'armor',
      shoes: 'greaves',
    });
    expect(updated.avatar.outfit).toBe('armor');

    const reloaded = new AccountStore(dataDir);
    const session = await reloaded.userForToken(created.token);
    expect(session?.avatar).toEqual(updated.avatar);
  });

  it('guarda y recupera el progreso de historia', async () => {
    const store = new AccountStore(dataDir);
    const { user } = await store.register('Nora', 'secreto123');

    const saved = await store.saveProgress(user.id, {
      completed: ['fuego', 'agua', 'inventada'],
      current: 'tierra',
    });
    expect(saved).toEqual({ completed: ['fuego', 'agua'], current: 'tierra' });

    const reloaded = new AccountStore(dataDir);
    expect(await reloaded.getProgress(user.id)).toEqual({
      completed: ['fuego', 'agua'],
      current: 'tierra',
    });
  });
});
