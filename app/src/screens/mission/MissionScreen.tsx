import { useState } from 'react';
import type { MessageStep, Mission, RewardItem } from '../../contracts/content';
import type { MissionAction, MissionSession } from '../../contracts/game';
import { useNamespaceText } from '../../i18n';
import Result from '../Result';
import StepHeading from '../StepHeading';
import Decision from './Decision';
import Feedback from './Feedback';
import MessageCard from './MessageCard';
import StoryStep from './StoryStep';
import Visitor from './Visitor';
import '../screens.css';

interface MissionScreenProps {
  readonly mission: Mission;
  readonly session: MissionSession;
  readonly reward: RewardItem | null;
  readonly onAction: (action: MissionAction) => void;
  readonly onLeave: () => void;
  readonly onHelp: () => void;
  readonly sound: boolean;
  readonly onSound: () => void;
  /** Used by the result view. Leaves the mission when not given. */
  readonly onSeeAvatar?: () => void;
  readonly onPlayNext?: (() => void) | undefined;
  readonly onPlayAgain?: (() => void) | undefined;
}

export default function MissionScreen(props: MissionScreenProps) {
  const { mission, session, reward, onAction, onLeave } = props;
  const t = useNamespaceText('mission');
  const index = mission.steps.findIndex((step) => step.id === session.stepId);
  const step = mission.steps[index];
  const messageSteps = mission.steps.filter((item) => item.type === 'message');

  let view;
  if (!step || session.phase === 'finished') {
    view = <StepHeading>{t(step ? 'end' : 'gone')}</StepHeading>;
  } else if (step.type === 'summary') {
    view = (
      <Result
        step={step}
        session={session}
        onAction={onAction}
        messages={messageSteps.map((item) => item.message)}
        reward={reward}
        onHelp={props.onHelp}
        onSeeAvatar={props.onSeeAvatar ?? onLeave}
        {...(props.onPlayNext ? { onPlayNext: props.onPlayNext } : {})}
        {...(props.onPlayAgain ? { onPlayAgain: props.onPlayAgain } : {})}
      />
    );
  } else if (step.type === 'story') {
    view = <StoryStep key={step.id} step={step} session={session} onAction={onAction} />;
  } else {
    view = (
      <MessageView
        key={step.id}
        step={step}
        session={session}
        onAction={onAction}
        number={messageSteps.indexOf(step) + 1}
        total={messageSteps.length}
        nextIsVisitor={mission.steps[index + 1]?.type === 'message'}
      />
    );
  }

  return (
    <main className="screen mission">
      <div className="top-bar">
        <button type="button" className="quiet" onClick={onLeave}>
          <span aria-hidden="true">← </span>
          {t('leave')}
        </button>
        <button type="button" className="sound-toggle" aria-pressed={props.sound} onClick={props.onSound}>
          <span aria-hidden="true">{props.sound ? '🔊 ' : '🔇 '}</span>
          {t('sound')}
        </button>
      </div>
      {view}
    </main>
  );
}

function moodAfter(session: MissionSession) {
  const kind = session.phase === 'reacting' ? session.outcome.kind : null;
  if (kind === 'fooled') return 'dancing';
  return kind === 'trusted-genuine' ? 'happy' : 'puzzled';
}

interface MessageViewProps {
  readonly step: MessageStep;
  readonly session: MissionSession;
  readonly onAction: (action: MissionAction) => void;
  readonly number: number;
  readonly total: number;
  readonly nextIsVisitor: boolean;
}

function MessageView({ step, session, onAction, number, total, nextIsVisitor }: MessageViewProps) {
  const t = useNamespaceText('mission');
  const [last, setLast] = useState({ phase: session.phase, retries: 0 });
  if (last.phase !== session.phase) {
    const retried = last.phase === 'reacting' && session.phase === 'deciding';
    setLast({ phase: session.phase, retries: last.retries + (retried ? 1 : 0) });
  }
  const props = { step, session, onAction };
  const reacting = session.phase === 'reacting';
  const { costume, trickster } = step.message;
  const visitor = reacting ? (
    <Visitor costume={costume} unmasked={trickster} mood={moodAfter(session)} />
  ) : (
    <Visitor costume={costume} mood={session.paused ? 'breathing' : 'waiting'} />
  );

  return (
    <>
      <p className="progress">
        {t('progress').replace('{n}', String(number)).replace('{total}', String(total))}
      </p>
      <StepHeading focusKey={last.retries}>{t('knock')}</StepHeading>
      <div className={reacting ? 'doorstep reacting' : 'doorstep'}>
        <div className="doorstep-visitor">{visitor}</div>
        <div className="doorstep-message">
          <MessageCard {...props} />
        </div>
        {/* The result replaces the choices, so it appears where the player just tapped. */}
        <div className="doorstep-answer">
          {reacting ? (
            <Feedback {...props} picture={visitor} nextIsVisitor={nextIsVisitor} />
          ) : (
            <Decision {...props} />
          )}
        </div>
      </div>
    </>
  );
}
