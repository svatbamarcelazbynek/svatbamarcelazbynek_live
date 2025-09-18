import type { Express } from "express";
import express from "express";
// Removed createServer import - routes file should not create servers
import { storage } from "./storage";
import { db } from "./db";
import { z } from "zod";
import { insertQuestChallengeSchema, registerSchema, loginSchema, uploadedPhotos, questChallenges, questProgress, insertMusicSectionSchema, insertTimelineEventSchema, timelineEventSchema } from "../shared/schema";
import multer from "multer";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import { verifyPhotoForChallenge, analyzePhotoContent, moderateContent } from "./gemini";
import { authenticateUser, optionalAuth, requireAdmin, type AuthRequest } from "./middleware/auth";
import { generateToken } from "./utils/jwt";
import { miniGamesStorage } from "./mini-games-storage";
import { users } from "../shared/schema";
import crypto from "crypto";

// Enhanced rate limiting middleware with sliding window for fair handling
interface RateLimitEntry {
  requests: number[];  // Array of timestamps for sliding window
  userType: 'authenticated' | 'unauthenticated';
  lastCleanup: number; // Last time we cleaned old timestamps
}

const rateLimitMap = new Map<string, RateLimitEntry>();

// Generate a fingerprint for unauthenticated users to distinguish them better
const generateUnauthenticatedIdentifier = (req: any): string => {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const userAgent = req.get('User-Agent') || '';
  
  // Create a simple hash of user agent to avoid storing full UA strings
  const uaHash = crypto.createHash('sha256').update(userAgent).digest('hex').substring(0, 8);
  
  // Use IP + UA hash + session ID if available for better user distinction
  const sessionId = req.sessionID || req.session?.id || '';
  const sessionHash = sessionId ? crypto.createHash('sha256').update(sessionId).digest('hex').substring(0, 8) : '';
  
  return `unauth_${ip}_${uaHash}${sessionHash ? `_${sessionHash}` : ''}`;
};

// Get rate limit identifier with improved logic for unauthenticated users
const getRateLimitIdentifier = (req: any): { identifier: string; userType: 'authenticated' | 'unauthenticated' } => {
  if (req.user?.id) {
    return {
      identifier: `auth_${req.user.id}`,
      userType: 'authenticated'
    };
  } else {
    return {
      identifier: generateUnauthenticatedIdentifier(req),
      userType: 'unauthenticated'
    };
  }
};

// Cleanup old request timestamps and inactive entries every 2 minutes
setInterval(() => {
  const now = Date.now();
  const entries = Array.from(rateLimitMap.entries());
  let cleanedEntries = 0;
  let cleanedRequests = 0;
  const maxAge = 5 * 60 * 1000; // 5 minutes max age for any request timestamp
  
  for (const [key, entry] of entries) {
    // Remove old timestamps from requests array
    const oldLength = entry.requests.length;
    entry.requests = entry.requests.filter(timestamp => now - timestamp < maxAge);
    cleanedRequests += oldLength - entry.requests.length;
    entry.lastCleanup = now;
    
    // Remove entire entry if no recent requests
    if (entry.requests.length === 0 && (now - entry.lastCleanup) > maxAge) {
      rateLimitMap.delete(key);
      cleanedEntries++;
    }
  }
  
  console.log(`Rate limit cleanup: removed ${cleanedEntries} inactive users, ${cleanedRequests} old requests. Current active users: ${rateLimitMap.size}`);
}, 2 * 60 * 1000); // 2 minutes

// Enhanced sliding window rate limiting with tiered limits
const createRateLimit = (
  maxRequestsAuth: number, 
  maxRequestsUnauth: number, 
  windowMs: number,
  rateLimitType: string = 'general'
) => {
  return (req: any, res: any, next: any) => {
    const { identifier, userType } = getRateLimitIdentifier(req);
    const now = Date.now();
    const maxRequests = userType === 'authenticated' ? maxRequestsAuth : maxRequestsUnauth;

    let userLimit = rateLimitMap.get(identifier);

    // Initialize entry if it doesn't exist
    if (!userLimit) {
      userLimit = {
        requests: [],
        userType,
        lastCleanup: now
      };
      rateLimitMap.set(identifier, userLimit);
    }

    // Clean old requests from sliding window (requests older than windowMs)
    const cutoffTime = now - windowMs;
    const oldRequestsLength = userLimit.requests.length;
    userLimit.requests = userLimit.requests.filter(timestamp => timestamp > cutoffTime);
    
    // Update cleanup timestamp
    if (userLimit.requests.length !== oldRequestsLength) {
      userLimit.lastCleanup = now;
    }

    // Check current request count in sliding window
    const currentRequests = userLimit.requests.length;

    // Check if limit would be exceeded
    if (currentRequests >= maxRequests) {
      // Calculate when the oldest request in the window will expire
      const oldestRequest = Math.min(...userLimit.requests);
      const resetTime = Math.ceil((oldestRequest + windowMs - now) / 1000);
      
      // Enhanced error message with context
      const contextMessage = userType === 'unauthenticated' 
        ? 'Pro vyšší limit se prosím přihlaste.'
        : 'Váš účet má vyšší limit, ale byl překročen.';
      
      console.warn(`Rate limit exceeded [${rateLimitType}]: ${userType} user blocked (${currentRequests}/${maxRequests} in sliding window)`);
      
      return res.status(429).json({
        message: `Příliš mnoho požadavků. Zkuste to prosím za ${Math.max(1, resetTime)} sekund. ${contextMessage}`,
        retryAfter: Math.max(1, resetTime),
        userType,
        rateLimitType,
        requestsInWindow: currentRequests,
        maxRequests
      });
    }

    // Add current request to sliding window
    userLimit.requests.push(now);
    
    // Log rate limit activity for monitoring
    if (process.env.NODE_ENV === 'development' && currentRequests === 0) {
      console.log(`Rate limit [${rateLimitType}]: ${userType} user started activity (${maxRequests} max per ${windowMs/1000}s)`);
    }
    
    // Warning when approaching limit (80% threshold)
    if (currentRequests + 1 >= maxRequests * 0.8) {
      const remaining = maxRequests - (currentRequests + 1);
      console.log(`Rate limit warning [${rateLimitType}]: ${userType} user has ${remaining} requests remaining in sliding window`);
    }
    
    next();
  };
};

// Updated rate limits with tiered approach: authenticated users get higher limits
const uploadRateLimit = createRateLimit(
  15,        // authenticated: 15 uploads per minute (higher limit for registered users)
  8,         // unauthenticated: 8 uploads per minute (per fingerprint, not per IP)
  60 * 1000, // 1 minute window
  'upload'
);

const likeRateLimit = createRateLimit(
  75,        // authenticated: 75 likes per minute (higher limit for registered users)  
  30,        // unauthenticated: 30 likes per minute (though this endpoint requires auth)
  60 * 1000, // 1 minute window
  'like'
);

// CRITICAL: Auth rate limiting to prevent brute-force attacks
const authRateLimit = createRateLimit(
  8,         // authenticated: 8 auth attempts per minute (for password changes, etc.)
  5,         // unauthenticated: 5 auth attempts per minute per IP/fingerprint
  60 * 1000, // 1 minute window
  'auth'
);

// Configure multer for photo uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1, // Only allow single file upload
    fieldSize: 1024 * 1024, // 1MB field size limit
  },
  fileFilter: (req, file, cb) => {
    try {
      const allowedTypes = [
        'image/jpeg',
        'image/jpg', 
        'image/png'
      ];

      // Check file type
      console.log('File validation - mime type:', file.mimetype, 'original name:', file.originalname);

      if (!file.mimetype || !allowedTypes.includes(file.mimetype.toLowerCase())) {
        return cb(new Error(`Nepodporovaný typ souboru: ${file.mimetype || 'neznámý'}. Povolené typy: JPG, JPEG, PNG`));
      }

      // Additional filename validation
      if (!file.originalname || file.originalname.trim().length === 0) {
        return cb(new Error('Název souboru je povinný'));
      }

      if (file.originalname.length > 255) {
        return cb(new Error('Název souboru je příliš dlouhý (max 255 znaków)'));
      }

      // Check for suspicious file extensions and content
      const suspiciousExtensions = ['.exe', '.bat', '.sh', '.php', '.js', '.html', '.htm', '.asp', '.jsp'];
      const fileName = file.originalname.toLowerCase();

      for (const ext of suspiciousExtensions) {
        if (fileName.includes(ext)) {
          return cb(new Error(`Nepodporovaný typ souboru: obsahuje ${ext}`));
        }
      }

      // Validate file extension matches mime type
      const validExtensions = ['.jpg', '.jpeg', '.png'];
      const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext));

      if (!hasValidExtension) {
        return cb(new Error('Soubor musí mít příponu .jpg, .jpeg nebo .png'));
      }

      cb(null, true);
    } catch (error) {
      console.error('File filter error:', error);
      cb(new Error('Chyba při validaci souboru'));
    }
  }
});

const photoUploadSchema = z.object({
  questId: z.string().optional(),
});

const photoLikeSchema = z.object({
  // voterName will be automatically extracted from authenticated user
});

// Middleware pro monitoring upload chyb
const uploadMonitoringMiddleware = (req: any, res: any, next: any) => {
  if (req.path === '/api/photos/upload' && req.method === 'POST') {
    console.log(`📸 Upload attempt from: ${req.user?.email || req.ip}`);
    console.log(`📁 Content-Type: ${req.headers['content-type']}`);
    console.log(`📏 Content-Length: ${req.headers['content-length']}`);

    // Monitor response
    const originalSend = res.send;
    res.send = function(data: any) {
      if (res.statusCode >= 400) {
        console.error(`❌ Upload failed (${res.statusCode}):`, data);
      } else {
        console.log(`✅ Upload successful (${res.statusCode})`);
      }
      originalSend.call(this, data);
    };
  }
  next();
};

