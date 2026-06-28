import path from "path";

import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";

import { corsMiddleware } from "./config/cors";
import { swaggerSpec } from "./config/swagger";
import { env, getAllowedOrigins } from "./config/env";
import { errorHandler } from "./middleware/error.middleware";
import { notFoundHandler } from "./middleware/notFound.middleware";
import routes from "./routes";

const app = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(corsMiddleware);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.resolve(process.cwd(), env.uploadsDir)));

app.get("/health", (_req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      allowedOrigins: getAllowedOrigins(),
    },
  });
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/api/docs.json", (_req, res) => {
  res.json(swaggerSpec);
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skip: (req) => req.method === "OPTIONS",
  message: {
    success: false,
    error: {
      message: "Too many login attempts, please try again later",
      code: "RATE_LIMIT",
    },
  },
});

const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  skip: (req) => req.method === "OPTIONS",
  message: {
    success: false,
    error: {
      message: "Too many requests, please try again later",
      code: "RATE_LIMIT",
    },
  },
});

app.use("/auth/login", authLimiter);
app.use("/apply", publicLimiter);
app.use(routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
