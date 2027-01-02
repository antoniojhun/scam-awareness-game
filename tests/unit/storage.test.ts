import { describe, expect, it } from 'vitest';
import { createDeviceStore, DAMAGED_COPY_KEY, DEVICE_STORAGE_KEY } from '../../app/src/storage/device';
import { progressRecordSchema, type Profile, type ProgressRecord } from '../../app/src/contracts/progress';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  failGet = false;
  failSet = false;
  failRemove = false;
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { if (this.failGet) throw new Error('blocked'); return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { if (this.failRemove) throw new Error('blocked'); this.values.delete(key); }
  setItem(key: string, value: string) { if (this.failSet) throw new Error('full'); this.values.set(key, String(value)); }
  raw(key: string) { return this.values.get(key); }
}
const profile: Profile = { id: '3f0e7f0c-6a53-4d0c-9a53-0e6b0f3a2b11', nicknameId: 'quick-wombat', locale: 'en-AU', path: 'standard', avatar: { wornRewardIds: [] }, createdOn: '2026-12-24', missions: [], rewards: [], spotOns: 3, sound: true };
const record: ProgressRecord = { schemaVersion: 1, activeProfileId: profile.id, profiles: [profile] };
const empty: ProgressRecord = { schemaVersion: 1, activeProfileId: null, profiles: [] };
const fresh = () => new MemoryStorage();

