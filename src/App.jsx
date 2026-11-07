import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Scene from './scene/Scene.jsx';
import { useViewport, computeCamera, panelPlacement, travelSeconds } from './scene/camera.js';
import { crossed } from './scene/landmarks.js';
import { Hud, Ruler, LandmarkToast } from './ui/Hud.jsx';
import Celebrate, { TIER_COLOR } from './ui/Celebrate.jsx';
import ScoreCurve from './ui/ScoreCurve.jsx';
import { useGame } from './game/useGame.js';
import { DAY, today } from './data/bank.js';
import { isAcceptable } from './scoring/index.js';
import { TIERS, stepsFor, TOWER_STEPS, SECONDS_PER_PROMPT } from './scoring/tiers.js';
import { isGuestMode, currentUser, onAuthChange, signOut, stashPendingGame, takePendingGame } from './auth/auth.js';
import { SignIn, Leaderboard, AccountLine } from './ui/Account.jsx';
import { submitGame, toSubmission, cornellDay } from './data/api.js';
import { track } from './data/track.js';
import { sfx, isMuted, setMuted } from './audio/sfx.js';
import { TIER_LINES, MISS_LINES, pick } from './game/copy.js';
import { shareText, shareResult, emojiRow } from './game/share.js';

const RARITY = Object.keys(TIERS);
const rarityOf = (tier) => (tier ? RARITY.indexOf(tier.id) : -1);

// Plays a little "press" on any element (Web Animations API, no remount, keeps focus).
const bump = (el, frames, ms) => el?.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });

