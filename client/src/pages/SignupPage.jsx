import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, User } from 'lucide-react';
import { validateSignup } from '../../../shared/validation.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import { FormAlert, PasswordChecklist, PasswordField, SubmitButton, TextField } from '../components/auth/FormFields.jsx';

const FIELDS = ['name', 'email', 'password', 'confirmPassword'];

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const refs = { name: useRef(null), email: useRef(null), password: useRef(null), confirmPassword: useRef(null) };

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
    setFormError('');
  };

  // Validate a field when the user leaves it, but only once it has a value,
  // so tabbing through an empty form doesn't shout at them.
  const validateOnBlur = (field) => () => {
    if (!form[field]) return;
    const { errors: found } = validateSignup(form);
    setErrors((er) => ({ ...er, [field]: found[field] }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    const { valid, errors: found } = validateSignup(form);
    if (!valid) {
      setErrors(found);
      refs[FIELDS.find((f) => found[f])]?.current?.focus();
      return;
    }
    setLoading(true);
    setFormError('');
    try {
      const { name, email, password } = form;
      await signup({ name, email, password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      const first = FIELDS.find((f) => err.fieldErrors?.[f]);
      if (first) refs[first].current?.focus();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Create your staff account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800 hover:underline">Sign in</Link>
        </>
      }
    >
      <FormAlert>{formError}</FormAlert>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <TextField
          ref={refs.name}
          label="Full name"
          icon={User}
          autoComplete="name"
          placeholder="Asha Rao"
          value={form.name}
          onChange={update('name')}
          onBlur={validateOnBlur('name')}
          error={errors.name}
        />
        <TextField
          ref={refs.email}
          label="Work email"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@pharmacy.com"
          value={form.email}
          onChange={update('email')}
          onBlur={validateOnBlur('email')}
          error={errors.email}
        />
        <div>
          <PasswordField
            ref={refs.password}
            label="Password"
            icon={Lock}
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
          />
          <PasswordChecklist password={form.password} />
        </div>
        <PasswordField
          ref={refs.confirmPassword}
          label="Confirm password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Type it again"
          value={form.confirmPassword}
          onChange={update('confirmPassword')}
          onBlur={validateOnBlur('confirmPassword')}
          error={errors.confirmPassword}
        />
        <SubmitButton loading={loading} loadingText="Creating account…">Create account</SubmitButton>
      </form>
    </AuthLayout>
  );
}
