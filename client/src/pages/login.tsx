import { useAuth } from "@/contexts/auth-context";
import { useLocation } from "wouter";
import { useEffect } from "react";
import AuthForm from "@/components/auth-form";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { AuthErrorBoundary } from "@/components/ui/auth-error-boundary";

export default function LoginPage() {
  const { user, login, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  // Redirect authenticated users to home or intended destination
  useEffect(() => {
    if (user && !isLoading) {
      // Check if there's a redirect URL in localStorage or URL params
      const urlParams = new URLSearchParams(window.location.search);
      const redirectTo = urlParams.get('redirect') || localStorage.getItem('auth_redirect_after_login') || '/';
      
      // Clear redirect URL from localStorage
      localStorage.removeItem('auth_redirect_after_login');
      
      console.log('User authenticated, redirecting to:', redirectTo);
      setLocation(redirectTo);
    }
  }, [user, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-love flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (user) {
    // Show loading while redirecting
    return (
      <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-love flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-love">
      <div className="flex items-center justify-center p-4 pt-24">
        <AuthErrorBoundary
          onAuthError={(error) => {
            console.error('Login page auth error:', error);
          }}
          redirectToLogin={false} // Already on login page
        >
          <AuthForm onSuccess={(userData, token) => {
            login(userData, token);
            setLocation("/");
          }} />
        </AuthErrorBoundary>
      </div>
    </div>
  );
}