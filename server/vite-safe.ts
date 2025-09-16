import express, { type Express } from "express";
import { type Server } from "http";

// Production-safe version of vite setup
export async function setupVite(app: Express, server: Server) {
  // Only attempt to load vite in development
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Vite setup should only be called in development mode");
  }

  try {
    // Dynamic import to prevent bundling in production
    const viteModule = await import("vite");
    const viteConfig = await import("../vite.config.js");
    const { nanoid } = await import("nanoid");
    const fs = await import("fs");
    const path = await import("path");

    // Create logger safely
    let viteLogger;
    try {
      viteLogger = viteModule.createLogger();
    } catch (error) {
      // Fallback logger if createLogger is not available
      viteLogger = {
        info: (msg: string) => console.log(`[vite] ${msg}`),
        warn: (msg: string) => console.warn(`[vite] ${msg}`),
        error: (msg: string, options?: any) => console.error(`[vite] ${msg}`),
      };
    }

    const serverOptions = {
      middlewareMode: true,
      hmr: { server },
      allowedHosts: true as const,
    };

    let vite;
    try {
      vite = await viteModule.createServer({
        ...viteConfig.default,
        configFile: false,
        customLogger: {
          ...viteLogger,
          error: (msg: string, options?: any) => {
            viteLogger.error(msg, options);
            process.exit(1);
          },
        },
        server: serverOptions,
        appType: "custom",
      });
    } catch (error) {
      console.error("Failed to create Vite server:", error);
      throw error;
    }

    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      const url = req.originalUrl;

      try {
        const clientTemplate = path.resolve(
          import.meta.dirname,
          "..",
          "client",
          "index.html",
        );

        // always reload the index.html file from disk incase it changes
        let template = await fs.promises.readFile(clientTemplate, "utf-8");
        template = template.replace(
          `src="/src/main.tsx"`,
          `src="/src/main.tsx?v=${nanoid()}"`,
        );
        const page = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(page);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } catch (error) {
    console.error("Failed to setup Vite in development mode:", error);
    throw error;
  }
}

// Production-safe log function
export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}