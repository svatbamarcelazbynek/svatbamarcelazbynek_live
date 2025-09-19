import {
  users,
  questChallenges,
  uploadedPhotos,
  photoLikes,
  questProgress,
  photoComments,
  userBehaviorLogs,
  aiLearningInsights,
  authSessions,
  miniGames,
  miniGameScores,
  weddingDetails,
  type User,
  type InsertUser,
  type UpsertUser,
  type AuthUser,
  type InsertAuthUser,
  type QuestChallenge,
  type InsertQuestChallenge,
  type UploadedPhoto,
  type InsertUploadedPhoto,
  type PhotoLike,
  type InsertPhotoLike,
  type QuestProgress,
  type InsertQuestProgress,
  type PhotoComment,
  type InsertPhotoComment,
  type UserBehaviorLog,
  type InsertUserBehaviorLog,
  type AiLearningInsight,
  type InsertAiLearningInsight,
  type MiniGame,
  type MiniGameScore,
  type AuthSession,
  type InsertAuthSession,
  type WeddingDetails,
  type InsertWeddingDetails,
  // Assuming new types for content management are added below in schema
  storyMilestones,
  type StoryMilestone,
  type InsertStoryMilestone,
  timelineEvents,
  type TimelineEvent,
  type InsertTimelineEvent,
  menuItems,
  insertMenuItemSchema,
  selectMenuItemSchema,
  type MenuItem,
  type InsertMenuItem,
  // Assuming userAchievements, userStreaks, userLevels are also defined in schema
  userAchievements,
  userStreaks,
  userLevels,
  // Music schema types
  musicSections,
  musicRequests,
  type MusicSection,
  type InsertMusicSection,
  type MusicRequest,
  type InsertMusicRequest,
} from "../shared/schema";
import { db, dbName } from "./db";
import { eq, and, desc, sql, gt, lt, gte, lte, ne } from "drizzle-orm";
import { randomUUID } from "crypto";
import bcrypt from 'bcryptjs';
import * as crypto from 'crypto';


export interface IStorage {
  // User operations
  // (IMPORTANT) these user operations are mandatory for Replit Auth.
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUserByEmail(email: string): Promise<User | undefined>;
  // Legacy methods for compatibility
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getQuestChallenges(): Promise<QuestChallenge[]>;
  getQuestChallenge(id: string): Promise<QuestChallenge | undefined>;
  createQuestChallenge(challenge: InsertQuestChallenge): Promise<QuestChallenge>;
  updateQuestChallenge(id: string, challenge: InsertQuestChallenge): Promise<QuestChallenge | undefined>;
  deleteQuestChallenge(id: string): Promise<boolean>;

  getUploadedPhotos(): Promise<UploadedPhoto[]>;
  getUploadedPhoto(id: string): Promise<UploadedPhoto | undefined>;
  getPhotosByQuestId(questId: string): Promise<UploadedPhoto[]>;
  createUploadedPhoto(photo: InsertUploadedPhoto): Promise<UploadedPhoto>;
  updatePhotoLikes(id: string, likes: number): Promise<UploadedPhoto | undefined>;
  updatePhotoVerification(id: string, isVerified: boolean): Promise<UploadedPhoto | undefined>;
  deleteUploadedPhoto(id: string): Promise<boolean>;

  getPhotoLikes(photoId: string): Promise<PhotoLike[]>;
  createPhotoLike(like: InsertPhotoLike): Promise<PhotoLike>;
  hasUserLikedPhoto(photoId: string, voterName: string): Promise<boolean>;
  cleanupAnonymousLikes(photoId: string): Promise<void>;
  removePhotoLike(photoId: string, voterName: string): Promise<boolean>;
  togglePhotoLike(photoId: string, voterName: string): Promise<{
    userHasLiked: boolean;
    likes: number;
    action: 'liked' | 'unliked';
  }>;

  // Photo comments
  getPhotoComments(photoId: string): Promise<PhotoComment[]>;
  addPhotoComment(comment: InsertPhotoComment): Promise<PhotoComment>;

  getQuestProgress(): Promise<QuestProgress[]>;
  getQuestProgressByParticipant(participantName: string): Promise<QuestProgress[]>;
  createQuestProgress(progress: InsertQuestProgress): Promise<QuestProgress>;
  updateQuestProgress(id: string, photosUploaded: number, isCompleted?: boolean): Promise<QuestProgress | undefined>;
  getOrCreateQuestProgress(questId: string, participantName: string): Promise<QuestProgress>;
  getUnlockedChallenges(participantName: string): Promise<QuestChallenge[]>;
  resetAllQuestProgress(): Promise<void>; // Admin function

  // Auth operations
  createAuthUser(userData: InsertAuthUser): Promise<AuthUser>;
  getAuthUserByEmail(email: string): Promise<AuthUser | undefined>;
  getAuthUserById(id: string): Promise<AuthUser | undefined>;
  verifyPassword(password: string, hash: string): Promise<boolean>;
  createAuthSession(userId: string): Promise<AuthSession>;
  getAuthSessionByToken(token: string): Promise<AuthSession | undefined>;
  deleteAuthSession(sessionId: string): Promise<boolean>;

  // User behavior tracking
  logUserBehavior(behaviorData: InsertUserBehaviorLog): Promise<UserBehaviorLog>;
  getUserBehaviorLogs(filters?: { userEmail?: string; actionType?: string; limit?: number }): Promise<UserBehaviorLog[]>;

  // AI learning insights
  createAiInsight(insightData: InsertAiLearningInsight): Promise<AiLearningInsight>;
  getAiInsights(type?: string): Promise<AiLearningInsight[]>;
  updateAiInsight(id: string, updateData: Partial<InsertAiLearningInsight>): Promise<AiLearningInsight | null>;

  // Gamification methods (Achievements, Streaks, Levels, Points)
  getUserAchievements(userId: string): Promise<any[]>;
  saveUserAchievement(achievement: any): Promise<void>;
  getUserStreak(userId: string, streakType: string): Promise<any | null>;
  saveUserStreak(streak: any): Promise<void>;
  getStreakLeaderboard(streakType: string): Promise<any[]>;
  addUserPoints(userId: string, points: number): Promise<void>;
  getMiniGameScores(userId?: string): Promise<any[]>;
  getMiniGames(): Promise<any[]>;
  getUserLevel(userId: string): Promise<any | null>;
  saveUserLevel(level: any): Promise<void>;
  updateUserLevel(level: any): Promise<void>;
  getLevelLeaderboard(): Promise<any[]>;

  // Achievement system methods
  getAllAchievements(): Promise<any[]>;
  saveAchievement(achievement: any): Promise<void>;

  // Wedding Details operations
  getWeddingDetails(): Promise<WeddingDetails | null>;
  updateWeddingDetails(details: Partial<InsertWeddingDetails>): Promise<WeddingDetails>;

  // Initialization methods
  initialize?(): Promise<void>;
  initializeMemoryStorage?(): void;

  // Admin-specific methods for quest management
  getAllQuestProgress(): Promise<QuestProgress[]>;
  bulkUnlockChallenges(criteria: {
    byPoints?: number;
    byCategory?: string;
    byDate?: Date;
    all?: boolean;
  }): Promise<{ updated: number; total: number }>;
  bulkLockChallenges(criteria: {
    byPoints?: number;
    byCategory?: string;
    exceptCompleted?: boolean;
    all?: boolean;
  }): Promise<{ updated: number; total: number }>;
  scheduleUnlock(challengeIds: string[], unlockDate: Date): Promise<{ updated: number; total: number }>;
  getChallengesByDifficulty(): Promise<{
    easy: QuestChallenge[];
    medium: QuestChallenge[];
    hard: QuestChallenge[];
    expert: QuestChallenge[];
  }>;

  // Content Management Methods for Admin Panel
  // Story Milestones
  getStoryMilestones(): Promise<StoryMilestone[]>;
  createStoryMilestone(milestone: InsertStoryMilestone): Promise<StoryMilestone>;
  updateStoryMilestone(id: string, milestone: Partial<InsertStoryMilestone>): Promise<StoryMilestone>;
  deleteStoryMilestone(id: string): Promise<boolean>;

  // Timeline Events
  getTimelineEvents(): Promise<TimelineEvent[]>;
  createTimelineEvent(event: InsertTimelineEvent): Promise<TimelineEvent>;
  updateTimelineEvent(id: string, event: Partial<InsertTimelineEvent>): Promise<TimelineEvent>;
  deleteTimelineEvent(id: string): Promise<boolean>;

  // Wedding Menu Items
  getMenuItems(): Promise<MenuItem[]>;
  createMenuItem(item: InsertMenuItem): Promise<MenuItem>;
  updateMenuItem(id: string, item: Partial<InsertMenuItem>): Promise<MenuItem>;
  deleteMenuItem(id: string): Promise<boolean>;

  // Music Sections
  getMusicSections(): Promise<MusicSection[]>;
  createMusicSection(section: InsertMusicSection): Promise<MusicSection>;
  updateMusicSection(id: string, section: Partial<InsertMusicSection>): Promise<MusicSection>;
  deleteMusicSection(id: string): Promise<boolean>;

  // Music Requests
  getMusicRequests(): Promise<MusicRequest[]>;
  createMusicRequest(request: InsertMusicRequest): Promise<MusicRequest>;
  updateMusicRequest(id: string, request: Partial<InsertMusicRequest>): Promise<MusicRequest>;
  deleteMusicRequest(id: string): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private questChallenges: Map<string, QuestChallenge>;
  private uploadedPhotos: Map<string, UploadedPhoto>;
  private photoLikes: Map<string, PhotoLike>;
  private photoComments = new Map<string, any>();
  private userBehaviorLogs = new Map<string, UserBehaviorLog>();
  private aiInsights = new Map<string, AiLearningInsight>();
  private questProgress: Map<string, QuestProgress>;
  private authUsers: Map<string, AuthUser>;
  private authSessions: Map<string, AuthSession>;
  private timelineEvents: Map<string, TimelineEvent>;
  private storyMilestones: Map<string, StoryMilestone>;
  private menuItems: Map<string, MenuItem>;
  private musicSections: Map<string, MusicSection>;
  private musicRequests: Map<string, MusicRequest>;

  // Gamification data in memory
  private userAchievements: Map<string, any>;
  private userStreaks: Map<string, any>;
  private userLevels: Map<string, any>;
  private miniGameScores: Map<string, any>; // Changed to Map<string, MiniGameScore> for type safety

  constructor() {
    this.users = new Map();
    this.questChallenges = new Map();
    this.uploadedPhotos = new Map();
    this.photoLikes = new Map();
    this.photoComments = new Map();
    this.questProgress = new Map();
    this.authUsers = new Map();
    this.authSessions = new Map();
    this.timelineEvents = new Map();
    this.storyMilestones = new Map();
    this.menuItems = new Map();
    this.musicSections = new Map();
    this.musicRequests = new Map();

    // Initialize gamification maps
    this.userAchievements = new Map();
    this.userStreaks = new Map();
    this.userLevels = new Map();
    this.miniGameScores = new Map();

    // Initialize default data
    this.initializeDefaultTimelineEvents();
    this.initializeDefaultStoryMilestones();
    this.initializeDefaultMenuItems();
  }

