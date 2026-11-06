// Sign in with a Cornell email code, and the leaderboard. Both are fixed-size panels.
import { useEffect, useRef, useState } from 'react';
import { sendCode, verifyCode, netidOf, signInWithGoogleTab } from '../auth/auth.js';
import { getLeaderboard, cornellDay } from '../data/api.js';

export function SignIn({ onDone, onClose, reason, beforeRedirect }) {
  const [step, setStep] = useState('google'); // google | netid -> code (email fallback)
  const google = () => {
    setMsg('');
    setBusy(true);
    beforeRedirect?.(); // keep the finished game in case the browser blocks the new tab
    signInWithGoogleTab()
      .then((u) => onDone(u))
      .catch((e) => {
        setMsg(e.message);
        setBusy(false);
      });
  };
  const [netid, setNetid] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => input.current?.focus(), [step]);

  const send = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      setEmail(await sendCode(netid));
      setStep('code');
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };
  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      onDone(await verifyCode(email, code));
    } catch (err) {
      setMsg(err.message);
      setBusy(false);
    }
  };

  return (
    <section className="panel modal signin pop-in">
      <div className="modal-head">
        <h2>Sign in</h2>
        <button className="close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      <p className="sub">{reason ?? 'Use your Cornell account to get on the leaderboard and compare with friends.'}</p>
      {step === 'google' ? (
        <div className="google-step">
          <button className="google-btn" onClick={google} disabled={busy}>
            <span className="g">G</span> {busy ? 'Finish in the new tab...' : 'Continue with Cornell Google'}
          </button>
          <button className="link" type="button" onClick={() => setStep('netid')}>
            Use an email code instead
          </button>
        </div>
      ) : step === 'netid' ? (
        <form onSubmit={send}>
          <div className="netid-field">
            <input
              ref={input}
              value={netid}
              onChange={(e) => setNetid(e.target.value)}
              placeholder="NetID"
              autoCapitalize="off"
              autoComplete="username"
              spellCheck="false"
              aria-label="Cornell NetID"
            />
            <span>@cornell.edu</span>
          </div>
          <button disabled={busy || !netid.trim()}>{busy ? 'Sending...' : 'Send code'}</button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <input
            ref={input}
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="Code from your email"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Sign-in code"
          />
          <button disabled={busy || code.length < 6}>{busy ? 'Checking...' : 'Sign in'}</button>
        </form>
      )}
      <p className={`signin-msg ${msg ? 'err' : ''}`}>
        {msg ||
          (step === 'google' ? (
            'Opens a new tab. Your game stays right here.'
          ) : step === 'code' ? (
            <>
              Code sent to <b>{email}</b>.{' '}
              <button className="link" type="button" onClick={() => setStep('netid')}>
                Change
              </button>{' '}
              ·{' '}
              <button className="link" type="button" onClick={send}>
                Resend
              </button>
            </>
          ) : (
            'We email you a code. No password.'
          ))}
      </p>
    </section>
  );
}

const ROWS = 10;

export function Leaderboard({ onClose, user, refreshKey }) {
  const [tab, setTab] = useState('today');
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    setRows(null);
    setErr('');
    getLeaderboard(tab === 'today' ? cornellDay() : null)
      .then((r) => alive && setRows(r))
      .catch((e) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [tab, refreshKey, user?.id]);

  const top = (rows ?? []).filter((r) => r.rank <= ROWS).slice(0, ROWS);
  const me = (rows ?? []).find((r) => r.is_me);
  const meOutside = me && !top.some((r) => r.is_me);

  return (
    <section className="panel modal leaderboard pop-in">
      <div className="modal-head">
        <h2>Leaderboard</h2>
        <button className="close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="lb-tabs" role="tablist">
        {['today', 'all'].map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`lb-tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
            {t === 'today' ? 'Today' : 'All time'}
          </button>
        ))}
      </div>
      <ol className="lb-rows">
        {Array.from({ length: ROWS }, (_, i) => {
          const r = top[i];
          return (
            <li key={i} className={`lb-row ${r?.is_me ? 'me' : ''} ${!r ? 'empty' : ''} ${i < 3 && r ? `podium p${i + 1}` : ''}`}>
              <span className="lb-rank">{r ? r.rank : i + 1}</span>
              <span className="lb-name">{r ? r.display_name || r.netid : rows ? '' : '...'}</span>
              <span className="lb-score">{r ? r.score : ''}</span>
            </li>
          );
        })}
      </ol>
      <div className={`lb-row me pinned ${meOutside ? '' : 'empty'}`}>
        {meOutside ? (
          <>
            <span className="lb-rank">{me.rank}</span>
            <span className="lb-name">{me.display_name || me.netid} (you)</span>
            <span className="lb-score">{me.score}</span>
          </>
        ) : (
          <span className="lb-name muted">
            {err ? err : !user ? 'Sign in to get ranked' : me ? `You're in the top ${ROWS}` : tab === 'today' ? 'Play today to get ranked' : 'Play to get ranked'}
          </span>
        )}
      </div>
    </section>
  );
}

export function AccountLine({ user, onSignIn, onSignOut }) {
  if (!user)
    return (
      <button className="secondary" onClick={onSignIn}>
        Sign in with Cornell Google
      </button>
    );
  return (
    <p className="account-line">
      Signed in as <b>{netidOf(user.email)}</b> ·{' '}
      <button className="link" onClick={onSignOut}>
        Sign out
      </button>
    </p>
  );
}
