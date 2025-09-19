import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
// Dynamic import for Vite functionality to avoid bundling in production

// Local log function to avoid importing from vite.ts
function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}
import { initializeDefaultChallenges } from "./init-challenges";
import { initializeDefaultMiniGames } from "./init-mini-games";
import { testDatabaseConnection, dbName, startDatabaseHealthMonitoring, gracefulDatabaseShutdown, getDatabaseStatus, switchToFallbackDatabase } from "./db";
import { initializeDatabase } from "./init-database";
import { initializeSecrets } from "./init-secrets";
import { storage } from "./storage";
import { getAllMiniGames } from "./mini-games-storage";

// Global error handlers to prevent app crashes
process.on('uncaughtException', async (error) => {
  console.error('🚨 Uncaught Exception:', error);
  console.log('🔧 Attempting to continue running...');

  // Don't exit immediately, just log the error
  // The app should continue running
});

process.on('unhandledRejection', async (reason, promise) => {
  console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
  console.log('🔧 Attempting to continue running...');

  // For database-related rejections, try to switch to fallback
  if (reason && typeof reason === 'object' && 'message' in reason) {
    const message = (reason as any).message;
    if (message.includes('terminating connection') || 
        message.includes('connection') || 
        message.includes('database')) {
      console.log('🔄 Database error detected, attempting fallback...');
      try {
        await switchToFallbackDatabase();
      } catch (fallbackError: any) {
        console.warn('⚠️ Fallback failed:', fallbackError.message);
      }
    }
  }
});

process.on('SIGTERM', async () => {
  console.log('📴 SIGTERM received, shutting down gracefully');
  await gracefulDatabaseShutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('📴 SIGINT received, shutting down gracefully');
  await gracefulDatabaseShutdown();
  process.exit(0);
});

const app = express();

// CORS configuration
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Add request logging for debugging
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`${req.method} ${req.path} - ${new Date().toISOString()}`);
  }
  next();
});

// Initialize admin user
async function initializeAdminUser() {
  const adminEmail = process.env.ADMIN_EMAIL || `${process.env.REPL_OWNER}@admin.local` || 'zbkocian@seznam.com';
  try {
    const existingAdmin = await storage.getAuthUserByEmail(adminEmail);
    if (!existingAdmin) {
      await storage.createAuthUser({
        email: adminEmail,
        firstName: 'Admin',
        lastName: 'User',
        passwordHash: ''
      });
      console.log(`✅ Created admin account: ${adminEmail}`);
    } else {
      console.log(`✅ Admin account already exists: ${adminEmail}`);
    }
  } catch (error: any) {
    console.error('Failed to initialize admin user:', error.message);
  }
}

