const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateAuthForm(mode, values) {
  const errors = {};
  const name = typeof values.name === 'string' ? values.name.trim() : '';
  const email = typeof values.email === 'string' ? values.email.trim() : '';
  const password = typeof values.password === 'string' ? values.password : '';

  if (mode === 'signup') {
    if (!name) {
      errors.name = 'Please enter your name.';
    } else if (name.length > 100) {
      errors.name = 'Name must be 100 characters or fewer.';
    }
  }

  if (!email) {
    errors.email = 'Please enter your email address.';
  } else if (email.length > 255 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Please enter your password.';
  } else if (mode === 'signup' && password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (password.length > 128) {
    errors.password = 'Password must be 128 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