  private generateDefaultChallenges(): void {
    // Initialize default quest challenges with variations
    const defaultChallenges: InsertQuestChallenge[] = [
      // Obřadní momenty - vysoké body
      {
        title: 'Okamžik "Ano" 💍',
        description: 'Zachyťte moment výměny slibů nebo "ano"',
        targetPhotos: 1,
        points: 25,
        isActive: true,
      },
      {
        title: 'První manželský polibek 💋',
        description: 'Ten magický první polibek jako manželé',
        targetPhotos: 1,
        points: 25,
        isActive: true,
      },
      {
        title: 'Výměna prstenů ✨',
        description: 'Detail snubních prstenů na rukou',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Gratulace novomanželům 🎉',
        description: 'Moment gratulací a objímání po obřadu',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },

      // Rodinné a skupinové fotky
      {
        title: 'Rodinné foto nevěsty 👨‍👩‍👧‍👦',
        description: 'Rodina nevěsty pohromadě',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Rodinné foto ženicha 👨‍👩‍👧‍👦',
        description: 'Rodina ženicha pohromadě',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Skupinové foto všech hostů 📸',
        description: 'Všichni svatební hosté na jedné fotce',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Svědci v akci 🤵‍♂️👰‍♀️',
        description: 'Svědci během obřadu nebo při podpisu',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },

      // Večerní zábava
      {
        title: 'První tanec 💃',
        description: 'Náš speciální první tanec jako manželé',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Tanec s rodiči 👫',
        description: 'Nevěsta s tatínkem nebo ženich s maminkou',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Zábava na parketu 🕺',
        description: 'Hosté si užívají na tanečním parketu',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Krájení dortu 🎂',
        description: 'Společné krájení svatebního dortu',
        targetPhotos: 1,
        points: 18,
        isActive: true,
      },

      // Emotivní momenty
      {
        title: 'Šťastné slzy 😭',
        description: 'Emoce a dojetí během svatby',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Smích a radost 😊',
        description: 'Upřímné momenty štěstí a smíchu',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },

      // Detaily a přípravy
      {
        title: 'Svatební šaty detail 👗',
        description: 'Krásný detail svatebních šatů',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Svatební kytice 💐',
        description: 'Nevěstina kytice v plné kráse',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Svatební dort 🍰',
        description: 'Náš krásný svatební dort',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Dekorace a výzdoba 🎀',
        description: 'Svatební dekorace a výzdoba prostoru',
        targetPhotos: 1,
        points: 10,
        isActive: true,
      },
      {
        title: 'Přípravy před obřadem 💄',
        description: 'Nevěsta nebo ženich se připravují',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },

      // Zábavné a kreativní
      {
        title: 'Házen kytice 🎯',
        description: 'Házení svatební kytice svobodným',
        targetPhotos: 1,
        points: 18,
        isActive: true,
      },
      {
        title: 'Děti na svatbě 👶',
        description: 'Roztomilé momenty s dětmi hostů',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Nečekané okamžiky 😄',
        description: 'Vtipné, spontánní nebo nečekané situace',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Toast a přípitek 🥂',
        description: 'Projevy a přípitek na novomanžele',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },

      // Kreativní úhly
      {
        title: 'Černobílá klasika ⚫⚪',
        description: 'Artistic černobílá fotka z jakéhokoliv momentu',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Detail rukou 🤝',
        description: 'Krásný detail propojených rukou novomanželů',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
    ];

    defaultChallenges.forEach(challenge => {
      this.createQuestChallenge(challenge);
    });
  }

  private initializeDefaultTimelineEvents(): void {
    const defaultEvents: InsertTimelineEvent[] = [
      {
        time: '10:00',
        title: 'Začátek obřadu',
        description: 'Oficiální zahájení svatebního obřadu.',
        location: 'Hlavní sál',
        iconName: 'Gavel',
        orderIndex: 1,
      },
      {
        time: '11:00',
        title: 'Výměna prstenů',
        description: 'Symbolický okamžik výměny snubních prstenů.',
        location: 'Hlavní sál',
        iconName: 'Ring',
        orderIndex: 2,
      },
      {
        time: '11:15',
        title: 'První polibek',
        description: 'První polibek novomanželů.',
        location: 'Hlavní sál',
        iconName: 'Heart',
        orderIndex: 3,
      },
      {
        time: '11:30',
        title: 'Gratulace a focení',
        description: 'Přijímání gratulací od hostů a skupinové focení.',
        location: 'Nádvoří',
        iconName: 'Camera',
        orderIndex: 4,
      },
      {
        time: '13:00',
        title: 'Svatební hostina',
        description: 'Oslava s rodinou a přáteli.',
        location: 'Restaurace',
        iconName: 'ForkAndKnife',
        orderIndex: 5,
      },
      {
        time: '15:00',
        title: 'Krájení dortu',
        description: 'Tradiční krájení svatebního dortu.',
        location: 'Restaurace',
        iconName: 'Cake',
        orderIndex: 6,
      },
      {
        time: '16:00',
        title: 'První tanec',
        description: 'První tanec novomanželů jako manželé.',
        location: 'Taneční parket',
        iconName: 'Music',
        orderIndex: 7,
      },
      {
        time: '18:00',
        title: 'Zábava a tanec',
        description: 'Pokračování oslav s hudbou a tancem.',
        location: 'Taneční parket',
        iconName: 'PartyPopper',
        orderIndex: 8,
      },
    ];
    defaultEvents.forEach(event => {
      this.createTimelineEvent(event);
    });
  }

  private initializeDefaultStoryMilestones(): void {
    const defaultMilestones: InsertStoryMilestone[] = [
      {
        title: 'Naše seznámení',
        description: 'První setkání, které všechno odstartovalo.',
        year: '2020',
        location: 'Kavárna U Náměstí',
        iconName: 'Handshake',
        orderIndex: 1,
      },
      {
        title: 'První dovolená',
        description: 'Společná cesta do Itálie, kde jsme se do sebe zamilovali.',
        year: '2021',
        location: 'Řím, Itálie',
        iconName: 'Airplane',
        orderIndex: 2,
      },
      {
        title: 'Zásnuby',
        description: 'Ten nezapomenutelný moment, kdy zaznělo "Ano".',
        year: '2023',
        location: 'Vyšehrad',
        iconName: 'Ring',
        orderIndex: 3,
      },
      {
        title: 'Plánování svatby',
        description: 'Společné hledání dokonalého místa a termínu.',
        year: '2024',
        location: 'Domov',
        iconName: 'Calendar',
        orderIndex: 4,
      },
    ];
    defaultMilestones.forEach(milestone => {
      this.createStoryMilestone(milestone);
    });
  }

  private initializeDefaultMenuItems(): void {
    const defaultMenuItems: InsertMenuItem[] = [
      {
        name: 'Svatební menu A',
        category: 'Předkrmy',
        description: 'Kapr v trojobalu s bramborovým salátem',
        isVegetarian: false,
        orderIndex: 1,
      },
      {
        name: 'Svatební menu B',
        category: 'Předkrmy',
        description: 'Svíčková na smetaně s karlovarským knedlíkem',
        isVegetarian: false,
        orderIndex: 2,
      },
      {
        name: 'Svatební menu C',
        category: 'Předkrmy',
        description: 'Zeleninové rizoto s parmezánem',
        isVegetarian: true,
        orderIndex: 3,
      },
      {
        name: 'Dětské menu',
        category: 'Hlavní chody',
        description: 'Kuřecí řízek s bramborovou kaší',
        isVegetarian: false,
        orderIndex: 4,
      },
      {
        name: 'Svatební dezert',
        category: 'Dezerty',
        description: 'Svatební dort (příchuť dle výběru)',
        isVegetarian: true,
        orderIndex: 5,
      },
      {
        name: 'Nápoje',
        category: 'Nápoje',
        description: 'Široký výběr nealkoholických a alkoholických nápojů',
        isVegetarian: true,
        orderIndex: 6,
      },
    ];
    defaultMenuItems.forEach(item => {
      this.createMenuItem(item);
    });
  }


  async initialize(): Promise<void> {
    this.generateDefaultChallenges();
    await this.initializeAdminAccount();
  }

  async initializeAdminAccount(): Promise<void> {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const forceReset = process.env.ADMIN_FORCE_RESET_ADMIN_PASSWORD === 'true';

    if (!adminEmail || !adminPassword) {
      console.log("⚠️ ADMIN_EMAIL or ADMIN_PASSWORD not set in environment variables");
      return;
    }

    try {
      // Check if admin account already exists
      const existingAdmin = await this.getAuthUserByEmail(adminEmail);

      if (existingAdmin) {
        // Check if password reset is needed
        const needsPasswordReset = !existingAdmin.passwordHash || forceReset;

        if (needsPasswordReset) {
          console.log(`🔄 Resetting password for admin: ${adminEmail}`);
          const bcrypt = await import("bcryptjs");
          const passwordHash = await bcrypt.hash(adminPassword, 12);

          // Update password hash in memory
          existingAdmin.passwordHash = passwordHash;
          existingAdmin.isAdmin = true;

          // Update in auth users map
          this.authUsers.set(existingAdmin.id, existingAdmin);

          console.log(`✅ Admin password reset completed for: ${adminEmail}`);
        } else {
          console.log(`✅ Admin account already exists: ${adminEmail}`);
          // Update admin status
          existingAdmin.isAdmin = true;
        }

        console.log(`🔑 Admin can login with email: ${adminEmail}`);
        return;
      }

      // Create new admin account
      const bcrypt = await import("bcryptjs");
      const passwordHash = await bcrypt.hash(adminPassword, 12);

      const adminData: InsertAuthUser = {
        email: adminEmail,
        passwordHash,
        firstName: "Admin",
        lastName: "Account",
      };

      const admin = await this.createAuthUser(adminData);
      admin.isAdmin = true;

      console.log(`✅ Created admin account: ${adminEmail}`);
      console.log(`🔑 Admin can login with email: ${adminEmail}`);
    } catch (error) {
      console.error("Failed to initialize admin account:", error);
    }
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (!userData.id) {
      throw new Error("User ID is required for upsert");
    }

    const existingUser = this.users.get(userData.id);
    if (existingUser) {
      const updatedUser: User = {
        ...existingUser,
        ...userData,
        id: userData.id,
        updatedAt: new Date(),
      };
      this.users.set(userData.id, updatedUser);
      return updatedUser;
    } else {
      const newUser: User = {
        id: userData.id,
        email: userData.email || null,
        firstName: userData.firstName || null,
        lastName: userData.lastName || null,
        profileImageUrl: userData.profileImageUrl || null,
        passwordHash: null,
        isAdmin: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.users.set(userData.id, newUser);
      return newUser;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  // Legacy methods for compatibility
  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === username, // Using email as username for compatibility
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      id,
      email: insertUser.email || null,
      firstName: insertUser.firstName || null,
      lastName: insertUser.lastName || null,
      profileImageUrl: insertUser.profileImageUrl || null,
      passwordHash: null,
      isAdmin: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async getQuestChallenges(): Promise<QuestChallenge[]> {
    // Simulace výpadku databáze
    if (process.env.SIMULATE_DB_OUTAGE === 'true') {
      console.warn('🔴 SIMULACE: Databáze nedostupná - používám záložní data');
      return [
        {
          id: 'fallback-1',
          title: '🔴 ZÁLOŽNÍ REŽIM - Základní fotka',
          description: 'Aplikace běží v záložním režimu. Nahrajte jakoukoliv fotku.',
          targetPhotos: 1,
          points: 10,
          isActive: true,
          unlockOrder: 0,
          unlockDate: null,
          createdAt: new Date(),

        }
      ];
    }

    try {
      const challenges = Array.from(this.questChallenges.values()).filter(c => c.isActive);
      console.log(`📊 MemStorage vrací ${challenges.length} aktivních výzev`);
      return challenges;
    } catch (error) {
      console.error('Chyba v MemStorage při získávání quest challenges:', error);
      console.warn('🔴 FALLBACK v MemStorage: Vracím všechny výzvy bez filtrování');
      // Vrátíme všechny výzvy bez filtrování jako poslední možnost
      return Array.from(this.questChallenges.values());
    }
  }


  async getQuestChallenge(id: string): Promise<QuestChallenge | undefined> {
    return this.questChallenges.get(id);
  }

  async createQuestChallenge(challenge: InsertQuestChallenge): Promise<QuestChallenge> {
    const id = randomUUID();
    const questChallenge: QuestChallenge = {
      id,
      title: challenge.title,
      description: challenge.description,
      targetPhotos: challenge.targetPhotos ?? 1,
      points: challenge.points ?? 10,
      isActive: challenge.isActive ?? true,
      unlockOrder: challenge.unlockOrder ?? 0,
      unlockDate: challenge.unlockDate ?? null,
      createdAt: new Date(),
    };
    this.questChallenges.set(id, questChallenge);
    return questChallenge;
  }

  async updateQuestChallenge(id: string, challenge: InsertQuestChallenge): Promise<QuestChallenge | undefined> {
    const existingChallenge = this.questChallenges.get(id);
    if (existingChallenge) {
      const updatedChallenge: QuestChallenge = {
        ...existingChallenge,
        title: challenge.title,
        description: challenge.description,
        targetPhotos: challenge.targetPhotos ?? existingChallenge.targetPhotos,
        points: challenge.points ?? existingChallenge.points,
        isActive: challenge.isActive ?? existingChallenge.isActive,
        unlockOrder: challenge.unlockOrder ?? existingChallenge.unlockOrder,
        unlockDate: challenge.unlockDate ?? existingChallenge.unlockDate,
      };
      this.questChallenges.set(id, updatedChallenge);
      return updatedChallenge;
    }
    return undefined;
  }

  async deleteQuestChallenge(id: string): Promise<boolean> {
    return this.questChallenges.delete(id);
  }

  async getUploadedPhotos(): Promise<UploadedPhoto[]> {
    return Array.from(this.uploadedPhotos.values()).sort((a, b) =>
      b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async getUploadedPhoto(id: string): Promise<UploadedPhoto | undefined> {
    return this.uploadedPhotos.get(id);
  }

  async getPhotosByQuestId(questId: string): Promise<UploadedPhoto[]> {
    return Array.from(this.uploadedPhotos.values())
      .filter(photo => photo.questId === questId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createUploadedPhoto(photo: InsertUploadedPhoto): Promise<UploadedPhoto> {
    const id = randomUUID();
    const uploadedPhoto: UploadedPhoto = {
      id,
      filename: photo.filename,
      originalName: photo.originalName,
      mimeType: photo.mimeType,
      size: photo.size,
      uploaderName: photo.uploaderName,
      questId: photo.questId ?? null,
      isVerified: photo.isVerified ?? false,
      verificationScore: photo.verificationScore ?? null,
      aiAnalysis: photo.aiAnalysis ?? null,
      technicalQuality: photo.technicalQuality ?? null,
      detectedObjects: photo.detectedObjects ?? null,
      weddingElements: photo.weddingElements ?? null,
      atmosphere: photo.atmosphere ?? null,
      peopleCount: photo.peopleCount ?? null,
      location: photo.location ?? null,
      emotions: photo.emotions ?? null,
      category: photo.category ?? null,
      tags: photo.tags ?? null,
      creativeTips: photo.creativeTips ?? null,
      createdAt: new Date(),
    };
    this.uploadedPhotos.set(id, uploadedPhoto);
    return uploadedPhoto;
  }

  async updatePhotoLikes(id: string, likes: number): Promise<UploadedPhoto | undefined> {
    const photo = this.uploadedPhotos.get(id);
    if (photo) {
      // Note: UploadedPhoto doesn't have a likes property in the schema
      // This method is for interface compatibility but doesn't actually store likes
      // Likes are stored separately in photoLikes table
      this.uploadedPhotos.set(id, photo);
      return photo;
    }
    return undefined;
  }

  async updatePhotoVerification(id: string, isVerified: boolean): Promise<UploadedPhoto | undefined> {
    const photo = this.uploadedPhotos.get(id);
    if (photo) {
      photo.isVerified = isVerified;
      this.uploadedPhotos.set(id, photo);
      return photo;
    }
    return undefined;
  }

  async deleteUploadedPhoto(id: string): Promise<boolean> {
    // Also delete related likes
    Array.from(this.photoLikes.entries()).forEach(([likeId, like]) => {
      if (like.photoId === id) {
        this.photoLikes.delete(likeId);
      }
    });
    return this.uploadedPhotos.delete(id);
  }

  async getPhotoLikes(photoId: string): Promise<PhotoLike[]> {
    return Array.from(this.photoLikes.values()).filter(like => like.photoId === photoId);
  }

  async createPhotoLike(like: InsertPhotoLike): Promise<PhotoLike> {
    const id = randomUUID();
    const photoLike: PhotoLike = {
      ...like,
      id,
      createdAt: new Date(),
    };
    this.photoLikes.set(id, photoLike);
    return photoLike;
  }

  async hasUserLikedPhoto(photoId: string, voterName: string): Promise<boolean> {
    const result = Array.from(this.photoLikes.values()).some(
      like => like.photoId === photoId && like.voterName === voterName
    );
    console.log(`Checking if ${voterName} liked ${photoId}: ${result}`);
    return result;
  }

  async cleanupAnonymousLikes(photoId: string): Promise<void> {
    // Remove old anonymous likes for this photo
    Array.from(this.photoLikes.entries()).forEach(([likeId, like]) => {
      if (like.photoId === photoId && like.voterName === "anonymous") {
        this.photoLikes.delete(likeId);
        console.log(`Cleaned up anonymous like for photo ${photoId}`);
      }
    });
  }

  async removePhotoLike(photoId: string, voterName: string): Promise<boolean> {
    let deleted = false;
    const entries = Array.from(this.photoLikes.entries());
    for (const [likeId, like] of entries) {
      if (like.photoId === photoId && like.voterName === voterName) {
        this.photoLikes.delete(likeId);
        deleted = true;
        break;
      }
    }
    return deleted;
  }

  // Thread-safe atomic like/unlike operation to prevent race conditions
  async togglePhotoLike(photoId: string, voterName: string): Promise<{
    userHasLiked: boolean;
    likes: number;
    action: 'liked' | 'unliked';
  }> {
    // Get current photo
    const photo = this.uploadedPhotos.get(photoId);
    if (!photo) {
      throw new Error('Fotka nebyla nalezena');
    }

    // Check current like status
    const hasLiked = Array.from(this.photoLikes.values()).some(
      like => like.photoId === photoId && like.voterName === voterName
    );

    if (hasLiked) {
      // Remove like
      const entries = Array.from(this.photoLikes.entries());
      for (const [likeId, like] of entries) {
        if (like.photoId === photoId && like.voterName === voterName) {
          this.photoLikes.delete(likeId);
          break;
        }
      }

      // Compute likes count dynamically
      const likesCount = Array.from(this.photoLikes.values()).filter(like => like.photoId === photoId).length;

      return {
        userHasLiked: false,
        likes: likesCount,
        action: 'unliked'
      };
    } else {
      // Add like
      const likeId = randomUUID();
      const newLike: PhotoLike = {
        id: likeId,
        photoId,
        voterName,
        createdAt: new Date(),
      };
      this.photoLikes.set(likeId, newLike);

      // Compute likes count dynamically
      const likesCount = Array.from(this.photoLikes.values()).filter(like => like.photoId === photoId).length;

      return {
        userHasLiked: true,
        likes: likesCount,
        action: 'liked'
      };
    }
  }

  // Photo comments operations
  async getPhotoComments(photoId: string): Promise<PhotoComment[]> {
    return Array.from(this.photoComments.values())
      .filter(comment => comment.photoId === photoId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async addPhotoComment(comment: InsertPhotoComment): Promise<PhotoComment> {
    const id = randomUUID();
    const photoComment: PhotoComment = {
      ...comment,
      id,
      createdAt: new Date(),
    };
    this.photoComments.set(id, photoComment);
    return photoComment;
  }

  async getQuestProgress(): Promise<QuestProgress[]> {
    return Array.from(this.questProgress.values());
  }

  async getQuestProgressByParticipant(participantName: string): Promise<QuestProgress[]> {
    return Array.from(this.questProgress.values()).filter(
      progress => progress.participantName === participantName
    );
  }

  async createQuestProgress(progress: InsertQuestProgress): Promise<QuestProgress> {
    const id = randomUUID();
    const questProgressRecord: QuestProgress = {
      id,
      questId: progress.questId,
      participantName: progress.participantName,
      photosUploaded: progress.photosUploaded ?? 0,
      isCompleted: progress.isCompleted ?? false,
      completedAt: null,
      createdAt: new Date(),
    };
    this.questProgress.set(id, questProgressRecord);
    return questProgressRecord;
  }

  async updateQuestProgress(id: string, photosUploaded: number, isCompleted?: boolean): Promise<QuestProgress | undefined> {
    const progress = this.questProgress.get(id);
    if (progress) {
      progress.photosUploaded = photosUploaded;
      if (isCompleted !== undefined) {
        progress.isCompleted = isCompleted;
        progress.completedAt = isCompleted ? new Date() : null;
      }
      this.questProgress.set(id, progress);
      return progress;
    }
    return undefined;
  }

  async getOrCreateQuestProgress(questId: string, participantName: string): Promise<QuestProgress> {
    const existing = Array.from(this.questProgress.values()).find(
      progress => progress.questId === questId && progress.participantName === participantName
    );

    if (existing) {
      return existing;
    }

    return this.createQuestProgress({
      questId,
      participantName,
      photosUploaded: 0,
      isCompleted: false,
    });
  }

  async getUnlockedChallenges(participantName: string): Promise<QuestChallenge[]> {
    // Time-based unlocking system
    const allChallenges = Array.from(this.questChallenges.values());
    const currentTime = new Date();

    // Sort challenges by unlock order first, then by creation date
    const sortedChallenges = allChallenges.sort((a, b) => {
      if (a.unlockOrder !== b.unlockOrder) {
        return a.unlockOrder - b.unlockOrder;
      }
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    return sortedChallenges.map((challenge, index) => {
      // Consistent unlock logic: first 10 challenges are always unlocked, others check unlock date
      const isUnlocked = (challenge.unlockOrder <= 10) ||
                        (!!challenge.unlockDate && currentTime >= new Date(challenge.unlockDate));

      let unlockRequirement = '';

      if (!isUnlocked) {
        if (challenge.unlockDate) {
          const unlockTime = new Date(challenge.unlockDate);
          const timeUntilUnlock = unlockTime.getTime() - currentTime.getTime();
          const daysUntil = Math.ceil(timeUntilUnlock / (1000 * 60 * 60 * 24));
          const hoursUntil = Math.ceil(timeUntilUnlock / (1000 * 60 * 60));

          if (daysUntil > 1) {
            unlockRequirement = `Odemkne se za ${daysUntil} dní`;
          } else if (hoursUntil > 1) {
            unlockRequirement = `Odemkne se za ${hoursUntil} hodin`;
          } else {
            unlockRequirement = 'Odemkne se brzy';
          }
        } else {
          unlockRequirement = 'Čeká na harmonogram odemčení';
        }
      }

      return {
        ...challenge,
        isUnlocked,
        isLocked: !isUnlocked,
        unlockRequirement
      };
    });
  }

  async resetAllQuestProgress(): Promise<void> {
    this.questProgress.clear();
  }

  // Auth methods
  async createAuthUser(userData: InsertAuthUser): Promise<AuthUser> {
    const id = randomUUID();
    // Password is not hashed in the registration route, so it's not hashed here either.
    // It is hashed before being passed to this method.
    const passwordHash = userData.passwordHash ?? null;

    const authUser: AuthUser = {
      id,
      email: userData.email ?? null,
      passwordHash,
      firstName: userData.firstName ?? null,
      lastName: userData.lastName ?? null,
      profileImageUrl: null,
      isAdmin: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.authUsers.set(id, authUser);
    return authUser;
  }

  async getAuthUserByEmail(email: string): Promise<AuthUser | undefined> {
    return Array.from(this.authUsers.values()).find(user => user.email === email);
  }

  async getAuthUserById(id: string): Promise<AuthUser | undefined> {
    return this.authUsers.get(id);
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  async createAuthSession(userId: string): Promise<AuthSession> {
    const id = randomUUID();
    const sessionToken = randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

    const session: AuthSession = {
      id,
      userId,
      sessionToken,
      expiresAt,
      createdAt: new Date(),
    };

    this.authSessions.set(id, session);
    return session;
  }

  async getAuthSessionByToken(token: string): Promise<AuthSession | undefined> {
    return Array.from(this.authSessions.values()).find(session =>
      session.sessionToken === token && session.expiresAt > new Date()
    );
  }

  async deleteAuthSession(sessionId: string): Promise<boolean> {
    return this.authSessions.delete(sessionId);
  }

  // User behavior tracking
  async logUserBehavior(behaviorData: InsertUserBehaviorLog): Promise<UserBehaviorLog> {
    const id = randomUUID();
    const log: UserBehaviorLog = {
      ...behaviorData,
      id,
      details: behaviorData.details ?? null,
      pointsEarned: behaviorData.pointsEarned ?? null,
      createdAt: new Date(),
    };
    // In-memory storage, so we can just log the behavior.
    console.log("MemStorage: Logging user behavior:", log);
    return log;
  }

  async getUserBehaviorLogs(filters?: { userEmail?: string; actionType?: string; limit?: number }): Promise<UserBehaviorLog[]> {
    // In-memory storage doesn't persist logs, so this would return an empty array or simulated data.
    // For demonstration, returning an empty array.
    console.log("MemStorage: Fetching user behavior logs with filters:", filters);
    return [];
  }

  // AI learning insights
  async createAiInsight(insightData: InsertAiLearningInsight): Promise<AiLearningInsight> {
    const id = randomUUID();
    const insight: AiLearningInsight = {
      ...insightData,
      id,
      createdAt: new Date(),
      confidence: insightData.confidence ?? 0.8,
      sampleSize: insightData.sampleSize ?? 1,
      lastUpdated: new Date(),
    };
    // In-memory storage, so we don't have a persistent store for insights.
    console.log("MemStorage: Creating AI insight:", insight);
    return insight;
  }

  async getAiInsights(type?: string): Promise<AiLearningInsight[]> {
    // In-memory storage doesn't persist insights.
    console.log("MemStorage: Fetching AI insights with type:", type);
    return [];
  }

  async updateAiInsight(id: string, updateData: Partial<InsertAiLearningInsight>): Promise<AiLearningInsight | null> {
    // In-memory storage doesn't persist insights.
    console.log("MemStorage: Updating AI insight with id:", id, "and data:", updateData);
    return null;
  }

  // Gamification methods (Achievements, Streaks, Levels, Points)
  async getUserAchievements(userId: string): Promise<any[]> {
    // In MemStorage, we store achievements in a Map keyed by userId for simplicity.
    // A more robust implementation might use a Map keyed by achievementId or a combination.
    const achievements = Array.from(this.userAchievements.values()).filter(ach => ach.userId === userId);
    return achievements;
  }

  async saveUserAchievement(achievement: any): Promise<void> {
    // In-memory storage: add or update the achievement in the map.
    // Assuming achievement object has at least `userId`, `achievementId`, `unlockedAt`, `progress`.
    if (achievement.userId && achievement.achievementId) {
      this.userAchievements.set(`${achievement.userId}_${achievement.achievementId}`, achievement);
      console.log("MemStorage: Saved/Updated user achievement:", achievement);
    } else {
      console.warn("MemStorage: Cannot save achievement, missing userId or achievementId:", achievement);
    }
  }

  async getUserStreak(userId: string, streakType: string): Promise<any | null> {
    // Find streak by userId and streakType
    for (const streak of Array.from(this.userStreaks.values())) {
      if ((streak.userId === userId || streak.userEmail === userId) && streak.streakType === streakType) {
        return streak;
      }
    }
    return null;
  }

  async saveUserStreak(streak: any): Promise<void> {
    // In-memory storage: add or update the streak in the map.
    // Assuming streak object has `userId`, `streakType`, `currentStreak`, `longestStreak`, `lastActivityDate`.
    if (streak.userId && streak.streakType) {
      this.userStreaks.set(`${streak.userId}_${streak.streakType}`, streak);
      console.log("MemStorage: Saved/Updated user streak:", streak);
    } else {
      console.warn("MemStorage: Cannot save streak, missing userId or streakType:", streak);
    }
  }

  async getStreakLeaderboard(streakType: string): Promise<any[]> {
    // Filter by streakType, sort by currentStreak descending, and take top 20.
    return Array.from(this.userStreaks.values())
      .filter(streak => streak.streakType === streakType)
      .sort((a, b) => b.currentStreak - a.currentStreak)
      .slice(0, 20);
  }

  async addUserPoints(userId: string, points: number): Promise<void> {
    // In MemStorage, we can just log the behavior
    await this.logUserBehavior({
      userEmail: userId,
      actionType: 'points_awarded',
      details: `Přidáno ${points} bodů`,
      pointsEarned: points
    });
  }

  async getMiniGameScores(userId?: string): Promise<any[]> {
    const scores = Array.from(this.miniGameScores.values());
    if (userId) {
      return scores.filter(score => score.playerEmail === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }
    return scores.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getMiniGames(): Promise<any[]> {
    // This should return actual mini games definitions, not scores.
    // For now, returning an empty array as a placeholder.
    return [];
  }

  async getWeddingDetails(): Promise<any | null> {
    // Return default wedding details for fallback
    return {
      id: "default",
      weddingDate: new Date('2025-10-11T12:00:00Z'),
      ceremonyTime: '12:00',
      venue: 'Stará Pošta, Kovalovice 109',
      venueAddress: 'Kovalovice 109, 664 07 Kovalovice',
      groomName: 'Zbyněk',
      brideName: 'Marcela',
      description: 'Srdečně Vás zveme na naši svatbu!',
      mapyUrl: 'https://mapy.cz/s/2bCb8',
      googleMapsUrl: 'https://maps.google.com/?q=Kovalovice+109',
      dressCode: '',
      specialInstructions: '',
      contactEmail: 'marcelazbynek@gmail.com',
      contactPhone: '',
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  async updateWeddingDetails(details: any): Promise<any> {
    // For in-memory storage, just return the updated details
    const currentDetails = await this.getWeddingDetails();
    return {
      ...currentDetails,
      ...details,
      updatedAt: new Date()
    };
  }

  async getUserLevel(userId: string): Promise<any | null> {
    // Retrieve level from the map, returning null if not found.
    return this.userLevels.get(userId) || null;
  }

  async saveUserLevel(level: any): Promise<void> {
    // Save or update the user level in the map.
    // Assuming level object has `userId`, `level`, `experience`.
    if (level.userId) {
      this.userLevels.set(level.userId, level);
      console.log("MemStorage: Saved/Updated user level:", level);
    } else {
      console.warn("MemStorage: Cannot save level, missing userId:", level);
    }
  }

  async updateUserLevel(level: any): Promise<void> {
    // In this implementation, saving and updating are the same.
    this.saveUserLevel(level);
  }

  async getLevelLeaderboard(): Promise<any[]> {
    // Sort users by level (descending) and then by experience (descending), take top 20.
    return Array.from(this.userLevels.values())
      .sort((a, b) => {
        if (b.level !== a.level) {
          return b.level - a.level;
        }
        return b.experience - a.experience;
      })
      .slice(0, 20);
  }

  // Added methods for achievement system
  async getAllAchievements(): Promise<any[]> {
    // Return all achievements stored in the map.
    return Array.from(this.userAchievements.values());
  }

  async saveAchievement(achievement: any): Promise<void> {
    // Use the existing saveUserAchievement method for consistency.
    this.saveUserAchievement(achievement);
  }

  // Helper to initialize memory storage if needed (e.g., for fallback)
  initializeMemoryStorage(): void {
    if (this.users.size === 0 && this.questChallenges.size === 0) {
      this.initialize();
    }
  }

  // Admin-specific methods for quest management
  async getAllQuestProgress(): Promise<QuestProgress[]> {
    return Array.from(this.questProgress.values());
  }

  // Bulk unlock challenges by criteria
  async bulkUnlockChallenges(criteria: {
    byPoints?: number;
    byCategory?: string;
    byDate?: Date;
    all?: boolean;
  }): Promise<{ updated: number; total: number }> {
    const challenges = Array.from(this.questChallenges.values());
    let updated = 0;

    for (const challenge of challenges) {
      let shouldUpdate = false;

      if (criteria.all) {
        shouldUpdate = true;
      } else if (criteria.byPoints && challenge.points === criteria.byPoints) {
        shouldUpdate = true;
      } else if (criteria.byCategory && challenge.title.toLowerCase().includes(criteria.byCategory.toLowerCase())) {
        shouldUpdate = true;
      } else if (criteria.byDate && challenge.unlockDate && challenge.unlockDate <= criteria.byDate) {
        shouldUpdate = true;
      }

      if (shouldUpdate && !challenge.isActive) {
        // In-memory, just update the flag
        challenge.isActive = true;
        updated++;
      }
    }
    return { updated, total: challenges.length };
  }

  // Bulk lock challenges by criteria
  async bulkLockChallenges(criteria: {
    byPoints?: number;
    byCategory?: string;
    exceptCompleted?: boolean;
    all?: boolean;
  }): Promise<{ updated: number; total: number }> {
    const challenges = Array.from(this.questChallenges.values());
    let updated = 0;

    for (const challenge of challenges) {
      let shouldUpdate = false;

      if (criteria.all) {
        shouldUpdate = true;
      } else if (criteria.byPoints && challenge.points === criteria.byPoints) {
        shouldUpdate = true;
      } else if (criteria.byCategory && challenge.title.toLowerCase().includes(criteria.byCategory.toLowerCase())) {
        shouldUpdate = true;
      }

      if (shouldUpdate && challenge.isActive) {
        // In-memory, just update the flag
        challenge.isActive = false;
        updated++;
      }
    }
    return { updated, total: challenges.length };
  }

  // Schedule unlock for multiple challenges
  async scheduleUnlock(challengeIds: string[], unlockDate: Date): Promise<{ updated: number; total: number }> {
    let updated = 0;

    for (const id of challengeIds) {
      const challenge = this.questChallenges.get(id);
      if (challenge) {
        // In-memory, just update the flag and date
        challenge.unlockDate = unlockDate;
        challenge.isActive = false; // Will be unlocked automatically when date comes
        updated++;
      }
    }
    return { updated, total: challengeIds.length };
  }

  // Get challenges by difficulty/points
  async getChallengesByDifficulty(): Promise<{
    easy: QuestChallenge[];
    medium: QuestChallenge[];
    hard: QuestChallenge[];
    expert: QuestChallenge[];
  }> {
    const challenges = Array.from(this.questChallenges.values());

    return {
      easy: challenges.filter(c => c.points <= 12),
      medium: challenges.filter(c => c.points > 12 && c.points <= 18),
      hard: challenges.filter(c => c.points > 18 && c.points <= 22),
      expert: challenges.filter(c => c.points > 22)
    };
  }

  // Content Management Methods for Admin Panel
  // Story Milestones
  async getStoryMilestones(): Promise<StoryMilestone[]> {
    return Array.from(this.storyMilestones.values());
  }

  async createStoryMilestone(milestone: InsertStoryMilestone): Promise<StoryMilestone> {
    const id = randomUUID();
    const storyMilestone: StoryMilestone = {
      id,
      title: milestone.title,
      description: milestone.description,
      year: milestone.year,
      location: milestone.location ?? null,
      highlight: milestone.highlight ?? null,
      iconName: milestone.iconName || 'Heart',
      orderIndex: milestone.orderIndex || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.storyMilestones.set(id, storyMilestone);
    return storyMilestone;
  }

  async updateStoryMilestone(id: string, milestone: Partial<InsertStoryMilestone>): Promise<StoryMilestone> {
    const existingMilestone = this.storyMilestones.get(id);
    if (existingMilestone) {
      const updatedMilestone: StoryMilestone = {
        ...existingMilestone,
        ...milestone,
        updatedAt: new Date(),
      };
      this.storyMilestones.set(id, updatedMilestone);
      return updatedMilestone;
    }
    throw new Error('Story milestone not found');
  }

  async deleteStoryMilestone(id: string): Promise<boolean> {
    return this.storyMilestones.delete(id);
  }

  // Timeline Events
  async getTimelineEvents(): Promise<TimelineEvent[]> {
    return Array.from(this.timelineEvents.values()).sort((a, b) => a.orderIndex - b.orderIndex);
  }

  async createTimelineEvent(event: InsertTimelineEvent): Promise<TimelineEvent> {
    const id = randomUUID();
    const timelineEvent: TimelineEvent = {
      id,
      time: event.time,
      title: event.title,
      description: event.description,
      location: event.location ?? null,
      iconName: event.iconName || 'Clock',
      isActive: event.isActive ?? null,
      isCompleted: event.isCompleted ?? null,
      orderIndex: event.orderIndex || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.timelineEvents.set(id, timelineEvent);
    return timelineEvent;
  }

  async updateTimelineEvent(id: string, event: Partial<InsertTimelineEvent>): Promise<TimelineEvent> {
    const existingEvent = this.timelineEvents.get(id);
    if (existingEvent) {
      const updatedEvent: TimelineEvent = {
        ...existingEvent,
        ...event,
        updatedAt: new Date(),
      };
      this.timelineEvents.set(id, updatedEvent);
      return updatedEvent;
    }
    throw new Error('Timeline event not found');
  }

  async deleteTimelineEvent(id: string): Promise<boolean> {
    return this.timelineEvents.delete(id);
  }

  // Wedding Menu Items
  async getMenuItems(): Promise<MenuItem[]> {
    return Array.from(this.menuItems.values())
      .filter(item => item.isAvailable)
      .sort((a, b) => {
        if (a.category !== b.category) {
          return a.category.localeCompare(b.category);
        }
        return a.orderIndex - b.orderIndex;
      });
  }

  async createMenuItem(data: InsertMenuItem): Promise<MenuItem> {
    const id = randomUUID();
    const menuItem: MenuItem = {
      id,
      name: data.name,
      description: data.description ?? null,
      category: data.category,
      isVegetarian: data.isVegetarian ?? false,
      isAvailable: data.isAvailable ?? true,
      orderIndex: data.orderIndex ?? 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.menuItems.set(id, menuItem);
    return menuItem;
  }

  async updateMenuItem(id: string, data: Partial<InsertMenuItem>): Promise<MenuItem> {
    const existing = this.menuItems.get(id);
    if (!existing) {
      throw new Error(`Menu item with id ${id} not found`);
    }

    const updated: MenuItem = {
      ...existing,
      ...data,
      updatedAt: new Date()
    };

    this.menuItems.set(id, updated);
    return updated;
  }

  async deleteMenuItem(id: string): Promise<boolean> {
    return this.menuItems.delete(id);
  }

  // Music Sections
  async getMusicSections(): Promise<MusicSection[]> {
    return Array.from(this.musicSections.values());
  }

  async createMusicSection(section: InsertMusicSection): Promise<MusicSection> {
    const id = randomUUID();
    const musicSection: MusicSection = {
      id,
      ...section,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.musicSections.set(id, musicSection);
    return musicSection;
  }

  async updateMusicSection(id: string, section: Partial<InsertMusicSection>): Promise<MusicSection> {
    const existingSection = this.musicSections.get(id);
    if (existingSection) {
      const updatedSection: MusicSection = {
        ...existingSection,
        ...section,
        updatedAt: new Date(),
      };
      this.musicSections.set(id, updatedSection);
      return updatedSection;
    }
    throw new Error('Music section not found');
  }

  async deleteMusicSection(id: string): Promise<boolean> {
    return this.musicSections.delete(id);
  }

  // Music Requests
  async getMusicRequests(): Promise<MusicRequest[]> {
    return Array.from(this.musicRequests.values());
  }

  async createMusicRequest(request: InsertMusicRequest): Promise<MusicRequest> {
    const id = randomUUID();
    const musicRequest: MusicRequest = {
      id,
      ...request,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.musicRequests.set(id, musicRequest);
    return musicRequest;
  }

  async updateMusicRequest(id: string, request: Partial<InsertMusicRequest>): Promise<MusicRequest> {
    const existingRequest = this.musicRequests.get(id);
    if (existingRequest) {
      const updatedRequest: MusicRequest = {
        ...existingRequest,
        ...request,
        updatedAt: new Date(),
      };
      this.musicRequests.set(id, updatedRequest);
      return updatedRequest;
    }
    throw new Error('Music request not found');
  }

  async deleteMusicRequest(id: string): Promise<boolean> {
    return this.musicRequests.delete(id);
  }
}

export class DatabaseStorage implements IStorage {
  private memoryFallback: MemStorage | null = null;
  private fallbackData = { uploadedPhotos: [] as UploadedPhoto[] }; // Placeholder for fallback data

  constructor() {
    // Jika tidak ada database, gunakan memory storage
    if (!db) {
      console.log(`🔄 Menggunakan penyimpanan memori sebagai pengganti database (${dbName})`);
      this.memoryFallback = new MemStorage();
    } else {
      console.log(`✅ Berhasil terhubung ke database: ${dbName}`);
    }
  }

  async initialize(): Promise<void> {
    console.log("🔄 Menginisialisasi database...");

    if (!db) {
      console.log("⚠️ Database tidak tersedia, menggunakan penyimpanan memori");
      this.memoryFallback = new MemStorage();
      await this.memoryFallback.initialize();
      return;
    }

    try {
      console.log("✅ Inisialisasi database selesai dengan sukses");

      // Initialize admin account from environment variables
      await this.initializeAdminAccount();
    } catch (error) {
      console.error("Inisialisasi database gagal:", error);
      console.log("⚠️ Beralih ke penyimpanan memori");
      this.memoryFallback = new MemStorage();
      await this.memoryFallback.initialize();
    }
  }

  async initializeAdminAccount(): Promise<void> {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const forceReset = process.env.ADMIN_FORCE_RESET_ADMIN_PASSWORD === 'true';

    if (!adminEmail || !adminPassword) {
      console.log("⚠️ ADMIN_EMAIL atau ADMIN_PASSWORD tidak diatur dalam variabel lingkungan");
      return;
    }

    console.log(`🔐 Menginisialisasi akun admin: ${adminEmail}`);

    try {
      // Periksa apakah akun admin sudah ada
      let existingAdmin;
      try {
        existingAdmin = await this.getAuthUserByEmail(adminEmail);
      } catch (error) {
        console.log("🔄 Database fallback for admin check");
        existingAdmin = null;
      }

      if (existingAdmin) {
        // Selalu periksa apakah kata sandi saat ini valid
        let passwordIsValid = false;
        if (existingAdmin.passwordHash) {
          try {
            const bcrypt = await import("bcryptjs");
            passwordIsValid = await bcrypt.compare(adminPassword, existingAdmin.passwordHash);
          } catch (error) {
            passwordIsValid = false;
          }
        }

        // Periksa apakah reset kata sandi diperlukan
        const needsPasswordReset = !existingAdmin.passwordHash || !passwordIsValid || forceReset;

        if (needsPasswordReset) {
          console.log(`🔄 Mereset kata sandi untuk admin: ${adminEmail}`);
          const bcrypt = await import("bcryptjs");
          const passwordHash = await bcrypt.hash(adminPassword, 12);

          // Perbarui hash kata sandi di database
          if (db) {
            // Perbarui tabel users dengan hash kata sandi baru dan status admin
            await db.update(users)
              .set({ passwordHash, isAdmin: true })
              .where(eq(users.email, adminEmail))
              .returning();


            console.log(`✅ Reset kata sandi admin selesai untuk: ${adminEmail}`);
          }
        } else {
          console.log(`✅ Akun admin sudah ada dengan kata sandi yang valid: ${adminEmail}`);
        }

        // Perbarui status admin jika belum diatur
        if (!existingAdmin.isAdmin) {
          if (db) {
            await db.update(users)
              .set({ isAdmin: true })
              .where(eq(users.email, adminEmail));
            console.log(`✅ Memperbarui status admin untuk: ${adminEmail}`);
          }
        }

        console.log(`🔑 Admin dapat login dengan email: ${adminEmail}`);
        return;
      }

      // Buat akun admin baru
      console.log(`👤 Membuat akun admin baru: ${adminEmail}`);
      const bcrypt = await import("bcryptjs");
      const passwordHash = await bcrypt.hash(adminPassword, 12);

      const adminData: InsertAuthUser = {
        email: adminEmail,
        passwordHash,
        firstName: "Admin",
        lastName: "Account",
      };

      const admin = await this.createAuthUser(adminData);

      // Tetapkan status admin
      if (db) {
        await db.update(users)
          .set({ isAdmin: true })
          .where(eq(users.id, admin.id));
      }

      console.log(`✅ Akun admin dibuat: ${adminEmail}`);
      console.log(`🔑 Admin dapat login dengan email: ${adminEmail}`);
    } catch (error) {
      console.error("Gagal menginisialisasi akun admin:", error);
    }
  }

  // User operations
  // (IMPORTANT) these user operations are mandatory for Replit Auth.

  async getUser(id: string): Promise<User | undefined> {
    if (this.memoryFallback) {
      return this.memoryFallback.getUser(id);
    }

    try {
      if (!db) throw new Error("Database not available");
      const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return user || undefined;
    } catch (error) {
      console.error("Failed to get user:", error);
      return undefined;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      return user || undefined;
    } catch (error) {
      console.error("Failed to get user by email:", error);
      return undefined;
    }
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (!userData.id) {
      throw new Error("User ID is required for upsert");
    }

    if (this.memoryFallback) {
      return this.memoryFallback.upsertUser(userData);
    }

    if (!db) throw new Error("Database not available");

    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
        },
      })
      .returning();
    return user;
  }

  // Legacy methods for compatibility
  async getUserByUsername(username: string): Promise<User | undefined> {
    if (!db) throw new Error("Database not available");
    const [user] = await db.select().from(users).where(eq(users.email, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    if (!db) throw new Error("Database not available");
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // Quest Challenge operations
  async getQuestChallenges(): Promise<QuestChallenge[]> {
    // Simulace výpadku databáze
    if (process.env.SIMULATE_DB_OUTAGE === 'true') {
      console.warn('🔴 SIMULACE: Databáze nedostupná - používám záložní data');
      return [
        {
          id: 'fallback-1',
          title: '🔴 ZÁLOŽNÍ REŽIM - Základní fotka',
          description: 'Aplikace běží v záložním režimu. Nahrajte jakoukoliv fotku.',
          targetPhotos: 1,
          points: 10,
          isActive: true,
          unlockOrder: 0,
          unlockDate: null,
          createdAt: new Date(),

        }
      ];
    }

    try {
      if (!db) throw new Error("Database not available");
      const challenges = await db.select().from(questChallenges);
      console.log(`📊 Database vrací ${challenges.length} výzev`);

      // If no challenges exist, initialize with defaults
      if (challenges.length === 0) {
        console.log('🔄 Žádné výzvy v DB, inicializuji výchozí...');
        await this.initializeDefaultChallenges();
        return await db.select().from(questChallenges);
      }

      return challenges;
    } catch (error) {
      console.error('Databázová chyba:', error);
      console.warn('🔴 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage');

      // Fallback na MemStorage
      if (!this.memoryFallback) {
        this.memoryFallback = new MemStorage();
        this.memoryFallback.initializeMemoryStorage();
      }
      return this.memoryFallback.getQuestChallenges();
    }
  }

  async getQuestChallenge(id: string): Promise<QuestChallenge | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [challenge] = await db.select().from(questChallenges).where(eq(questChallenges.id, id));
      return challenge;
    } catch (error) {
      console.error(`Database getQuestChallenge failed, falling back to memory storage:`, error);
      // Fallback to memory storage
      if (!this.memoryFallback) {
        this.memoryFallback = new MemStorage();
        this.memoryFallback.initializeMemoryStorage();
      }
      return this.memoryFallback.getQuestChallenge(id);
    }
  }

  async createQuestChallenge(challenge: InsertQuestChallenge): Promise<QuestChallenge> {
    try {
      if (!db) throw new Error("Database not available");
      const [createdChallenge] = await db.insert(questChallenges).values(challenge).returning();
      return createdChallenge;
    } catch (error) {
      console.error('Failed to create quest challenge:', error);
      throw error; // Re-throw to indicate failure
    }
  }

  async updateQuestChallenge(id: string, data: Partial<QuestChallenge>): Promise<QuestChallenge> {
    const [updated] = await db
      .update(questChallenges)
      .set(data)
      .where(eq(questChallenges.id, id))
      .returning();
    return updated;
  }

  async deleteQuestChallenge(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(questChallenges).where(eq(questChallenges.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete quest challenge:", error);
      return false;
    }
  }

  private async initializeDefaultChallenges(): Promise<void> {
    const defaultChallenges: InsertQuestChallenge[] = [
      // Klíčové momenty
      {
        title: 'První tanec 💃',
        description: 'Náš speciální první tanec jako manželé',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Svatební kytice 💐',
        description: 'Nevěstina kytice v plné kráse',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Svatební dort 🍰',
        description: 'Náš krásný svatební dort',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Krájení dortu 🎂',
        description: 'Společné krájení svatebního dortu',
        targetPhotos: 1,
        points: 18,
        isActive: true,
      },
      {
        title: 'Výměna prstenů ✨',
        description: 'Detail snubních prstenů na rukou',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'První manželský polibek 💋',
        description: 'Ten magický první polibek jako manželé',
        targetPhotos: 1,
        points: 25,
        isActive: true,
      },
      {
        title: 'Okamžik "Ano" 💍',
        description: 'Zachyťte moment výměny slibů nebo "ano"',
        targetPhotos: 1,
        points: 25,
        isActive: true,
      },
      {
        title: 'Házen kytice 🎯',
        description: 'Házení svatební kytice svobodným',
        targetPhotos: 1,
        points: 18,
        isActive: true,
      },
      {
        title: 'Skupinové foto všech hostů 📸',
        description: 'Všichni svatební hosté na jedné fotce',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Šťastné slzy 😭',
        description: 'Emoce a dojetí během svatby',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Černobílá klasika ⚫⚪',
        description: 'Artistic černobílá fotka z jakéhokoliv momentu',
        targetPhotos: 1,
        points: 20,
        isActive: true,
      },
      {
        title: 'Smích a radost 😊',
        description: 'Upřímné momenty štěstí a smíchu',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Rodinné foto nevěsty 👨‍👩‍👧‍👦',
        description: 'Rodina nevěsty pohromadě',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Rodinné foto ženicha 👨‍👩‍👧‍👦',
        description: 'Rodina ženicha pohromadě',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Svatební šaty detail 👗',
        description: 'Krásný detail svatebních šatů',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Tanec s rodiči 👫',
        description: 'Nevěsta s tatínkem nebo ženich s maminkou',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Detail rukou 🤝',
        description: 'Krásný detail propojených rukou novomanželů',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Nečekané okamžiky 😄',
        description: 'Vtipné, spontánní nebo nečekané situace',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Přípravy před obřadem 💄',
        description: 'Nevěsta nebo ženich se připravují',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Svědci v akci 🤵‍♂️👰‍♀️',
        description: 'Svědci během obřadu nebo při podpisu',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Gratulace novomanželům 🎉',
        description: 'Moment gratulací a objímání po obřadu',
        targetPhotos: 1,
        points: 15,
        isActive: true,
      },
      {
        title: 'Zábava na parketu 🕺',
        description: 'Hosté si užívají na tanečním parketu',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Toast a přípitek 🥂',
        description: 'Projevy a přípitek na novomanžele',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Děti na svatbě 👶',
        description: 'Roztomilé momenty s dětmi hostů',
        targetPhotos: 1,
        points: 12,
        isActive: true,
      },
      {
        title: 'Dekorace a výzdoba 🎀',
        description: 'Svatební dekorace a výzdoba prostoru',
        targetPhotos: 1,
        points: 10,
        isActive: true,
      }
    ];

    if (!db) throw new Error("Database not available");

    for (const challenge of defaultChallenges) {
      await this.createQuestChallenge(challenge);
    }
  }

  // Photo operations
  async getUploadedPhotos(): Promise<UploadedPhoto[]> {
    try {
      if (!db) throw new Error("Database not available");
      const photos = await db.select().from(uploadedPhotos).orderBy(desc(uploadedPhotos.createdAt));
      return photos;
    } catch (error) {
      console.error("Failed to get uploaded photos:", error);
      return this.fallbackData.uploadedPhotos;
    }
  }

  async getUploadedPhoto(id: string): Promise<UploadedPhoto | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [photo] = await db.select().from(uploadedPhotos).where(eq(uploadedPhotos.id, id)).limit(1);
      return photo || undefined;
    } catch (error) {
      console.error("Failed to get uploaded photo:", error);
      // Fallback to in-memory data
      return this.fallbackData.uploadedPhotos.find(p => p.id === id) || undefined;
    }
  }

  async getUploadedPhotoById(id: string): Promise<UploadedPhoto | null> {
    try {
      const result = await db.select().from(uploadedPhotos).where(eq(uploadedPhotos.id, id)).limit(1);
      return result[0] || null;
    } catch (error) {
      console.error("Failed to get uploaded photo by ID:", error);
      // Fallback to in-memory data
      return this.fallbackData.uploadedPhotos.find(p => p.id === id) || null;
    }
  }

  async getPhotosByQuestId(questId: string): Promise<UploadedPhoto[]> {
    try {
      if (!db) throw new Error("Database not available");
      const photos = await db.select().from(uploadedPhotos)
        .where(eq(uploadedPhotos.questId, questId))
        .orderBy(desc(uploadedPhotos.createdAt));
      return photos;
    } catch (error) {
      console.error("Failed to get photos by quest ID:", error);
      return [];
    }
  }

  async createUploadedPhoto(photo: InsertUploadedPhoto): Promise<UploadedPhoto> {
    try {
      if (!db) throw new Error("Database not available");
      const [createdPhoto] = await db.insert(uploadedPhotos).values(photo).returning();
      return createdPhoto;
    } catch (error) {
      console.error("Failed to create uploaded photo:", error);
      throw error;
    }
  }

  async updatePhotoLikes(id: string, likes: number): Promise<UploadedPhoto | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [updatedPhoto] = await db
        .update(uploadedPhotos)
        .set({ likes })
        .where(eq(uploadedPhotos.id, id))
        .returning();
      return updatedPhoto;
    } catch (error) {
      console.error("Failed to update photo likes:", error);
      return undefined;
    }
  }

  async updatePhotoVerification(id: string, isVerified: boolean): Promise<UploadedPhoto | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [updatedPhoto] = await db
        .update(uploadedPhotos)
        .set({ isVerified })
        .where(eq(uploadedPhotos.id, id))
        .returning();
      return updatedPhoto;
    } catch (error) {
      console.error("Failed to update photo verification:", error);
      return undefined;
    }
  }

  async deleteUploadedPhoto(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(uploadedPhotos).where(eq(uploadedPhotos.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete uploaded photo:", error);
      return false;
    }
  }

  async getPhotoLikes(photoId: string): Promise<PhotoLike[]> {
    try {
      if (!db) throw new Error("Database not available");
      const likes = await db.select().from(photoLikes).where(eq(photoLikes.photoId, photoId));
      return likes;
    } catch (error) {
      console.error("Failed to get photo likes:", error);
      return [];
    }
  }

  async createPhotoLike(like: InsertPhotoLike): Promise<PhotoLike> {
    try {
      if (!db) throw new Error("Database not available");
      const [createdLike] = await db.insert(photoLikes).values(like).returning();
      return createdLike;
    } catch (error) {
      console.error("Failed to create photo like:", error);
      throw error;
    }
  }

  async hasUserLikedPhoto(photoId: string, voterName: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const [like] = await db.select().from(photoLikes)
        .where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.voterName, voterName)))
        .limit(1);
      return !!like;
    } catch (error) {
      console.error("Failed to check if user liked photo:", error);
      return false;
    }
  }

  async cleanupAnonymousLikes(photoId: string): Promise<void> {
    try {
      if (!db) throw new Error("Database not available");
      await db.delete(photoLikes)
        .where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.voterName, "anonymous")));
    } catch (error) {
      console.error("Failed to cleanup anonymous likes:", error);
    }
  }

  async removePhotoLike(photoId: string, voterName: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(photoLikes)
        .where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.voterName, voterName)));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to remove photo like:", error);
      return false;
    }
  }

  async togglePhotoLike(photoId: string, voterName: string): Promise<{
    userHasLiked: boolean;
    likes: number;
    action: 'liked' | 'unliked';
  }> {
    try {
      if (!db) throw new Error("Database not available");

      // Use transaction for atomic operation
      const result = await db.transaction(async (tx: any) => {
        // Check if user has already liked
        const [existingLike] = await tx.select().from(photoLikes)
          .where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.voterName, voterName)))
          .limit(1);

        if (existingLike) {
          // Remove like
          await tx.delete(photoLikes)
            .where(and(eq(photoLikes.photoId, photoId), eq(photoLikes.voterName, voterName)));

          // Compute likes count dynamically
          const [{ count }] = await tx
            .select({ count: sql<number>`count(*)`.as('count') })
            .from(photoLikes)
            .where(eq(photoLikes.photoId, photoId));

          return {
            userHasLiked: false,
            likes: Number(count),
            action: 'unliked' as const
          };
        } else {
          // Add like
          await tx.insert(photoLikes).values({
            photoId,
            voterName,
          });

          // Compute likes count dynamically
          const [{ count }] = await tx
            .select({ count: sql<number>`count(*)`.as('count') })
            .from(photoLikes)
            .where(eq(photoLikes.photoId, photoId));

          return {
            userHasLiked: true,
            likes: Number(count),
            action: 'liked' as const
          };
        }
      });

      return result;
    } catch (error) {
      console.error("Failed to toggle photo like:", error);
      throw new Error('Nepodařilo se aktualizovat hodnocení fotky');
    }
  }

  // Photo comments operations
  async getPhotoComments(photoId: string): Promise<PhotoComment[]> {
    try {
      if (!photoId) {
        console.warn("Photo ID is required for getting comments");
        return [];
      }

      const comments = await db.select()
        .from(photoComments)
        .where(eq(photoComments.photoId, photoId))
        .orderBy(desc(photoComments.createdAt));

      console.log(`Retrieved ${comments.length} comments for photo ${photoId}`);
      return comments || [];
    } catch (error) {
      console.error("Error getting photo comments:", error);
      return []; // Return empty array instead of throwing
    }
  }

  async addPhotoComment(comment: InsertPhotoComment): Promise<PhotoComment> {
    try {
      if (!db) throw new Error("Database not available");
      const [createdComment] = await db.insert(photoComments).values({
        ...comment,
        id: randomUUID(),
        createdAt: new Date(),
      }).returning();
      return createdComment;
    } catch (error) {
      console.error("Failed to add photo comment:", error);
      throw error;
    }
  }

  async getQuestProgress(): Promise<QuestProgress[]> {
    try {
      if (!db) throw new Error("Database not available");
      const progress = await db.select().from(questProgress);
      return progress;
    } catch (error) {
      console.error("Failed to get quest progress:", error);
      return [];
    }
  }

  async getQuestProgressByParticipant(participantName: string): Promise<QuestProgress[]> {
    try {
      if (!db) throw new Error("Database not available");
      const progress = await db.select().from(questProgress)
        .where(eq(questProgress.participantName, participantName));
      return progress;
    } catch (error) {
      console.error("Failed to get quest progress by participant:", error);
      return [];
    }
  }

  async createQuestProgress(progress: InsertQuestProgress): Promise<QuestProgress> {
    try {
      if (!db) throw new Error("Database not available");
      const [createdProgress] = await db.insert(questProgress).values(progress).returning();
      return createdProgress;
    } catch (error) {
      console.error("Failed to create quest progress:", error);
      throw error;
    }
  }

  async updateQuestProgress(id: string, photosUploaded: number, isCompleted?: boolean): Promise<QuestProgress | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const updateData: any = { photosUploaded };
      if (isCompleted !== undefined) {
        updateData.isCompleted = isCompleted;
        updateData.completedAt = isCompleted ? new Date() : null;
      }

      const [updatedProgress] = await db
        .update(questProgress)
        .set(updateData)
        .where(eq(questProgress.id, id))
        .returning();
      return updatedProgress;
    } catch (error) {
      console.error("Failed to update quest progress:", error);
      return undefined;
    }
  }

  async getOrCreateQuestProgress(questId: string, participantName: string): Promise<QuestProgress> {
    try {
      if (!db) throw new Error("Database not available");

      const [existing] = await db.select().from(questProgress)
        .where(and(eq(questProgress.questId, questId), eq(questProgress.participantName, participantName)))
        .limit(1);

      if (existing) {
        return existing;
      }

      return this.createQuestProgress({
        questId,
        participantName,
        photosUploaded: 0,
        isCompleted: false,
      });
    } catch (error) {
      console.error("Failed to get or create quest progress:", error);
      throw error;
    }
  }

  async getUnlockedChallenges(participantName: string): Promise<QuestChallenge[]> {
    try {
      if (!db) throw new Error("Database not available");

      // Get all challenges and user progress
      const allChallenges = await db.select().from(questChallenges);
      const userProgress = await this.getQuestProgressByParticipant(participantName);
      const completedChallengesCount = userProgress.filter(p => p.isCompleted).length;

      return allChallenges.map((challenge: QuestChallenge, index: number) => {
        let isUnlocked = false;
        let unlockRequirement = '';

        if (index < 3) {
          isUnlocked = true;
        } else {
          const requiredCompleted = Math.floor(index / 2);
          if (completedChallengesCount >= requiredCompleted) {
            isUnlocked = true;
          } else {
            unlockRequirement = `Splňte ${requiredCompleted} výzev pro odemčení`;
          }
        }
        return { ...challenge, isUnlocked, unlockRequirement };
      });
    } catch (error) {
      console.error("Failed to get unlocked challenges:", error);
      return [];
    }
  }

  async resetAllQuestProgress(): Promise<void> {
    try {
      if (!db) throw new Error("Database not available");
      await db.delete(questProgress);
    } catch (error) {
      console.error("Failed to reset all quest progress:", error);
      throw error;
    }
  }

  // Auth operations
  async createAuthUser(userData: InsertAuthUser): Promise<AuthUser> {
    try {
      if (!db) throw new Error("Database not available");
      const [user] = await db.insert(users).values(userData).returning();
      return user;
    } catch (error) {
      console.error("Failed to create auth user:", error);
      if (this.memoryFallback) {
        console.log("🔄 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage");
        return await this.memoryFallback.createAuthUser(userData);
      }
      throw error;
    }
  }

  async getAuthUserByEmail(email: string): Promise<AuthUser | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      return user;
    } catch (error) {
      console.error("Failed to get auth user by email:", error);
      if (this.memoryFallback) {
        console.log("🔄 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage");
        return await this.memoryFallback.getAuthUserByEmail(email);
      }
      return undefined;
    }
  }

  async getAuthUserById(id: string): Promise<AuthUser | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return user;
    } catch (error) {
      console.error("Failed to get auth user by id:", error);
      if (this.memoryFallback) {
        console.log("🔄 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage");
        return await this.memoryFallback.getAuthUserById(id);
      }
      return undefined;
    }
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  async createAuthSession(userId: string): Promise<AuthSession> {
    try {
      if (!db) throw new Error("Database not available");
      const sessionToken = randomUUID();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

      const sessionData = {
        userId,
        sessionToken,
        expiresAt,
      };

      const [session] = await db.insert(authSessions).values(sessionData).returning();
      return session;
    } catch (error) {
      console.error("Failed to create auth session:", error);
      if (this.memoryFallback) {
        console.log("🔄 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage");
        return await this.memoryFallback.createAuthSession(userId);
      }
      throw error;
    }
  }

  async getAuthSessionByToken(token: string): Promise<AuthSession | undefined> {
    try {
      if (!db) throw new Error("Database not available");
      const [session] = await db.select().from(authSessions)
        .where(and(eq(authSessions.sessionToken, token), sql`${authSessions.expiresAt} > NOW()`))
        .limit(1);
      return session;
    } catch (error) {
      console.error("Failed to get auth session by token:", error);
      if (this.memoryFallback) {
        console.log("🔄 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage");
        return await this.memoryFallback.getAuthSessionByToken(token);
      }
      return undefined;
    }
  }

  async deleteAuthSession(sessionId: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(authSessions).where(eq(authSessions.id, sessionId));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete auth session:", error);
      if (this.memoryFallback) {
        console.log("🔄 AUTOMATICKÝ FALLBACK: Přepínám na MemStorage");
        return await this.memoryFallback.deleteAuthSession(sessionId);
      }
      return false;
    }
  }

  // User behavior tracking
  async logUserBehavior(behaviorData: InsertUserBehaviorLog): Promise<UserBehaviorLog> {
    try {
      if (!db) throw new Error("Database not available");
      const [log] = await db.insert(userBehaviorLogs).values(behaviorData).returning();
      return log;
    } catch (error) {
      console.error("Failed to log user behavior:", error);
      throw error;
    }
  }

  async getUserBehaviorLogs(filters?: { userEmail?: string; actionType?: string; limit?: number }): Promise<UserBehaviorLog[]> {
    try {
      if (!db) throw new Error("Database not available");
      let query = db.select().from(userBehaviorLogs);

      if (filters?.userEmail) {
        query = query.where(eq(userBehaviorLogs.userEmail, filters.userEmail));
      }
      if (filters?.actionType) {
        query = query.where(eq(userBehaviorLogs.actionType, filters.actionType));
      }

      query = query.orderBy(desc(userBehaviorLogs.createdAt));

      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      const logs = await query;
      return logs;
    } catch (error) {
      console.error("Failed to get user behavior logs:", error);
      return [];
    }
  }

  // AI learning insights
  async createAiInsight(insightData: InsertAiLearningInsight): Promise<AiLearningInsight> {
    try {
      if (!db) throw new Error("Database not available");
      const [insight] = await db.insert(aiLearningInsights).values(insightData).returning();
      return insight;
    } catch (error) {
      console.error("Failed to create AI insight:", error);
      throw error;
    }
  }

  async getAiInsights(type?: string): Promise<AiLearningInsight[]> {
    try {
      if (!db) throw new Error("Database not available");
      let query = db.select().from(aiLearningInsights);

      if (type) {
        query = query.where(eq(aiLearningInsights.insightType, type));
      }

      const insights = await query.orderBy(desc(aiLearningInsights.lastUpdated));
      return insights;
    } catch (error) {
      console.error("Failed to get AI insights:", error);
      return [];
    }
  }

  async updateAiInsight(id: string, updateData: Partial<InsertAiLearningInsight>): Promise<AiLearningInsight | null> {
    try {
      if (!db) throw new Error("Database not available");
      const [updatedInsight] = await db
        .update(aiLearningInsights)
        .set({ ...updateData, lastUpdated: new Date() })
        .where(eq(aiLearningInsights.id, id))
        .returning();
      return updatedInsight || null;
    } catch (error) {
      console.error("Failed to update AI insight:", error);
      return null;
    }
  }

  // Gamification methods (Achievements, Streaks, Levels, Points)
  async getUserAchievements(userId: string): Promise<any[]> {
    try {
      if (!db) throw new Error("Database not available");
      const achievements = await db.select().from(userAchievements)
        .where(eq(userAchievements.userId, userId));
      return achievements;
    } catch (error) {
      console.error("Failed to get user achievements:", error);
      return [];
    }
  }

  async saveUserAchievement(achievement: any): Promise<void> {
    try {
      if (!db) throw new Error("Database not available");

      await db.insert(userAchievements).values({
        id: achievement.id || `${achievement.userId}_${achievement.achievementId}_${Date.now()}`,
        userId: achievement.userId,
        achievementId: achievement.achievementId,
        unlockedAt: achievement.unlockedAt || new Date(),
        progress: achievement.progress || 0
      }).onConflictDoNothing();
    } catch (error) {
      console.error("Failed to save user achievement:", error);
      // Don't throw error to prevent breaking the main flow
    }
  }

  async getUserStreak(userId: string, streakType: string): Promise<any | null> {
    try {
      if (!db) throw new Error("Database not available");
      const [streak] = await db.select().from(userStreaks)
        .where(and(eq(userStreaks.userId, userId), eq(userStreaks.streakType, streakType)))
        .limit(1);
      return streak || null;
    } catch (error) {
      console.error("Failed to get user streak:", error);
      return null;
    }
  }

  async saveUserStreak(data: {
    userId: string;
    streakType: 'photo' | 'login' | 'challenge';
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: Date;
  }): Promise<any> {
    try {
      // Ensure we have all required data
      if (!data.userId || !data.streakType) {
        throw new Error('Missing required streak data');
      }

      const result = await db
        .insert(userStreaks)
        .values({
          id: sql`gen_random_uuid()`, // Explicitly generate UUID
          userId: data.userId,
          streakType: data.streakType,
          currentStreak: data.currentStreak,
          longestStreak: data.longestStreak,
          lastActivityDate: data.lastActivityDate
        })
        .onConflictDoUpdate({
          target: [userStreaks.userId, userStreaks.streakType],
          set: {
            currentStreak: data.currentStreak,
            longestStreak: data.longestStreak,
            lastActivityDate: data.lastActivityDate
          }
        })
        .returning();

      return result[0];
    } catch (error) {
      console.error('Error saving user streak:', error);
      throw error;
    }
  }

  async getStreakLeaderboard(streakType: string): Promise<any[]> {
    try {
      if (!db) throw new Error("Database not available");
      const streaks = await db.select().from(userStreaks)
        .where(eq(userStreaks.streakType, streakType))
        .orderBy(desc(userStreaks.currentStreak))
        .limit(20);
      return streaks;
    } catch (error) {
      console.error("Failed to get streak leaderboard:", error);
      return [];
    }
  }

  async addUserPoints(userId: string, points: number): Promise<void> {
    try {
      // Log the points in behavior logs
      await this.logUserBehavior({
        userEmail: userId,
        actionType: 'points_awarded',
        details: `Přidáno ${points} bodů`,
        pointsEarned: points
      });

      // Also update user's total experience through level system
      const { levelSystem } = await import("./level-system");
      const currentLevel = await levelSystem.getUserLevel(userId);

      console.log(`💰 Added ${points} points to ${userId}. Current total XP: ${currentLevel.experience + points}`);
    } catch (error) {
      console.error('Error adding user points:', error);
    }
  }

  async getMiniGameScores(userEmail?: string): Promise<MiniGameScore[]> {
    try {
      if (!db) throw new Error("Database not available");

      let query = db.select().from(miniGameScores);

      if (userEmail) {
        query = query.where(eq(miniGameScores.playerEmail, userEmail));
      }

      const scores = await query.orderBy(desc(miniGameScores.createdAt));
      console.log(`DatabaseStorage: Getting mini game scores for user: ${userEmail || 'all users'}`);
      return scores;
    } catch (error) {
      console.error("Failed to get mini game scores:", error);
      return [];
    }
  }

  async getMiniGames(): Promise<MiniGame[]> {
    try {
      if (!db) throw new Error("Database not available");
      const games = await db.select().from(miniGames).where(eq(miniGames.isActive, true));
      return games;
    } catch (error) {
      console.error("Failed to get mini games:", error);
      return [];
    }
  }

  async getUserLevel(userId: string): Promise<any | null> {
    try {
      if (!db) throw new Error("Database not available");
      const [level] = await db.select().from(userLevels)
        .where(eq(userLevels.userId, userId))
        .limit(1);
      return level || null;
    } catch (error) {
      console.error("Failed to get user level:", error);
      return null;
    }
  }

  async saveUserLevel(level: any): Promise<void> {
    try {
      if (!db) throw new Error("Database not available");

      const existing = await this.getUserLevel(level.userId);
      if (existing) {
        await db.update(userLevels)
          .set({ ...level, updatedAt: new Date() })
          .where(eq(userLevels.userId, level.userId));
      } else {
        await db.insert(userLevels).values(level);
      }
    } catch (error) {
      console.error("Failed to save user level:", error);
      throw error;
    }
  }

  async updateUserLevel(level: any): Promise<void> {
    await this.saveUserLevel(level); // Same as save for this implementation
  }

  async getLevelLeaderboard(): Promise<any[]> {
    try {
      if (!db) throw new Error("Database not available");
      const levels = await db.select().from(userLevels)
        .orderBy(desc(userLevels.level), desc(userLevels.experience))
        .limit(20);
      return levels;
    } catch (error) {
      console.error("Failed to get level leaderboard:", error);
      return [];
    }
  }

  // Added methods for achievement system
  async getAllAchievements(): Promise<any[]> {
    try {
      if (!db) throw new Error("Database not available");
      const achievements = await db.select().from(userAchievements);
      return achievements;
    } catch (error) {
      console.error("Failed to get all achievements:", error);
      return [];
    }
  }

  async saveAchievement(achievement: any): Promise<void> {
    try {
      if (!db) throw new Error("Database not available");

      // Assuming achievement object has `userId`, `achievementId`, `unlockedAt`, `progress`.
      // We generate an ID or use provided one.
      await db.insert(userAchievements).values({
        id: achievement.id || `${achievement.userId}_${achievement.achievementId}_${Date.now()}`,
        userId: achievement.userId,
        achievementId: achievement.achievementId,
        unlockedAt: achievement.unlockedAt || new Date(),
        progress: achievement.progress || 0,
      }).onConflictDoNothing(); // Use onConflictDoNothing to avoid errors if it already exists.
    } catch (error) {
      console.error("Failed to save achievement:", error);
      // Do not throw here to allow other operations to continue.
    }
  }

  // Wedding Details operations
  async getWeddingDetails(): Promise<WeddingDetails | null> {
    try {
      if (!db) {
        // Return default data when database is not available
        return {
          id: 'default',
          weddingDate: new Date('2025-10-11T12:00:00Z'),
          ceremonyTime: '12:00',
          venue: 'Stará Pošta, Kovalovice 109',
          venueAddress: 'Kovalovice 109, 664 07 Kovalovice',
          groomName: 'Zbyněk',
          brideName: 'Marcela',
          description: 'Srdečně Vás zveme na naši svatbu!',
          mapyUrl: 'https://mapy.cz/s/2bCb8',
          googleMapsUrl: 'https://maps.google.com/?q=Kovalovice+109',
          dressCode: null,
          specialInstructions: null,
          contactEmail: null,
          contactPhone: null,
          createdAt: new Date(),
          updatedAt: new Date()
        };
      }

      const result = await db.select().from(weddingDetails).limit(1);
      if (result.length === 0) {
        // Create default wedding details if none exist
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

        const [created] = await db.insert(weddingDetails).values(defaultDetails).returning();
        return created;
      }

      return result[0];
    } catch (error) {
      console.error("Failed to get wedding details:", error);
      // Return default data as fallback
      return {
        id: 'fallback',
        weddingDate: new Date('2025-1025-10-11T12:00:00Z'),
        ceremonyTime: '12:00',
        venue: 'Stará Pošta, Kovalovice 109',
        venueAddress: 'Kovalovice 109, 664 07 Kovalovice',
        groomName: 'Zbyněk',
        brideName: 'Marcela',
        description: 'Srdečně Vás zveme na naši svatbu!',
        mapyUrl: 'https://mapy.cz/s/2bCb8',
        googleMapsUrl: 'https://maps.google.com/?q=Kovalovice+109',
        dressCode: null,
        specialInstructions: null,
        contactEmail: null,
        contactPhone: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    }
  }

  async updateWeddingDetails(details: Partial<InsertWeddingDetails>): Promise<WeddingDetails> {
    try {
      if (!db) throw new Error("Database not available");

      // Get existing record or create new one
      const existing = await this.getWeddingDetails();

      if (existing) {
        const [result] = await db.update(weddingDetails)
          .set({ ...details, updatedAt: new Date() })
          .where(eq(weddingDetails.id, existing.id))
          .returning();
        return result;
      } else {
        // Provide default values if not provided in the update
        const result = await db.insert(weddingDetails).values({
          id: sql`gen_random_uuid()`, // Generate a new UUID
          ...details,
          weddingDate: details.weddingDate || new Date('2025-10-11T12:00:00Z'),
          ceremonyTime: details.ceremonyTime || '12:00',
          venue: details.venue || 'Stará Pošta, Kovalovice 109',
          venueAddress: details.venueAddress || 'Kovalovice 109, 664 07 Kovalovice',
          groomName: details.groomName || 'Zbyněk',
          brideName: details.brideName || 'Marcela',
          createdAt: new Date(),
          updatedAt: new Date()
        }).returning();
        return result[0]; // Return the newly created record
      }
    } catch (error) {
      console.error("Failed to update wedding details:", error);
      throw new Error('Nepodařilo se aktualizovat detaily svatby');
    }
  }


  // Helper to initialize memory storage if needed (e.g., for fallback)
  initializeMemoryStorage(): void {
    if (!this.memoryFallback) {
      this.memoryFallback = new MemStorage();
      this.memoryFallback.initialize();
    }
  }

  // Admin-specific methods for quest management
  async getAllQuestProgress(): Promise<QuestProgress[]> {
    try {
      if (!db) throw new Error("Database not available");
      const progress = await db.select().from(questProgress);
      return progress;
    } catch (error) {
      console.error("Failed to get all quest progress:", error);
      return [];
    }
  }

  // Bulk unlock challenges by criteria
  async bulkUnlockChallenges(criteria: {
    byPoints?: number;
    byCategory?: string;
    byDate?: Date;
    all?: boolean;
  }): Promise<{ updated: number; total: number }> {
    try {
      if (!db) throw new Error("Database not available");
      const challenges = await db.select().from(questChallenges);
      let updated = 0;

      for (const challenge of challenges) {
        let shouldUpdate = false;

        if (criteria.all) {
          shouldUpdate = true;
        } else if (criteria.byPoints && challenge.points === criteria.byPoints) {
          shouldUpdate = true;
        } else if (criteria.byCategory && challenge.title.toLowerCase().includes(criteria.byCategory.toLowerCase())) {
          shouldUpdate = true;
        } else if (criteria.byDate && challenge.unlockDate && challenge.unlockDate <= criteria.byDate) {
          shouldUpdate = true;
        }

        if (shouldUpdate && !challenge.isActive) {
          await db.update(questChallenges).set({ isActive: true }).where(eq(questChallenges.id, challenge.id));
          updated++;
        }
      }

      return { updated, total: challenges.length };
    } catch (error) {
      console.error("Failed to bulk unlock challenges:", error);
      return { updated: 0, total: 0 };
    }
  }

  // Bulk lock challenges by criteria
  async bulkLockChallenges(criteria: {
    byPoints?: number;
    byCategory?: string;
    exceptCompleted?: boolean;
    all?: boolean;
  }): Promise<{ updated: number; total: number }> {
    try {
      if (!db) throw new Error("Database not available");
      const challenges = await db.select().from(questChallenges);
      let updated = 0;

      for (const challenge of challenges) {
        let shouldUpdate = false;

        if (criteria.all) {
          shouldUpdate = true;
        } else if (criteria.byPoints && challenge.points === criteria.byPoints) {
          shouldUpdate = true;
        } else if (criteria.byCategory && challenge.title.toLowerCase().includes(criteria.byCategory.toLowerCase())) {
          shouldUpdate = true;
        }

        // Skip if challenge has completed progress and exceptCompleted is true
        if (criteria.exceptCompleted && shouldUpdate) {
          try {
            const progress = await this.getAllQuestProgress();
            const hasCompleted = progress.some(p => p.questId === challenge.id && p.isCompleted);
            if (hasCompleted) {
              shouldUpdate = false;
            }
          } catch (error) {
            // Continue with update if we can't check progress
          }
        }

        if (shouldUpdate && challenge.isActive) {
          await db.update(questChallenges).set({ isActive: false }).where(eq(questChallenges.id, challenge.id));
          updated++;
        }
      }

      return { updated, total: challenges.length };
    } catch (error) {
      console.error("Failed to bulk lock challenges:", error);
      return { updated: 0, total: 0 };
    }
  }

  // Schedule unlock for multiple challenges
  async scheduleUnlock(challengeIds: string[], unlockDate: Date): Promise<{ updated: number; total: number }> {
    try {
      if (!db) throw new Error("Database not available");
      let updated = 0;

      for (const id of challengeIds) {
        const result = await db.update(questChallenges)
          .set({ unlockDate, isActive: false }) // Ensure isActive is false for scheduled unlocks
          .where(eq(questChallenges.id, id));
        if ((result.rowCount ?? 0) > 0) {
          updated++;
        }
      }

      return { updated, total: challengeIds.length };
    } catch (error) {
      console.error("Failed to schedule unlock for challenges:", error);
      return { updated: 0, total: challengeIds.length };
    }
  }

  // Get challenges by difficulty/points
  async getChallengesByDifficulty(): Promise<{
    easy: QuestChallenge[];
    medium: QuestChallenge[];
    hard: QuestChallenge[];
    expert: QuestChallenge[];
  }> {
    try {
      if (!db) throw new Error("Database not available");
      const challenges = await db.select().from(questChallenges);

      return {
        easy: challenges.filter((c: QuestChallenge) => c.points <= 12),
        medium: challenges.filter((c: QuestChallenge) => c.points > 12 && c.points <= 18),
        hard: challenges.filter((c: QuestChallenge) => c.points > 18 && c.points <= 22),
        expert: challenges.filter((c: QuestChallenge) => c.points > 22)
      };
    } catch (error) {
      console.error("Failed to get challenges by difficulty:", error);
      return { easy: [], medium: [], hard: [], expert: [] };
    }
  }

  // Content Management Methods for Admin Panel
  // Story Milestones
  async getStoryMilestones(): Promise<StoryMilestone[]> {
    try {
      if (!db) throw new Error("Database not available");
      const milestones = await db.select().from(storyMilestones).orderBy(storyMilestones.orderIndex);
      return milestones;
    } catch (error) {
      console.error("Failed to get story milestones:", error);
      return [];
    }
  }

  async createStoryMilestone(milestone: InsertStoryMilestone): Promise<StoryMilestone> {
    try {
      if (!db) throw new Error("Database not available");
      const [created] = await db.insert(storyMilestones).values(milestone).returning();
      return created;
    } catch (error) {
      console.error("Failed to create story milestone:", error);
      throw error;
    }
  }

  async updateStoryMilestone(id: string, milestone: Partial<InsertStoryMilestone>): Promise<StoryMilestone> {
    try {
      if (!db) throw new Error("Database not available");
      const [updated] = await db
        .update(storyMilestones)
        .set({ ...milestone, updatedAt: new Date() })
        .where(eq(storyMilestones.id, id))
        .returning();
      return updated;
    } catch (error) {
      console.error("Failed to update story milestone:", error);
      throw error;
    }
  }

  async deleteStoryMilestone(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(storyMilestones).where(eq(storyMilestones.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete story milestone:", error);
      return false;
    }
  }

  // Timeline Events
  async getTimelineEvents(): Promise<TimelineEvent[]> {
    try {
      if (!db) throw new Error("Database not available");
      const events = await db.select().from(timelineEvents).orderBy(timelineEvents.orderIndex);
      return events;
    } catch (error) {
      console.error("Failed to get timeline events:", error);
      return [];
    }
  }

  async createTimelineEvent(event: InsertTimelineEvent): Promise<TimelineEvent> {
    try {
      if (!db) throw new Error("Database not available");
      const [created] = await db.insert(timelineEvents).values(event).returning();
      return created;
    } catch (error) {
      console.error("Failed to create timeline event:", error);
      throw error;
    }
  }

  async updateTimelineEvent(id: string, event: Partial<InsertTimelineEvent>): Promise<TimelineEvent> {
    try {
      if (!db) throw new Error("Database not available");
      const [updated] = await db
        .update(timelineEvents)
        .set({ ...event, updatedAt: new Date() })
        .where(eq(timelineEvents.id, id))
        .returning();
      return updated;
    } catch (error) {
      console.error("Failed to update timeline event:", error);
      throw error;
    }
  }

  async deleteTimelineEvent(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(timelineEvents).where(eq(timelineEvents.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete timeline event:", error);
      return false;
    }
  }

  // Menu management
  async getMenuItems(): Promise<MenuItem[]> {
    try {
      if (!db) throw new Error("Database not available");
      const items = await db.select().from(menuItems).orderBy(menuItems.orderIndex);
      return items;
    } catch (error) {
      console.error("Failed to get menu items:", error);
      return [];
    }
  }

  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    try {
      if (!db) throw new Error("Database not available");
      const [created] = await db.insert(menuItems).values(item).returning();
      return created;
    } catch (error) {
      console.error("Failed to create menu item:", error);
      throw error;
    }
  }

  async updateMenuItem(id: string, item: Partial<InsertMenuItem>): Promise<MenuItem> {
    try {
      if (!db) throw new Error("Database not available");
      const [updated] = await db
        .update(menuItems)
        .set({ ...item, updatedAt: new Date() })
        .where(eq(menuItems.id, id))
        .returning();
      return updated;
    } catch (error) {
      console.error("Failed to update menu item:", error);
      throw error;
    }
  }

  async deleteMenuItem(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(menuItems).where(eq(menuItems.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete menu item:", error);
      return false;
    }
  }

  // Music Sections
  async getMusicSections(): Promise<MusicSection[]> {
    try {
      if (!db) throw new Error("Database not available");
      const sections = await db.select().from(musicSections);
      return sections;
    } catch (error) {
      console.error("Failed to get music sections:", error);
      return [];
    }
  }

  async createMusicSection(section: InsertMusicSection): Promise<MusicSection> {
    try {
      if (!db) throw new Error("Database not available");
      const [created] = await db.insert(musicSections).values(section).returning();
      return created;
    } catch (error) {
      console.error("Failed to create music section:", error);
      throw error;
    }
  }

  async updateMusicSection(id: string, section: Partial<InsertMusicSection>): Promise<MusicSection> {
    try {
      if (!db) throw new Error("Database not available");
      const [updated] = await db
        .update(musicSections)
        .set({ ...section, updatedAt: new Date() })
        .where(eq(musicSections.id, id))
        .returning();
      return updated;
    } catch (error) {
      console.error("Failed to update music section:", error);
      throw error;
    }
  }

  async deleteMusicSection(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(musicSections).where(eq(musicSections.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete music section:", error);
      return false;
    }
  }

  // Music Requests
  async getMusicRequests(): Promise<MusicRequest[]> {
    try {
      if (!db) throw new Error("Database not available");
      const requests = await db.select().from(musicRequests);
      return requests;
    } catch (error) {
      console.error("Failed to get music requests:", error);
      return [];
    }
  }

  async createMusicRequest(request: InsertMusicRequest): Promise<MusicRequest> {
    try {
      if (!db) throw new Error("Database not available");
      const [created] = await db.insert(musicRequests).values(request).returning();
      return created;
    } catch (error) {
      console.error("Failed to create music request:", error);
      throw error;
    }
  }

  async updateMusicRequest(id: string, request: Partial<InsertMusicRequest>): Promise<MusicRequest> {
    try {
      if (!db) throw new Error("Database not available");
      const [updated] = await db
        .update(musicRequests)
        .set(request)
        .where(eq(musicRequests.id, id))
        .returning();
      return updated;
    } catch (error) {
      console.error("Failed to update music request:", error);
      throw error;
    }
  }

  async deleteMusicRequest(id: string): Promise<boolean> {
    try {
      if (!db) throw new Error("Database not available");
      const result = await db.delete(musicRequests).where(eq(musicRequests.id, id));
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      console.error("Failed to delete music request:", error);
      return false;
    }
  }
}

// Create storage instance with fallback
let storage: IStorage;

try {
  // Try to use database storage first
  storage = new DatabaseStorage();
  storage.initialize?.(); // Initialize the database storage
} catch (error) {
  console.warn('Database not available, using memory storage:', error);
  storage = new MemStorage();
  // Ensure memory storage is initialized with default data if it's the primary choice from the start
  storage.initializeMemoryStorage?.();
}

// Export with fallback logic
export { storage };