import EmailLayout from '@/components/emails/layout';
import Button from '@/components/emails/ui/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/emails/ui/card';

type Props = {
  resetPasswordUrl: string;
};

export default function ResetPassword({ resetPasswordUrl }: Props) {
  return (
    <EmailLayout>
      <Card>
        <CardHeader>
          <CardTitle>Reset your password</CardTitle>
          <CardDescription>
            Click the button below to reset your password.
          </CardDescription>
        </CardHeader>

        <Button href={resetPasswordUrl}>Reset password</Button>
      </Card>
    </EmailLayout>
  );
}
