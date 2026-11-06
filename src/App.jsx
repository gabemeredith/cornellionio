import { useEffect, useRef, useState } from 'react';
import Scene from './scene/Scene.jsx';
import { useGame } from './game/useGame.js';
import { SAMPLE_DAY } from './data/sample-daily.js';
import { pointsToSteps, TOWER_STEPS, SECONDS_PER_PROMPT } from './scoring/tiers.js';
import { isGuestMode, sendLoginLink, currentUser } from './auth/auth.js';

export default function App() {
  const [state, dispatch] = useGame(SAMPLE_DAY);
  const { phase, pending, total } = state;
  const steps = pointsToSteps(total);
  const cheer = phase === 'reveal' && pending?.points >= 85;

  return (
    <div id="app">
      <Scene steps={steps} phase={phase} cheer={cheer} />
      <div className="panel-wrap">
        {phase === 'title' && <Title onStart={() => dispatch({ type: 'START' })} />}
        {['answering', 'suspense', 'reveal'].includes(phase) && <Play state={state} dispatch={dispatch} steps={steps} />}
        {phase === 'results' && <Results state={state} steps={steps} onAgain={() => dispatch({ type: 'START' })} />}
      </div>
    </div>
  );
}

function Title({ onStart }) {
  return (
    <section className="panel">
      <h1>CORNELLION</h1>
      <p className="sub">The nicher your answer, the higher the bear climbs McGraw Tower.</p>
      <p className="sub">7 prompts · 25 seconds each · 161 steps to the chimes</p>
      <button onClick={onStart}>Climb</button>
      {!isGuestMode && <Login />}
    </section>
  );
}

function Play({ state, dispatch, steps }) {
  const { phase, idx, day, remaining, pending, total } = state;
  const prompt = day.prompts[idx];
  const [guess, setGuess] = useState('');
  const input = useRef(null);

  useEffect(() => {
    if (phase === 'answering') {
      setGuess('');
      input.current?.focus();
    }
  }, [phase, idx]);

  return (
    <section className="panel play">
      <div className="hud">
        <span>{idx + 1}/{day.prompts.length}</span>
        <span>{total} pts · {steps}/{TOWER_STEPS} steps</span>
        <span className={remaining <= 5 && phase === 'answering' ? 'low' : ''}>{phase === 'answering' ? remaining : '·'}</span>
      </div>
      <div className="timebar">
        <div style={{ width: `${(remaining / SECONDS_PER_PROMPT) * 100}%` }} />
      </div>
      <h2>{prompt.text}</h2>

      {phase === 'answering' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({ type: 'SUBMIT', guess });
          }}
        >
          <input
            ref={input}
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
            enterKeyHint="go"
            placeholder="Your answer"
          />
          <button>Go</button>
        </form>
      )}

      {phase === 'suspense' && (
        <div className="verdict suspense">
          <p className="guess">“{pending.guess || '...'}”</p>
          <p className="ticking">
            Asking the chimesmaster<span className="dots" />
          </p>
        </div>
      )}

      {phase === 'reveal' && <Reveal r={pending} />}
    </section>
  );
}

function Reveal({ r }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!r.points) return;
    let n = 0;
    const id = setInterval(() => {
      n = Math.min(r.points, n + Math.ceil(r.points / 12));
      setShown(n);
      if (n >= r.points) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [r]);

  if (!r.accepted)
    return (
      <div className="verdict miss">
        <p className="guess">“{r.guess || '(no answer)'}”</p>
        <p className="stamp">Not on the list</p>
      </div>
    );
  return (
    <div className={`verdict tier-${r.tier.id}`}>
      <p className="guess">{r.answer}</p>
      <p className="stamp">{r.tier.name}</p>
      <p className="points">+{shown}</p>
    </div>
  );
}

function Results({ state, steps, onAgain }) {
  return (
    <section className="panel">
      <h2>{steps >= TOWER_STEPS ? 'You rang the chimes!' : 'Summit report'}</h2>
      <p>{state.total} pts · {steps} of {TOWER_STEPS} steps up McGraw Tower</p>
      <ol className="recap">
        {state.results.map((r, i) => (
          <li key={i}>
            <b>{r.prompt}</b>
            <br />
            {r.guess || '(no answer)'} → {r.accepted ? <span className={`tier-${r.tier.id}`}>{r.tier.name} +{r.points}</span> : '0'}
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
