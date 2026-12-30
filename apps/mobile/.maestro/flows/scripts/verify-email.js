/* global http, json, EMAIL, BACKEND_URL */
// Reads the last email to EMAIL from the Resend mock, then opens its
// verification link. See apps/web/mocks/README.md.
const backend = BACKEND_URL || 'http://127.0.0.1:3000';
const inbox = http.get(
  `${backend}/api/mocks/api.resend.com/emails?to=${encodeURIComponent(EMAIL)}`
);
if (!inbox.ok) throw new Error(`No email to ${EMAIL}: ${inbox.status}`);
const link = json(inbox.body).links.find(url => url.includes('verify-email'));
if (!link) throw new Error(`No verification link in ${inbox.body}`);
const verified = http.get(link);
if (verified.status >= 400) {
  throw new Error(`Verification failed: ${verified.status} ${verified.body}`);
}