// Security headers middleware
app.use((req, res, next) => {
  // Force HTTPS in production (exempt health checks)
  if (process.env.NODE_ENV === 'production' && req.path !== '/health' && req.header('x-forwarded-proto') !== 'https') {
    return res.redirect(`https://${req.header('host')}${req.url}`);
  }

  // Security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Content Security Policy
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://replit.com https://fonts.googleapis.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self'"
  ].join('; '));

  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;

      // Only log response data in development and sanitize sensitive data
      if (capturedJsonResponse && process.env.NODE_ENV === 'development') {
        const sanitizedResponse = { ...capturedJsonResponse };

        // Remove sensitive fields from logs
        if (sanitizedResponse.email) sanitizedResponse.email = '***@***.***';
        if (sanitizedResponse.access_token) sanitizedResponse.access_token = '[REDACTED]';
        if (sanitizedResponse.refresh_token) sanitizedResponse.refresh_token = '[REDACTED]';
        if (sanitizedResponse.id && sanitizedResponse.id.length > 10) {
          sanitizedResponse.id = sanitizedResponse.id.substring(0, 6) + '***';
        }

        logLine += ` :: ${JSON.stringify(sanitizedResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Health check endpoint for deployment monitoring
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    env: process.env.NODE_ENV || 'development'
  });
});

(async () => {
  // Zkontroluj a inicializuj SECRETS
  const secretsReady = await initializeSecrets();
  if (!secretsReady) {
    console.log("❌ Server se nespustí bez povinných SECRETS");
    process.exit(1);
  }

  // Register all API routes
  console.log("🔄 Registering API routes...");
  await registerRoutes(app);
  console.log("✅ API routes registered successfully");

  // Enhanced database connection testing with fallback
  let dbConnected = false;
  try {
    dbConnected = await testDatabaseConnection();
    if (dbConnected) {
      console.log(`🗄️  Databáze (${dbName}) je připravena`);
    } else {
      console.log("🗄️  Primární databáze nedostupná, zkouším záložní...");

      // Try to switch to fallback database
      const fallbackSuccess = await switchToFallbackDatabase();
      if (fallbackSuccess) {
        console.log("🗄️  Záložní databáze/in-memory storage je připraven");
        dbConnected = true;
      } else {
        console.log("⚠️  Pouze in-memory storage je dostupný");
      }
    }
  } catch (error: any) {
    console.warn("⚠️  Chyba při testování databáze:", error.message);
    console.log("💾  Pokračování s in-memory storage");
  }

  // Spustit monitoring databáze pro automatické přepínání (pouze pokud máme databázi)
  if (dbConnected && dbName !== 'In-Memory-Fallback') {
    startDatabaseHealthMonitoring();
    console.log("👥  Databázový health monitoring spuštěn");
  }

  // Ověř komponenty před inicializací
  const { verifyAllComponents } = await import("./verify-components");
  const componentsReady = await verifyAllComponents();

  if (!componentsReady) {
    console.log("⚠️  Některé komponenty chybí, pokračuji s omezenou funkcionalitou");
  }

  // Inicializuj výchozí fotovýzvy a mini-hry s robust error handling
  try {
    await initializeDefaultChallenges();
    console.log("✅ Fotovýzvy inicializovány");
  } catch (error: any) {
    console.error("⚠️ Chyba při inicializaci fotovýzev:", error.message);
    if (error.message.includes('connection') || error.message.includes('database')) {
      console.log("🔄 Databázová chyba - zkouším záložní režim");
      try {
        await switchToFallbackDatabase();
      } catch (fbError: any) {
        console.warn('⚠️ Fallback selhal, pokračuji s in-memory:', fbError.message);
      }
    }
  }

  try {
    await initializeDefaultMiniGames();
    console.log("✅ Mini-hry inicializovány");
  } catch (error: any) {
    console.error("⚠️ Chyba při inicializaci mini-her:", error.message);
    if (error.message.includes('connection') || error.message.includes('database')) {
      console.log("🔄 Databázová chyba - zkouším záložní režim");
      try {
        await switchToFallbackDatabase();
      } catch (fbError: any) {
        console.warn('⚠️ Fallback selhal, pokračuji s in-memory:', fbError.message);
      }
    }
  }

  // Kompletní verifikace inicializace s error handling
  try {
    await verifyInitialization();
  } catch (error: any) {
    console.error('⚠️ Chyba při verifikaci inicializace:', error.message);
    console.log('🔧 Pokračuji ve spuštění...');
  }


  // Enhanced error handling middleware that doesn't crash the app
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    // Log error details for debugging
    console.error('🚨 Server error:', {
      status,
      message,
      url: _req.url,
      method: _req.method,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });

    res.status(status).json({ 
      message,
      error: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });

    // Don't rethrow the error to prevent app crashes
    // Instead, just log it
    if (status >= 500) {
      console.error('🔴 Critical error logged but app continues running');
    }
  });

  // Setup static files in production
  if (process.env.NODE_ENV === "production") {
    const { serveStatic } = await import("./serve-static");
    serveStatic(app);
  }

  // Port configuration - simple for production, flexible for development
  const basePort = Number(process.env.PORT || 5000);
  const host = '0.0.0.0';
  
  let port = basePort;
  
  // In development, try alternative ports if base port is in use
  if (process.env.NODE_ENV === 'development') {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const testPort = basePort + attempt;
        await new Promise<void>((resolve, reject) => {
          const testServer = app.listen(testPort, host, () => {
            testServer.close(() => {
              port = testPort;
              resolve();
            });
          });
          testServer.on('error', reject);
        });
        break;
      } catch (error: any) {
        if (error.code === 'EADDRINUSE' && attempt < 4) {
          continue;
        } else if (attempt === 4) {
          console.error('❌ Unable to find available port after 5 attempts');
          process.exit(1);
        } else {
          throw error;
        }
      }
    }
  }

  const server = app.listen(port, host, (error?: Error) => {
    if (error) {
      console.error(`❌ Failed to start server on port ${port}:`, error.message);
      process.exit(1);
    }
    console.log(`✅ Server running on http://${host}:${port}`);
    if (process.env.NODE_ENV === 'development') {
      console.log(`🌐 Access your application at: http://localhost:${port}`);
    }
  });

  server.on('error', async (error: any) => {
    // Handle non-port-binding errors
    console.error('❌ Server error:', error);
    // Try to continue running for non-critical errors
    if (error.code === 'ECONNRESET' || error.code === 'EPIPE') {
      console.log('🔄 Connection error, but server continues running');
      return;
    }
    await gracefulDatabaseShutdown();
    process.exit(1);
  });

  // Simple Vite setup for development only
  if (process.env.NODE_ENV === "development") {
    try {
      console.log("🚀 Setting up Vite dev server...");
      // Use eval-based dynamic import to prevent static analysis from following the path
      const viteModule = await (0, eval)("import('./vite')").catch(() => {
        console.warn("⚠️ Vite module not available in production build");
        return null;
      });
      
      if (viteModule && viteModule.setupVite) {
        await viteModule.setupVite(app, server);
        console.log("✅ Vite dev server ready");
        console.log(`🌐 Frontend available at http://localhost:${port}`);
      } else {
        console.log("⚠️ Vite setup skipped - module not available");
      }
    } catch (error: any) {
      console.error("❌ Vite setup failed:", error.message);
      console.log("🔧 API endpoints still available");
    }
  }
})().catch(async (error) => {
  console.error('🚨 Critical startup error:', error);
  console.log('🚫 Performing graceful shutdown...');

  try {
    await gracefulDatabaseShutdown();
  } catch (shutdownError: any) {
    console.error('❌ Error during shutdown:', shutdownError.message);
  }

  process.exit(1);
});

