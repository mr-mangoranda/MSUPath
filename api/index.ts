import type { Request, Response } from "express";
import { createApiApp } from "../server/app.ts";

const app = createApiApp();

export default function handler(req: Request, res: Response) {
  const rawUrl = req.url ?? "/api";
  const parsed = new URL(rawUrl, "http://localhost");
  const rewrittenPath = parsed.searchParams.get("__path");

  if (rewrittenPath !== null) {
    parsed.searchParams.delete("__path");
    const cleanPath = rewrittenPath.replace(/^\/+/, "");
    const search = parsed.searchParams.toString();
    req.url = `/api/${cleanPath}${search ? `?${search}` : ""}`;
  } else if (!rawUrl.startsWith("/api")) {
    req.url = `/api${rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`}`;
  }

  return app(req, res);
}
