import fs from "node:fs/promises";
import path from "node:path";

const LOG_FILE = path.resolve("data/activity-log.json");

async function ensureLogFile() {
  try {
    await fs.access(LOG_FILE);
  } catch {
    await fs.mkdir(path.dirname(LOG_FILE), { recursive: true });
    await fs.writeFile(LOG_FILE, "[]", "utf8");
  }
}

export async function readActivityLogs() {
  await ensureLogFile();
  const raw = await fs.readFile(LOG_FILE, "utf8");
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function appendActivityLogs(entries) {
  const current = await readActivityLogs();
  const updated = [...entries, ...current].slice(0, 200);
  await fs.writeFile(LOG_FILE, JSON.stringify(updated, null, 2), "utf8");
  return updated;
}

export async function clearActivityLogs() {
  await ensureLogFile();
  await fs.writeFile(LOG_FILE, "[]", "utf8");
  return [];
}