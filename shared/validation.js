/**
 * Validation rules shared by the React client (instant feedback) and the
 * Express server (the source of truth). Keeping one copy means the two can
 * never disagree about what a valid signup looks like.
 */

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'number', label: 'One number', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'One special character', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

// bcrypt only looks at the first 72 bytes of a password.
export const PASSWORD_MAX_LENGTH = 72;
export const NAME_MAX_LENGTH = 60;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^\p{L}[\p{L} .'-]*$/u;

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function normalizeName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}

function validateEmail(email) {
  if (!email) return 'Email is required.';
  if (email.length > 254 || !EMAIL_RE.test(email)) return 'Enter a valid email address.';
  return null;
}

export function validateSignup({ name, email, password, confirmPassword } = {}) {
  const errors = {};
  const values = {
    name: normalizeName(name),
    email: normalizeEmail(email),
    password: typeof password === 'string' ? password : '',
  };

  if (!values.name) errors.name = 'Name is required.';
  else if (values.name.length < 2) errors.name = 'Name must be at least 2 characters.';
  else if (values.name.length > NAME_MAX_LENGTH)
    errors.name = `Name must be at most ${NAME_MAX_LENGTH} characters.`;
  else if (!NAME_RE.test(values.name))
    errors.name = "Name can only contain letters, spaces, dots, apostrophes and hyphens.";

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  } else {
    const missing = PASSWORD_RULES.filter((r) => !r.test(values.password));
    if (missing.length) {
      errors.password = `Password needs: ${missing.map((r) => r.label.toLowerCase()).join(', ')}.`;
    }
  }

  // The confirm field only exists on the client form; the API does not require it.
  if (confirmPassword !== undefined) {
    if (!confirmPassword) errors.confirmPassword = 'Please confirm your password.';
    else if (confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.';
  }

  return { valid: Object.keys(errors).length === 0, errors, values };
}

export function validateLogin({ email, password } = {}) {
  const errors = {};
  const values = {
    email: normalizeEmail(email),
    password: typeof password === 'string' ? password : '',
  };

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;
  if (!values.password) errors.password = 'Password is required.';

  return { valid: Object.keys(errors).length === 0, errors, values };
}
