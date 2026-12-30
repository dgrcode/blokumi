import { Resend } from 'resend';
import { APP_NO_REPLY_EMAIL } from '@/lib/constants';
import env from '@/env';

const getResend = () => new Resend(env.RESEND_API_KEY);

if (!process.env.IS_SERVER) {
  import('server-only');
}

/** Sends one email through Resend. Throws when Resend rejects it. */
export const sendEmail = async ({
  to,
  subject,
  component,
}: {
  to: string;
  subject: string;
  component: React.ReactNode;
}) => {
  const { data, error } = await getResend().emails.send({
    from: APP_NO_REPLY_EMAIL,
    to,
    subject,
    react: component,
  });
  if (error) {
    throw new Error(`Resend rejected the email: ${error.message}`, {
      cause: error,
    });
  }
  return data;
};
