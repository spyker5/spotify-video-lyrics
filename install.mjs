
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";

const userdata = execFileSync(
    "spicetify",
    ["path", "userdata"],
    { encoding: "utf8" }
).trim();

const extensions = join(userdata, "Extensions");

mkdirSync(extensions, { recursive: true });

const source = resolve("dist/video-lyrics.js");
const destination = join(extensions, "video-lyrics.js");

copyFileSync(source, destination);

execFileSync(
    "spicetify",
    ["config", "extensions", "video-lyrics.js"],
    { stdio: "inherit" }
);

console.log("[Video Lyrics] Extension installed.");
console.log(destination);
