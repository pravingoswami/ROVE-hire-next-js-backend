import dotenv from "dotenv";

dotenv.config();

import { testR2Connection } from "../services/storage.service";
import { getR2Endpoint, getStorageMode, isR2Configured } from "../config/env";

async function main(): Promise<void> {
  console.log("Storage mode:", getStorageMode());
  console.log("R2 endpoint:", getR2Endpoint() || "(not set)");
  console.log("R2 configured:", isR2Configured());

  try {
    const result = await testR2Connection();
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    console.error("R2 test failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

void main();
