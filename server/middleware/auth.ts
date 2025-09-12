import { storage } from "../storage";
import { verifyToken, JwtPayload } from "../utils/jwt";
import type { Request, Response, NextFunction } from "express";
import jwt from 'jsonwebtoken'; // Assuming jwt is available in this scope or imported elsewhere

// Define JWT_SECRET, assuming it's globally available or imported
declare const JWT_SECRET: string;

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    isAdmin?: boolean;
  };
}

export async function optionalAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    // No token provided, continue as unauthenticated
    req.user = undefined;
    return next();
  }

  // Verify JWT token
  const payload = verifyToken(token);
  if (!payload) {
    req.user = undefined;
    return next();
  }

  try {
    // Try to get user from storage to get current info, but don't fail if it doesn't work
    const user = await storage.getAuthUserById(payload.userId);
    if (user) {
      req.user = {
        id: user.id,
        email: user.email || '',
        firstName: user.firstName || undefined,
        lastName: user.lastName || undefined,
        isAdmin: user.isAdmin || false,
      };
    } else {
      // User not found in storage, but token is valid - create minimal user info
      req.user = {
        id: payload.userId,
        email: payload.email || '',
        isAdmin: payload.isAdmin || false,
      };
    }
  } catch (error) {
    console.error('Optional auth error:', error);
    // On error, treat as unauthenticated
    req.user = undefined;
  }

  next();
}


export async function authenticateUser(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: "Přihlášení je vyžadováno" });
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;

      // Check if token is expired
      if (decoded.exp && decoded.exp < Date.now() / 1000) {
        console.log('JWT token expired');
        return res.status(401).json({ message: "Neplatný nebo vypršený token" });
      }

      req.user = {
        id: decoded.userId,
        email: decoded.email,
        isAdmin: decoded.isAdmin || false
      };
      next();
    } catch (error) {
      console.error('JWT verification failed:', error);
      return res.status(401).json({ message: "Neplatný nebo vypršený token" });
    }
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({ message: "Chyba při ověřování" });
  }
}

// Middleware to require admin privileges
export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  // First authenticate the user
  await authenticateUser(req, res, () => {
    // Check if user is admin
    if (!req.user?.isAdmin) {
      return res.status(403).json({ message: "Vyžadována administrátorská oprávnění" });
    }
    next();
  });
}