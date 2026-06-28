import app from "./app";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { env, getAllowedOrigins, validateEnv } from "./config/env";
import { ensureDefaultHrUser } from "./controllers/auth.controller";

async function bootstrap(): Promise<void> {
  try {
    validateEnv();
    await connectDatabase();
    await ensureDefaultHrUser();

    console.log(`CORS allowed origins: ${getAllowedOrigins().join(", ")}`);

    const server = app.listen(env.port, () => {
      console.log(`ROVE Hire API running on http://localhost:${env.port}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on("SIGINT", () => void shutdown("SIGINT"));
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

void bootstrap();
