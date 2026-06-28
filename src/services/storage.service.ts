import fs from "fs/promises";
import https from "https";
import path from "path";

import {
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NodeHttpHandler } from "@smithy/node-http-handler";

import { env, getR2Endpoint, isR2Configured } from "../config/env";
import { AppError } from "../utils/AppError";

let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!isR2Configured()) {
    throw new AppError("R2 storage is not configured", 500, "STORAGE_NOT_CONFIGURED");
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region: "auto",
      endpoint: getR2Endpoint(),
      credentials: {
        accessKeyId: env.r2AccessKeyId,
        secretAccessKey: env.r2SecretAccessKey,
      },
      ...(env.mongodbTlsAllowInvalid && {
        requestHandler: new NodeHttpHandler({
          httpsAgent: new https.Agent({ rejectUnauthorized: false }),
        }),
      }),
    });
  }

  return s3Client;
}

function withKeyPrefix(key: string): string {
  const normalizedKey = key.replace(/^\/+/, "");
  if (!env.r2KeyPrefix) {
    return normalizedKey;
  }

  if (normalizedKey.startsWith(`${env.r2KeyPrefix}/`)) {
    return normalizedKey;
  }

  return `${env.r2KeyPrefix}/${normalizedKey}`;
}

async function ensureLocalUploadsDir(): Promise<string> {
  const uploadsPath = path.resolve(process.cwd(), env.uploadsDir);
  await fs.mkdir(uploadsPath, { recursive: true });
  return uploadsPath;
}

export async function uploadFile(
  key: string,
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  const storageKey = withKeyPrefix(key);

  if (isR2Configured()) {
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: env.r2BucketName,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );
    return storageKey;
  }

  const uploadsPath = await ensureLocalUploadsDir();
  const filePath = path.join(uploadsPath, storageKey.replace(/\//g, path.sep));
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, buffer);
  return storageKey;
}

export async function getDownloadUrl(key: string): Promise<string> {
  const storageKey = withKeyPrefix(key);

  if (isR2Configured()) {
    const command = new GetObjectCommand({
      Bucket: env.r2BucketName,
      Key: storageKey,
    });
    return getSignedUrl(getS3Client(), command, { expiresIn: 3600 });
  }

  return `/uploads/${storageKey}`;
}

export async function readFile(key: string): Promise<Buffer> {
  const storageKey = withKeyPrefix(key);

  if (isR2Configured()) {
    const response = await getS3Client().send(
      new GetObjectCommand({
        Bucket: env.r2BucketName,
        Key: storageKey,
      })
    );

    const body = response.Body;
    if (!body) {
      throw new AppError("File not found in storage", 404, "NOT_FOUND");
    }

    return Buffer.from(await body.transformToByteArray());
  }

  const uploadsPath = await ensureLocalUploadsDir();
  const filePath = path.join(uploadsPath, storageKey.replace(/\//g, path.sep));
  return fs.readFile(filePath);
}

export function buildStorageKey(
  candidateId: string,
  type: string,
  fileName: string
): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `candidates/${candidateId}/${type}/${Date.now()}-${safeName}`;
}

export async function testR2Connection(): Promise<{
  ok: boolean;
  mode: "r2" | "local";
  bucket?: string;
  endpoint?: string;
  prefix?: string;
  message: string;
}> {
  if (!isR2Configured()) {
    return {
      ok: false,
      mode: "local",
      message:
        "R2 S3 credentials missing. Set R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY (from R2 API Tokens, not cfut Cloudflare token).",
    };
  }

  const client = getS3Client();

  await client.send(
    new HeadBucketCommand({
      Bucket: env.r2BucketName,
    })
  );

  const testKey = withKeyPrefix(`health-check/${Date.now()}-connection-test.txt`);
  const testBody = Buffer.from("ROVE Hire R2 connection test");

  await client.send(
    new PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: testKey,
      Body: testBody,
      ContentType: "text/plain",
    })
  );

  const downloadedResponse = await client.send(
    new GetObjectCommand({
      Bucket: env.r2BucketName,
      Key: testKey,
    })
  );

  const downloaded = Buffer.from(
    await downloadedResponse.Body!.transformToByteArray()
  );

  return {
    ok: downloaded.toString() === testBody.toString(),
    mode: "r2",
    bucket: env.r2BucketName,
    endpoint: getR2Endpoint(),
    prefix: env.r2KeyPrefix,
    message: downloaded.toString() === testBody.toString()
      ? "R2 upload and download verified"
      : "R2 upload succeeded but download verification failed",
  };
}
