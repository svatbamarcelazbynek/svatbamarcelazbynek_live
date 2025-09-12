import jwt from 'jsonwebtoken';

// Validate JWT_SECRET exists and meets minimum security requirements
function validateJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required for secure token generation. Please set JWT_SECRET in your environment or Secrets.');
  }
  
  if (secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long for adequate security.');
  }
  
  // Check for common insecure patterns
  const insecurePatterns = [
    'your-super-secure-secret',
    'change-in-production',
    'jwt-secret',
    'secret',
    'password',
    '123456',
    'default'
  ];
  
  const lowerSecret = secret.toLowerCase();
  for (const pattern of insecurePatterns) {
    if (lowerSecret.includes(pattern)) {
      throw new Error(`JWT_SECRET appears to contain an insecure pattern: "${pattern}". Please use a cryptographically secure random string.`);
    }
  }
  
  return secret;
}

// JWT configuration - lazy initialization
let JWT_SECRET: string | null = null;
const JWT_EXPIRES_IN = '7d'; // 7 days

// Lazy initialization of JWT_SECRET
function getJwtSecret(): string {
  if (!JWT_SECRET) {
    JWT_SECRET = validateJwtSecret();
  }
  return JWT_SECRET;
}

export interface JwtPayload {
  userId: string;
  email: string;
  isAdmin?: boolean;
  iat?: number;
  exp?: number;
}

export function generateToken(payload: { userId: string; email: string; isAdmin?: boolean }): string {
  // Validate payload
  if (!payload.userId || !payload.email) {
    throw new Error('Invalid JWT payload: userId and email are required');
  }

  try {
    return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
  } catch (error) {
    console.error('JWT token generation failed:', error);
    throw new Error('Failed to generate authentication token. Please contact system administrator.');
  }
}

export function verifyToken(token: string): JwtPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  try {
    return jwt.verify(token, getJwtSecret()) as JwtPayload;
  } catch (error) {
    // Log specific error types for debugging (but don't expose details to client)
    if (error instanceof jwt.JsonWebTokenError) {
      console.warn('JWT verification failed: Invalid token');
    } else if (error instanceof jwt.TokenExpiredError) {
      console.warn('JWT verification failed: Token expired');
    } else {
      console.error('JWT verification failed with unexpected error:', error);
    }
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  if (!token || typeof token !== 'string') {
    return true;
  }

  try {
    const decoded = jwt.decode(token) as JwtPayload;
    if (!decoded || !decoded.exp) {
      return true;
    }
    return Date.now() >= decoded.exp * 1000;
  } catch (error) {
    console.warn('Failed to decode JWT token for expiration check:', error);
    return true;
  }
}

/**
 * Verify JWT configuration is secure and properly set up
 * This function can be called during application startup to ensure JWT security
 */
export function verifyJwtConfiguration(): { isValid: boolean; error?: string } {
  try {
    // Attempt to validate the secret again (should not throw if already loaded)
    getJwtSecret();
    
    // Test token generation and verification with dummy data
    const testPayload = { userId: 'test', email: 'test@example.com', isAdmin: false };
    const testToken = generateToken(testPayload);
    const verifiedPayload = verifyToken(testToken);
    
    if (!verifiedPayload || verifiedPayload.userId !== testPayload.userId) {
      return { isValid: false, error: 'JWT token generation/verification test failed' };
    }
    
    return { isValid: true };
  } catch (error) {
    return { 
      isValid: false, 
      error: error instanceof Error ? error.message : 'Unknown JWT configuration error' 
    };
  }
}

/**
 * Get JWT configuration status for debugging/monitoring
 */
export function getJwtStatus(): { 
  hasSecret: boolean; 
  secretLength: number; 
  expiresIn: string;
  configurationValid: boolean;
} {
  const hasSecret = !!process.env.JWT_SECRET;
  const secretLength = process.env.JWT_SECRET?.length || 0;
  const configCheck = verifyJwtConfiguration();
  
  return {
    hasSecret,
    secretLength,
    expiresIn: JWT_EXPIRES_IN,
    configurationValid: configCheck.isValid
  };
}