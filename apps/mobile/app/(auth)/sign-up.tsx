import { useState } from 'react';
import { Link, router } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { signUp } from '@/lib/auth';
import { Button, Input } from '@/components/ui';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    if (!name || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const result = await signUp.email({
        name,
        email,
        password,
        callbackURL: '/email-verified',
      });

      if (result.error) {
        Alert.alert('Error', result.error.message || 'Sign-up failed');
      } else {
        router.replace({ pathname: '/(auth)/check-email', params: { email } });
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
        Sign Up
      </Text>

      <View className='gap-4'>
        <Input
          testID='sign-up-name-input'
          placeholder='Name'
          value={name}
          onChangeText={setName}
          autoCapitalize='words'
          editable={!loading}
        />

        <Input
          testID='sign-up-email-input'
          placeholder='Email'
          value={email}
          onChangeText={setEmail}
          autoCapitalize='none'
          keyboardType='email-address'
          editable={!loading}
        />

        <Input
          testID='sign-up-password-input'
          placeholder='Password'
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize='none'
          editable={!loading}
        />

        <Button
          testID='sign-up-submit-button'
          className='mt-2'
          onPress={handleSignUp}
          disabled={loading}
        >
          <Text className='text-primary-foreground'>
            {loading ? 'Creating account...' : 'Sign Up'}
          </Text>
        </Button>

        <Link href='/(auth)/login' asChild>
          <Text
            testID='login-link'
            className='text-muted-foreground mt-2 text-center text-sm'
          >
            Already have an account?{' '}
            <Text className='text-foreground font-medium'>Login</Text>
          </Text>
        </Link>
      </View>
    </View>
  );
}
