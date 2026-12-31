import { useState } from 'react';
import { Link, router } from 'expo-router';
import { Alert, Linking, Text, View } from 'react-native';
import { signIn } from '@/lib/auth';
import { getBackendBaseUrl } from '@/lib/runtime';
import { Button, Input } from '@/components/ui';
import { showPage } from '@/features/tab-pager/page-store';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    setLoading(true);
    try {
      const result = await signIn.email({
        email,
        password,
      });

      if (result.error) {
        Alert.alert('Error', result.error.message || 'Login failed');
      } else {
        showPage('home');
        router.replace('/');
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className='bg-background flex-1 justify-center p-6'>
      <Text className='text-foreground mb-8 text-center text-2xl font-bold'>
        Login
      </Text>

      <View className='gap-4'>
        <Input
          testID='login-email-input'
          placeholder='Email'
          value={email}
          onChangeText={setEmail}
          autoCapitalize='none'
          keyboardType='email-address'
          editable={!loading}
        />

        <Input
          testID='login-password-input'
          placeholder='Password'
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize='none'
          editable={!loading}
        />

        <Button
          testID='login-submit-button'
          className='mt-2'
          onPress={handleLogin}
          disabled={loading}
        >
          <Text className='text-primary-foreground'>
            {loading ? 'Logging in...' : 'Login'}
          </Text>
        </Button>

        <Text
          testID='forgot-password-link'
          accessibilityRole='link'
          className='text-muted-foreground mt-2 text-center text-sm'
          onPress={() =>
            Linking.openURL(
              `${getBackendBaseUrl()}/forgot-password?email=${encodeURIComponent(email)}`
            )
          }
        >
          Forgot your password?
        </Text>

        <Link href='/(auth)/sign-up' asChild>
          <Text
            testID='sign-up-link'
            className='text-muted-foreground mt-2 text-center text-sm'
          >
            Don&apos;t have an account?{' '}
            <Text className='text-foreground font-medium'>Sign up</Text>
          </Text>
        </Link>
      </View>
    </View>
  );
}
