import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, Sparkles } from 'lucide-react';
import { validateLogin } from '../../../shared/validation.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import { FormAlert, PasswordField, SubmitButton, TextField } from '../components/auth/FormFields.jsx';

const DEMO = { email: 'demo@medidash.test', password: 'Demo@1234' };

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const refs = { email: useRef(null), password: useRef(null) };

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
    setFormError('');
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    const { valid, errors: found } = validateLogin(form);
    if (!valid) {
      setErrors(found);
      refs[Object.keys(found)[0]]?.current?.focus();
      return;
    }
    setLoading(true);
    setFormError('');
    try {
      await login(form);
      const from = location.state?.from;
      navigate(from ? `${from.pathname}${from.search}` : '/dashboard', { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setForm((f) => ({ ...f, password: '' }));
      refs.password.current?.focus();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage customers and deliveries."
      footer={
        <>
          New to the team?{' '}
          <Link to="/signup" className="font-semibold text-teal-700 hover:text-teal-800 hover:underline">Create an account</Link>
        </>
      }
    >
      <FormAlert>{formError}</FormAlert>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <TextField
          ref={refs.email}
          label="Work email"
          icon={Mail}
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@pharmacy.com"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
        />
        <PasswordField
          ref={refs.password}
          label="Password"
          icon={Lock}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
        />
        <SubmitButton loading={loading} loadingText="Signing in…">Sign in</SubmitButton>
      </form>

      <div className="mt-6 rounded-xl border border-dashed border-teal-300 bg-teal-50/60 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium text-teal-900">Just looking around?</p>
            <p className="truncate text-teal-800/80">{DEMO.email} · {DEMO.password}</p>
          </div>
          <button
            type="button"
            onClick={() => { setForm(DEMO); setErrors({}); setFormError(''); }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 font-semibold text-teal-700 shadow-xs ring-1 ring-teal-200 hover:bg-teal-50"
          >
            <Sparkles className="size-4" aria-hidden="true" /> Use demo account
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
