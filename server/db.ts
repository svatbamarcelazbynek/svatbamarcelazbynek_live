import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzleNode } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
const { Pool: NodePool } = pkg;
import ws from "ws";
import * as schema from "../shared/schema";

// Configure Neon for better stability
neonConfig.webSocketConstructor = ws;
neonConfig.useSecureWebSocket = true;
neonConfig.pipelineConnect = false;
neonConfig.pipelineTLS = false;

interface DatabaseConnection {
  pool: Pool | InstanceType<typeof NodePool> | null;
  db: any;
  name: string;
  isHealthy: boolean;
  lastHealthCheck: Date;
  connectionAttempts: number;
  maxConnectionAttempts: number;
}

// Optimized connection pool configurations
function createNeonPool(url: string): Pool {
  return new Pool({
    connectionString: url,
    // Connection pooling settings optimized for Neon
    max: 5, // Reduced max connections for Neon's limits
    min: 0, // No minimum connections to prevent idle timeouts
    idleTimeoutMillis: 300000, // 5 minutes idle timeout
    connectionTimeoutMillis: 10000, // 10 seconds connection timeout
    
    // Neon-specific optimizations
    allowExitOnIdle: true, // Allow pool to close when idle
    maxUses: 7500, // Limit connection reuse to prevent long-lived connections
    
    // Error handling
    application_name: 'wedding-app',
    statement_timeout: 30000, // 30 seconds per statement
    query_timeout: 30000, // 30 seconds per query
    
    // Additional stability settings
    keepAlive: false, // Disable keep-alive to prevent timeouts
    ssl: true // Enable secure TLS with certificate verification
  });
}

function createNodePool(url: string, ssl = true): InstanceType<typeof NodePool> {
  return new NodePool({
    connectionString: url,
    max: 10,
    min: 1,
    idleTimeoutMillis: 60000,
    connectionTimeoutMillis: 5000,
    ssl: ssl ? true : false // Enable secure TLS with proper certificate verification
  });
}

// Enhanced function for creating database connection with better error handling
async function createDatabaseConnectionWithHealthCheck(): Promise<DatabaseConnection> {
  const connections = [
    {
      name: 'Neon',
      url: process.env.DATABASE_URL,
      condition: (url: string) => url?.includes('neon.tech'),
      createPool: (url: string) => createNeonPool(url),
      createDb: (pool: Pool) => drizzle({ client: pool, schema }),
      retryAttempts: 3
    },
    {
      name: 'Replit PostgreSQL', 
      url: process.env.DATABASE_URL,
      condition: (url: string) => url && !url.includes('neon.tech'),
      createPool: (url: string) => createNodePool(url, true),
      createDb: (pool: InstanceType<typeof NodePool>) => drizzleNode(pool, { schema }),
      retryAttempts: 2
    },
    {
      name: 'Supabase',
      url: process.env.SUPABASE_DATABASE_URL,
      condition: (url: string) => !!url,
      createPool: (url: string) => createNodePool(url, true),
      createDb: (pool: InstanceType<typeof NodePool>) => drizzleNode(pool, { schema }),
      retryAttempts: 2
    }
  ];

  for (const config of connections) {
    if (!config.url || !config.condition(config.url)) continue;
    
    console.log(`🔗 Trying to connect to ${config.name}...`);
    
    for (let attempt = 1; attempt <= config.retryAttempts; attempt++) {
      try {
        const pool = config.createPool(config.url);
        const db = config.createDb(pool as any);
        
        // Add error event handlers to prevent crashes
        if ('on' in pool) {
          pool.on('error', (err: any) => {
            console.warn(`⚠️ ${config.name} pool error:`, err.message);
          });
        }
        
        // Quick health check with timeout
        const healthCheckPromise = db.execute('SELECT 1');
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Health check timeout')), 5000);
        });
        
        await Promise.race([healthCheckPromise, timeoutPromise]);
        console.log(`✅ Successfully connected to ${config.name} (attempt ${attempt})`);
        
        return {
          pool,
          db,
          name: config.name,
          isHealthy: true,
          lastHealthCheck: new Date(),
          connectionAttempts: attempt,
          maxConnectionAttempts: config.retryAttempts
        };
      } catch (error: any) {
        console.warn(`⚠️ ${config.name} connection attempt ${attempt}/${config.retryAttempts} failed:`, error.message);
        if (attempt === config.retryAttempts) {
          console.error(`❌ ${config.name} unavailable after ${config.retryAttempts} attempts`);
        } else {
          // Wait before retry
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
      }
    }
  }

  console.log("⚠️ No database available - using in-memory storage");
  return {
    pool: null,
    db: null,
    name: 'In-Memory',
    isHealthy: false,
    lastHealthCheck: new Date(),
    connectionAttempts: 0,
    maxConnectionAttempts: 0
  };
}

