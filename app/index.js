import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from './context/AuthContext';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    console.log('Index: isLoading:', isLoading, 'isAuthenticated:', isAuthenticated);
    if (!isLoading) {
      if (isAuthenticated) {
        console.log('Index: User authenticated, redirecting to home');
        router.replace('/(main)/home');
      } else {
        console.log('Index: User not authenticated, redirecting to login');
        router.replace('/(auth)/login');
      }
    }
  }, [isAuthenticated, isLoading, router]);

  return null; // This component doesn't render anything, just redirects
}
