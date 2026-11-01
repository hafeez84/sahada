// Auth error copy (auth.ts): a dropped connection, a rate limit and a wrong code each get their own message.
jest.mock('./supabase', () => ({}));
jest.mock('./push', () => ({}));
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { tr } from '@/i18n/tr';
import { authErrorText } from './auth';

describe('authErrorText', () => {
  it('maps Supabase Auth and Twilio errors', () => {
    expect(authErrorText(new AuthRetryableFetchError('Network request failed', 0), 'x')).toBe(tr.common.loadFailedBody);
    expect(authErrorText(new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'), 'x')).toBe(tr.auth.otpWrong);
    expect(authErrorText(new AuthApiError('SMS rate limit', 429, 'over_sms_send_rate_limit'), 'x')).toBe(tr.auth.otpRateLimited);
    expect(authErrorText(new AuthApiError('Error sending SMS: Max send attempts reached', 400, 'sms_send_failed'), 'x')).toBe(tr.auth.otpRateLimited);
    expect(authErrorText(new AuthApiError("Invalid parameter `To`: +90123", 400, 'sms_send_failed'), 'x')).toBe(tr.auth.otpInvalidPhone);
    expect(authErrorText(new AuthApiError('Something else', 500, 'unexpected_failure'), 'x')).toBe('x');
  });
});