export default function App() {
  const [state, dispatch] = useGame(DAY);
  const { phase, pending, total } = state;
  // Where the bear SHOULD be vs where it IS. On the top two tiers the bear waits for the banner
  // to clear, then rockets up, so the climb is the climax instead of hiding behind the banner.
  const targetSteps = stepsFor(state.results);
  const lastTier = state.results[state.results.length - 1]?.tier?.id;
  const [steps, setSteps] = useState(0);
  useEffect(() => {
    if (targetSteps <= steps) return setSteps(targetSteps);
    const wait = { TOUCHDOWN: 1300, CORNELLIAN: 1800 }[lastTier] ?? 250;
    const id = setTimeout(() => setSteps(targetSteps), wait);
    return () => clearTimeout(id);
  }, [targetSteps]);
  const rarity = rarityOf(pending?.tier);
  const cheer = phase === 'reveal' && rarity >= 4;

  // fx: a stream of "moments" the scene and panels react to.
  const [fx, setFx] = useState({ n: 0 });

  // How much of the screen bottom the panel covers, so the phone camera keeps the bear above it.
  const wrapRef = useRef(null);
  const [occlude, setOcclude] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setOcclude(window.innerHeight - el.getBoundingClientRect().top));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const emit = useCallback((kind, extra = {}) => setFx((f) => ({ ...extra, kind, n: f.n + 1 })), []);

  useEffect(() => {
    if (state.missKey) {
      sfx.miss();
      emit('miss');
    }
  }, [state.missKey]);
  useEffect(() => {
    if (state.nudgeKey) {
      sfx.dupe();
      emit('dupe');
    }
  }, [state.nudgeKey]);
  useEffect(() => {
    if (phase === 'checking') sfx.check();
    if (phase === 'reveal') {
      if (pending.timedOut) {
        sfx.timeout();
        emit('timeout');
      } else {
        sfx.hit(rarity);
        sfx.reveal(rarity);
        emit('reveal', { rarity, points: pending.points, tierId: pending.tier.id });
      }
    }
  }, [phase, state.idx]);
  useEffect(() => {
    if ((phase === 'answering' || phase === 'checking') && state.remaining <= 5 && state.remaining > 0) sfx.tick(state.remaining <= 3);
  }, [state.remaining]);

  const vp = useViewport();
  const cam = computeCamera({ vp, phase, steps, occlude });
  const place = panelPlacement(cam);

  // Travel time scales with how far the bear climbs. Computed during render so the camera,
  // bear, and ruler all start moving in the same frame with the same duration.
  const lastSteps = useRef(steps);
  const dur = useRef(1.5);
  const rocket = useRef(false);
  if (steps !== lastSteps.current) {
    const delta = steps - lastSteps.current;
    rocket.current = delta > 0 && (lastTier === 'TOUCHDOWN' || lastTier === 'CORNELLIAN');
    dur.current = rocket.current ? 1.7 : travelSeconds(delta);
    lastSteps.current = steps;
  }
  // On a rocket climb the camera trails the bear, so you SEE it race up the screen.
  const camDur = rocket.current ? dur.current * 1.45 : dur.current;

  // Landmark banner: shown as the bear arrives past it.
  const [toast, setToast] = useState(null);
  const prevForToast = useRef(steps);
  useEffect(() => {
    const hit = crossed(prevForToast.current, steps);
    prevForToast.current = steps;
    if (hit) {
      // The climb itself starts after the big banner, so this lands mid-climb on its own.
      const delay = dur.current * 650;
      setToast({ ...hit, n: Date.now(), delay });
      setTimeout(() => sfx.landmark(), delay);
    }
  }, [steps]);
  const inPlay = ['answering', 'checking', 'suspense', 'reveal'].includes(phase);

  // ---- account + leaderboard ----
  const [user, setUser] = useState(null);
  const [modal, setModal] = useState(null); // 'signin' | 'leaderboard' | null
  const [save, setSave] = useState({ status: 'idle' }); // idle | saving | saved | already | signin | error
  useEffect(() => {
    currentUser().then(async (u) => {
      setUser(u);
      // Came back from a same-page sign-in (new tab was blocked): save the game we stashed.
      const pending = takePendingGame();
      if (u && pending?.dayKey === cornellDay()) {
        await submitGame(pending.dayKey, pending.submission).catch(() => {});
        setModal('leaderboard');
      }
    });
    // Also fires when the sign-in tab finishes, since Supabase syncs sessions across tabs.
    return onAuthChange(setUser);
  }, []);

  // Save the finished game once (now, or right after the player signs in on the results screen).
  useEffect(() => {
    if (phase !== 'results' || isGuestMode) return;
    if (!user) return setSave({ status: 'signin' });
    if (['saving', 'saved', 'already'].includes(save.status)) return;
    setSave({ status: 'saving' });
    submitGame(state.day.key, toSubmission(state.day, state.results))
      .then((r) => setSave(r.alreadyPlayed ? { status: 'already' } : { status: 'saved', ...r }))
      .catch((e) => setSave({ status: 'error', msg: e.message }));
  }, [phase, user?.id]);

  // Funnel: one 'visit' per page load, one 'finish' each time the results screen appears.
  useEffect(() => track('visit'), []);
  useEffect(() => {
    if (phase === 'results') track('finish', total);
  }, [phase]);

  const start = () => {
    track('start');
    sfx.start();
    setSave({ status: 'idle' });
    setModal(null);
    dispatch({ type: 'START', day: today() });
  };
  const account = {
    user,
    onSignIn: () => setModal('signin'),
    onSignOut: () => signOut(),
    onLeaderboard: () => setModal('leaderboard'),
  };

  return (
    <div id="app">
      <Scene steps={steps} phase={phase} cheer={cheer} fx={fx} cam={cam} dur={dur.current} camDur={camDur} rocket={rocket.current} />
      {(inPlay || (phase === 'results' && cam.wide)) && (
        <Hud steps={steps} total={total} results={state.results} idx={state.idx} count={state.day.prompts.length} dur={dur.current} />
      )}
      {inPlay && <Ruler cam={cam} steps={steps} dur={camDur} wide={cam.wide} />}
      <LandmarkToast toast={toast} />
      <Celebrate fx={fx} />
      {!(phase === 'results' && !cam.wide) && <MuteButton />}
      <div
        className={`panel-wrap ${phase === 'results' ? 'results-wrap' : ''}`}
        ref={wrapRef}
        style={place && phase !== 'results' ? { left: place.left, width: place.width } : undefined}
      >
        {phase === 'title' && <Title onStart={start} account={account} />}
        {['answering', 'checking', 'suspense', 'reveal'].includes(phase) && (
          <Play state={state} dispatch={dispatch} steps={steps} emit={emit} />
        )}
        {phase === 'results' && <Results state={state} steps={targetSteps} onAgain={start} save={save} account={account} />}
      </div>
      {modal && (
        <div className="modal-wrap" onClick={(e) => e.target === e.currentTarget && setModal(null)}>
          {modal === 'signin' && (
            <SignIn
              reason={phase === 'results' ? `Sign in to put your ${total} points on the leaderboard.` : undefined}
              beforeRedirect={() => phase === 'results' && stashPendingGame({ dayKey: state.day.key, submission: toSubmission(state.day, state.results) })}
              onClose={() => setModal(null)}
              onDone={(u) => {
                setUser(u);
                track('signin');
                setModal(phase === 'results' ? 'leaderboard' : null);
              }}
            />
          )}
          {modal === 'leaderboard' && <Leaderboard user={user} onClose={() => setModal(null)} refreshKey={save.status} />}
        </div>
      )}
    </div>
  );
}

