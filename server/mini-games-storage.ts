import { db } from "./db";
import { miniGames, miniGameScores } from "../shared/schema";
import { eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";

export interface MiniGame {
  id: string;
  title: string;
  description: string;
  gameType: string;
  gameData: any;
  points: number;
  timeLimit: number | null;
  isActive: boolean;
  createdAt: Date;
}

export interface MiniGameScore {
  id: string;
  gameId: string;
  playerEmail: string;
  playerName: string;
  score: number;
  maxScore: number;
  timeSpent: number | null;
  gameData: any;
  createdAt: Date;
}

export interface InsertMiniGame {
  title: string;
  description: string;
  gameType: string;
  gameData: any;
  points?: number;
  timeLimit?: number | null;
  isActive?: boolean;
}

export interface InsertMiniGameScore {
  gameId: string;
  playerEmail: string;
  playerName: string;
  score: number;
  maxScore: number;
  timeSpent?: number | null;
  gameData?: any;
}

export class MiniGamesStorage {
  private memoryGames: MiniGame[] = [];
  private memoryScores: MiniGameScore[] = [];
  private initialized = false;

  private async initializeMemoryGames(): Promise<void> {
    if (this.initialized) return;
    
    console.log("🎮 Inicializuji mini-hry do in-memory storage...");
    
    // Default mini-games for in-memory storage
    const defaultGames: InsertMiniGame[] = [
      {
        title: "Svatební kvíz",
        description: "Otestuj své znalosti o novomanželích",
        gameType: "quiz",
        gameData: {
          questions: [
            {
              question: "Kdy se novomanželé seznámili?",
              options: ["2018", "2019", "2020", "2021"],
              correct: 1
            },
            {
              question: "Kde se konala jejich první dovolená?",
              options: ["Chorvatsko", "Itálie", "Řecko", "Španělsko"],
              correct: 0
            }
          ]
        },
        points: 20,
        timeLimit: 120,
        isActive: true
      },
      {
        title: "Svatební memory",
        description: "Najdi všechny páry svatebních symbolů",
        gameType: "memory",
        gameData: {
          cards: [
            { id: 1, symbol: "💍", matched: false },
            { id: 2, symbol: "💍", matched: false },
            { id: 3, symbol: "💒", matched: false },
            { id: 4, symbol: "💒", matched: false },
            { id: 5, symbol: "🌹", matched: false },
            { id: 6, symbol: "🌹", matched: false },
            { id: 7, symbol: "🥂", matched: false },
            { id: 8, symbol: "🥂", matched: false }
          ]
        },
        points: 15,
        timeLimit: 90,
        isActive: true
      }
    ];

    for (const game of defaultGames) {
      const newGame: MiniGame = {
        id: nanoid(),
        title: game.title,
        description: game.description,
        gameType: game.gameType,
        gameData: game.gameData,
        points: game.points ?? 10,
        timeLimit: game.timeLimit ?? 60,
        isActive: game.isActive ?? true,
        createdAt: new Date()
      };
      this.memoryGames.push(newGame);
      console.log(`   ✓ Vytvořena mini-hra (in-memory): ${game.title}`);
    }

    this.initialized = true;
    console.log(`🎉 Úspěšně vytvořeno ${defaultGames.length} mini-her do in-memory storage!`);
  }

  async getMiniGames(): Promise<MiniGame[]> {
    if (!db) {
      await this.initializeMemoryGames();
      return this.memoryGames.filter(game => game.isActive);
    }

    try {
      const games = await db.select().from(miniGames).where(eq(miniGames.isActive, true));
      return games;
    } catch (error) {
      console.error('Error fetching mini-games:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      return this.memoryGames.filter(game => game.isActive);
    }
  }

  async getMiniGame(id: string): Promise<MiniGame | undefined> {
    if (!db) {
      await this.initializeMemoryGames();
      return this.memoryGames.find(game => game.id === id);
    }

    try {
      const [game] = await db.select().from(miniGames).where(eq(miniGames.id, id));
      return game;
    } catch (error) {
      console.error('Error fetching mini-game:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      return this.memoryGames.find(game => game.id === id);
    }
  }

  async createMiniGame(game: InsertMiniGame): Promise<MiniGame> {
    if (!db) {
      await this.initializeMemoryGames();
      const newGame: MiniGame = {
        id: nanoid(),
        title: game.title,
        description: game.description,
        gameType: game.gameType,
        gameData: game.gameData,
        points: game.points ?? 10,
        timeLimit: game.timeLimit ?? 60,
        isActive: game.isActive ?? true,
        createdAt: new Date()
      };
      this.memoryGames.push(newGame);
      return newGame;
    }

    try {
      const [newGame] = await db.insert(miniGames).values({
        title: game.title,
        description: game.description,
        gameType: game.gameType,
        gameData: game.gameData,
        points: game.points ?? 10,
        timeLimit: game.timeLimit ?? 60,
        isActive: game.isActive ?? true,
      }).returning();
      return newGame;
    } catch (error) {
      console.error('Error creating mini-game:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      const newGame: MiniGame = {
        id: nanoid(),
        title: game.title,
        description: game.description,
        gameType: game.gameType,
        gameData: game.gameData,
        points: game.points ?? 10,
        timeLimit: game.timeLimit ?? 60,
        isActive: game.isActive ?? true,
        createdAt: new Date()
      };
      this.memoryGames.push(newGame);
      return newGame;
    }
  }

  async saveMiniGameScore(score: InsertMiniGameScore): Promise<MiniGameScore> {
    if (!db) {
      await this.initializeMemoryGames();
      const newScore: MiniGameScore = {
        id: nanoid(),
        gameId: score.gameId,
        playerEmail: score.playerEmail,
        playerName: score.playerName,
        score: score.score,
        maxScore: score.maxScore,
        timeSpent: score.timeSpent ?? null,
        gameData: score.gameData ?? {},
        createdAt: new Date()
      };
      this.memoryScores.push(newScore);
      return newScore;
    }

    try {
      const [newScore] = await db.insert(miniGameScores).values(score).returning();
      return newScore;
    } catch (error) {
      console.error('Error saving mini-game score:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      const newScore: MiniGameScore = {
        id: nanoid(),
        gameId: score.gameId,
        playerEmail: score.playerEmail,
        playerName: score.playerName,
        score: score.score,
        maxScore: score.maxScore,
        timeSpent: score.timeSpent ?? null,
        gameData: score.gameData ?? {},
        createdAt: new Date()
      };
      this.memoryScores.push(newScore);
      return newScore;
    }
  }

  async getMiniGameScores(gameId: string): Promise<MiniGameScore[]> {
    if (!db) {
      await this.initializeMemoryGames();
      return this.memoryScores
        .filter(score => score.gameId === gameId)
        .sort((a, b) => b.score - a.score);
    }

    try {
      const scores = await db
        .select()
        .from(miniGameScores)
        .where(eq(miniGameScores.gameId, gameId))
        .orderBy(sql`${miniGameScores.score} DESC`);
      return scores;
    } catch (error) {
      console.error('Error fetching mini-game scores:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      return this.memoryScores
        .filter(score => score.gameId === gameId)
        .sort((a, b) => b.score - a.score);
    }
  }

  async getPlayerScore(gameId: string, playerEmail: string): Promise<MiniGameScore | undefined> {
    if (!db) {
      await this.initializeMemoryGames();
      return this.memoryScores.find(score => 
        score.gameId === gameId && score.playerEmail === playerEmail
      );
    }

    try {
      const [score] = await db
        .select()
        .from(miniGameScores)
        .where(eq(miniGameScores.gameId, gameId))
        .where(eq(miniGameScores.playerEmail, playerEmail));
      return score;
    } catch (error) {
      console.error('Error fetching player score:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      return this.memoryScores.find(score => 
        score.gameId === gameId && score.playerEmail === playerEmail
      );
    }
  }

  async getTopScores(gameId: string, limit: number = 10): Promise<MiniGameScore[]> {
    if (!db) {
      await this.initializeMemoryGames();
      return this.memoryScores
        .filter(score => score.gameId === gameId)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    }

    try {
      const scores = await db
        .select()
        .from(miniGameScores)
        .where(eq(miniGameScores.gameId, gameId))
        .orderBy(sql`${miniGameScores.score} DESC`)
        .limit(limit);
      return scores;
    } catch (error) {
      console.error('Error fetching top scores:', error);
      // Fallback to memory storage
      await this.initializeMemoryGames();
      return this.memoryScores
        .filter(score => score.gameId === gameId)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    }
  }
}

export const miniGamesStorage = new MiniGamesStorage();

// Export the getAllMiniGames function for compatibility
export async function getAllMiniGames() {
  return await miniGamesStorage.getMiniGames();
}