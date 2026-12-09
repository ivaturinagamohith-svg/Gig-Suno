import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, UserRound, Languages } from 'lucide-react';
import {
  AdminDemoProfile,
  OwnerProfile,
  Platform,
  SupportedLanguage,
  WorkerProfile,
  WorkerWorkType,
} from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import { apiRequest, isStandaloneMode } from '../services/apiClient';
import { DEMO_WORKER_ACCOUNT } from '../services/localStore';

type AuthMode = 'worker-login' | 'register' | 'owner-login';

interface AuthPageProps {
  onAuthenticated: (user: WorkerProfile | OwnerProfile | AdminDemoProfile) => void;
}

const platforms: Platform[] = [
  'Swiggy',
  'Zomato',
  'Uber',
  'Ola',
  'Rapido',
  'Urban Company',
  'Blinkit',
  'Zepto',
  'Porter',
  'Other',
];

const workTypes: WorkerWorkType[] = [
  'Food delivery',
  'Bike taxi',
  'Cab driving',
  'Home services',
  'Grocery delivery',
  'Courier delivery',
  'Other',
];

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('worker-login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguages, setPreferredLanguages] = useState<SupportedLanguage[]>(['te']);
  const [workPlatforms, setWorkPlatforms] = useState<Platform[]>([]);
  const [otherPlatformName, setOtherPlatformName] = useState('');
  const [workType, setWorkType] = useState<WorkerWorkType>('Food delivery');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleLanguage = (code: SupportedLanguage) => {
    setPreferredLanguages((current) => current.includes(code)
      ? current.filter((value) => value !== code)
      : current.length < 3 ? [...current, code] : current);
  };

  const togglePlatform = (platform: Platform) => {
    setWorkPlatforms((current) => current.includes(platform)
      ? current.filter((value) => value !== platform)
      : [...current, platform]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        const response = await apiRequest<{ user: WorkerProfile }>('/api/auth/register', {
          method: 'POST',
          body: {
            fullName,
            phone: phone.replace(/\D/g, ''),
            email: email.trim(),
            password,
            preferredLanguages,
            workPlatforms,
            otherPlatformName: workPlatforms.includes('Other') ? otherPlatformName : undefined,
            workType,
          },
        });
        onAuthenticated(response.user);
      } else if (mode === 'owner-login') {
        const response = await apiRequest<{ user: OwnerProfile }>('/api/auth/admin/login', {
          method: 'POST',
          body: { email: email.trim(), password },
        });
        onAuthenticated(response.user);
      } else {
        const response = await apiRequest<{ user: WorkerProfile }>('/api/auth/login', {
          method: 'POST',
          body: { identifier: email.trim() || phone.replace(/\D/g, ''), password },
        });
        onAuthenticated(response.user);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Sign-in failed. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isRegister = mode === 'register';
  const isOwnerLogin = mode === 'owner-login';
  const standalone = isStandaloneMode();
  const title = isRegister ? 'CREATE YOUR ACCOUNT' : isOwnerLogin ? 'OWNER ACCESS' : 'WELCOME BACK';

  const handleQuickDemoSignIn = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const response = await apiRequest<{ user: WorkerProfile }>('/api/auth/login', {
        method: 'POST',
        body: { identifier: DEMO_WORKER_ACCOUNT.phone, password: DEMO_WORKER_ACCOUNT.password },
      });
      onAuthenticated(response.user);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Demo sign-in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDemoEnter = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const response = await apiRequest<{ user: AdminDemoProfile }>('/api/auth/admin-demo/login', {
        method: 'POST',
        body: {},
      });
      onAuthenticated(response.user);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to start Admin Demo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-intro">
        <div className="auth-brand" aria-label="GigSuno">
          <span>GIG</span><strong>SUNO</strong>
        </div>
        <p className="auth-kicker">YOUR VOICE. YOUR RECORD. YOUR CONTROL.</p>
        <h1>WHEN WORK<br />GETS UNFAIR,<br /><em>BOLO.</em></h1>
        <p className="auth-description">
          Prepare a grievance in your language. Keep your records private to your account, and track updates shared by GigSuno.
        </p>
        <div className="auth-promise">
          <ShieldCheck aria-hidden="true" />
          <span>Private worker accounts · Secure sign-in · Owner-reviewed cases</span>
        </div>
      </section>

      <section className="auth-form-panel" aria-labelledby="auth-title">
        <div className="auth-form-heading">
          <span>{isOwnerLogin ? '02 / OWNER PORTAL' : '01 / WORKER PORTAL'}</span>
          <h2 id="auth-title">{title}</h2>
          <p>
            {isRegister
              ? 'Create a secure account. Your grievance information is stored on the GigSuno service.'
              : isOwnerLogin
                ? 'Owner access is provisioned privately. There is no public administrator registration.'
                : 'Sign in to continue to your grievance dashboard.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <label>
                <span>Full name</span>
                <input autoComplete="name" required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} />
              </label>
              <label>
                <span>Mobile number</span>
                <input autoComplete="tel" inputMode="tel" required maxLength={18} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="10-digit number or +91" />
              </label>
              <label>
                <span>Email <small>Optional</small></span>
                <input autoComplete="email" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
            </>
          )}

          {!isRegister && (
            <label>
              <span>{isOwnerLogin ? 'Owner email' : 'Mobile number or email'}</span>
              <input
                autoComplete={isOwnerLogin ? 'username' : 'username'}
                type={isOwnerLogin ? 'email' : 'text'}
                required
                value={email || phone}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setPhone('');
                }}
              />
            </label>
          )}

          <label>
            <span>Password</span>
            <input
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              type="password"
              required
              minLength={isRegister ? 12 : 1}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {isRegister && <small>Use at least 12 characters.</small>}
          </label>

          {isRegister && (
            <>
              <fieldset>
                <legend><Languages aria-hidden="true" /> Preferred languages (choose up to 3)</legend>
                <div className="auth-choice-grid auth-language-grid">
                  {SUPPORTED_LANGUAGES.map((language) => (
                    <label className="auth-choice" key={language.code}>
                      <input type="checkbox" checked={preferredLanguages.includes(language.code)} onChange={() => toggleLanguage(language.code)} />
                      <span>{language.nativeName}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Work platforms</legend>
                <div className="auth-choice-grid">
                  {platforms.map((platform) => (
                    <label className="auth-choice" key={platform}>
                      <input type="checkbox" checked={workPlatforms.includes(platform)} onChange={() => togglePlatform(platform)} />
                      <span>{platform}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {workPlatforms.includes('Other') && (
                <label>
                  <span>Platform name</span>
                  <input required maxLength={120} value={otherPlatformName} onChange={(event) => setOtherPlatformName(event.target.value)} />
                </label>
              )}

              <label>
                <span>Type of work</span>
                <select value={workType} onChange={(event) => setWorkType(event.target.value as WorkerWorkType)}>
                  {workTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>
            </>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button type="submit" className="auth-submit" disabled={isSubmitting || (isRegister && (!preferredLanguages.length || !workPlatforms.length))}>
            {isSubmitting ? 'PLEASE WAIT…' : isRegister ? 'CREATE WORKER ACCOUNT' : isOwnerLogin ? 'SIGN IN AS OWNER' : 'SIGN IN'}
            <ArrowRight aria-hidden="true" />
          </button>
        </form>

        <div className="auth-mode-switch">
          {!isOwnerLogin && (
            <button type="button" onClick={() => { setError(''); setMode(isRegister ? 'worker-login' : 'register'); }}>
              {isRegister ? 'Already registered? Sign in' : 'New to GigSuno? Create worker account'}
            </button>
          )}
          {standalone && !isRegister && !isOwnerLogin && (
            <button type="button" onClick={() => { void handleQuickDemoSignIn(); }} disabled={isSubmitting}>
              Demo Worker Sign-In
            </button>
          )}
          <button type="button" className="auth-owner-switch" onClick={() => { setError(''); setMode(isOwnerLogin ? 'worker-login' : 'owner-login'); }}>
            <UserRound aria-hidden="true" /> {isOwnerLogin ? 'Worker sign in' : 'Owner portal'}
          </button>
        </div>

        <div className="auth-demo-access">
          <button
            type="button"
            className="auth-demo-button"
            onClick={() => { void handleAdminDemoEnter(); }}
            disabled={isSubmitting}
          >
            <span>Admin Demo — Explore the Admin Dashboard</span>
            <ArrowRight aria-hidden="true" />
          </button>
          <p className="auth-demo-caption">
            Recruiter preview with fictional worker &amp; grievance records only.
          </p>
        </div>

        {standalone && (
          <p className="mt-3 text-xs font-mono text-neutral-700">
            {isOwnerLogin
              ? 'Static GitHub Pages preview has no backend database; private Owner sign-in requires the GigSuno server. Use Admin Demo above to explore the admin dashboard.'
              : 'Static preview mode: worker accounts and grievances are saved in your browser storage.'}
          </p>
        )}
      </section>
    </main>
  );
};