async function verifyInitialization() {
  console.log("🔍 Ověřuji kompletnost inicializace...");

  const issues = [];

  try {
    // Check database connection
    const challengesCount = await storage.getQuestChallenges();
    if (challengesCount.length === 0) {
      issues.push("❌ Žádné fotovýzvy v databázi");
    } else {
      console.log(`✅ Fotovýzvy: ${challengesCount.length} načteno`);
    }

    // Check mini games
    const gamesCount = await getAllMiniGames();
    if (gamesCount.length === 0) {
      issues.push("❌ Žádné mini-hry v databázi");
    } else {
      console.log(`✅ Mini-hry: ${gamesCount.length} načteno`);
    }

    // Check admin user
    const adminEmail = process.env.ADMIN_EMAIL || `${process.env.REPL_OWNER}@admin.local`;
    const adminUser = await storage.getAuthUserByEmail(adminEmail);
    if (!adminUser) {
      issues.push("❌ Admin uživatel neexistuje");
    } else {
      console.log(`✅ Admin uživatel: ${adminEmail}`);
    }

    // Check upload directory
    const fs = await import('fs');
    const path = await import('path');
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
      console.log("✅ Upload složka vytvořena");
    } else {
      console.log("✅ Upload složka existuje");
    }

    // Check client build
    const clientDir = path.join(process.cwd(), 'client');
    if (!fs.existsSync(clientDir)) {
      issues.push("❌ Client složka neexistuje");
    } else {
      console.log("✅ Client aplikace je dostupná");
    }

    if (issues.length > 0) {
      console.log("\n⚠️  Nalezeny problémy při inicializaci:");
      issues.forEach(issue => console.log(issue));
      console.log("\n🔧 Pokračuji ve spuštění, ale některé funkce nemusí fungovat...");
    } else {
      console.log("\n🎉 Všechny komponenty úspěšně inicializovány!");
      console.log("📱 Aplikace je připravena k použití");
    }

  } catch (error) {
    console.error("❌ Chyba při verifikaci inicializace:", error);
    console.log("🔧 Pokračuji ve spuštění s možnými omezeními...");
  }
}