// Safe synchronous wrapper that won't crash the app
function createDatabaseConnection(): DatabaseConnection {
  try {
    // Pro inicializaci použijeme první dostupnou databázi
    if (process.env.DATABASE_URL) {
      console.log("🔗 Connecting to primary database...");
      
      if (process.env.DATABASE_URL.includes('neon.tech')) {
        const neonPool = createNeonPool(process.env.DATABASE_URL);
        const neonDb = drizzle({ client: neonPool, schema });
        
        // Add error handlers to prevent crashes
        neonPool.on('error', (err: any) => {
          console.warn('⚠️ Neon pool error:', err.message);
        });
        
        return {
          pool: neonPool,
          db: neonDb,
          name: 'Neon',
          isHealthy: true,
          lastHealthCheck: new Date(),
          connectionAttempts: 1,
          maxConnectionAttempts: 3
        };
      } else {
        const nodePool = createNodePool(process.env.DATABASE_URL, true);
        const nodeDb = drizzleNode(nodePool, { schema });
        
        nodePool.on('error', (err: any) => {
          console.warn('⚠️ PostgreSQL pool error:', err.message);
        });
        
        return {
          pool: nodePool,
          db: nodeDb,
          name: 'Replit PostgreSQL',
          isHealthy: true,
          lastHealthCheck: new Date(),
          connectionAttempts: 1,
          maxConnectionAttempts: 2
        };
      }
    }

    if (process.env.SUPABASE_DATABASE_URL) {
      console.log("🔗 Connecting to fallback database (Supabase)...");
      const supabasePool = createNodePool(process.env.SUPABASE_DATABASE_URL, true);
      const supabaseDb = drizzleNode(supabasePool, { schema });
      
      supabasePool.on('error', (err: any) => {
        console.warn('⚠️ Supabase pool error:', err.message);
      });
      
      return {
        pool: supabasePool,
        db: supabaseDb,
        name: 'Supabase',
        isHealthy: true,
        lastHealthCheck: new Date(),
        connectionAttempts: 1,
        maxConnectionAttempts: 2
      };
    }
  } catch (error: any) {
    console.warn("⚠️ Database connection initialization error:", error.message);
  }

  console.log("⚠️ No database available - application will use in-memory storage");
  return {
    pool: null,
    db: null,
    name: 'In-Memory',
    isHealthy: false,
    lastHealthCheck: new Date(),
    connectionAttempts: 0,
    maxConnectionAttempts: 0
  };
}

// Create connection with error handling
let connection: DatabaseConnection;
try {
  connection = createDatabaseConnection();
} catch (error: any) {
  console.error('❌ Critical error during database initialization:', error.message);
  connection = {
    pool: null,
    db: null,
    name: 'In-Memory-Fallback',
    isHealthy: false,
    lastHealthCheck: new Date(),
    connectionAttempts: 0,
    maxConnectionAttempts: 0
  };
}

export let pool = connection.pool;
export let db = connection.db;
export let dbName = connection.name;
export let dbConnection = connection;

// Enhanced database connection testing with proper error handling
export async function testDatabaseConnection(): Promise<boolean> {
  if (!db || !dbConnection.isHealthy) {
    return false;
  }
  
  try {
    // Quick health check with timeout
    const testPromise = db.execute('SELECT 1');
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Connection test timeout')), 3000);
    });
    
    await Promise.race([testPromise, timeoutPromise]);
    
    // Update connection health status
    dbConnection.isHealthy = true;
    dbConnection.lastHealthCheck = new Date();
    
    console.log(`✅ Database connection to ${dbName} is healthy`);
    return true;
  } catch (error: any) {
    console.warn(`⚠️ Database connection to ${dbName} failed:`, error.message);
    
    // Mark connection as unhealthy but don't crash
    dbConnection.isHealthy = false;
    dbConnection.lastHealthCheck = new Date();
    
    return false;
  }
}

