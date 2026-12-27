import { useEffect, useId, useRef, useState } from 'react';
import type { RewardItem } from '../contracts/content';
import { nicknameIdSchema, type Profile } from '../contracts/progress';
import { useNamespaceText, useText } from '../i18n';
import { Avatar, Lantern, LANTERN_ID } from './Avatar';
import { reveal } from '../screens/reveal';

export interface AvatarScreenProps {
  profile: Profile;
  /** Every reward in the game. What has been earned comes from the profile. */
  rewards: readonly RewardItem[];
  onChange: (profile: Profile) => void;
  onDone: () => void;
}

export function AvatarScreen({ profile, rewards, onChange, onDone }: AvatarScreenProps) {
  const t = useNamespaceText('avatar');
  const common = useText();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const worn = profile.avatar.wornRewardIds;
  const earned = new Set(profile.rewards.map((reward) => reward.rewardId));
  const items = rewards.filter((reward) => reward.kind === 'avatar');
  const [showProgress, setShowProgress] = useState(false);
  const missionsFinished = profile.missions.filter((entry) => entry.state === 'completed').length;

  useEffect(() => reveal(heading.current), []);

  const wear = (rewardId: string, on: boolean) => {
    const others = worn.filter((wornId) => wornId !== rewardId);
    onChange({
      ...profile,
      avatar: { ...profile.avatar, wornRewardIds: on ? [...others, rewardId] : others },
    });
  };

  return (
    <main className="avatar-screen">
      <h1 ref={heading} tabIndex={-1}>
        {t('screen.heading')}
      </h1>

      <div className="avatar-stage">
        <Avatar wornRewardIds={worn} size={240} />
        <p className="avatar-name">{common(`nickname.${profile.nicknameId}`)}</p>
      </div>

      {items.length > 0 && (
        <fieldset>
          <legend>{t('screen.items')}</legend>
          <ul className="avatar-items">
            {items.map((item) => (
              <li key={item.id}>
                {earned.has(item.id) ? (
                  <label className="avatar-choice">
                    <input
                      type="checkbox"
                      checked={worn.includes(item.id)}
                      onChange={(event) => wear(item.id, event.target.checked)}
                      aria-labelledby={`${id}-${item.id}`}
                    />
                    <ItemPicture itemId={item.id} />
                    <span>
                      <strong id={`${id}-${item.id}`}>{t(`item.${item.id}`)}</strong>
                      <span className="avatar-note" aria-hidden="true">
                        {t(worn.includes(item.id) ? 'screen.wearing' : 'screen.notWearing')}
                      </span>
                    </span>
                  </label>
                ) : (
                  <div className="avatar-unfound">
                    <ItemPicture itemId={item.id} />
                    <span>
                      <strong>{t(`item.${item.id}`)}</strong>
                      <span className="avatar-note">{t('screen.toFind')}</span>
                      <span className="avatar-note">{t('screen.toFindHint')}</span>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <fieldset>
        <legend>{t('screen.names')}</legend>
        <div className="avatar-names">
          {nicknameIdSchema.options.map((nicknameId) => (
            <label key={nicknameId} className="avatar-choice">
              <input
                type="radio"
                name={`${id}-nickname`}
                value={nicknameId}
                checked={profile.nicknameId === nicknameId}
                onChange={() => onChange({ ...profile, nicknameId })}
              />
              <span>{common(`nickname.${nicknameId}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <button
        type="button"
        className="avatar-progress-toggle"
        aria-expanded={showProgress}
        onClick={() => setShowProgress((on) => !on)}
      >
        {t('progress.show')}
      </button>
      {showProgress && (
        <section className="avatar-progress" aria-label={t('progress.show')}>
          <p>
            {t('progress.missions')}: <strong>{missionsFinished}</strong>
          </p>
          <p>
            {t('progress.spotOns')}: <strong>{profile.spotOns}</strong>
          </p>
          <p className="avatar-progress-note">{t('progress.note')}</p>
        </section>
      )}

      <button type="button" className="primary avatar-done" onClick={onDone}>
        {t('screen.done')}
      </button>
    </main>
  );
}

function ItemPicture({ itemId }: { itemId: string }) {
  if (itemId !== LANTERN_ID) return null;
  return (
    <svg className="avatar-item-picture" viewBox="-36 -8 72 72" aria-hidden="true" focusable="false">
      <rect x="-36" y="-8" width="72" height="72" rx="16" fill="var(--dusk)" />
      <Lantern />
    </svg>
  );
}
