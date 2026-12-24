import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { errorText } from '../lib/errors';

export function LoadingScreen({
  message = 'Opening the ledger…',
}: {
  message?: string;
}) {
  return (
    <div className="gate-screen">
      <motion.div
        className="gate-card gate-card-quiet"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="brand-mark" aria-hidden="true">
          <span>Y</span>
          <i />
        </div>
        <p className="gate-loading" role="status">
          <LoaderCircle size={15} className="spin" />
          {message}
        </p>
      </motion.div>
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="gate-screen">
      <div className="gate-card gate-card-quiet">
        <div className="brand-mark" aria-hidden="true">
          <span>Y</span>
          <i />
        </div>
        <h1 className="gate-setup-title">Connect the backend to open the ledger.</h1>
        <p>
          Add <code>VITE_CONVEX_URL</code> to <code>.env.local</code> with the URL
          of your Convex deployment, then start the app again. See the README for
          the steps.
        </p>
      </div>
    </div>
  );
}

export function LockScreen({
  onSubmit,
  notice,
}: {
  onSubmit: (code: string) => Promise<void>;
  notice?: string | null;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(notice ?? null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = code.trim();
    if (!clean) {
      setError('Enter the access code to continue.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(clean);
    } catch (submitError) {
      setError(
        errorText(
          submitError,
          'Could not check the code. Check your connection and try again.',
        ),
      );
      setBusy(false);
    }
  };

  return (
    <div className="gate-screen">
      <motion.form
        className="gate-card"
        onSubmit={handleSubmit}
        noValidate
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="gate-brand">
          <div className="brand-mark" aria-hidden="true">
            <span>Y</span>
            <i />
          </div>
          <div className="brand-copy">
            <strong>Yankee Picks</strong>
            <span>Stock &amp; Sales</span>
          </div>
        </div>

        <div className="eyebrow gate-eyebrow">
          <span className="live-dot" />
          Private workspace
        </div>
        <h1>
          Enter the <em>access code.</em>
        </h1>
        <p>
          Your team shares one code. Enter it once on this device and the app will
          remember it.
        </p>

        <div className="gate-field">
          <label htmlFor="access-code">Access code</label>
          <div className="gate-input-row">
            <input
              id="access-code"
              type="password"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Your team code"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'access-code-error' : undefined}
            />
            <motion.button
              type="submit"
              className="btn btn-primary"
              disabled={busy}
              whileTap={{ scale: 0.96 }}
            >
              {busy ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <ArrowRight size={17} />
              )}
              {busy ? 'Checking…' : 'Open ledger'}
            </motion.button>
          </div>
          {error ? (
            <motion.p
              id="access-code-error"
              className="gate-error"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {error}
            </motion.p>
          ) : null}
        </div>

        <span className="gate-hint">No code yet? Ask the store manager.</span>
      </motion.form>
    </div>
  );
}