// Enhanced fallback database switching with proper state management
export async function switchToFallbackDatabase(): Promise<boolean> {
  console.log('🔄 Switching to fallback database...');
  
  try {
    // Close existing connection gracefully
    if (pool && 'end' in pool) {
      try {
        await pool.end();
        console.log('🔗 Old connection closed');
      } catch (error: any) {
        console.warn('⚠️ Error closing connection:', error.message);
      }
    }
    
    const newConnection = await createDatabaseConnectionWithHealthCheck();
    
    if (newConnection.db && newConnection.name !== dbName) {
      // Update global variables safely
      pool = newConnection.pool;
      db = newConnection.db;
      dbName = newConnection.name;
      dbConnection = newConnection;
      
      // Update exports
      Object.assign(exports, {
        pool: newConnection.pool,
        db: newConnection.db,
        dbName: newConnection.name,
        dbConnection: newConnection
      });
      
      console.log(`✅ Successfully switched to ${newConnection.name}`);
      return true;
    } else if (!newConnection.db) {
      // Fall back to in-memory mode
      console.log('💾 Switching to in-memory mode');
      pool = null;
      db = null;
      dbName = 'In-Memory-Fallback';
      dbConnection = newConnection;
      
      Object.assign(exports, {
        pool: null,
        db: null,
        dbName: 'In-Memory-Fallback',
        dbConnection: newConnection
      });
      
      return true;
    }
    
    return false;
  } catch (error: any) {
    console.error('❌ Failed to switch to fallback database:', error.message);
    
    // Force fallback to in-memory mode to prevent crashes
    pool = null;
    db = null;
    dbName = 'In-Memory-Emergency';
    dbConnection.isHealthy = false;
    
    Object.assign(exports, {
      pool: null,
      db: null,
      dbName: 'In-Memory-Emergency',
      dbConnection
    });
    
    console.log('💾 Emergency mode: in-memory storage');
    return true; // Return true because we successfully fell back
  }
}

// Smart database health monitoring that doesn't interfere with connections
let healthMonitoringInterval: NodeJS.Timeout | null = null;
let lastHealthCheck = 0;
const HEALTH_CHECK_INTERVAL = 120000; // 2 minutes (less frequent)
const MIN_CHECK_INTERVAL = 30000; // Minimum 30 seconds between checks

export function startDatabaseHealthMonitoring() {
  // Clear any existing interval
  if (healthMonitoringInterval) {
    clearInterval(healthMonitoringInterval);
  }
  
  healthMonitoringInterval = setInterval(async () => {
    const now = Date.now();
    
    // Skip if we just checked recently
    if (now - lastHealthCheck < MIN_CHECK_INTERVAL) {
      return;
    }
    
    // Only check if connection is marked as healthy or it's been a while
    if (dbConnection.isHealthy || now - lastHealthCheck > HEALTH_CHECK_INTERVAL) {
      lastHealthCheck = now;
      
      try {
        const isHealthy = await testDatabaseConnection();
        if (!isHealthy && dbConnection.name !== 'In-Memory-Fallback') {
          console.log('🚨 Database unavailable, trying fallback...');
          await switchToFallbackDatabase();
        }
      } catch (error: any) {
        console.warn('⚠️ Health check error:', error.message);
        // Don't retry immediately, wait for next interval
      }
    }
  }, 60000); // Check every minute, but with smart skipping
}

export function stopDatabaseHealthMonitoring() {
  if (healthMonitoringInterval) {
    clearInterval(healthMonitoringInterval);
    healthMonitoringInterval = null;
    console.log('🚫 Health monitoring stopped');
  }
}

// Graceful shutdown function
export async function gracefulDatabaseShutdown() {
  console.log('🔄 Closing database connections...');
  
  stopDatabaseHealthMonitoring();
  
  if (pool && 'end' in pool) {
    try {
      await pool.end();
      console.log('✅ Database connections closed successfully');
    } catch (error: any) {
      console.warn('⚠️ Error closing database:', error.message);
    }
  }
}

// Connection status reporting
export function getDatabaseStatus() {
  return {
    name: dbName,
    isHealthy: dbConnection.isHealthy,
    lastHealthCheck: dbConnection.lastHealthCheck,
    connectionAttempts: dbConnection.connectionAttempts,
    maxConnectionAttempts: dbConnection.maxConnectionAttempts,
    hasPool: !!pool,
    hasDb: !!db
  };
}