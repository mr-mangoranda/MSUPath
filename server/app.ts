import "dotenv/config";
import express, { type Express } from "express";
import { createApiRouter } from "./routes/apiRoutes.ts";

export function createApiApp(): Express {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "256kb" }));
  app.use("/api", createApiRouter());
  return app;
}
