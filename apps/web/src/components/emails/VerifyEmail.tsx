import EmailLayout from '@/components/emails/layout';
import Button from '@/components/emails/ui/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/emails/ui/card';

type Props = {
  verificationUrl: string;
};

export default function VerifyEmail({ verificationUrl }: Props) {
  return (
    <EmailLayout>
      <Card>
        <CardHeader>
          <CardTitle>Verify your email</CardTitle>
          <CardDescription>
            Click the button below to verify your email.
          </CardDescription>
        </CardHeader>

        <Button href={verificationUrl}>Verify email</Button>
      </Card>
    </EmailLayout>
  );
}