function MuteButton() {
  const [muted, set] = useState(isMuted());
  return (
    <button
      className="mute"
      aria-label={muted ? 'Unmute sound' : 'Mute sound'}
      onClick={() => {
        setMuted(!muted);
        set(!muted);
      }}
    >
      {muted ? 'SOUND OFF' : 'SOUND ON'}
    </button>
  );
}

function Title({ onStart, account }) {
  return (
    <section className="panel pop-in">
      <h1>CORNELLION</h1>
      <p className="sub">The nicher your answer, the higher the bear climbs McGraw Tower.</p>
      <p className="sub">7 prompts · 25 seconds each · guess as many times as you want</p>
      <div className="title-actions">
        <button onClick={onStart}>Climb</button>
        {!isGuestMode && (
          <button className="secondary" onClick={account.onLeaderboard}>
            Leaderboard
          </button>
        )}
      </div>
      {!isGuestMode && <AccountLine {...account} />}
      <p className="disclaimer">Fan-made game. Not affiliated with Cornell University.</p>
    </section>
  );
}

function Play({ state, dispatch, steps, emit }) {
  const { phase, idx, day, remaining, pending, total, misses } = state;
  const prompt = day.prompts[idx];
  const [guess, setGuess] = useState('');
  const input = useRef(null);
  const panel = useRef(null);
  const [note, setNote] = useState(null); // {text, kind, key}
  const guessing = phase === 'answering' || phase === 'checking';

  // New prompt: clear and focus, and drop the panel in.
  useEffect(() => {
    setGuess('');
    setNote(null);
    input.current?.focus();
    bump(panel.current, [{ transform: 'translateY(-14px) rotateX(18deg)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], 380);
  }, [idx]);

  // Wrong answer: SLAM. The box drops, squashes, tips back in 3D, shakes, flashes red.
  useEffect(() => {
    if (!state.missKey) return;
    setGuess('');
    const lm = state.lastMiss;
    const text =
      {
        closed: `RIP ${lm?.answer}. It closed.`,
        faculty: `${lm?.answer} taught here, but isn't an alum`,
        wrong_school: `${lm?.answer}? Wrong school. Try again`,
        not_building: `${lm?.answer} is on the quad, but isn't a building`,
      }[lm?.reject] ?? pick(MISS_LINES);
    setNote({ text, kind: 'miss', key: state.missKey });
    input.current?.focus();
    const touch = window.matchMedia('(pointer: coarse)').matches;
    bump(
      panel.current,
      touch
        ? // phones: a small side-to-side "no" on the box only, so the screen never feels like it moved
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)', offset: 0.25 }, { transform: 'translateX(5px)', offset: 0.55 }, { transform: 'translateX(-2px)', offset: 0.8 }, { transform: 'none' }]
        : [
            { transform: 'translateY(0) rotateX(0) scale(1)' },
            { transform: 'translateY(8px) rotateX(-10deg) scale(1.02, 0.95)', offset: 0.16 },
            { transform: 'translateY(-3px) rotateX(4deg) scale(0.99, 1.02)', offset: 0.34 },
            { transform: 'translateX(-7px)', offset: 0.5 },
            { transform: 'translateX(5px)', offset: 0.66 },
            { transform: 'translateX(-2px)', offset: 0.82 },
            { transform: 'none' },
          ],
      touch ? 360 : 480,
    );
    bump(panel.current, [{ borderColor: '#ff5a5a', boxShadow: '0 0 0 3px #ff5a5a66, 6px 8px 0 #7a1010' }, {}], 700);
  }, [state.missKey]);

  // Correct answer: the whole panel pops and glows in the tier color.
  useEffect(() => {
    if (phase !== 'reveal' || !pending?.accepted) return;
    const c = TIER_COLOR[pending.tier.id];
    if (pending.tier.id === 'FRESHMAN') {
      // a little deflate: the box sags, no glow
      bump(panel.current, [{ transform: 'scale(1)' }, { transform: 'scale(0.97) translateY(4px)', offset: 0.4 }, { transform: 'scale(1)' }], 700);
      return;
    }
    const big = 1.03 + rarityOf(pending.tier) * 0.012;
    bump(panel.current, [{ transform: 'scale(1)' }, { transform: `scale(${big})`, offset: 0.25 }, { transform: 'scale(0.995)', offset: 0.6 }, { transform: 'scale(1)' }], 520);
    bump(panel.current, [{ borderColor: c, boxShadow: `0 0 0 4px ${c}88, 0 0 40px ${c}aa` }, {}], 1400);
  }, [phase, idx]);

  // Autocorrect suggestion: put the corrected name in the box; Enter again confirms.
  useEffect(() => {
    if (!state.suggestKey || !state.suggestion) return;
    setGuess(state.suggestion.to);
    setNote({ kind: 'suggest', key: `s${state.suggestKey}`, from: state.suggestion.from, to: state.suggestion.to });
    input.current?.focus();
    sfx.check();
  }, [state.suggestKey]);

  // Repeat guess: a small "nuh-uh" wiggle on the input.
  useEffect(() => {
    if (!state.nudgeKey) return;
    setNote({ text: 'Already tried that', kind: 'dupe', key: `d${state.nudgeKey}` });
    bump(input.current, [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], 260);
  }, [state.nudgeKey]);

  // Heartbeat in the last 3 seconds.
  useEffect(() => {
    if (guessing && remaining <= 3 && remaining > 0) bump(panel.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.025)' }, { transform: 'scale(1)' }], 260);
  }, [remaining]);

  const onType = (e) => {
    setGuess(e.target.value);
    if (state.suggestion) {
      dispatch({ type: 'EDIT' }); // they're editing instead of confirming
      setNote(null);
    }
    sfx.type();
    emit('type');
    bump(input.current, [{ transform: 'translateY(0)' }, { transform: 'translateY(1px)' }, { transform: 'translateY(0)' }], 90);
  };

  const urgent = guessing && remaining <= 5;

  return (
    <section ref={panel} className={`panel play ${urgent ? 'urgent' : ''}`}>
      <div className="hud">
        <span>PROMPT {idx + 1} OF {day.prompts.length}</span>
        <span className={urgent ? 'low' : ''}>{guessing ? remaining : '·'}</span>
      </div>
      <div className={`timebar ${urgent ? 'danger' : ''}`}>
        <div style={{ width: `${(remaining / SECONDS_PER_PROMPT) * 100}%` }} />
      </div>
      <div className={`play-body ${phase === 'suspense' || phase === 'reveal' ? 'overlaid' : ''}`}>
      <h2 className="prompt-text">{prompt.text}</h2>

      <div className="stage">
      {guessing && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (phase !== 'answering' || !guess.trim()) return;
              sfx.submit();
              dispatch({ type: 'SUBMIT', guess });
            }}
          >
            <div className={`field ${phase === 'checking' ? 'checking' : ''}`}>
              <input
                ref={input}
                value={guess}
                onChange={onType}
                readOnly={phase === 'checking'}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck="false"
                enterKeyHint="go"
                placeholder={misses.length ? 'Try another...' : 'Your answer'}
              />
            </div>
            <button disabled={phase === 'checking'} className={state.suggestion ? 'confirm' : ''}>
              {phase === 'checking' ? '...' : state.suggestion ? 'Yes' : 'Go'}
            </button>
          </form>
          <div className="feedback">
            {note?.kind === 'suggest' ? (
              <p key={note.key} className="note-line suggest" title={`“${note.from}” → ${note.to}`}>
                <span className="how">Did you mean</span> <b>{note.to}</b>
                <span className="how">?</span>
              </p>
            ) : note ? (
              <p key={note.key} className={`note-line ${note.kind}`}>
                {note.text}
              </p>
            ) : (
              <p className="note-line hint-line">Any real answer counts. Rarer answers climb higher.</p>
            )}
            <ul className="misses" aria-label="wrong guesses">
              {[...misses].reverse().map((m, i) => (
                <li key={m + i}>{m}</li>
              ))}
            </ul>
          </div>
        </>
      )}


      </div>
      {phase === 'suspense' && <Suspense guess={pending.guess} />}
      {phase === 'reveal' && <Reveal r={pending} />}
      </div>
    </section>
  );
}

