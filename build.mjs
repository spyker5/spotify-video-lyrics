
import * as esbuild from "esbuild";

const watch = process.argv.includes("--watch");

const options = {
    entryPoints: ["src/index.ts"],
    outfile: "dist/video-lyrics.js",
    bundle: true,
    minify: !watch,
    sourcemap: watch ? "inline" : false,
    platform: "browser",
    format: "iife",
    target: "es2022",
    charset: "utf8",
    logLevel: "info",
    loader: {
        ".css": "text"
    }
};

if (watch) {
    const context = await esbuild.context(options);

    await context.watch();

    console.log("[Video Lyrics] Watching for changes...");
} else {
    await esbuild.build(options);

    console.log("[Video Lyrics] Build completed.");
}
