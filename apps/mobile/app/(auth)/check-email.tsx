import { useEffect, useState } from 'react';
import { Link, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, Text, View } from 'react-native';
import { APP_CONTACT_EMAIL } from '@workspace/shared/constants';
import { authClient } from '@/lib/auth';

const RESEND_COOLDOWN = 60;

export default function CheckEmail() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [countdown, setCountdown] = useState(RESEND_COOLDOWN);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const id = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown]);

  const handleResend = async () => {
    if (!email || sending) return;
    setSending(true);
    try {
      const result = await authClient.sendVerificationEmail({ email });
      if (result.error) {
        Alert.alert(
          'Error',
          result.error.message || 'Could not send the email'
        );
      } else {
        setSent(true);
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred');
      console.error(error);
    } finally {
      setSending(false);
    }
  };

  const canResend = countdown <= 0 && !sent && !sending;

  return (
    <View
      testID='check-email-screen'
      className='bg-background flex-1 justify-center p-6'
    >
      <Text className='text-foreground mb-2 text-center text-2xl font-bold'>
        Check your email
      </Text>
      <Text className='text-muted-foreground mb-6 text-center text-base'>
        Please verify your email to log in.
      </Text>

      {email && (
        <View className='mb-10'>
          {sent ? (
            <Text className='text-muted-foreground text-center text-sm'>
              If you&apos;re still having trouble, reach out to{' '}
              <Text className='text-foreground font-medium'>
                {APP_CONTACT_EMAIL}
              </Text>
            </Text>
          ) : (
            <Pressable onPress={handleResend} disabled={!canResend}>
              <Text
                className={`text-center text-sm ${canResend ? 'text-foreground font-medium' : 'text-muted-foreground'}`}
              >
                {sending
                  ? 'Sending...'
                  : countdown > 0
                    ? `Resend email (${countdown}s)`
                    : 'Resend email'}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      <Link href='/(auth)/login' asChild>
        <Text
          testID='check-email-login-link'
          className='text-muted-foreground text-center text-sm'
        >
          Already verified?{' '}
          <Text className='text-foreground font-medium'>Log in</Text>
        </Text>
      </Link>
    </View>
  );
}
