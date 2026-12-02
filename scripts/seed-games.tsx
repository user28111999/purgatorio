import "dotenv/config";
import {db} from "../lib/db";
import {seedLibrary} from "./seed-library";
seedLibrary().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unable to load game list.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
