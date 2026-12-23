'use client';

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { Brand, send } from './client';
import './access.css';

type Flow = 'login' | 'setup' | 'recover';
const labels = ['Verify owner', 'Create password', 'Confirm password', 'Dashboard'];

function AuthArt() {
  const art = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function follow(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - left) / width - 0.5,
      y = (e.clientY - top) / height - 0.5;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      art.current?.style.setProperty('--mx', x * 16 + 'px');
      art.current?.style.setProperty('--my', y * 14 + 'px');
    });
  }
  return (
    <section
      className="pa-art"
      ref={art}
      onPointerMove={follow}
      onPointerLeave={() => {
        cancelAnimationFrame(frame.current);
        art.current?.removeAttribute('style');
      }}
    >
      <div className="pa-orbits" aria-hidden="true">
        {Array.from({ length: 15 }, (_, i) => (
          <i key={i} style={{ transform: 'rotate(' + i * 3.6 + 'deg) scale(' + (1 - i * 0.023) + ')' }} />
        ))}
      </div>
      <Brand />
      <div className="pa-slogan">
        <p>
          Create.
          <br />
          Publish.
          <br />
          <em>Inspire.</em>
        </p>
        <span>Your personal space to turn ideas into stories.</span>
      </div>
      {/* Public illustrations only. Draft metadata never reaches the sign-in page. */}
      <div className="pa-covers" aria-hidden="true">
        {['/journal/quantum.svg', '/journal/workflow.svg', '/studies/journal-small.webp'].map((src, i) => (
          <div key={src} className="pa-float">
            <div className="pa-litho">
              <header>
                <span>SS</span>VOL. 0{3 - i}
              </header>
              <b>
                Journal<em>.</em>
              </b>
              <div className="pa-print">
                <img src={src} alt="" />
                {i === 2 && <img src="/studies/fit-phone-small.webp" alt="" />}
              </div>
              <footer>
                Sanskar Sharma <i />
              </footer>
            </div>
          </div>
        ))}
      </div>
      <div className="pa-sign">
        <svg viewBox="0 0 154 68" fill="none" role="img" aria-label="Sanskar">
          <path
            pathLength={1}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            d="M43 15C57 1 22 7 10 23S58 34 34 48C18 58-3 49 9 45Q33 39 49 34Q36 54 51 43Q59 34 52 34Q43 38 45 46Q49 49 56 35Q49 48 60 43L68 34Q58 54 71 39Q79 30 76 37Q70 51 83 40L91 32Q82 32 89 40Q95 50 78 47Q97 57 114 11L89 52Q102 27 109 35Q111 38 98 41Q106 54 115 40Q126 29 125 35Q109 46 117 47L127 34Q120 52 135 36L130 48Q141 29 145 36M28 62Q84 48 148 48"
          />
        </svg>
      </div>
    </section>
  );
}
function Password({
  label,
  value,
  set,
  auto = 'new-password',
  name = 'password',
}: {
  label: string;
  value: string;
  set: (text: string) => void;
  auto?: string;
  name?: string;
}) {
  const [show, toggle] = useState(false);
  return (
    <div className="pa-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <LockKeyhole />
        <input
          id={name}
          name={name}
          value={value}
          onChange={(e) => set(e.target.value)}
          type={show ? 'text' : 'password'}
          maxLength={128}
          autoComplete={auto}
          required
          placeholder={
            auto === 'current-password'
              ? 'Enter your password'
              : name === 'password'
                ? 'At least 12 characters'
                : 'Re-enter your password'
          }
        />
        <button
          aria-label={show ? 'Hide password' : 'Show password'}
          type="button"
          className="s-icon"
          aria-pressed={show}
          onClick={() => toggle(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
function Strength({ password }: { password: string }) {
  const variety = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-z0-9]/i].filter((re) => re.test(password)).length;
  const score = !password
    ? 0
    : password.length < 12
      ? 1
      : password.length >= 18 && variety >= 3
        ? 4
        : password.length >= 15 || variety >= 3
          ? 3
          : 2;
  return (
    <div className="pa-meter" data-score={score}>
      <div>
        {[1, 2, 3, 4].map((i) => (
          <i key={i} data-lit={i <= score} />
        ))}
      </div>
      <small role="status">
        {
          [
            'Use at least 12 characters. A long phrase works well.',
            'Too short · Use at least 12 characters.',
            'Fair · A longer phrase will help.',
            'Good length and variety.',
            'Strong length and variety.',
          ][score]
        }
      </small>
    </div>
  );
}
export function Login({
  initial,
  code: useCode,
  enabled,
}: {
  initial: Flow;
  code: boolean;
  enabled: boolean;
}) {
  const [mode, setMode] = useState(initial),
    [step, setStep] = useState(0),
    [fallback, backup] = useState(useCode);
  const [email, address] = useState(''),
    [password, set] = useState(''),
    [confirm, repeat] = useState(''),
    [code, enter] = useState('');
  const [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [match, number] = useState(''),
    [dark, theme] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null),
    mounted = useRef(false);
  const login = mode === 'login',
    setup = mode === 'setup',
    success = step === 3;
  useEffect(() => {
    try {
      theme(localStorage.getItem('portfolio-admin:access') === 'dark');
    } catch {}
  }, []);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    heading.current?.focus({ preventScroll: true });
  }, [mode, step]);
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => location.replace('/admin'), 1500);
      return () => clearTimeout(timer);
    }
  }, [success]);
  function navigate(to: Flow) {
    if (step > 0 && !login) void send({ action: 'cancel' }, '/session').catch(() => {});
    setMode(to);
    backup(false);
    setStep(0);
    fail('');
    enter('');
    set('');
    repeat('');
    history.replaceState(null, '', '/admin/login' + (to === 'login' ? '' : '?' + to + '=1'));
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    fail('');
    if (step === 1) {
      if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
        fail('Use at least 12 characters and at most 72 bytes.');
        return;
      }
      repeat('');
      setStep(2);
      return;
    }
    if (step === 2 && confirm !== password) {
      fail('The passwords don’t match yet.');
      return;
    }
    wait(true);
    try {
      if (login) {
        await send({ action: 'login', email: email.trim(), password }, '/session');
        set('');
        setStep(3);
      } else if (step === 0) {
        const digits = String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, '0');
        number(digits);
        await send(
          {
            action: 'verify',
            mode,
            email: email.trim(),
            ...(fallback ? { method: 'code', code: code.trim() } : { method: 'mac', match: digits }),
          },
          '/session',
        );
        enter('');
        setStep(1);
      } else {
        await send({ action: 'password', mode, password, confirmation: confirm }, '/session');
        set('');
        repeat('');
        setStep(3);
      }
    } catch (err) {
      const message = (err as Error).message;
      if (step === 2) {
        setStep(0);
        set('');
        repeat('');
      }
      fail(message);
    } finally {
      number('');
      wait(false);
    }
  }
  const title = success
    ? login
      ? 'Welcome back.'
      : 'Password saved.'
    : login
      ? 'Welcome back.'
      : step === 0
        ? setup
          ? 'Set up your password.'
          : 'Reset your password.'
        : step === 1
          ? 'Create a password.'
          : 'Confirm your password.';
  const description = success
    ? 'Your dashboard is ready.'
    : login
      ? 'Sign in to manage your portfolio and journal.'
      : step === 0
        ? fallback
          ? 'Paste the single-use code from your local recovery helper.'
          : 'Enter your owner email and approve the security prompt on this Mac.'
        : step === 1
          ? 'Identity verified. Choose a unique password for your portfolio.'
          : 'Enter the same password once more. Saving it signs you in and ends other sessions.';
  return (
    <main className="portfolio-admin pa-login" data-mode={dark ? 'dark' : 'light'}>
      <AuthArt />
      <section className="pa-right" aria-label="Owner access">
        <button
          className="s-icon pa-toggle"
          aria-label={dark ? 'Use light mode' : 'Use dark mode'}
          onClick={() => {
            theme(!dark);
            try {
              localStorage.setItem('portfolio-admin:access', dark ? 'light' : 'dark');
            } catch {}
          }}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <div className="pa-form" key={mode + step}>
          {success ? (
            <div className="pa-done">
              <Check />
            </div>
          ) : login ? (
            <div className="pa-owner">
              <img src="/hero-suit-400.webp" alt="" />
              <div>
                <b>Sanskar Sharma</b>
                <span>Portfolio Admin</span>
              </div>
            </div>
          ) : (
            <>
              <button className="pa-back" disabled={busy} onClick={() => navigate('login')}>
                <ArrowLeft />
                Back to sign in
              </button>
              <ol className="pa-steps" aria-label="Password setup steps">
                {labels.map((s, i) => (
                  <li aria-current={i === step ? 'step' : undefined} key={s} data-active={i <= step}>
                    <span className="sr-only">{s}</span>
                  </li>
                ))}
              </ol>
              <span className="pa-kicker">
                Step {step + 1} of 4 · {labels[step]}
              </span>
            </>
          )}
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p>{description}</p>
          {success ? (
            <a href="/admin" className="s-btn s-solid">
              Enter dashboard <ArrowRight />
            </a>
          ) : !enabled ? (
            <p role="alert">Local access is disabled.</p>
          ) : (
            <form method="post" action="/api/admin/session" onSubmit={submit} className="pa-controls">
              {step === 0 && (
                <div className="pa-field">
                  <label htmlFor="email">Email address</label>
                  <div>
                    <Mail />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      maxLength={254}
                      required
                      value={email}
                      onChange={(e) => address(e.target.value)}
                      autoComplete="username"
                      placeholder="Enter your email address"
                    />
                  </div>
                </div>
              )}
              {login && (
                <>
                  <Password label="Password" value={password} set={set} auto="current-password" />
                  <button
                    className="pa-text pa-forgot"
                    type="button"
                    disabled={busy}
                    onClick={() => navigate('recover')}
                  >
                    Forgot password?
                  </button>
                </>
              )}
              {!login && step === 0 && fallback && (
                <div className="pa-field">
                  <label htmlFor="code">Recovery code</label>
                  <div>
                    <KeyRound />
                    <input
                      required
                      type="password"
                      id="code"
                      name="code"
                      maxLength={24}
                      value={code}
                      onChange={(e) => enter(e.target.value)}
                      autoComplete="one-time-code"
                      placeholder="Paste your one-time code"
                    />
                  </div>
                  <small>
                    Open Portfolio Admin Recovery.command in your local review folder. Codes last 10
                    minutes.
                  </small>
                </div>
              )}
              {step === 1 && (
                <>
                  <Password label="New password" value={password} set={set} />
                  <Strength password={password} />
                </>
              )}
              {step === 2 && (
                <>
                  <Password label="Confirm password" value={confirm} set={repeat} name="confirmation" />
                  <span className="pa-match" role="status" data-matched={!!confirm && confirm === password}>
                    {confirm ? (
                      confirm === password ? (
                        <>
                          <CheckCircle2 />
                          Passwords match
                        </>
                      ) : (
                        'Passwords don’t match yet.'
                      )
                    ) : (
                      ' '
                    )}
                  </span>
                </>
              )}
              {busy && match && !fallback && (
                <div role="status" className="pa-prompt">
                  Approve only if your Mac shows <strong>{match}</strong>.
                </div>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="s-solid s-btn" disabled={busy || (step === 2 && password !== confirm)}>
                {busy
                  ? 'Please wait…'
                  : login
                    ? 'Sign in'
                    : step === 0
                      ? fallback
                        ? 'Verify code'
                        : 'Verify with Mac'
                      : step === 1
                        ? 'Continue'
                        : setup
                          ? 'Set password & sign in'
                          : 'Reset password & sign in'}
                {busy ? (
                  <i className="pa-spin" />
                ) : !login && step === 0 && !fallback ? (
                  <Fingerprint />
                ) : (
                  <ArrowRight />
                )}
              </button>
              {login ? (
                <div className="pa-first">
                  First time here?{' '}
                  <button
                    className="pa-text"
                    type="button"
                    disabled={busy}
                    onClick={() => navigate('setup')}
                  >
                    Set up your password <ArrowRight />
                  </button>
                </div>
              ) : step === 0 ? (
                <button
                  disabled={busy}
                  className="pa-text"
                  type="button"
                  onClick={() => {
                    fail('');
                    backup(!fallback);
                  }}
                >
                  {fallback ? 'Use Mac verification' : 'Use a recovery code instead'}
                </button>
              ) : (
                step === 2 && (
                  <button
                    type="button"
                    className="pa-text"
                    disabled={busy}
                    onClick={() => {
                      fail('');
                      setStep(1);
                    }}
                  >
                    Edit password
                  </button>
                )
              )}
            </form>
          )}
        </div>
        <div className="pa-private">
          <ShieldCheck /> Private access <i /> Owner only
        </div>
      </section>
    </main>
  );
}
