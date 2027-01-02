import { CURRENT_SCHEMA_VERSION, progressRecordSchema, type ProgressRecord } from '../contracts/progress';
import type { ProgressStore, StorageNotice, StoreResult } from '../contracts/game';

export const DEVICE_STORAGE_KEY = 'security-awareness-progress';
export const DAMAGED_COPY_KEY = 'security-awareness-progress-damaged';

export interface DeviceStoreOptions {
  readonly storageKey?: string;
  readonly damagedCopyKey?: string;
}

const emptyRecord = (): ProgressRecord => ({ schemaVersion: CURRENT_SCHEMA_VERSION, activeProfileId: null, profiles: [] });
const result = (record: ProgressRecord, notices: StorageNotice[] = []): StoreResult => ({ record, notices });
const withNotSaving = (notices: readonly StorageNotice[]): StorageNotice[] => [
  ...new Set<StorageNotice>([...notices, 'not-saving']),
];
const project = (value: ProgressRecord): unknown => ({
  schemaVersion: value.schemaVersion,
  activeProfileId: value.activeProfileId,
  profiles: Array.isArray(value.profiles) ? value.profiles.map((profile) => ({
    id: profile.id,
    nicknameId: profile.nicknameId,
    locale: profile.locale,
    path: profile.path,
    avatar: { wornRewardIds: profile.avatar?.wornRewardIds },
    createdOn: profile.createdOn,
    missions: Array.isArray(profile.missions) ? profile.missions.map((mission) => ({
      missionId: mission.missionId,
      missionVersion: mission.missionVersion,
      state: mission.state,
      resumeStepId: mission.resumeStepId,
      resumeSpotOns: mission.resumeSpotOns,
      round: mission.round,
      completedOn: mission.completedOn,
    })) : profile.missions,
    rewards: Array.isArray(profile.rewards) ? profile.rewards.map((reward) => ({ rewardId: reward.rewardId, earnedOn: reward.earnedOn })) : profile.rewards,
    spotOns: profile.spotOns,
    sound: profile.sound,
  })) : value.profiles,
});

export function createDeviceStore(storage: Storage | null, options: DeviceStoreOptions = {}): ProgressStore {
  const storageKey = options.storageKey ?? DEVICE_STORAGE_KEY;
  const damagedCopyKey = options.damagedCopyKey ?? DAMAGED_COPY_KEY;

  /** Unreadable data that could not be copied stays where it is, so nothing may be saved over it. */
  let keepOriginal = false;

  const write = (record: ProgressRecord, notices: StorageNotice[] = []): StoreResult => {
    if (!storage || keepOriginal) return result(record, withNotSaving(notices));
    try {
      const parsed = progressRecordSchema.safeParse(project(record));
      if (!parsed.success) return result(record, withNotSaving(notices));
      storage.setItem(storageKey, JSON.stringify(parsed.data));
      return result(parsed.data, notices);
    } catch {
      return result(record, withNotSaving(notices));
    }
  };

  const removeCopy = (): boolean => {
    if (!storage) return false;
    try { storage.removeItem(damagedCopyKey); return true; } catch { return false; }
  };

  const store: ProgressStore = {
    load() {
      if (!storage) return result(emptyRecord(), ['not-saving']);
      let raw: string | null;
      try { raw = storage.getItem(storageKey); } catch { return result(emptyRecord(), ['not-saving']); }
      if (raw === null) return result(emptyRecord());
      let data: unknown;
      try { data = JSON.parse(raw) as unknown; } catch { data = undefined; }
      const parsed = progressRecordSchema.safeParse(data);
      if (parsed.success) return result(parsed.data);
      const notices: StorageNotice[] = ['recovered-from-damage'];
      try {
        storage.setItem(damagedCopyKey, raw);
      } catch {
        keepOriginal = true;
        notices.push('not-saving');
        return result(emptyRecord(), notices);
      }
      try {
        storage.setItem(storageKey, JSON.stringify(emptyRecord()));
      } catch {
        notices.push('not-saving');
      }
      return result(emptyRecord(), notices);
    },
    save(record) { return write(record); },
    addProfile(record, profile) {
      const profiles = record.profiles.some((item) => item.id === profile.id)
        ? record.profiles.map((item) => item.id === profile.id ? profile : item)
        : [...record.profiles, profile];
      return write({ schemaVersion: CURRENT_SCHEMA_VERSION, activeProfileId: profile.id, profiles });
    },
    removeProfile(record, profileId) {
      const copyRemoved = removeCopy();
      keepOriginal = false;
      const profiles = record.profiles.filter((profile) => profile.id !== profileId);
      return write({ schemaVersion: CURRENT_SCHEMA_VERSION, activeProfileId: record.activeProfileId === profileId ? null : record.activeProfileId, profiles }, copyRemoved ? [] : ['not-saving']);
    },
    exportText(record) {
      const parsed = progressRecordSchema.safeParse(record);
      return JSON.stringify(parsed.success ? parsed.data : emptyRecord(), null, 2);
    },
    removeAll() {
      const copyRemoved = removeCopy();
      const fresh = emptyRecord();
      if (!storage) return result(fresh, ['not-saving']);
      try {
        storage.removeItem(storageKey);
        keepOriginal = false;
        return result(fresh, copyRemoved ? [] : ['not-saving']);
      }
      catch { return result(fresh, ['not-saving']); }
    },
  };
  return store;
}
