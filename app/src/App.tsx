import { useLayoutEffect, useState } from 'react';
import { AvatarScreen } from './avatar/AvatarScreen';
import { brand } from './config/brand';
import {
  deviceLocale,
  getHelpContacts,
  getMission,
  languages,
  missionOrder,
  rewards,
  type MissionId,
} from './content';
import type { Locale } from './contracts/content';
import type { MissionAction, MissionSession, ProgressStore, StoreResult } from './contracts/game';
import type { Profile } from './contracts/progress';
import { missionEngine } from './engine/mission';
import { roundOf } from './engine/round';
import { changeLanguage, useText } from './i18n';
import { localDate, newProfile } from './player';
import { playSound, soundFor } from './sound';
import About from './screens/About';
import Help from './screens/Help';
import HelpButton from './screens/HelpButton';
import Welcome from './screens/Welcome';
import MissionScreen from './screens/mission/MissionScreen';

type View =
  | { name: 'welcome' }
  | { name: 'avatar' }
  /** `round` is held here, so the summary keeps its visitors after the saved number goes up. */
  | { name: 'mission'; missionId: MissionId; round: number; session: MissionSession };

interface AppProps {
  readonly store: ProgressStore;
  /** Loaded once, before the first render, so a recovery notice cannot be lost. */
  readonly initial: StoreResult;
}

export default function App({ store, initial }: AppProps) {
  const t = useText();
  const [{ record, notices }, setSaved] = useState(initial);
  const [dismissed, setDismissed] = useState<readonly string[]>([]);
  const [view, setView] = useState<View>({ name: 'welcome' });
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const profile = record.profiles.find((item) => item.id === record.activeProfileId) ?? null;
  // Until the first play there is no profile to keep the choice in.
  const [guestLocale, setGuestLocale] = useState(() => deviceLocale(navigator.languages));
  const locale = profile?.locale ?? guestLocale;
  useLayoutEffect(() => void changeLanguage(locale), [locale]);

  const progressOf = (id: MissionId) =>
    profile?.missions.find((item) => item.missionId === id) ?? null;
  const partWay = missionOrder.find((id) => progressOf(id)?.resumeStepId);

  const keep = (result: StoreResult) =>
    setSaved((before) => ({
      record: result.record,
      notices: [...new Set([...before.notices, ...result.notices])],
    }));

  const saveProfile = (next: Profile) => {
    if (next === profile) return;
    keep(
      record.profiles.some((item) => item.id === next.id)
        ? store.save({
            ...record,
            profiles: record.profiles.map((item) => (item.id === next.id ? next : item)),
          })
        : store.addProfile(record, next),
    );
  };

  const play = (missionId: MissionId) => {
    const player = profile ?? newProfile(localDate(), locale);
    const round = progressOf(missionId)?.round ?? 0;
    const mission = roundOf(getMission(missionId, player.locale), round);
    const session = missionEngine.start(mission, progressOf(missionId));
    saveProfile(missionEngine.recordProgress(player, mission, session, localDate()));
    setView({ name: 'mission', missionId, round, session });
  };

  const chooseLanguage = (next: Locale) => {
    setGuestLocale(next);
    if (profile) saveProfile({ ...profile, locale: next });
  };

  const showWelcome = () => setView({ name: 'welcome' });

  let screen;
  if (helpOpen) {
    screen = (
      <Help
        contacts={getHelpContacts(locale)}
        onClose={() => setHelpOpen(false)}
        onAbout={() => {
          setHelpOpen(false);
          setAboutOpen(true);
        }}
      />
    );
  } else if (aboutOpen) {
    screen = (
      <About
        onClose={() => setAboutOpen(false)}
        onRealHelp={() => {
          setAboutOpen(false);
          setHelpOpen(true);
        }}
      />
    );
  } else if (view.name === 'avatar' && profile) {
    screen = (
      <AvatarScreen profile={profile} rewards={rewards} onChange={saveProfile} onDone={showWelcome} />
    );
  } else if (view.name === 'mission' && profile) {
    const { missionId, round, session } = view;
    const mission = roundOf(getMission(missionId, profile.locale), round);
    const nextId = missionOrder[missionOrder.indexOf(missionId) + 1];
    const act = (action: MissionAction) => {
      const next = missionEngine.act(mission, session, action);
      if (next === session) return;
      // Played here, inside the player's tap, which browsers need before they allow sound.
      const sound = profile.sound ? soundFor(session, next) : null;
      if (sound) playSound(sound);
      saveProfile(missionEngine.recordProgress(profile, mission, next, localDate()));
      if (next.phase === 'finished') showWelcome();
      else setView({ name: 'mission', missionId, round, session: next });
    };
    screen = (
      <MissionScreen
        key={missionId}
        mission={mission}
        session={session}
        reward={rewards.find((item) => item.id === mission.rewardId) ?? null}
        onAction={act}
        onLeave={showWelcome}
        sound={profile.sound}
        onSound={() => saveProfile({ ...profile, sound: !profile.sound })}
        onHelp={() => setHelpOpen(true)}
        onSeeAvatar={() => setView({ name: 'avatar' })}
        onPlayNext={nextId ? () => play(nextId) : undefined}
        onPlayAgain={() => play(missionId)}
      />
    );
  } else {
    const unfinished = missionOrder.find((id) => progressOf(id)?.state !== 'completed');
    screen = (
      <Welcome
        productName={brand.productName}
        languages={languages}
        locale={locale}
        onLanguage={chooseLanguage}
        canResume={partWay !== undefined}
        onPlay={() => play(partWay ?? unfinished ?? missionOrder[0])}
        onAbout={() => setAboutOpen(true)}
      />
    );
  }

  const shown = notices.filter((notice) => !dismissed.includes(notice));

  return (
    <>
      {!helpOpen && !aboutOpen && (
        <header className="app-bar">
          {view.name === 'welcome' && profile && (
            <button type="button" onClick={() => setView({ name: 'avatar' })}>
              {t('app.avatar')}
            </button>
          )}
          <HelpButton onOpen={() => setHelpOpen(true)} />
        </header>
      )}
      <div role="status" className="notices">
        {shown.map((notice) => (
          <p key={notice}>
            {t(notice === 'not-saving' ? 'app.notSaving' : 'app.recovered')}{' '}
            <button type="button" onClick={() => setDismissed([...dismissed, notice])}>
              {t('app.dismiss')}
            </button>
          </p>
        ))}
      </div>
      {screen}
    </>
  );
}
