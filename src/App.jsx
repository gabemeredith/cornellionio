import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Scene from './scene/Scene.jsx';
import { useViewport, computeCamera, panelPlacement } from './scene/camera.js';
import { useGame } from './game/useGame.js';
import { SAMPLE_DAY } from './data/sample-daily.js';
import { TIERS, pointsToSteps, TOWER_STEPS, SECONDS_PER_PROMPT } from './scoring/tiers.js';
import { isGuestMode, sendLoginLink, currentUser } from './auth/auth.js';
import { sfx, isMuted, setMuted } from './audio/sfx.js';
import { TIER_LINES, MISS_LINES, pick } from './game/copy.js';

const RARITY = Object.keys(TIERS);
const rarityOf = (tier) => (tier ? RARITY.indexOf(tier.id) : -1);

// Plays a little "press" on any element (Web Animations API, no remount, keeps focus).
const bump = (el, frames, ms) => el?.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });

export default function App() {
  const [state, dispatch] = useGame(SAMPLE_DAY);
  const { phase, pending, total } = state;
  const steps = pointsToSteps(total);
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

  return (
    <div id="app">
      <Scene steps={steps} phase={phase} cheer={cheer} fx={fx} cam={cam} />
      <MuteButton />
      <div className="panel-wrap" ref={wrapRef} style={place ? { left: place.left, width: place.width } : undefined}>
        {phase === 'title' && (
          <Title
            onStart={() => {
              sfx.start();
              dispatch({ type: 'START' });
            }}
          />
        )}
        {['answering', 'checking', 'suspense', 'reveal'].includes(phase) && (
          <Play state={state} dispatch={dispatch} steps={steps} emit={emit} />
        )}
        {phase === 'results' && <Results state={state} steps={steps} onAgain={() => dispatch({ type: 'START' })} />}
      </div>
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

function Title({ onStart }) {
  return (
    <section className="panel pop-in">
      <h1>CORNELLION</h1>
      <p className="sub">The nicher your answer, the higher the bear climbs McGraw Tower.</p>
      <p className="sub">7 prompts · 25 seconds each · guess as many times as you want</p>
      <button onClick={onStart}>Climb</button>
      {!isGuestMode && <Login />}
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
    setNote({ text: pick(MISS_LINES), kind: 'miss', key: state.missKey });
    input.current?.focus();
    bump(
      panel.current,
      [
        { transform: 'translateY(0) rotateX(0) scale(1)' },
        { transform: 'translateY(12px) rotateX(-14deg) scale(1.03, 0.93)', offset: 0.16 },
        { transform: 'translateY(-4px) rotateX(6deg) scale(0.99, 1.03)', offset: 0.34 },
        { transform: 'translateX(-9px) rotateZ(-1deg)', offset: 0.5 },
        { transform: 'translateX(7px) rotateZ(0.8deg)', offset: 0.66 },
        { transform: 'translateX(-3px)', offset: 0.82 },
        { transform: 'none' },
      ],
      520,
    );
    bump(panel.current, [{ borderColor: '#ff5a5a', boxShadow: '0 0 0 3px #ff5a5a66, 6px 8px 0 #7a1010' }, {}], 700);
  }, [state.missKey]);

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
    sfx.type();
    emit('type');
    bump(input.current, [{ transform: 'translateY(0)' }, { transform: 'translateY(1px)' }, { transform: 'translateY(0)' }], 90);
  };

  const urgent = guessing && remaining <= 5;

  return (
    <section ref={panel} className={`panel play ${urgent ? 'urgent' : ''}`}>
      <div className="hud">
        <span>{idx + 1}/{day.prompts.length}</span>
        <span className="score">
          {total} pts · {steps}/{TOWER_STEPS} steps
        </span>
        <span className={urgent ? 'low' : ''}>{guessing ? remaining : '·'}</span>
      </div>
      <div className={`timebar ${urgent ? 'danger' : ''}`}>
        <div style={{ width: `${(remaining / SECONDS_PER_PROMPT) * 100}%` }} />
      </div>
      <h2>{prompt.text}</h2>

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
            <button disabled={phase === 'checking'}>{phase === 'checking' ? '...' : 'Go'}</button>
          </form>
          <div className="feedback">
            {note && (
              <p key={note.key} className={`note-line ${note.kind}`}>
                {note.text}
              </p>
            )}
            {misses.length > 0 && (
              <ul className="misses">
                {misses.map((m, i) => (
                  <li key={m + i}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {phase === 'suspense' && <Suspense guess={pending.guess} />}
      {phase === 'reveal' && <Reveal r={pending} />}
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
    <div className={`verdict tier-${r.tier.id} rarity-${rarityOf(r.tier)}`}>
      <p className="guess">{r.answer}</p>
      <p className="stamp">{r.tier.name}</p>
      <p className="points">+{shown}</p>
      <p className="line">{line}</p>
    </div>
  );
}

function Results({ state, steps, onAgain }) {
  return (
    <section className="panel pop-in">
      <h2>{steps >= TOWER_STEPS ? 'You rang the chimes!' : 'Summit report'}</h2>
      <p>
        {state.total} pts · {steps} of {TOWER_STEPS} steps up McGraw Tower
      </p>
      <ol className="recap">
        {state.results.map((r, i) => (
          <li key={i}>
            <b>{r.prompt}</b>
            <br />
            {r.timedOut ? (
              <span className="miss-text">time's up{r.suggestion ? ` (try ${r.suggestion})` : ''}</span>
            ) : (
              <>
                {r.guess} → <span className={`tier-${r.tier.id}`}>{r.tier.name} +{r.points}</span>
              </>
            )}
            {r.misses?.length > 0 && <span className="miss-count"> · {r.misses.length} miss{r.misses.length > 1 ? 'es' : ''}</span>}
          </li>
        ))}
      </ol>
      <button onClick={onAgain}>Climb again</button>
    </section>
  );
}

function Login() {
  const [user, setUser] = useState(null);
  const [netid, setNetid] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    currentUser().then(setUser);
  }, []);
  if (user) return <p className="sub">Signed in as {user.email}</p>;
  return (
    <div className="login">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            setMsg(`Check ${await sendLoginLink(netid)} for your login link.`);
          } catch (err) {
            setMsg(err.message);
          }
        }}
      >
        <input value={netid} onChange={(e) => setNetid(e.target.value)} placeholder="NetID (abc123)" autoCapitalize="off" />
        <button>Log in</button>
      </form>
      <p className="sub">{msg}</p>
    </div>
  );
}
