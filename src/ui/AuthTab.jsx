// What the sign-in tab shows after Google sends you back: a short status, then it closes itself.
import { useEffect, useState } from 'react';
import { finishAuthTab } from '../auth/auth.js';

export default function AuthTab() {
  const [state, setState] = useState({ msg: 'Signing you in...', ok: null });
  useEffect(() => {
    finishAuthTab().then((err) => {
      if (err) return setState({ msg: err, ok: false });
      setState({ msg: 'Signed in! Back to the climb...', ok: true });
      // A tab the game opened can close itself. If the browser refuses, the message stays.
      setTimeout(() => window.close(), 700);
    });
  }, []);
  return (
    <div className="auth-tab">
      <section className={`panel ${state.ok === false ? 'err' : ''}`}>
        <h1>CORNELLION</h1>
        <p>{state.msg}</p>
        {state.ok !== null && <p className="sub">{state.ok ? 'You can close this tab.' : 'Close this tab and try again from the game.'}</p>}
      </section>
    </div>
  );
}
