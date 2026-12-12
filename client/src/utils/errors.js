import axios from 'axios';

/** A readable message for any error thrown by an API call. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (axios.isCancel(error)) return '';
  if (!error?.response) {
    return error?.code === 'ECONNABORTED'
      ? 'The server took too long to respond.'
      : 'Cannot reach the server. Is the API running?';
  }
  return error.response.data?.message || fallback;
}

/** Field-level messages from a 422 response: { title: '...', email: '...' }. */
export function getFieldErrors(error) {
  return error?.response?.data?.details || {};
}
