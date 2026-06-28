import crypto from "crypto";

import { MagicToken } from "../models/magicToken.model";
import { env } from "../config/env";

const MAGIC_LINK_EXPIRY_DAYS = 14;

export function generateRawToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function buildMagicLinkUrl(rawToken: string): string {
  return `${env.frontendUrl}/apply/${rawToken}`;
}

export async function createMagicToken(candidateId: string) {
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + MAGIC_LINK_EXPIRY_DAYS);

  await MagicToken.create({
    candidateId,
    tokenHash,
    expiresAt,
  });

  return {
    rawToken,
    magicLink: buildMagicLinkUrl(rawToken),
    expiresAt,
  };
}

export async function findValidMagicToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const magicToken = await MagicToken.findOne({ tokenHash });

  if (!magicToken) {
    return { error: "NOT_FOUND" as const };
  }

  if (magicToken.usedAt) {
    return { error: "TOKEN_USED" as const, magicToken };
  }

  if (magicToken.expiresAt < new Date()) {
    return { error: "TOKEN_EXPIRED" as const, magicToken };
  }

  return { magicToken };
}

export async function getActiveMagicLink(candidateId: string) {
  const magicToken = await MagicToken.findOne({
    candidateId,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!magicToken) {
    return null;
  }

  return {
    expiresAt: magicToken.expiresAt,
    usedAt: magicToken.usedAt,
    isActive: true,
  };
}
