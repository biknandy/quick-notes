import fs from "node:fs";
import path from "node:path";
import { randomBytes, randomUUID } from "node:crypto";

const errorCode = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code;

/** Blocks this thread; only ever used for a few milliseconds while another command finishes a write. */
export const sleepSync = (ms: number): void => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

// Windows refuses to replace a file while another program (a virus scanner, a reader) has it open
const BUSY_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);

const renameWithRetry = (from: string, to: string): void => {
  for (let attempt = 1; ; attempt++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (error) {
      if (attempt >= 10 || !BUSY_CODES.has(errorCode(error) ?? "")) {
        throw error;
      }
      sleepSync(20);
    }
  }
};

/**
 * Replaces a file in one step: the new contents are written next to it and renamed over it,
 * so a crash or a second writer leaves either the old file or the new one, never half of each.
 */
export const writeFileAtomic = (filePath: string, data: string): void => {
  const tmp = path.join(
    path.dirname(filePath),
    `.${path.basename(filePath)}.${process.pid}-${randomBytes(6).toString("hex")}.tmp`,
  );
  let fd: number | undefined;
  try {
    fd = fs.openSync(tmp, "w");
    fs.writeFileSync(fd, data);
    try {
      fs.fsyncSync(fd);
    } catch {
      // Some file systems cannot flush; the rename below is still all-or-nothing
    }
    fs.closeSync(fd);
    fd = undefined;
    renameWithRetry(tmp, filePath);
  } catch (error) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Already closed
      }
    }
    fs.rmSync(tmp, { force: true });
    if (BUSY_CODES.has(errorCode(error) ?? "")) {
      // The file cannot be replaced right now. Writing into it directly is what every version
      // before this one did, and is better than not saving at all.
      fs.writeFileSync(filePath, data);
      return;
    }
    throw error;
  }
};

/** Removes temporary files left behind by a write that was interrupted. */
export const removeStaleTempFiles = (dir: string, olderThanMs = 60_000): void => {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names) {
    if (!name.startsWith(".") || !name.endsWith(".tmp")) {
      continue;
    }
    const filePath = path.join(dir, name);
    try {
      if (Date.now() - fs.statSync(filePath).mtimeMs > olderThanMs) {
        fs.rmSync(filePath, { force: true });
      }
    } catch {
      // Someone else removed it first
    }
  }
};

const LOCK_STALE_MS = 5_000;
const LOCK_WAIT_MS = 1_000;

// Locks this module instance already holds, so a nested call does not wait for itself
const heldLocks = new Set<string>();

const tryTakeLock = (lockPath: string): string | undefined => {
  const token = `${process.pid}-${randomUUID()}`;
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    try {
      fs.writeFileSync(lockPath, token, { flag: "wx" });
      return token;
    } catch (error) {
      if (errorCode(error) !== "EEXIST") {
        // The lock file cannot be created at all; the write that follows reports any real problem
        return undefined;
      }
    }
    try {
      if (Date.now() - fs.statSync(lockPath).mtimeMs > LOCK_STALE_MS) {
        // Left behind by a command that was closed mid-save. Renaming is atomic, so only one
        // waiter gets to clear it.
        const aside = `${lockPath}.${randomBytes(6).toString("hex")}.stale`;
        fs.renameSync(lockPath, aside);
        fs.rmSync(aside, { force: true });
      }
    } catch {
      // The lock went away between the checks; try again
    }
    if (Date.now() >= deadline) {
      return undefined;
    }
    sleepSync(2 + Math.floor(Math.random() * 8));
  }
};

const releaseLock = (lockPath: string, token: string): void => {
  try {
    // Only remove it if it is still ours: after a long pause another command may have taken it over
    if (fs.readFileSync(lockPath, "utf8") === token) {
      fs.rmSync(lockPath, { force: true });
    }
  } catch {
    // Already gone
  }
};

/**
 * Runs `fn` while holding a lock file, so the commands of this extension (open views, the
 * background sync, AI tools) take turns changing the data files. The lock is best effort:
 * after a short wait `fn` runs anyway, because a save must never fail over a lock.
 */
export const withLock = <T>(lockPath: string, fn: () => T): T => {
  if (heldLocks.has(lockPath)) {
    return fn();
  }
  const token = tryTakeLock(lockPath);
  heldLocks.add(lockPath);
  try {
    return fn();
  } finally {
    heldLocks.delete(lockPath);
    if (token) {
      releaseLock(lockPath, token);
    }
  }
};
