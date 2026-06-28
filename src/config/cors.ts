import cors from "cors";

import { env, getAllowedOrigins, isOriginAllowed } from "./env";

export const corsOptions: cors.CorsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, origin ?? true);
      return;
    }

    console.warn(
      `[cors] Blocked origin: ${origin ?? "(none)"}. Allowed: ${getAllowedOrigins().join(", ")}`
    );
    callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "Origin",
  ],
  optionsSuccessStatus: 204,
};

export const corsMiddleware = cors(corsOptions);