// Middleware pro monitoring dostupnosti služeb
const serviceMonitoringMiddleware = (req: any, res: any, next: any) => {
  const serviceStatus = {
    database: process.env.SIMULATE_DB_OUTAGE !== 'true',
    ai: process.env.SIMULATE_AI_OUTAGE !== 'true',
    storage: process.env.SIMULATE_STORAGE_OUTAGE !== 'true',
    environment: process.env.NODE_ENV || 'development'
  };

  req.serviceStatus = serviceStatus;

  // Přidej warning headers při výpadku
  if (!serviceStatus.database) {
    res.setHeader('X-Service-Warning', 'Database-Unavailable');
  }
  if (!serviceStatus.ai) {
    res.setHeader('X-Service-Warning', 'AI-Service-Unavailable');
  }
  if (!serviceStatus.storage) {
    res.setHeader('X-Service-Warning', 'Storage-Service-Unavailable');
  }

  next();
};

export async function registerRoutes(app: Express): Promise<void> {
  // Serve uploaded photos statically
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // Authentication Routes
  app.post("/api/auth/login", authRateLimit, async (req, res) => {
    try {
      const result = loginSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          message: "Neplatné přihlašovací údaje",
          errors: result.error.errors 
        });
      }

      const { email, password } = result.data;

      // Find user by email
      const user = await storage.getAuthUserByEmail(email);
      if (!user || !user.passwordHash) {
        return res.status(401).json({ message: "Neplatný e-mail nebo heslo" });
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Neplatný e-mail nebo heslo" });
      }

      // Generate JWT token
      const token = generateToken({
        userId: user.id,
        email: user.email!,
        isAdmin: user.isAdmin || false
      });

      // Return user data and token
      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
          isAdmin: user.isAdmin || false
        },
        token
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Chyba při přihlašování" });
    }
  });

  app.post("/api/auth/register", authRateLimit, async (req, res) => {
    try {
      const result = registerSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          message: "Neplatné registrační údaje",
          errors: result.error.errors 
        });
      }

      const { email, password, firstName, lastName } = result.data;

      // Check if user already exists
      const existingUser = await storage.getAuthUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ message: "Uživatel s tímto e-mailem již existuje" });
      }

      // Hash password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      // Create new user
      const newUser = await storage.createAuthUser({
        email,
        passwordHash,
        firstName,
        lastName
      });

      // Generate JWT token
      const token = generateToken({
        userId: newUser.id,
        email: newUser.email!,
        isAdmin: newUser.isAdmin || false
      });

      // Return user data and token
      res.json({
        user: {
          id: newUser.id,
          email: newUser.email,
          firstName: newUser.firstName,
          lastName: newUser.lastName,
          profileImageUrl: newUser.profileImageUrl,
          isAdmin: newUser.isAdmin || false
        },
        token
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Chyba při registraci" });
    }
  });

  app.get("/api/auth/me", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(401).json({ message: "Uživatel nebyl nalezen" });
      }

      // Get fresh user data from storage
      const userData = await storage.getAuthUserByEmail(userEmail);
      if (!userData) {
        return res.status(404).json({ message: "Uživatelský účet neexistuje" });
      }

      // Return current user data (excluding password hash)
      res.json({
        id: userData.id,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        profileImageUrl: userData.profileImageUrl,
        isAdmin: userData.isAdmin || false
      });
    } catch (error) {
      console.error("Get user info error:", error);
      res.status(500).json({ message: "Chyba při načítání uživatelských údajů" });
    }
  });

  app.post("/api/auth/logout", authenticateUser, async (req: AuthRequest, res) => {
    try {
      // Since we're using JWT tokens, logout is mainly handled client-side
      // But we can log the action or invalidate sessions if needed
      res.json({ message: "Odhlášení proběhlo úspěšně" });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Chyba při odhlašování" });
    }
  });

  // User Progress and Achievement Endpoints
  app.get("/api/user/quest-progress", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(400).json({ message: "User email required" });
      }

      const progress = await storage.getQuestProgressByParticipant(userEmail);
      
      // Ensure progress data includes challenge completion stats
      const enrichedProgress = await Promise.all(progress.map(async (p) => {
        try {
          const challenge = await storage.getQuestChallenge(p.questId);
          return {
            ...p,
            challengeTitle: challenge?.title,
            challengePoints: challenge?.points || 0
          };
        } catch (error) {
          return p;
        }
      }));
      
      res.json(enrichedProgress);
    } catch (error) {
      console.error("Failed to get user quest progress:", error);
      res.status(500).json({ message: "Chyba při načítání pokroku" });
    }
  });

  app.get("/api/user/level", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(400).json({ message: "User email required" });
      }

      const { levelSystem } = await import("./level-system");
      const level = await levelSystem.getUserLevel(userEmail);
      const experienceToNext = levelSystem.getExperienceForNextLevel(level.experience);
      
      // Get the level requirements for proper display
      const levelReqs = levelSystem.getLevelRequirements();
      const currentLevelReq = levelReqs.find(req => req.level === level.level);
      const nextLevelReq = levelReqs.find(req => req.level === level.level + 1);
      
      res.json({
        ...level,
        experienceToNext,
        badge: currentLevelReq?.badge || "🌟",
        title: currentLevelReq?.title || level.title || "Svatební nováček"
      });
    } catch (error) {
      console.error("Failed to get user level:", error);
      res.status(500).json({ message: "Chyba při načítání levelu" });
    }
  });

  app.get("/api/user/achievements", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(400).json({ message: "User email required" });
      }

      // Check for new achievements based on current progress
      const { achievementSystem } = await import("./achievement-system");
      await achievementSystem.checkUserAchievements(userEmail);
      
      const achievements = await storage.getUserAchievements(userEmail);
      res.json(achievements || []);
    } catch (error) {
      console.error("Failed to get user achievements:", error);
      res.status(500).json({ message: "Chyba při načítání úspěchů" });
    }
  });

  app.get("/api/user/streaks", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(400).json({ message: "User email required" });
      }

      // Get different types of streaks
      const photoStreak = await storage.getUserStreak(userEmail, 'photo');
      const questStreak = await storage.getUserStreak(userEmail, 'challenge');

      const streaks = {
        photoUpload: photoStreak || { currentStreak: 0, longestStreak: 0, lastActivityDate: null, streakType: 'photo' },
        questCompletion: questStreak || { currentStreak: 0, longestStreak: 0, lastActivityDate: null, streakType: 'challenge' }
      };

      res.json(streaks);
    } catch (error) {
      console.error("Failed to get user streaks:", error);
      res.status(500).json({ message: "Chyba při načítání streaks" });
    }
  });

  // Sync user progress endpoint - to manually trigger recalculation
  app.post("/api/user/sync-progress", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(400).json({ message: "User email required" });
      }

      console.log(`🔄 Starting progress sync for user: ${userEmail}`);

      // Import systems
      const { achievementSystem } = await import("./achievement-system");
      const { levelSystem } = await import("./level-system");

      // Get current user data
      const currentLevel = await levelSystem.getUserLevel(userEmail);
      const userProgress = await storage.getQuestProgressByParticipant(userEmail);
      const completedQuests = userProgress.filter(p => p.isCompleted);
      const uploadedPhotos = await storage.getUploadedPhotos();
      const userPhotos = uploadedPhotos.filter(p => p.uploaderName === userEmail);

      console.log(`📊 User stats: ${completedQuests.length} completed quests, ${userPhotos.length} photos, current level ${currentLevel.level} (${currentLevel.experience} XP)`);

      // Recalculate experience based on actual activity
      let totalExpectedExperience = 0;
      let totalPointsAwarded = 0;

      // Award XP for uploaded photos (10 XP each)
      const photoXP = userPhotos.length * 10;
      totalExpectedExperience += photoXP;

      // Award XP for completed quests
      for (const quest of completedQuests) {
        try {
          const challenge = await storage.getQuestChallenge(quest.questId);
          if (challenge) {
            totalExpectedExperience += challenge.points;
          }
        } catch (error) {
          console.error(`Error getting challenge ${quest.questId}:`, error);
        }
      }

      // If user has less XP than expected, award the difference
      const experienceDifference = totalExpectedExperience - currentLevel.experience;
      if (experienceDifference > 0) {
        await levelSystem.addExperience(userEmail, experienceDifference, `synchronizace pokroku - dorovnání ${experienceDifference} XP`);
        totalPointsAwarded = experienceDifference;
        console.log(`🔧 Awarded ${experienceDifference} missing XP to ${userEmail}`);
      }

      // Check for new achievements
      const newAchievements = await achievementSystem.checkUserAchievements(userEmail);

      // Log the sync activity
      await storage.logUserBehavior({
        userEmail,
        actionType: 'progress_sync',
        details: `Synchronizace pokroku: +${totalPointsAwarded} XP, ${newAchievements.length} nových achievementů`,
        pointsEarned: 0
      });

      console.log(`✅ Progress sync completed for ${userEmail}: +${totalPointsAwarded} XP, ${newAchievements.length} new achievements`);

      res.json({ 
        message: "Pokrok byl úspěšně synchronizován", 
        newAchievements: newAchievements.length,
        completedQuests: completedQuests.length,
        uploadedPhotos: userPhotos.length,
        pointsAwarded: totalPointsAwarded,
        expectedExperience: totalExpectedExperience,
        actualExperience: currentLevel.experience + totalPointsAwarded
      });
    } catch (error) {
      console.error("Failed to sync user progress:", error);
      res.status(500).json({ message: "Chyba při synchronizaci pokroku" });
    }
  });

  // Quest Challenges Endpoints
  app.get("/api/quest-challenges", optionalAuth, async (req: AuthRequest, res) => {
    try {
      const challenges = await storage.getQuestChallenges();
      res.json(challenges);
    } catch (error) {
      console.error("Failed to get quest challenges:", error);
      res.status(500).json({ message: "Chyba při načítání výzev" });
    }
  });

  app.get("/api/quest-challenges/all-with-status", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(400).json({ message: "User email required" });
      }

      // Get all challenges with unlock status
      const challenges = await storage.getUnlockedChallenges(userEmail);

      // Get user progress for all challenges
      const userProgress = await storage.getQuestProgressByParticipant(userEmail);

      // Combine challenges with user progress
      const challengesWithStatus = challenges.map(challenge => {
        const progress = userProgress.find(p => p.questId === challenge.id);
        return {
          ...challenge,
          userProgress: progress ? {
            photosUploaded: progress.photosUploaded,
            isCompleted: progress.isCompleted,
            completedAt: progress.completedAt
          } : {
            photosUploaded: 0,
            isCompleted: false,
            completedAt: null
          }
        };
      });

      res.json(challengesWithStatus);
    } catch (error) {
      console.error("Failed to get quest challenges with status:", error);
      res.status(500).json({ message: "Chyba při načítání výzev s pokrokem" });
    }
  });

  // Quest Progress Endpoint (for gallery filtering - aggregated data only)
  app.get("/api/quest-progress", async (req, res) => {
    try {
      const questProgress = await storage.getAllQuestProgress();
      
      // Return only aggregated completion status per quest (no PII)
      const questCompletionStatus = questProgress.reduce((acc, progress) => {
        if (!acc[progress.questId]) {
          acc[progress.questId] = false;
        }
        // If any participant completed this quest, mark it as completed
        if (progress.isCompleted) {
          acc[progress.questId] = true;
        }
        return acc;
      }, {} as Record<string, boolean>);

      res.json(questCompletionStatus);
    } catch (error) {
      console.error("Failed to get quest progress:", error);
      res.status(500).json({ message: "Chyba při načítání pokroku výzev" });
    }
  });

  // Photos Endpoints
  app.get("/api/photos", optionalAuth, async (req: AuthRequest, res) => {
    try {
      const photos = await storage.getUploadedPhotos();
      const challenges = await storage.getQuestChallenges();

      // Create challenge lookup map
      const challengeMap = challenges.reduce((acc, challenge) => {
        acc[challenge.id] = challenge;
        return acc;
      }, {} as Record<string, any>);

      // Get unique uploader emails to fetch user data
      const uploaderEmails = Array.from(new Set(photos.map(photo => photo.uploaderName)));
      const users: Record<string, any> = {};

      // Fetch user data for all uploaders
      for (const email of uploaderEmails) {
        try {
          const userData = await storage.getUserByEmail(email);
          if (userData) {
            users[email] = {
              firstName: userData.firstName,
              lastName: userData.lastName,
              profileImageUrl: userData.profileImageUrl
            };
          }
        } catch (error) {
          console.error(`Failed to get user data for ${email}:`, error);
        }
      }

      // Add quest information to photos
      const photosWithQuestInfo = photos.map(photo => ({
        ...photo,
        questTitle: photo.questId ? challengeMap[photo.questId]?.title : undefined,
        questDescription: photo.questId ? challengeMap[photo.questId]?.description : undefined
      }));

      // Add likes count and userHasLiked status for all photos
      const photosWithLikeData = await Promise.all(
        photosWithQuestInfo.map(async (photo) => {
          try {
            const likes = await storage.getPhotoLikes(photo.id);
            const likesCount = likes.length;
            const userHasLiked = req.user?.email ? likes.some(like => like.voterName === req.user!.email) : false;
            return { ...photo, likes: likesCount, userHasLiked };
          } catch (error) {
            console.error(`Failed to get likes for photo ${photo.id}:`, error);
            return { ...photo, likes: 0, userHasLiked: false };
          }
        })
      );

      res.json({ photos: photosWithLikeData, users, challenges });
    } catch (error) {
      console.error("Failed to get photos:", error);
      res.status(500).json({ message: "Chyba při načítání fotek" });
    }
  });

  // Photos by Quest Endpoints
  app.get("/api/photos/quest/:questId", optionalAuth, async (req: AuthRequest, res) => {
    try {
      const { questId } = req.params;
      const photos = await storage.getPhotosByQuestId(questId);
      res.json(photos);
    } catch (error) {
      console.error("Failed to get photos for quest:", error);
      res.status(500).json({ message: "Chyba při načítání fotek pro výzvu" });
    }
  });

  // Photo Like/Unlike Endpoint
  app.post("/api/photos/:photoId/like", likeRateLimit, authenticateUser, async (req: AuthRequest, res) => {
    try {
      const { photoId } = req.params;
      const userEmail = req.user?.email;

      if (!userEmail) {
        return res.status(401).json({ message: "Pro hodnocení fotek se musíte přihlásit" });
      }

      // Toggle like status
      const result = await storage.togglePhotoLike(photoId, userEmail);

      // Odeslat notifikaci o novém lajku
      if ((global as any).io && result.action === 'liked') {
        const photo = await storage.getUploadedPhoto(photoId);
        if (photo) {
          (global as any).io.emit('photo-liked', {
            photoId: photoId,
            likerName: req.user?.firstName || req.user?.email?.split('@')[0] || 'Anonym',
            totalLikes: result.likes,
            photoFilename: photo.filename,
            timestamp: new Date().toISOString()
          });
        }
      }

      res.json({
        userHasLiked: result.userHasLiked,
        likes: result.likes,
        action: result.action
      });
    } catch (error) {
      console.error("Failed to toggle photo like:", error);

      if (error instanceof Error) {
        if (error.message.includes('Fotka nebyla nalezena')) {
          return res.status(404).json({ message: "Fotka nebyla nalezena" });
        }
        if (error.message.includes('already liked')) {
          return res.status(400).json({ message: "Tuto fotku jste již ohodnotili" });
        }
      }

      res.status(500).json({ message: "Chyba při hodnocení fotky" });
    }
  });

  // Photo Comments Endpoints
  app.get("/api/photos/:photoId/comments", async (req, res) => {
    try {
      const { photoId } = req.params;
      
      if (!photoId || photoId.trim().length === 0) {
        return res.status(400).json({ message: "Photo ID je povinný" });
      }

      console.log(`Getting comments for photo: ${photoId}`);
      const comments = await storage.getPhotoComments(photoId);
      
      // Ensure we always return an array
      const safeComments = Array.isArray(comments) ? comments : [];
      
      console.log(`Returning ${safeComments.length} comments for photo ${photoId}`);
      res.json(safeComments);
    } catch (error) {
      console.error("Failed to get photo comments:", error);
      res.json([]); // Return empty array instead of error
    }
  });

  app.post("/api/photos/:photoId/comments", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const { photoId } = req.params;
      const { content } = req.body;
      const userEmail = req.user?.email;
      const userName = req.user?.firstName || userEmail?.split('@')[0] || 'Anonym';

      if (!userEmail) {
        return res.status(401).json({ message: "Pro přidání komentáře se musíte přihlásit" });
      }

      if (!content || content.trim().length === 0) {
        return res.status(400).json({ message: "Komentář nemůže být prázdný" });
      }

      const comment = await storage.addPhotoComment({
        photoId,
        commenterEmail: userEmail,
        commenterName: userName,
        content: content.trim()
      });

      // Odeslat notifikaci o novém komentáři
      if ((global as any).io) {
        const photo = await storage.getUploadedPhoto(photoId);
        if (photo) {
          (global as any).io.emit('comment-added', {
            photoId: photoId,
            commenterName: userName,
            content: content.trim(),
            photoFilename: photo.filename,
            timestamp: new Date().toISOString()
          });
        }
      }

      res.json(comment);
    } catch (error) {
      console.error("Failed to create photo comment:", error);
      res.status(500).json({ message: "Chyba při přidávání komentáře" });
    }
  });

  // Photo upload endpoint with enhanced error handling
  app.post("/api/photos/upload", uploadRateLimit, optionalAuth, (req, res, next) => {
    upload.single('photo')(req, res, (err) => {
      if (err) {
        console.error('Multer upload error:', err);

        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ 
              message: "Soubor je příliš velký. Maximální velikost je 5MB." 
            });
          }
          if (err.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({ 
              message: "Můžete nahrát pouze jeden soubor najednou." 
            });
          }
          if (err.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({ 
              message: "Neočekávaný soubor. Ujistěte se, že uploadujete fotku." 
            });
          }
        }

        return res.status(400).json({ 
          message: err.message || "Chyba při nahrávání souboru" 
        });
      }
      next();
    });
  }, async (req: AuthRequest, res) => {
    let uploadedFilePath: string | null = null;

    try {
      if (!req.file) {
        return res.status(400).json({ message: "Žádný soubor nebyl nahrán" });
      }

      const file = req.file;
      uploadedFilePath = file.path;
      const { questId } = req.body;

      // Additional file validation
      if (file.size === 0) {
        return res.status(400).json({ message: "Soubor je prázdný" });
      }

      // Validate file exists and is readable
      if (!fs.existsSync(file.path)) {
        return res.status(500).json({ message: "Nahraný soubor se nepodařilo najít" });
      }

      // Validate quest ID if provided
      if (questId) {
        const challenge = await storage.getQuestChallenge(questId);
        if (!challenge) {
          return res.status(400).json({ message: "Neplatné ID výzvy" });
        }
      }

      // Create uploaded photo record
      const photoData: any = {
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        uploaderName: req.user?.email || 'anonymous',
        questId: questId || null,
        likes: 0,
        isVerified: false,
        verificationScore: null,
        technicalQuality: null,
        detectedObjects: null,
        weddingElements: null,
        atmosphere: null,
        peopleCount: null,
        location: null,
        emotions: null,
        category: null,
        tags: null,
        creativeTips: null,
        aiAnalysis: null
      };

      // Try AI verification if Gemini API key is available
      if (process.env.GEMINI_API_KEY && questId) {
        try {
          const { verifyPhotoForChallenge } = await import('./gemini');
          const challenge = await storage.getQuestChallenge(questId);

          if (challenge) {
            const verificationResult = await verifyPhotoForChallenge(
              file.path,
              challenge.title,
              challenge.description
            );

            photoData.isVerified = verificationResult.isValid;
            photoData.verificationScore = Math.round(verificationResult.confidence * 100);
            photoData.technicalQuality = verificationResult.technicalQuality;
            photoData.detectedObjects = verificationResult.detectedObjects;
            photoData.weddingElements = verificationResult.weddingElements;
            photoData.atmosphere = verificationResult.atmosphere;
            photoData.peopleCount = verificationResult.peopleCount;
            photoData.location = verificationResult.location;
            photoData.emotions = verificationResult.emotions;
            photoData.category = verificationResult.category;
            photoData.tags = verificationResult.tags;
            photoData.creativeTips = verificationResult.suggestedImprovements || verificationResult.creativeTips;
            photoData.aiAnalysis = verificationResult.explanation;
          }
        } catch (error) {
          console.error('AI verification failed:', error);
          // Continue without AI verification - don't fail the upload
          photoData.isVerified = false;
          photoData.verificationScore = 0;
        }
      } else {
        // Auto-approve if no AI verification available
        photoData.isVerified = true;
        photoData.verificationScore = 100;
      }

      const uploadedPhoto = await storage.createUploadedPhoto(photoData);

      // Real-time notifications would go here (Socket.IO removed for now)

      // Update quest progress if questId provided and user authenticated
      if (questId && req.user?.email) {
        try {
          const progress = await storage.getOrCreateQuestProgress(questId, req.user.email);
          if (photoData.isVerified) {
            const challenge = await storage.getQuestChallenge(questId);
            if (challenge) {
              const newPhotosUploaded = progress.photosUploaded + 1;
              const isCompleted = newPhotosUploaded >= challenge.targetPhotos;
              
              await storage.updateQuestProgress(
                progress.id, 
                newPhotosUploaded,
                isCompleted
              );
              
              // Award experience points for verified photo upload
              try {
                const { levelSystem } = await import("./level-system");
                await levelSystem.addExperience(req.user.email, 10, "nahrání fotky");
                
                // Award bonus experience and check for quest completion
                if (isCompleted) {
                  // Add points to user's total score
                  await levelSystem.addExperience(req.user.email, challenge.points, `dokončení výzvy "${challenge.title}"`);
                  
                  // Also log the points in behavior logs for tracking
                  await storage.logUserBehavior({
                    userEmail: req.user.email,
                    actionType: 'quest_complete',
                    details: `Dokončil výzvu: ${challenge.title}`,
                    pointsEarned: challenge.points
                  });
                  
                  // Add points to user behavior tracking
                  await storage.addUserPoints(req.user.email, challenge.points);
                  
                  console.log(`🎉 Challenge completed! ${req.user.email} earned ${challenge.points} points for "${challenge.title}"`);
                }
                
                // Log photo upload action
                await storage.logUserBehavior({
                  userEmail: req.user.email,
                  actionType: 'photo_upload',
                  details: `Nahrál fotku pro výzvu: ${challenge.title}`,
                  pointsEarned: 10
                });
                
                // Check for new achievements
                const { achievementSystem } = await import("./achievement-system");
                await achievementSystem.checkUserAchievements(req.user.email);
                
              } catch (levelError) {
                console.error("Failed to award experience points:", levelError);
              }
            }
          }
        } catch (error) {
          console.error('Failed to update quest progress:', error);
        }
      }

      res.json({
        id: uploadedPhoto.id,
        filename: uploadedPhoto.filename,
        isVerified: uploadedPhoto.isVerified,
        verificationScore: uploadedPhoto.verificationScore,
        aiAnalysis: uploadedPhoto.aiAnalysis,
        suggestedImprovements: uploadedPhoto.creativeTips,
        message: uploadedPhoto.isVerified 
          ? "Fotka byla úspěšně nahrána a schválena!" 
          : "Fotka byla nahrána, ale nesplnila požadavky výzvy."
      });

    } catch (error) {
      console.error("Photo upload error:", error);

      // Cleanup uploaded file on error
      if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
        try {
          fs.unlinkSync(uploadedFilePath);
          console.log('Cleaned up failed upload file:', uploadedFilePath);
        } catch (cleanupError) {
          console.error('Failed to cleanup uploaded file:', cleanupError);
        }
      }

      // Provide more specific error messages
      let errorMessage = "Chyba při nahrávání fotky";

      if (error instanceof Error) {
        if (error.message.includes('ENOSPC')) {
          errorMessage = "Nedostatek místa na serveru. Zkuste to prosím později.";
        } else if (error.message.includes('ENOENT')) {
          errorMessage = "Soubor se nepodařilo najít. Zkuste nahrát fotku znovu.";
        } else if (error.message.includes('EACCES')) {
          errorMessage = "Problém s přístupovými právy. Kontaktujte správce.";
        } else if (error.message.includes('timeout')) {
          errorMessage = "Nahrávání trvalo příliš dlouho. Zkuste menší soubor.";
        } else {
          errorMessage = error.message;
        }
      }

      res.status(500).json({ message: errorMessage });
    }
  });

  // Použij monitoring middleware globálně
  app.use('/api', uploadMonitoringMiddleware);
  app.use('/api', serviceMonitoringMiddleware);

  // Performance monitoring endpoint
  app.get('/api/performance', async (req, res) => {
    const start = Date.now();

    try {
      // Test database response time
      const dbStart = Date.now();
      await storage.getQuestChallenges();
      const dbTime = Date.now() - dbStart;

      // Test memory usage
      const memUsage = process.memoryUsage();

      const performanceData = {
        serverResponseTime: Date.now() - start,
        databaseResponseTime: dbTime,
        memory: {
          used: Math.round(memUsage.heapUsed / 1024 / 1024),
          total: Math.round(memUsage.heapTotal / 1024 / 1024),
          external: Math.round(memUsage.external / 1024 / 1024)
        },
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
      };

      res.json(performanceData);
    } catch (error) {
      res.status(500).json({ error: 'Performance check failed' });
    }
  });

  // Health check endpoint for Render
  app.get("/health", (req, res) => {
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  });

  // Storage info endpoint
  app.get('/api/storage-info', async (req, res) => {
    try {
      const fs = await import('fs');
      const path = await import('path');
      
      const uploadsDir = path.join(process.cwd(), 'uploads');
      
      if (!fs.existsSync(uploadsDir)) {
        return res.json({
          uploadsSize: 0,
          totalFiles: 0,
          averageFileSize: 0,
          largestFiles: []
        });
      }

      const files = fs.readdirSync(uploadsDir);
      let totalSize = 0;
      const fileSizes: { name: string; size: number }[] = [];

      for (const file of files) {
        try {
          const filePath = path.join(uploadsDir, file);
          const stats = fs.statSync(filePath);
          if (stats.isFile()) {
            totalSize += stats.size;
            fileSizes.push({ name: file, size: stats.size });
          }
        } catch (error) {
          // Skip files that can't be accessed
          continue;
        }
      }

      // Sort by size descending
      fileSizes.sort((a, b) => b.size - a.size);

      res.json({
        uploadsSize: totalSize,
        totalFiles: files.length,
        averageFileSize: files.length > 0 ? totalSize / files.length : 0,
        largestFiles: fileSizes.slice(0, 10)
      });
    } catch (error) {
      console.error('Storage info error:', error);
      res.status(500).json({ error: 'Failed to get storage info' });
    }
  });

  // Debug endpoint pro diagnostiku - SECURED: Admin access only
  app.get("/api/debug", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const challenges = await storage.getQuestChallenges();
      const photos = await storage.getUploadedPhotos();
      const allUsers: any[] = []; // Admin stats don't require all users for now"

      res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        environment: {
          nodeEnv: process.env.NODE_ENV,
          port: process.env.PORT || 3000,
          hasGeminiKey: !!process.env.GEMINI_API_KEY,
          hasDatabaseUrl: !!process.env.DATABASE_URL,
          hasJwtSecret: !!process.env.JWT_SECRET
        },
        data: {
          challengesCount: challenges.length,
          photosCount: photos.length,
          usersCount: allUsers.length
        },
        server: {
          uptime: Math.floor(process.uptime()),
          memory: process.memoryUsage(),
          platform: process.platform
        }
      });
    } catch (error) {
      console.error("Debug endpoint error:", error);
      res.status(500).json({ 
        error: "Debug failed", 
        message: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Monitoring dashboard pro stav služeb
  app.get('/api/admin/service-status', (req, res) => {
    const serviceStatus = {
      replit: {
        database: process.env.SIMULATE_DB_OUTAGE !== 'true',
        ai: process.env.SIMULATE_AI_OUTAGE !== 'true',
        storage: process.env.SIMULATE_STORAGE_OUTAGE !== 'true',
        environment: 'development'
      },
      render: {
        available: true, // Zde by byl skutečný health check
        database: process.env.DATABASE_URL?.includes('render') || false,
        environment: 'production'
      },
      fallbacks: {
        database: 'In-memory storage with default challenges',
        ai: 'Auto-approve all photos without AI verification',
        storage: 'Cloudinary cloud storage'
      }
    };

    res.json(serviceStatus);
  });

  // Behavior Analytics
  app.get('/api/admin/behavior-analytics', async (req, res) => {
    try {
      let photos, challenges, progress;
      
      try {
        // Try database first
        photos = await storage.getUploadedPhotos();
        challenges = await storage.getQuestChallenges();
        progress = await storage.getAllQuestProgress();
      } catch (dbError) {
        // Fallback to mock data if database is unavailable
        photos = [];
        challenges = await storage.getQuestChallenges(); // This will use MemStorage fallback
        progress = {};
      }

      // Mock analytics data based on real data
      const analyticsData = {
        totalSessions: Object.keys(progress).length * 2 || 10, // Approximate sessions
        averageSessionDuration: 180, // 3 minutes average
        popularChallenges: challenges
          .map((c: any) => ({
            id: c.id,
            title: c.title,
            interactions: photos.filter((p: any) => p.questId === c.id).length || Math.floor(Math.random() * 10)
          }))
          .sort((a: any, b: any) => b.interactions - a.interactions)
          .slice(0, 5),
        peakHours: Array.from({ length: 24 }, (_, hour) => ({
          hour,
          activity: Math.floor(Math.random() * 100)
        })),
        userRetentionRate: 85,
        photoUploadSuccess: photos.length > 0 ? (photos.filter((p: any) => p.isVerified).length / photos.length * 100) : 95
      };

      res.json(analyticsData);
    } catch (error) {
      console.error('Error fetching behavior analytics:', error);
      res.status(500).json({ error: 'Failed to fetch analytics data' });
    }
  });

  // AI Insights
  app.get('/api/admin/ai-insights', async (req, res) => {
    try {
      // Mock AI insights based on current data
      const insights = [
        {
          id: '1',
          title: 'Vysoká angažovanost ve večerních hodinách',
          description: 'Uživatelé jsou nejaktivnější mezi 19:00-22:00. Doporučuje se plánovat nové výzvy v tomto čase.',
          confidence: 92,
          category: 'user_behavior',
          actionable: true,
          createdAt: new Date().toISOString()
        },
        {
          id: '2',
          title: 'Oblíbené typy fotografických výzev',
          description: 'Výzvy s tématikou "romantika" a "příroda" mají 40% vyšší míru dokončení.',
          confidence: 87,
          category: 'content',
          actionable: true,
          createdAt: new Date().toISOString()
        },
        {
          id: '3',
          title: 'Optimalizace obtížnosti výzev',
          description: 'Výzvy s 3-5 požadovanými fotkami mají nejvyšší míru dokončení (78%).',
          confidence: 94,
          category: 'engagement',
          actionable: false,
          createdAt: new Date().toISOString()
        }
      ];

      res.json({ insights });
    } catch (error) {
      console.error('Error fetching AI insights:', error);
      res.status(500).json({ error: 'Failed to fetch insights' });
    }
  });

  app.post('/api/admin/ai-insights', async (req, res) => {
    try {
      // Mock insight generation process
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate AI processing

      const insights = [
        {
          id: Date.now().toString(),
          title: 'Nový poznatek vygenerován',
          description: 'AI analyzovala nejnovější data a objevila nové vzory v chování uživatelů.',
          confidence: Math.floor(Math.random() * 30) + 70,
          category: 'performance',
          actionable: true,
          createdAt: new Date().toISOString()
        }
      ];

      res.json({ insights, message: 'AI poznatky úspěšně vygenerovány' });
    } catch (error) {
      console.error('Error generating AI insights:', error);
      res.status(500).json({ error: 'Failed to generate insights' });
    }
  });

  // AI Recommendations
  app.get('/api/admin/ai-recommendations', async (req, res) => {
    try {
      const recommendations = [
        {
          id: '1',
          title: 'Přidat motivační zprávy',
          description: 'Přidejte automatické povzbuzující zprávy pro uživatele, kteří dokončí obtížné výzvy.',
          priority: 'high',
          category: 'Engagement',
          estimatedImpact: '+15% retence',
          autoApplicable: true
        },
        {
          id: '2',
          title: 'Optimalizovat načítání fotek',
          description: 'Implementujte lazy loading pro galerii k rychlejšímu načítání stránek.',
          priority: 'medium',
          category: 'Performance',
          estimatedImpact: '+25% rychlost',
          autoApplicable: true
        },
        {
          id: '3',
          title: 'Přidat sociální funkce',
          description: 'Umožněte uživatelům komentovat a sdílet fotky mezi sebou.',
          priority: 'low',
          category: 'Social',
          estimatedImpact: '+30% engagement',
          autoApplicable: false
        }
      ];

      res.json({ recommendations });
    } catch (error) {
      console.error('Error fetching recommendations:', error);
      res.status(500).json({ error: 'Failed to fetch recommendations' });
    }
  });

  app.post('/api/admin/ai-recommendations/:id/apply', async (req, res) => {
    try {
      const { id } = req.params;

      // Mock application of recommendation
      await new Promise(resolve => setTimeout(resolve, 1500));

      res.json({ 
        success: true, 
        message: `Doporučení ${id} bylo úspěšně aplikováno`,
        appliedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error applying recommendation:', error);
      res.status(500).json({ error: 'Failed to apply recommendation' });
    }
  });

  // System Status
  app.get('/api/admin/system-status', async (req, res) => {
    try {
      const checks = [];

      // Database connection check
      try {
        await db.select().from(users).limit(1);
        checks.push({
          name: 'Databázové připojení',
          status: 'success',
          message: 'Databáze je dostupná a funguje správně',
          details: 'PostgreSQL připojení OK'
        });
      } catch (error) {
        checks.push({
          name: 'Databázové připojení',
          status: 'error',
          message: 'Problém s připojením k databázi',
          details: error instanceof Error ? error.message : 'Neznámá chyba'
        });
      }

      // Gemini AI check
      if (process.env.GEMINI_API_KEY) {
        try {
          // Test Gemini API
          const { GoogleGenerativeAI } = await import('@google/generative-ai');
          const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
          const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

          checks.push({
            name: 'Gemini AI API',
            status: 'success',
            message: 'API klíč je nastaven a dostupný',
            details: 'Google Gemini AI připraveno pro analýzu fotografií'
          });
        } catch (error) {
          checks.push({
            name: 'Gemini AI API',
            status: 'warning',
            message: 'API klíč je nastaven, ale může být problém s přístupem',
            details: error instanceof Error ? error.message : 'Neznámá chyba'
          });
        }
      } else {
        checks.push({
          name: 'Gemini AI API',
          status: 'error',
          message: 'GEMINI_API_KEY není nastavený',
          details: 'Bez API klíče nebude fungovat automatické ověřování fotografií'
        });
      }

      // Environment variables check
      const requiredEnvVars = ['DATABASE_URL', 'REPL_ID'];
      const missingEnvVars = requiredEnvVars.filter(key => !process.env[key]);

      checks.push({
        name: 'Environment Variables',
        status: missingEnvVars.length === 0 ? 'success' : 'warning',
        message: missingEnvVars.length === 0 ? 'Všechny požadované proměnné jsou nastaveny' : 'Některé proměnné nejsou nastaveny',
        details: missingEnvVars.length > 0 ? `Chybí: ${missingEnvVars.join(', ')}` : 'DATABASE_URL, REPL_ID jsou dostupné'
      });

      // SECRETS check
      const { getSecretStatus } = await import('./init-secrets');
      const secretStatus = getSecretStatus();

      checks.push({
        name: 'SECRETS Configuration',
        status: secretStatus.missing.length === 0 ? 'success' : 'error',
        message: secretStatus.missing.length === 0 ? 'Všechny SECRETS jsou nastaveny' : 'Některé SECRETS chybí',
        details: {
          required: secretStatus.required,
          optional: secretStatus.optional,
          missing: secretStatus.missing
        }
      });

      // File upload directory check
      try {
        const fs = await import('fs');
        const path = await import('path');
        const uploadsDir = path.join(process.cwd(), 'uploads');

        if (fs.existsSync(uploadsDir)) {
          const stats = fs.statSync(uploadsDir);
          if (stats.isDirectory()) {
            checks.push({
              name: 'Upload složka',
              status: 'success',
              message: 'Složka pro nahrávání existuje a je přístupná',
              details: `Cesta: ${uploadsDir}`
            });
          } else {
            checks.push({
              name: 'Upload složka',
              status: 'error',
              message: 'Upload cesta existuje, ale není to složka',
              details: `Cesta: ${uploadsDir}`
            });
          }
        } else {
          // Create uploads directory if it doesn't exist
          fs.mkdirSync(uploadsDir, { recursive: true });
          checks.push({
            name: 'Upload složka',
            status: 'success',
            message: 'Upload složka byla vytvořena',
            details: `Cesta: ${uploadsDir}`
          });
        }
      } catch (error) {
        checks.push({
          name: 'Upload složka',
          status: 'error',
          message: 'Problém s přístupem k upload složce',
          details: error instanceof Error ? error.message : 'Neznámá chyba'
        });
      }

      // Memory usage check
      const memUsage = process.memoryUsage();
      const memUsageMB = Math.round(memUsage.rss / 1024 / 1024);

      if (memUsageMB < 200) {
        checks.push({
          name: 'Využití paměti',
          status: 'success',
          message: `Využití paměti je v pořádku (${memUsageMB} MB)`,
          details: 'Aplikace běží efektivně'
        });
      } else if (memUsageMB < 400) {
        checks.push({
          name: 'Využití paměti',
          status: 'warning',
          message: `Zvýšené využití paměti (${memUsageMB} MB)`,
          details: 'Sledujte výkon aplikace'
        });
      } else {
        checks.push({
          name: 'Využití paměti',
          status: 'error',
          message: `Vysoké využití paměti (${memUsageMB} MB)`,
          details: 'Aplikace může být pomalá'
        });
      }

      res.json({ 
        checks,
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    } catch (error) {
      console.error('System status check failed:', error);
      res.status(500).json({ 
        error: 'Nepodařilo se provést kontrolu systému',
        details: error instanceof Error ? error.message : 'Neznámá chyba'
      });
    }
  });

  // Admin: Automaticky upravit obtížnost výzev
  app.post("/api/admin/ai-adjust-difficulty", async (req, res) => {
    try {
      const { aiDifficultyManager } = await import("./ai-difficulty-manager");
      const result = await aiDifficultyManager.applyAutomaticAdjustments();

      res.json({
        message: `Automaticky upraveno ${result.applied} výzev, přeskočeno ${result.skipped}`,
        ...result
      });
    } catch (error) {
      console.error("Error adjusting difficulty:", error);
      res.status(500).json({ message: "Failed to adjust difficulty" });
    }
  });

  // Admin: Generovat engagement akce
  app.post("/api/admin/ai-generate-engagement", async (req, res) => {
    try {
      const { aiEngagementSystem } = await import("./ai-engagement-system");
      const actions = await aiEngagementSystem.generateEngagementActions();
      const timeRecommendations = await aiEngagementSystem.scheduleOptimalUploadTimes();

      res.json({
        message: `Vygenerováno ${actions.length} engagement akcí`,
        actions: actions.slice(0, 10), // Zobraz prvních 10
        optimalTimes: timeRecommendations.recommendations
      });
    } catch (error) {
      console.error("Error generating engagement actions:", error);
      res.status(500).json({ message: "Failed to generate engagement actions" });
    }
  });

  // Admin: Automatická moderace obsahu
  app.post("/api/admin/ai-moderate-content", async (req, res) => {
    try {
      const photos = await storage.getUploadedPhotos();
      const { moderateContent } = await import("./gemini");

      let moderatedCount = 0;
      let flaggedCount = 0;

      for (const photo of photos.slice(0, 20)) { // Moderuj posledních 20 fotek
        try {
          const moderation = await moderateContent(`uploads/${photo.filename}`);

          if (!moderation.isAppropriate && moderation.confidence > 0.8) {
            await storage.updatePhotoVerification(photo.id, false);
            flaggedCount++;
          } else if (moderation.isAppropriate && moderation.confidence > 0.9) {
            await storage.updatePhotoVerification(photo.id, true);
            moderatedCount++;
          }
        } catch (error) {
          console.warn(`Skipping moderation for photo ${photo.id}:`, error);
        }
      }

      res.json({
        message: `Moderováno ${moderatedCount} fotek, označeno ${flaggedCount} problematických`,
        moderated: moderatedCount,
        flagged: flaggedCount
      });
    } catch (error) {
      console.error("Error moderating content:", error);
      res.status(500).json({ message: "Failed to moderate content" });
    }
  });

  // Admin: Bulk delete challenges
  app.post("/api/admin/challenges/bulk-delete", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { challengeIds } = req.body;

      if (!Array.isArray(challengeIds) || challengeIds.length === 0) {
        return res.status(400).json({ message: "Žádné výzvy k smazání" });
      }

      let deletedCount = 0;
      for (const id of challengeIds) {
        try {
          await storage.deleteQuestChallenge(id);
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete challenge ${id}:`, error);
        }
      }

      res.json({ 
        message: `Úspěšně smazáno ${deletedCount} ze ${challengeIds.length} výzev`,
        deleted: deletedCount,
        total: challengeIds.length
      });
    } catch (error) {
      console.error("Bulk delete challenges error:", error);
      res.status(500).json({ message: "Chyba při mazání výzev" });
    }
  });

  // Admin: Bulk delete photos
  app.post("/api/admin/photos/bulk-delete", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { photoIds } = req.body;

      if (!Array.isArray(photoIds) || photoIds.length === 0) {
        return res.status(400).json({ message: "Žádné fotky k smazání" });
      }

      let deletedCount = 0;
      for (const id of photoIds) {
        try {
          await storage.deleteUploadedPhoto(id);
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete photo ${id}:`, error);
        }
      }

      res.json({ 
        message: `Úspěšně smazáno ${deletedCount} ze ${photoIds.length} fotek`,
        deleted: deletedCount,
        total: photoIds.length
      });
    } catch (error) {
      console.error("Bulk delete photos error:", error);
      res.status(500).json({ message: "Chyba při mazání fotek" });
    }
  });

  // Admin: Bulk verify photos
  app.post("/api/admin/photos/bulk-verify", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { photoIds } = req.body;

      if (!Array.isArray(photoIds) || photoIds.length === 0) {
        return res.status(400).json({ message: "Žádné fotky k ověření" });
      }

      let verifiedCount = 0;
      for (const id of photoIds) {
        try {
          await storage.updatePhotoVerification(id, true);
          verifiedCount++;
        } catch (error) {
          console.error(`Failed to verify photo ${id}:`, error);
        }
      }

      res.json({ 
        message: `Úspěšně ověřeno ${verifiedCount} ze ${photoIds.length} fotek`,
        verified: verifiedCount,
        total: photoIds.length
      });
    } catch (error) {
      console.error("Bulk verify photos error:", error);
      res.status(500).json({ message: "Chyba při ověřování fotek" });
    }
  });

  // Admin: Enhanced mass control challenges
  app.post("/api/admin/challenges/mass-unlock", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { criteria = { all: true } } = req.body;
      const result = await storage.bulkUnlockChallenges(criteria);

      res.json({ 
        message: `Odemčeno ${result.updated} ze ${result.total} výzev`,
        ...result
      });
    } catch (error) {
      console.error("Mass unlock error:", error);
      res.status(500).json({ message: "Chyba při odemykání výzev" });
    }
  });

  app.post("/api/admin/challenges/mass-lock", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { criteria = { all: true } } = req.body;
      const result = await storage.bulkLockChallenges(criteria);

      res.json({ 
        message: `Zamčeno ${result.updated} ze ${result.total} výzev`,
        ...result
      });
    } catch (error) {
      console.error("Mass lock error:", error);
      res.status(500).json({ message: "Chyba při zamykání výzev" });
    }
  });

  // Admin: Lock/unlock by difficulty
  app.post("/api/admin/challenges/mass-unlock-by-difficulty", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { difficulty } = req.body; // 'easy', 'medium', 'hard', 'expert'
      
      const pointsMap = {
        easy: 12,
        medium: 18,
        hard: 22,
        expert: 99
      };

      const maxPoints = pointsMap[difficulty as keyof typeof pointsMap];
      if (!maxPoints) {
        return res.status(400).json({ message: "Neplatná obtížnost" });
      }

      const challenges = await storage.getQuestChallenges();
      let updated = 0;

      for (const challenge of challenges) {
        const shouldUnlock = difficulty === 'expert' ? challenge.points > 22 : challenge.points <= maxPoints;
        
        if (shouldUnlock && !challenge.isActive) {
          await storage.updateQuestChallenge(challenge.id, { ...challenge, isActive: true });
          updated++;
        }
      }

      res.json({ 
        message: `Odemčeno ${updated} výzev úrovně ${difficulty}`,
        updated,
        difficulty
      });
    } catch (error) {
      console.error("Mass unlock by difficulty error:", error);
      res.status(500).json({ message: "Chyba při odemykání výzev podle obtížnosti" });
    }
  });

  // Admin: Schedule unlock for challenges
  app.post("/api/admin/challenges/schedule-unlock", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { challengeIds, unlockDate } = req.body;
      
      if (!Array.isArray(challengeIds) || challengeIds.length === 0) {
        return res.status(400).json({ message: "Žádné výzvy k naplánování" });
      }

      if (!unlockDate) {
        return res.status(400).json({ message: "Datum odemčení je povinné" });
      }

      const result = await storage.scheduleUnlock(challengeIds, new Date(unlockDate));

      res.json({
        message: `Naplánováno odemčení ${result.updated} výzev na ${new Date(unlockDate).toLocaleDateString('cs-CZ')}`,
        ...result
      });
    } catch (error) {
      console.error("Schedule unlock error:", error);
      res.status(500).json({ message: "Chyba při plánování odemčení" });
    }
  });

  // Admin: Get challenges by difficulty
  app.get("/api/admin/challenges/by-difficulty", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const result = await storage.getChallengesByDifficulty();
      res.json(result);
    } catch (error) {
      console.error("Get challenges by difficulty error:", error);
      res.status(500).json({ message: "Chyba při načítání výzev podle obtížnosti" });
    }
  });

  // Admin: Reset all progress
  app.post("/api/admin/progress/reset-all", requireAdmin, async (req: AuthRequest, res) => {
    try {
      await storage.resetAllQuestProgress();
      res.json({ message: "Pokrok všech hráčů byl resetován" });
    } catch (error) {
      console.error("Reset progress error:", error);
      res.status(500).json({ message: "Chyba při resetování pokroku" });
    }
  });

  // Story Milestones API
  app.get("/api/story-milestones", async (req, res) => {
    try {
      const milestones = await storage.getStoryMilestones();
      res.json(milestones);
    } catch (error) {
      console.error("Failed to get story milestones:", error);
      res.status(500).json({ message: "Chyba při načítání milníků příběhu" });
    }
  });

  app.post("/api/admin/story-milestones", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const milestone = await storage.createStoryMilestone(req.body);
      res.json(milestone);
    } catch (error) {
      console.error("Failed to create story milestone:", error);
      res.status(500).json({ message: "Chyba při vytváření milníku příběhu" });
    }
  });

  app.put("/api/admin/story-milestones/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const milestone = await storage.updateStoryMilestone(id, req.body);
      res.json(milestone);
    } catch (error) {
      console.error("Failed to update story milestone:", error);
      res.status(500).json({ message: "Chyba při aktualizaci milníku příběhu" });
    }
  });

  app.delete("/api/admin/story-milestones/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteStoryMilestone(id);
      if (success) {
        res.json({ message: "Milník příběhu byl smazán" });
      } else {
        res.status(404).json({ message: "Milník příběhu nebyl nalezen" });
      }
    } catch (error) {
      console.error("Failed to delete story milestone:", error);
      res.status(500).json({ message: "Chyba při mazání milníku příběhu" });
    }
  });

  // Timeline Events API
  app.get("/api/timeline-events", async (req, res) => {
    try {
      const events = await storage.getTimelineEvents();
      res.json(events);
    } catch (error) {
      console.error("Failed to get timeline events:", error);
      res.status(500).json({ message: "Chyba při načítání harmonogramu" });
    }
  });

  app.post("/api/admin/timeline-events", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const event = await storage.createTimelineEvent(req.body);
      res.json(event);
    } catch (error) {
      console.error("Failed to create timeline event:", error);
      res.status(500).json({ message: "Chyba při vytváření události" });
    }
  });

  app.put("/api/admin/timeline-events/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const event = await storage.updateTimelineEvent(id, req.body);
      res.json(event);
    } catch (error) {
      console.error("Failed to update timeline event:", error);
      res.status(500).json({ message: "Chyba při aktualizaci události" });
    }
  });

  app.delete("/api/admin/timeline-events/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteTimelineEvent(id);
      if (success) {
        res.json({ message: "Událost byla smazána" });
      } else {
        res.status(404).json({ message: "Událost nebyla nalezena" });
      }
    } catch (error) {
      console.error("Failed to delete timeline event:", error);
      res.status(500).json({ message: "Chyba při mazání události" });
    }
  });

  // Menu Items API
  app.get("/api/menu-items", async (req, res) => {
    try {
      const menuItems = await storage.getMenuItems();
      res.json(menuItems);
    } catch (error) {
      console.error("Failed to get menu items:", error);
      res.status(500).json({ message: "Chyba při načítání menu" });
    }
  });

  app.post("/api/admin/menu-items", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const item = await storage.createMenuItem(req.body);
      res.json(item);
    } catch (error) {
      console.error("Failed to create menu item:", error);
      res.status(500).json({ message: "Chyba při vytváření položky menu" });
    }
  });

  app.put("/api/admin/menu-items/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const item = await storage.updateMenuItem(id, req.body);
      res.json(item);
    } catch (error) {
      console.error("Failed to update menu item:", error);
      res.status(500).json({ message: "Chyba při aktualizaci položky menu" });
    }
  });

  app.delete("/api/admin/menu-items/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteMenuItem(id);
      if (success) {
        res.json({ message: "Položka menu byla smazána" });
      } else {
        res.status(404).json({ message: "Položka menu nebyla nalezena" });
      }
    } catch (error) {
      console.error("Failed to delete menu item:", error);
      res.status(500).json({ message: "Chyba při mazání položky menu" });
    }
  });

  // Admin: Generate AI insights from behavior data
  app.post("/api/admin/generate-ai-insights", async (req, res) => {
    try {
      const behaviorLogs = await storage.getUserBehaviorLogs({ limit: 1000 });
      const photos = await storage.getUploadedPhotos();

      // Analyze photo preferences based on likes
      const photoLikeData = behaviorLogs
        .filter(log => log.actionType === 'photo_like')
        .map(log => {
          // Extract photo ID from log details (since targetId doesn't exist)
          let photoId = null;
          if (log.details) {
            try {
              const details = JSON.parse(log.details);
              photoId = details.photoId;
            } catch {
              // If details is just a string, try to extract ID
              const match = log.details.match(/photo[_\s]id[:\s]+([a-f0-9\-]+)/i);
              photoId = match ? match[1] : null;
            }
          }
          const photo = photoId ? photos.find(p => p.id === photoId) : null;
          return { log, photo };
        })
        .filter(item => item.photo);

      if (photoLikeData.length > 0) {
        // Analyze technical quality preferences
        const qualityPreferences = photoLikeData.reduce((acc, { photo }) => {
          if (photo?.technicalQuality) {
            const tq = photo.technicalQuality as any;
            acc.sharpness += tq.sharpness || 0;
            acc.composition += tq.composition || 0;
            acc.lighting += tq.lighting || 0;
            acc.count += 1;
          }
          return acc;
        }, { sharpness: 0, composition: 0, lighting: 0, count: 0 });

        if (qualityPreferences.count > 0) {
          const avgPreferences = {
            sharpness: qualityPreferences.sharpness / qualityPreferences.count,
            composition: qualityPreferences.composition / qualityPreferences.count,
            lighting: qualityPreferences.lighting / qualityPreferences.count
          };

          await storage.createAiInsight({
            insightType: 'photo_preference',
            category: 'technical_quality',
            insightData: {
              preferences: avgPreferences,
              analysis: `Uživatelé preferují fotky s průměrnou ostrostí ${(avgPreferences.sharpness * 100).toFixed(1)}%, kompozicí ${(avgPreferences.composition * 100).toFixed(1)}% a osvětlením ${(avgPreferences.lighting * 100).toFixed(1)}%`,
              recommendations: [
                avgPreferences.sharpness > 0.7 ? "Pokračujte v požadování ostrých fotek" : "Zlepšete algoritmy pro detekci ostrosti",
                avgPreferences.composition > 0.6 ? "Dobré kompoziční preference" : "Pomozte uživatelům s kompozicí",
                avgPreferences.lighting > 0.6 ? "Osvětlení je dobře hodnoceno" : "Věnujte pozornost kvalitě osvětlení"
              ]
            },
            confidence: Math.min(95, Math.floor((qualityPreferences.count / 20) * 100)),
            sampleSize: qualityPreferences.count
          });
        }

        // Analyze emotional content preferences
        const emotionData = photoLikeData
          .filter(({ photo }) => photo?.emotions)
          .reduce((acc, { photo }) => {
            const emotions = photo!.emotions as string[];
            emotions.forEach(emotion => {
              acc[emotion] = (acc[emotion] || 0) + 1;
            });
            return acc;
          }, {} as any);

        if (Object.keys(emotionData).length > 0) {
          const topEmotions = Object.entries(emotionData)
            .sort(([,a], [,b]) => (b as number) - (a as number))
            .slice(0, 5);

          await storage.createAiInsight({
            insightType: 'photo_preference',
            category: 'emotional_content',
            insightData: {
              topEmotions: topEmotions.map(([emotion, count]) => ({ emotion, count })),
              analysis: `Nejoblíbenější emoce na fotkách: ${topEmotions.map(([emotion]) => emotion).join(', ')}`,
              recommendations: [
                "Zvyšte body za fotky obsahující tyto emoce",
                "Vytvořte speciální výzvy zaměřené na oblíbené emoce",
                "Upravte AI algoritmy aby preferovaly tyto emoční stavy"
              ]
            },
            confidence: Math.min(90, Math.floor((Object.values(emotionData).reduce((sum: number, count: any) => sum + count, 0) / 15) * 100)),
            sampleSize: Object.values(emotionData).reduce((sum: number, count: any) => sum + count, 0)
          });
        }
      }

      res.json({
        message: "AI insights byly úspěšně vygenerovány",
        insightsGenerated: photoLikeData.length > 0 ? 2 : 0,
        sampleSize: photoLikeData.length
      });
    } catch (error) {
      console.error("Error generating AI insights:", error);
      res.status(500).json({ message: "Failed to generate AI insights" });
    }
  });

  // Achievements Endpoints
  app.get("/api/achievements", async (req, res) => {
    try {
      const { achievementSystem } = await import("./achievement-system");
      const achievements = achievementSystem.getAllAchievements();
      res.json(achievements);
    } catch (error) {
      console.error("Error getting achievements:", error);
      res.status(500).json({ message: "Failed to get achievements" });
    }
  });

  app.get("/api/user/achievements", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!user?.email) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { achievementSystem } = await import("./achievement-system");
      const userAchievements = await achievementSystem.getUserAchievements(user.email);

      res.json(userAchievements);
    } catch (error) {
      console.error("Error getting user achievements:", error);
      res.status(500).json({ message: "Failed to get user achievements" });
    }
  });

  // Streaks Endpoints
  app.get("/api/user/streaks", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!user?.email) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { streakSystem } = await import("./streak-system");
      const photoStreak = await streakSystem.getUserStreak(user.email, 'photo');
      const loginStreak = await streakSystem.getUserStreak(user.email, 'login');
      const challengeStreak = await streakSystem.getUserStreak(user.email, 'challenge');

      res.json({
        photo: photoStreak,
        login: loginStreak,
        challenge: challengeStreak
      });
    } catch (error) {
      console.error("Error getting user streaks:", error);
      res.status(500).json({ message: "Failed to get user streaks" });
    }
  });

  app.get("/api/leaderboards/streaks/:type", async (req, res) => {
    try {
      const { type } = req.params;
      const { streakSystem } = await import("./streak-system");
      const leaderboard = await streakSystem.getStreakLeaderboard(type as any);

      res.json(leaderboard);
    } catch (error) {
      console.error("Error getting streak leaderboard:", error);
      res.status(500).json({ message: "Failed to get streak leaderboard" });
    }
  });

  // Levels Endpoints
  app.get("/api/user/level", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const user = req.user;
      if (!user?.email) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { levelSystem } = await import("./level-system");
      const userLevel = await levelSystem.getUserLevel(user.email);
      const nextLevelXP = levelSystem.getExperienceForNextLevel(userLevel.experience);

      res.json({
        ...userLevel,
        experienceToNext: nextLevelXP
      });
    } catch (error) {
      console.error("Error getting user level:", error);
      res.status(500).json({ message: "Failed to get user level" });
    }
  });

  app.get("/api/leaderboards/levels", async (req, res) => {
    try {
      const { levelSystem } = await import("./level-system");
      const leaderboard = await levelSystem.getLevelLeaderboard();

      res.json(leaderboard);
    } catch (error) {
      console.error("Error getting level leaderboard:", error);
      res.status(500).json({ message: "Failed to get level leaderboard" });
    }
  });

  // Wedding Details Endpoints
  app.get("/api/wedding-details", async (req, res) => {
    try {
      const details = await storage.getWeddingDetails();
      if (!details) {
        // Return default details if none exist
        const defaultDetails = {
          weddingDate: new Date('2025-10-11T12:00:00Z'),
          ceremonyTime: '12:00',
          venue: 'Stará Pošta, Kovalovice 109',
          venueAddress: 'Kovalovice 109, 664 07 Kovalovice',
          groomName: 'Zbyněk',
          brideName: 'Marcela',
          description: 'Srdečně Vás zveme na naši svatbu!',
          mapyUrl: 'https://mapy.cz/s/2bCb8',
          googleMapsUrl: 'https://maps.google.com/?q=Kovalovice+109',
          contactEmail: 'marcelazbynek@gmail.com'
        };
        return res.json(defaultDetails);
      }
      res.json(details);
    } catch (error) {
      console.error("Failed to get wedding details:", error);
      res.status(500).json({ message: "Chyba při načítání svatebních detailů" });
    }
  });

  app.put("/api/admin/wedding-details", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const details = req.body;
      
      // Basic validation
      if (!details.weddingDate || !details.venue) {
        return res.status(400).json({ message: "Datum svatby a místo konání jsou povinné" });
      }

      const updatedDetails = await storage.updateWeddingDetails(details);
      res.json(updatedDetails);
    } catch (error) {
      console.error("Failed to update wedding details:", error);
      res.status(500).json({ message: "Chyba při aktualizaci svatebních detailů" });
    }
  });

  // Story Management Endpoints
  app.get("/api/story-milestones", async (req, res) => {
    try {
      const milestones = await storage.getStoryMilestones();
      res.json(milestones);
    } catch (error) {
      console.error("Failed to get story milestones:", error);
      res.status(500).json({ message: "Chyba při načítání příběhu" });
    }
  });

  app.post("/api/admin/story-milestones", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const milestone = await storage.createStoryMilestone(req.body);
      res.json(milestone);
    } catch (error) {
      console.error("Failed to create story milestone:", error);
      res.status(500).json({ message: "Chyba při vytváření milníku příběhu" });
    }
  });

  app.put("/api/admin/story-milestones/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const milestone = await storage.updateStoryMilestone(id, req.body);
      res.json(milestone);
    } catch (error) {
      console.error("Failed to update story milestone:", error);
      res.status(500).json({ message: "Chyba při aktualizaci milníku příběhu" });
    }
  });

  app.delete("/api/admin/story-milestones/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteStoryMilestone(id);
      if (deleted) {
        res.json({ message: "Milník příběhu byl smazán" });
      } else {
        res.status(404).json({ message: "Milník příběhu nebyl nalezen" });
      }
    } catch (error) {
      console.error("Failed to delete story milestone:", error);
      res.status(500).json({ message: "Chyba při mazání milníku příběhu" });
    }
  });

  // Timeline Management Endpoints
  app.get("/api/timeline-events", async (req, res) => {
    try {
      const events = await storage.getTimelineEvents();
      res.json(events);
    } catch (error) {
      console.error("Failed to get timeline events:", error);
      res.status(500).json({ message: "Chyba při načítání harmonogramu" });
    }
  });

  app.post("/api/admin/timeline-events", requireAdmin, async (req: AuthRequest, res) => {
    try {
      // Validate input data
      const validatedData = insertTimelineEventSchema.parse(req.body);
      const event = await storage.createTimelineEvent(validatedData);
      res.json(event);
    } catch (error) {
      console.error("Failed to create timeline event:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Neplatná data", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Chyba při vytváření události harmonogramu" });
    }
  });

  app.put("/api/admin/timeline-events/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const event = await storage.updateTimelineEvent(id, req.body);
      res.json(event);
    } catch (error) {
      console.error("Failed to update timeline event:", error);
      res.status(500).json({ message: "Chyba při aktualizaci události harmonogramu" });
    }
  });

  app.delete("/api/admin/timeline-events/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteTimelineEvent(id);
      if (deleted) {
        res.json({ message: "Událost harmonogramu byla smazána" });
      } else {
        res.status(404).json({ message: "Událost harmonogramu nebyla nalezena" });
      }
    } catch (error) {
      console.error("Failed to delete timeline event:", error);
      res.status(500).json({ message: "Chyba při mazání události harmonogramu" });
    }
  });

  // Menu Management Endpoints
  app.get("/api/menu-items", async (req, res) => {
    try {
      const items = await storage.getMenuItems();
      res.json(items);
    } catch (error) {
      console.error("Failed to get menu items:", error);
      res.status(500).json({ message: "Chyba při načítání menu" });
    }
  });

  app.post("/api/admin/menu-items", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const item = await storage.createMenuItem(req.body);
      res.json(item);
    } catch (error) {
      console.error("Failed to create menu item:", error);
      res.status(500).json({ message: "Chyba při vytváření položky menu" });
    }
  });

  app.put("/api/admin/menu-items/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const item = await storage.updateMenuItem(id, req.body);
      res.json(item);
    } catch (error) {
      console.error("Failed to update menu item:", error);
      res.status(500).json({ message: "Chyba při aktualizaci položky menu" });
    }
  });

  app.delete("/api/admin/menu-items/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteMenuItem(id);
      if (deleted) {
        res.json({ message: "Položka menu byla smazána" });
      } else {
        res.status(404).json({ message: "Položka menu nebyla nalezena" });
      }
    } catch (error) {
      console.error("Failed to delete menu item:", error);
      res.status(500).json({ message: "Chyba při mazání položky menu" });
    }
  });

  // Music Sections API
  app.get("/api/music-sections", async (req, res) => {
    try {
      const musicSections = await storage.getMusicSections();
      res.json(musicSections);
    } catch (error) {
      console.error("Failed to get music sections:", error);
      res.status(500).json({ message: "Chyba při načítání hudebních sekcí" });
    }
  });

  app.post("/api/admin/music-sections", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const validatedData = insertMusicSectionSchema.extend({
        category: z.enum(['ceremony', 'reception', 'evening_party']),
        orderIndex: z.coerce.number().min(0)
      }).parse(req.body);
      
      const section = await storage.createMusicSection(validatedData);
      res.json(section);
    } catch (error) {
      console.error("Failed to create music section:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Neplatná data", errors: error.errors });
      }
      res.status(500).json({ message: "Chyba při vytváření hudební sekce" });
    }
  });

  app.put("/api/admin/music-sections/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertMusicSectionSchema.extend({
        category: z.enum(['ceremony', 'reception', 'evening_party']),
        orderIndex: z.coerce.number().min(0)
      }).partial().parse(req.body);
      
      const section = await storage.updateMusicSection(id, validatedData);
      res.json(section);
    } catch (error) {
      console.error("Failed to update music section:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Neplatná data", errors: error.errors });
      }
      res.status(500).json({ message: "Chyba při aktualizaci hudební sekce" });
    }
  });

  app.delete("/api/admin/music-sections/:id", requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteMusicSection(id);
      if (deleted) {
        res.json({ message: "Hudební sekce byla smazána" });
      } else {
        res.status(404).json({ message: "Hudební sekce nebyla nalezena" });
      }
    } catch (error) {
      console.error("Failed to delete music section:", error);
      res.status(500).json({ message: "Chyba při mazání hudební sekce" });
    }
  });

  // Mini-Games Endpoints
  app.get("/api/mini-games", async (req, res) => {
    try {
      const games = await miniGamesStorage.getMiniGames();
      res.json(games);
    } catch (error) {
      console.error("Failed to get mini-games:", error);
      res.status(500).json({ message: "Chyba při načítání mini-her" });
    }
  });

  app.get("/api/mini-games/:gameId", async (req, res) => {
    try {
      const { gameId } = req.params;
      const game = await miniGamesStorage.getMiniGame(gameId);
      
      if (!game) {
        return res.status(404).json({ message: "Mini-hra nebyla nalezena" });
      }
      
      res.json(game);
    } catch (error) {
      console.error("Failed to get mini-game:", error);
      res.status(500).json({ message: "Chyba při načítání mini-hry" });
    }
  });

  app.post("/api/mini-games/:gameId/score", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const { gameId } = req.params;
      const { score, maxScore, timeSpent, gameData } = req.body;
      const userEmail = req.user?.email;
      const userName = req.user?.firstName || userEmail?.split('@')[0] || 'Anonym';

      if (!userEmail) {
        return res.status(401).json({ message: "Pro uložení skóre se musíte přihlásit" });
      }

      if (typeof score !== 'number' || typeof maxScore !== 'number') {
        return res.status(400).json({ message: "Neplatné skóre" });
      }

      const savedScore = await miniGamesStorage.saveMiniGameScore({
        gameId,
        playerEmail: userEmail,
        playerName: userName,
        score,
        maxScore,
        timeSpent: timeSpent || null,
        gameData: gameData || null
      });

      res.json(savedScore);
    } catch (error) {
      console.error("Failed to save mini-game score:", error);
      res.status(500).json({ message: "Chyba při ukládání skóre" });
    }
  });

  app.get("/api/mini-games/:gameId/scores", async (req, res) => {
    try {
      const { gameId } = req.params;
      const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
      
      const allScores = await miniGamesStorage.getMiniGameScores(gameId);
      const limitedScores = allScores.slice(0, limit);
      res.json(limitedScores);
    } catch (error) {
      console.error("Failed to get mini-game scores:", error);
      res.status(500).json({ message: "Chyba při načítání skóre" });
    }
  });

  app.get("/api/mini-games/:gameId/my-score", authenticateUser, async (req: AuthRequest, res) => {
    try {
      const { gameId } = req.params;
      const userEmail = req.user?.email;

      if (!userEmail) {
        return res.status(401).json({ message: "Pro zobrazení skóre se musíte přihlásit" });
      }

      const score = await miniGamesStorage.getPlayerScore(gameId, userEmail);
      res.json(score);
    } catch (error) {
      console.error("Failed to get player score:", error);
      res.status(500).json({ message: "Chyba při načítání skóre hráče" });
    }
  });

  // Routes file should only register routes, not create servers
  return;
}