// Slot-machine tier roll that slows down before the verdict.
function Suspense({ guess }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    let alive = true, delay = 55, k = Math.floor(Math.random() * RARITY.length);
    const step = () => {
      if (!alive) return;
      k = (k + 1 + Math.floor(Math.random() * 2)) % RARITY.length;
      setI(k);
      sfx.roll();
      delay *= 1.16;
      setTimeout(step, delay);
    };
    step();
    return () => {
      alive = false;
    };
  }, []);
  const t = TIERS[RARITY[i]];
  return (
    <div className="verdict suspense">
      <p className="guess">“{guess}”</p>
      <p className={`roll tier-${t.id}`}>{t.name}</p>
      <p className="ticking">
        Asking the chimesmaster<span className="dots" />
      </p>
    </div>
  );
}

function Reveal({ r }) {
  const [shown, setShown] = useState(0);
  const line = useMemo(() => (r.tier ? pick(TIER_LINES[r.tier.id]) : ''), [r]);
  useEffect(() => {
    if (!r.points) return;
    let n = 0;
    const id = setInterval(() => {
      n = Math.min(r.points, n + Math.ceil(r.points / 14));
      setShown(n);
      if (n >= r.points) clearInterval(id);
    }, 35);
    return () => clearInterval(id);
  }, [r]);

  if (r.timedOut)
    return (
      <div className="verdict miss">
        <p className="stamp">Time's up!</p>
        {r.suggestion && (
          <p className="hint">
            A true Cornellian would've said <b>{r.suggestion}</b>
          </p>
        )}
      </div>
    );
  return (
    <div className={`verdict hit tier-${r.tier.id} rarity-${rarityOf(r.tier)}`} style={{ '--tc': TIER_COLOR[r.tier.id] }}>
      <div className="sunburst" />
      <div className="shockwave" />
      <p className="guess">
        {r.answer}
        {r.corrected && <span className="corrected"> (from “{r.guess}”)</span>}
      </p>
      <p className="stamp">{r.tier.name}</p>
      <p className={`points ${shown === r.points ? 'done' : ''}`}>+{shown}</p>
      <p className="line">{line}</p>
    </div>
  );
}

