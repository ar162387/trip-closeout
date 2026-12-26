// Photos are files on disk. The database only keeps their ids.
import "server-only";
import { randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const dataDir = () => process.env.DATA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "data");
const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

function file(id: string) {
  const dir = path.join(/* turbopackIgnore: true */ dataDir(), "photos");
  mkdirSync(dir, { recursive: true });
  return path.join(dir, `${id}.jpg`);
}

export const photoExists = (id: string) => isId(id) && existsSync(file(id));
export const readPhoto = async (id: string) => (photoExists(id) ? readFile(file(id)) : null);

/** Turns the photo upright, removes its location data and saves it. Throws if it is not a photo. */
export async function savePhoto(upload: Buffer): Promise<string> {
  const photo = await sharp(upload).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  const id = randomUUID();
  await writeFile(file(id), photo);
  return id;
}

export function copyPhoto(from: string): string {
  const id = randomUUID();
  copyFileSync(from, file(id));
  return id;
}
