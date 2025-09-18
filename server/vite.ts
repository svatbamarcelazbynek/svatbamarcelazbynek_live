import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";

const viteLogger = createLogger();

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  console.log("🚀 Spouštím Vite dev server...");
  
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  try {
    const vite = await createViteServer({
      ...viteConfig,
      configFile: false,
      customLogger: {
        ...viteLogger,
        error: (msg, options) => {
          // Don't exit on Vite errors, just log them
          console.error("🚨 Vite error:", msg);
          if (options?.error) {
            console.error("Stack trace:", options.error.stack);
          }
        },
      },
      server: serverOptions,
      appType: "custom",
    });

    console.log("✅ Vite server vytvořen, připojujem middleware...");

    // Add Vite middleware
    app.use(vite.middlewares);
    
    // Handle all non-API routes with Vite
    app.use("*", async (req, res, next) => {
      // Skip API routes
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }

      const url = req.originalUrl;

      try {
        const clientTemplate = path.resolve(
          import.meta.dirname,
          "..",
          "client",
          "index.html",
        );

        // Check if template exists
        if (!await fs.promises.access(clientTemplate).then(() => true).catch(() => false)) {
          throw new Error(`Template not found: ${clientTemplate}`);
        }

        // always reload the index.html file from disk incase it changes
        let template = await fs.promises.readFile(clientTemplate, "utf-8");
        template = template.replace(
          `src="/src/main.tsx"`,
          `src="/src/main.tsx?v=${nanoid()}"`,
        );
        const page = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(page);
      } catch (e) {
        console.error("🚨 Chyba při renderování stránky:", e);
        vite.ssrFixStacktrace(e as Error);
        
        // Send a basic error page instead of crashing
        res.status(500).send(`
          <!DOCTYPE html>
          <html>
            <head><title>Chyba serveru</title></head>
            <body>
              <h1>Chyba při načítání stránky</h1>
              <p>Zkuste obnovit stránku za chvíli.</p>
              <button onclick="window.location.reload()">Obnovit</button>
            </body>
          </html>
        `);
      }
    });

    console.log("✅ Vite middleware úspěšně připojen");
  } catch (error) {
    console.error("❌ Chyba při vytváření Vite serveru:", error);
    throw error;
  }
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
