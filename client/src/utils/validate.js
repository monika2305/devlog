/*
 * Client-side checks mirror the server rules so users get instant feedback.
 * The server still validates everything - these are for convenience only.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/\S+\.\S+/;

export function validateRegister({ name, email, password, confirmPassword }) {
  const errors = {};
  if (!name || name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!EMAIL.test(email || '')) errors.email = 'Enter a valid email address';
  if (!password || password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Password needs a letter and a number';
  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match';
  return errors;
}

/** 0-4 strength score for the password meter on the register page. */
export function passwordStrength(password = '') {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!EMAIL.test(email || '')) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

export function validateIssue({ title, linkedUrl }) {
  const errors = {};
  const t = (title || '').trim();
  if (t.length < 3) errors.title = 'Title must be at least 3 characters';
  else if (t.length > 150) errors.title = 'Title must be at most 150 characters';
  if (linkedUrl && !URL_RE.test(linkedUrl)) errors.linkedUrl = 'Use a full URL starting with http:// or https://';
  return errors;
}

export function validateProject({ name }) {
  const errors = {};
  if (!name || name.trim().length < 2) errors.name = 'Project name must be at least 2 characters';
  return errors;
}

export function validateEmail(email) {
  return EMAIL.test(email || '') ? '' : 'Enter a valid email address';
}
