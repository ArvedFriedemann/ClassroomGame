import { mkdirSync, renameSync, writeFileSync } from "fs";
import { writeFile, rename, readFile, mkdir } from "fs/promises";
import path from "path";

export async function saveJSON(file: string, data: unknown): Promise<void> {
    await mkdir(path.dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await rename(tmp, file);          // atomic — never a half-written file
}

export async function loadJSON<A>(file: string, fallback: A): Promise<A> {
    try { return JSON.parse(await readFile(file, "utf8")) as A }
    catch { return fallback }         // missing or corrupt → start fresh
}

/** Collapses a burst of changes into one write. */
export function debouncedSaver(file: string, get: () => unknown, ms = 1000) {
    let timer: NodeJS.Timeout | null = null;
    const flushSync = () => {
        if (timer) { clearTimeout(timer); timer = null; }
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify(get(), null, 2), "utf8");
        // renameSync(file + ".tmp", file);
    };
    const schedule = () => {
        if (timer) return;
        timer = setTimeout(() => {
            timer = null;
            saveJSON(file, get()).catch(e => console.error("save failed", file, e));
        }, ms);
    };
    return Object.assign(schedule, { flushSync });
}