// Krillion-style ending: score, a tier-colored row you can share, and EVERY answer per prompt.
const TIER_ORDER = ['CORNELLIAN', 'TOUCHDOWN', 'GRIZZLY', 'SCHOOLER', 'FRESHMAN', 'BEARLY'];

function Results({ state, steps, onAgain, save, account }) {
  const [tab, setTab] = useState(0);
  const { results, day, total } = state;
  const r = results[tab];
  const prompt = day.prompts[tab];
  const vp = useViewport();
  const slots = vp.w >= 700 ? 4 : 3; // same count on every tab, so the table never changes size

  const [shareMsg, setShareMsg] = useState('');
  const share = async () => {
    const how = await shareResult(shareText({ dayKey: state.day.key, total, steps, results }));
    if (how === 'shared' || how === 'copied') track('share'); // counts real shares, not cancelled ones
    if (how === 'shared' || how === 'cancelled') return;
    setShareMsg(how === 'copied' ? 'Copied! Paste it in your group chat' : "Couldn't copy. Screenshot it instead");
    setTimeout(() => setShareMsg(''), 2600);
  };

  return (
    <section className="panel results pop-in">
      <div className="results-head">
        <div>
          <h2>{steps >= TOWER_STEPS ? 'You rang the chimes!' : 'Summit report'}</h2>
          <p className="sub">
            {steps} of {TOWER_STEPS} steps up McGraw Tower
          </p>
          <p className="emoji-row" aria-label="your result row">{emojiRow(results)}</p>
        </div>
        <div className="big-score">
          {total}
          <small>pts</small>
        </div>
      </div>

      <ScoreCurve dayKey={state.day.key} total={total} refreshKey={save.status} />

      <SaveLine save={save} total={total} account={account} />

      <div className="result-tabs" role="tablist">
        {results.map((x, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={tab === i}
            className={`rtab ${tab === i ? 'on' : ''} ${x.accepted ? `tier-bg-${x.tier.id}` : 'missed'}`}
            onClick={() => setTab(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="result-body" key={tab /* resets row pages per tab */}>
        <h3>{prompt.text}</h3>
        <p className="you-said">
          {r.accepted ? (
            <>
              You said <b className={`tier-${r.tier.id}`}>{r.answer}</b> · {r.tier.name} +{r.points}
            </>
          ) : (
            <span className="miss-text">Time's up, no answer</span>
          )}
        </p>
        <ul className="misses small" aria-label="wrong guesses">
          {(r.misses ?? []).map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
        <div className="tier-table" style={{ '--slots': slots }}>
          {TIER_ORDER.map((t) => (
            <TierRow
              key={t}
              tier={TIERS[t]}
              answers={prompt.answers.filter((a) => a.tier === t && isAcceptable(a))}
              mineId={r.answerId}
              k={slots}
            />
          ))}
        </div>
      </div>

      {shareMsg && <div className="share-toast">{shareMsg}</div>}
      <div className="results-actions">
        <button onClick={onAgain}>Climb again</button>
        {!isGuestMode && (
          <button className="secondary" onClick={account.onLeaderboard}>
            Leaderboard
          </button>
        )}
        <button className="gold share-btn" onClick={share}>
          Share
        </button>
      </div>
    </section>
  );
}

// One tier = one fixed row: label + exactly k slots. Your answer goes first. If a tier has
// more answers than fit, the last slot pages through them, so the row never grows.
function TierRow({ tier, answers, mineId, k }) {
  const [page, setPage] = useState(0);
  const ordered = [...answers].sort((a, b) => (b.id === mineId) - (a.id === mineId));
  const paged = ordered.length > k;
  const per = paged ? k - 1 : k;
  const pages = Math.max(1, Math.ceil(ordered.length / per));
  const items = ordered.slice(page * per, page * per + per);
  const cells = [...items, ...Array(per - items.length).fill(null)];
  return (
    <div className="tier-row">
      <div className={`tier-label tier-${tier.id}`}>
        <span>{tier.name}</span>
        <small>
          +{tier.points} · {answers.length}
        </small>
      </div>
      {cells.map((a, i) =>
        a ? (
          <span key={a.id} title={a.canonical} className={`achip ${a.id === mineId ? `mine tier-bg-${tier.id}` : ''}`}>
            {a.id === mineId && '★ '}
            {a.canonical}
          </span>
        ) : (
          <span key={`e${i}`} className="achip empty" aria-hidden="true" />
        ),
      )}
      {paged && (
        <button className="achip pager" onClick={() => setPage((page + 1) % pages)} aria-label={`more ${tier.name} answers`}>
          {page + 1}/{pages} ▸
        </button>
      )}
    </div>
  );
}

// One fixed-height line that says what happened to your score.
function SaveLine({ save, total, account }) {
  if (isGuestMode) return <div className="compare-card empty" />;
  const text = {
    idle: '',
    saving: 'Saving your climb...',
    saved: `Saved to the leaderboard · #${save.rank} today`,
    already: 'You already climbed today. Only your first climb counts.',
    error: `Couldn't save: ${save.msg}`,
  }[save.status];
  if (save.status === 'signin')
    return (
      <div className="compare-card">
        <div>
          <b>See how you stack up</b>
          <span>Sign in with your Cornell Google account to put {total} pts on today's leaderboard.</span>
        </div>
        <button className="gold" onClick={account.onSignIn}>
          Sign in
        </button>
      </div>
    );
  return (
    <div className={`compare-card ${save.status}`}>
      <div>
        <b>{save.status === 'saved' ? `#${save.rank} today` : save.status === 'already' ? 'Already on the board' : 'Leaderboard'}</b>
        <span className="save-line">{text}</span>
      </div>
      <button className="secondary" onClick={account.onLeaderboard}>
        View
      </button>
    </div>
  );
}