describe('device progress store', () => {
  it('saves and reloads contract data, and supports profile operations and export', () => {
    const storage = fresh(); const store = createDeviceStore(storage);
    expect(store.load()).toEqual({ record: empty, notices: [] });
    expect(store.save(record)).toEqual({ record, notices: [] });
    expect(createDeviceStore(storage).load()).toEqual({ record, notices: [] });
    expect(progressRecordSchema.parse(JSON.parse(storage.raw(DEVICE_STORAGE_KEY) ?? 'null'))).toEqual(record);
    const second = { ...profile, id: '7e10601b-ec00-4c84-b2f2-e364e413f33e', nicknameId: 'calm-koala' as const };
    expect(store.addProfile(record, second).record).toMatchObject({ activeProfileId: second.id, profiles: [profile, second] });
    expect(store.exportText(record)).toBe(JSON.stringify(record, null, 2));
    expect(store.removeProfile(record, profile.id).record).toEqual(empty);
  });

  it('keeps damaged JSON and schema-invalid records in one separate copy before resetting', () => {
    for (const damaged of ['{ broken', JSON.stringify({ ...record, extra: true })]) {
      const storage = fresh(); storage.setItem(DEVICE_STORAGE_KEY, damaged);
      const result = createDeviceStore(storage).load();
      expect(result).toEqual({ record: empty, notices: ['recovered-from-damage'] });
      expect(storage.raw(DAMAGED_COPY_KEY)).toBe(damaged);
      expect(JSON.parse(storage.raw(DEVICE_STORAGE_KEY) ?? 'null')).toEqual(empty);
    }
  });

  it('preserves a record from a newer schema version as damaged data', () => {
    const storage = fresh(); const newer = JSON.stringify({ ...record, schemaVersion: 88 });
    storage.setItem(DEVICE_STORAGE_KEY, newer);
    expect(createDeviceStore(storage).load().notices).toContain('recovered-from-damage');
    expect(storage.raw(DAMAGED_COPY_KEY)).toBe(newer);
  });

  it('does not overwrite the original when keeping the damaged copy fails', () => {
    const storage = fresh(); const original = '{broken'; storage.setItem(DEVICE_STORAGE_KEY, original);
    const store = createDeviceStore(storage, { damagedCopyKey: DAMAGED_COPY_KEY });
    storage.failSet = true;
    expect(store.load().notices).toContain('not-saving');
    expect(storage.raw(DEVICE_STORAGE_KEY)).toBe(original);
  });

  it('reports blocked access and full storage without throwing, and can return both notices', () => {
    expect(() => createDeviceStore(null).load()).not.toThrow();
    expect(createDeviceStore(null).load().notices).toContain('not-saving');
    const full = fresh(); full.failSet = true;
    expect(createDeviceStore(full).save(record).notices).toContain('not-saving');
    const both = fresh(); both.setItem(DEVICE_STORAGE_KEY, 'broken'); both.failSet = true;
    expect(createDeviceStore(both).load().notices).toEqual(['recovered-from-damage', 'not-saving']);
    const blocked = fresh(); blocked.failGet = true;
    expect(createDeviceStore(blocked).load().notices).toContain('not-saving');
  });

  it('removes damaged copies with a profile removal or removeAll', () => {
    for (const operation of ['profile', 'all']) {
      const storage = fresh(); storage.setItem(DAMAGED_COPY_KEY, '{old');
      const store = createDeviceStore(storage);
      if (operation === 'profile') store.removeProfile(record, profile.id); else store.removeAll();
      expect(storage.raw(DAMAGED_COPY_KEY)).toBeUndefined();
    }
  });

  it('stores only contract fields', () => {
    const storage = fresh(); const store = createDeviceStore(storage);
    store.save({ ...record, extra: 'secret' } as ProgressRecord);
    expect(progressRecordSchema.parse(JSON.parse(storage.raw(DEVICE_STORAGE_KEY) ?? 'null'))).toEqual(record);
    expect(storage.raw(DEVICE_STORAGE_KEY)).not.toContain('secret');
  });

  it('fills a missing spot-on count on profiles saved before it existed', () => {
    const storage = fresh();
    const older: Record<string, unknown> = { ...profile };
    delete older.spotOns;
    storage.setItem(DEVICE_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, activeProfileId: profile.id, profiles: [older] }));
    const loaded = createDeviceStore(storage).load();
    expect(loaded.notices).toEqual([]);
    expect(loaded.record.profiles[0]?.spotOns).toBe(0);
  });

  it('loads saves from before rounds and sound, and keeps both once saved', () => {
    const storage = fresh();
    const mission = { missionId: 'spot-the-scam', missionVersion: 1, state: 'started', resumeStepId: 'parcel', resumeSpotOns: 0, completedOn: null } as const;
    const older: Record<string, unknown> = { ...profile, missions: [mission] };
    delete older.sound;
    storage.setItem(DEVICE_STORAGE_KEY, JSON.stringify({ ...record, profiles: [older] }));
    const store = createDeviceStore(storage);
    const loaded = store.load();
    expect(loaded.notices).toEqual([]);
    expect(loaded.record.profiles[0]).toMatchObject({ sound: true, missions: [{ ...mission, round: 0 }] });
    store.save({ ...record, profiles: [{ ...profile, sound: false, missions: [{ ...mission, round: 2 }] }] });
    expect(createDeviceStore(storage).load().record.profiles[0]).toMatchObject({ sound: false, missions: [{ round: 2 }] });
  });

  it('never overwrites unreadable data it could not copy, even on later saves', () => {
    const storage = fresh(); storage.setItem(DEVICE_STORAGE_KEY, '{broken'); storage.failSet = true;
    const store = createDeviceStore(storage); store.load(); storage.failSet = false;
    expect(store.save(record).notices).toContain('not-saving');
    expect(storage.raw(DEVICE_STORAGE_KEY)).toBe('{broken');
    expect(store.removeAll().notices).toEqual([]);
    expect(store.save(record).notices).toEqual([]);
  });

  it('keeps the newest unreadable data when an older copy exists', () => {
    const storage = fresh(); storage.setItem(DAMAGED_COPY_KEY, '{old'); storage.setItem(DEVICE_STORAGE_KEY, '{new');
    createDeviceStore(storage).load();
    expect(storage.raw(DAMAGED_COPY_KEY)).toBe('{new');
  });

  it('says so when removed data could not be deleted', () => {
    const storage = fresh(); storage.setItem(DAMAGED_COPY_KEY, '{old'); storage.failRemove = true;
    const store = createDeviceStore(storage);
    expect(store.removeAll().notices).toContain('not-saving');
    expect(store.removeProfile(record, profile.id).notices).toContain('not-saving');
  });

  it('does not erase saved progress when asked to add to an invalid record', () => {
    const storage = fresh(); const store = createDeviceStore(storage); store.save(record);
    const invalid = { ...record, activeProfileId: 'nope', profiles: [{ ...profile, createdOn: 'bad' }] };
    const other = { ...profile, id: '7e10601b-ec00-4c84-b2f2-e364e413f33e' };
    expect(store.addProfile(invalid, other).notices).toContain('not-saving');
    expect(store.load().record).toEqual(record);
  });
});
