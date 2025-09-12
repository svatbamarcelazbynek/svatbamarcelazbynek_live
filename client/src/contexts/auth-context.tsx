import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
  isAdmin?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (user: User, token: string) => void;
  logout: () => void;
  isLoading: boolean;
  isLoggingOut: boolean;
  error: string | null;
  clearError: () => void;
  handleAuthError: () => void;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);


  useEffect(() => {
    // Check for existing session on app start
    const savedToken = localStorage.getItem("auth_token");
    const savedUser = localStorage.getItem("auth_user");

    if (savedToken && savedUser) {
      try {
        const userData = JSON.parse(savedUser);
        setUser(userData);
        setToken(savedToken);
        
        // Verify token validity immediately
        fetch('/api/auth/me', {
          headers: {
            'Authorization': `Bearer ${savedToken}`
          }
        }).then(response => {
          if (!response.ok) {
            console.log('Stored token is invalid, clearing auth data');
            localStorage.removeItem("auth_token");
            localStorage.removeItem("auth_user");
            setUser(null);
            setToken(null);
          }
        }).catch(error => {
          console.error('Token validation failed:', error);
        });
      } catch (error) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
      }
    }

    setIsLoading(false);
  }, []);

  const login = (userData: User, authToken: string) => {
    setUser(userData);
    setToken(authToken);
    localStorage.setItem("auth_token", authToken);
    localStorage.setItem("auth_user", JSON.stringify(userData));
  };

  const logout = async () => {
    setIsLoggingOut(true);

    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        });
      } catch (error) {
        console.error("Logout error:", error);
      }
    }

    // Add a small delay for better UX
    await new Promise(resolve => setTimeout(resolve, 500));

    setUser(null);
    setToken(null);
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    setIsLoggingOut(false);
  };

  const clearError = () => {
    setError(null);
  };

  const handleAuthError = () => {
    // Clear invalid token and redirect to home
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setUser(null);
    setToken(null);
    setError('Vaše relace vypršela. Přihlaste se znovu.');
    // Clear error after 5 seconds
    setTimeout(() => setError(null), 5000);
  };

  const refreshUserData = async () => {
    if (!token) return;

    try {
      const response = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        localStorage.setItem('auth_user', JSON.stringify(userData));
      } else if (response.status === 401) {
        console.log('Token expired during refresh, clearing auth data');
        handleAuthError();
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
      // Na síťovou chybu nereaguj vymazáním tokenu
    }
  };


  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading, isLoggingOut, error, clearError, handleAuthError, refreshUserData }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}