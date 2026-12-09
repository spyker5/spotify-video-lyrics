import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

// Run with Chromium on PATH, or set CHROMIUM_EXECUTABLE to its executable.
const browser = process.env.CHROMIUM_EXECUTABLE || "chromium";
const directory = mkdtempSync(join(tmpdir(), "spotify-native-lyrics-"));
const { outputFiles } = await build({
    stdin: {
        contents: 'export * from "./src/native-lyrics"; export * from "./src/settings";',
        resolveDir: process.cwd()
    }, bundle: true, write: false, format: "iife", globalName: "lyricsExtension", platform: "browser"
});

function browserTests() {
    const { initializeNativeLyricsTranslation, refreshNativeLyricsTranslation, updateSettings } = lyricsExtension;
    const checks = [];
    const assert = (condition, message) => { if (!condition) throw new Error(message); };
    const settle = () => new Promise(resolve => setTimeout(resolve, 30));
    const rows = () => [...document.querySelectorAll(".MFEBmMwUCW5Qmg8VwGim")];
    const translated = () => [...document.querySelectorAll("[data-svl-translation]")];
    const toolbar = () => document.querySelector('[data-svl-owned="controls"]');
    const controls = () => ({ toggle: toolbar().querySelector("button"), language: toolbar().querySelector("select") });
    const fixture = document.querySelector("main");
    function showLyrics(texts = ["Good morning", "World", "Good morning", "♪"]) {
        fixture.innerHTML = '<div class="t3jTARRdoLQZ0LowMbxg"><div class="rows"></div></div>';
        for (const text of texts) {
            const row = document.createElement("div");
            row.className = "MFEBmMwUCW5Qmg8VwGim xp5WpqjB3u9hFHWKn2aE";
            const original = document.createElement("div");
            original.className = "tUO1WBVA3vpkKoCsTCU_";
            original.textContent = text;
            row.append(original);
            fixture.querySelector(".rows").append(row);
        }
        refreshNativeLyricsTranslation();
    }
    const calls = [];
    const response = text => Response.json([[[text]], null, "en"]);
    let respond = url => response(url.searchParams.get("q").split("\n").map(text => `${url.searchParams.get("tl")}:${text}`).join("\n"));
    window.fetch = async (value, options) => {
        const url = new URL(value);
        calls.push({ url, signal: options.signal });
        return respond(url);
    };
    window.Spicetify = { Player: { data: { item: {
        uri: "spotify:track:first", mediaType: "audio", metadata: { title: "First", artist_name: "Artist" }
    } }, getProgress: () => 0 } };

    async function run(name, check) {
        await check();
        checks.push(name);
    }
    (async () => {
        updateSettings({ translationEnabled: false, translationLanguage: "pt" });
        showLyrics();
        initializeNativeLyricsTranslation();
        await run("audio-only lyrics get controls; disabled means no requests", async () => {
            await settle();
            assert(calls.length === 0, "Translation ran while disabled");
            assert(toolbar() && controls().language.options.length === 12, "Missing controls or languages");
            assert(controls().toggle.getAttribute("aria-pressed") === "false", "Wrong initial toggle state");
        });
        await run("toggle translates every verse and preserves originals, timing clicks and inherited highlight", async () => {
            let clicked = false;
            rows()[0].addEventListener("click", () => { clicked = true; });
            controls().toggle.click();
            await settle();
            assert(translated().length === 3, "Expected one translation per non-musical row");
            assert(translated()[0].textContent === "pt:Good morning", "Wrong translation");
            assert(rows()[0].firstElementChild.textContent === "Good morning", "Original changed");
            assert(translated()[0].parentElement === rows()[0], "Translation is outside lyric row");
            assert(translated()[0].style.fontSize === "0.6em", "Translation should use a smaller font");
            assert(translated()[0].style.color === "inherit", "Highlight color should be inherited");
            rows()[0].click();
            assert(clicked, "Native seeking click stopped working");
            assert(calls[0].url.searchParams.get("q") === "Good morning\nWorld", "Duplicates or musical symbols were sent");
            assert(JSON.parse(localStorage.getItem("spotify-video-lyrics:settings")).translationEnabled, "Toggle not saved");
        });
        await run("target language updates every translation and persists", async () => {
            controls().language.value = "de";
            controls().language.dispatchEvent(new Event("change"));
            assert(translated().length === 0, "Old-language translations remained during loading");
            await settle();
            assert(translated().every(node => node.textContent.startsWith("de:")), "Wrong target language");
            assert(translated()[0].lang === "de", "Missing target language attribute");
            assert(JSON.parse(localStorage.getItem("spotify-video-lyrics:settings")).translationLanguage === "de", "Language not saved");
        });
        await run("Spotify row replacement restores translation without another request", async () => {
            const count = calls.length;
            const replacement = rows()[0].cloneNode(true);
            replacement.querySelector("[data-svl-translation]").remove();
            rows()[0].replaceWith(replacement);
            await settle();
            assert(rows()[0].querySelector("[data-svl-translation]")?.textContent === "de:Good morning", "Rerender lost translation");
            assert(calls.length === count, "Rerender made duplicate requests");
        });
        await run("disabling removes all translations and keeps originals and controls", async () => {
            controls().toggle.click();
            await settle();
            assert(translated().length === 0, "Translations survived disable");
            assert(rows().length === 4 && toolbar(), "Disabling removed native lyrics or controls");
        });
        await run("changing track aborts pending work and ignores a late response", async () => {
            let resolveOld;
            respond = () => new Promise(resolve => { resolveOld = resolve; });
            showLyrics(["Old pending verse"]);
            controls().toggle.click();
            const signal = calls.at(-1).signal;
            window.Spicetify.Player.data.item.uri = "spotify:track:second";
            respond = url => response(`de:${url.searchParams.get("q")}`);
            showLyrics(["New verse"]);
            await settle();
            assert(signal.aborted, "Previous request was not aborted");
            resolveOld(response("Stale translation"));
            await settle();
            assert(translated()[0].textContent === "de:New verse", "Stale translation appeared");
        });
        await run("errors keep originals, show retry and recover", async () => {
            respond = () => new Response("Unavailable", { status: 503 });
            showLyrics(["Retry verse"]);
            await settle();
            assert(rows()[0].firstElementChild.textContent === "Retry verse", "Error changed original");
            const retry = toolbar().querySelectorAll("button")[1];
            assert(!retry.hidden && toolbar().textContent.includes("503"), "Missing error and retry");
            respond = () => response("Recovered");
            retry.click();
            await settle();
            assert(translated()[0].textContent === "Recovered" && retry.hidden, "Retry did not recover");
        });
        await run("injected markup stays text and legacy Spicetify rows are supported", async () => {
            respond = () => response('<img src=x onerror="window.unsafe=true">');
            fixture.innerHTML = '<div class="lyrics-lyricsContent-syncLyricsContent"><div class="lyrics-lyricsContent-lyric">Legacy verse</div></div>';
            refreshNativeLyricsTranslation();
            await settle();
            assert(translated()[0].textContent.startsWith("<img"), "Translation text changed");
            assert(!fixture.querySelector("img") && !window.unsafe, "Translation inserted HTML");
            refreshNativeLyricsTranslation();
            assert(!calls.at(-1).url.searchParams.get("q").includes("<img"), "Own translation was read as a source verse");
        });
        await run("closing lyrics removes controls and cancels pending work", async () => {
            respond = () => new Promise(() => {});
            showLyrics(["Closing pending verse"]);
            const signal = calls.at(-1).signal;
            fixture.replaceChildren();
            refreshNativeLyricsTranslation();
            assert(signal.aborted, "Closing lyrics did not abort request");
            assert(!toolbar() && translated().length === 0, "Closing lyrics left UI behind");
        });
        document.querySelector("#result").textContent = JSON.stringify({ passed: checks });
    })().catch(error => {
        document.querySelector("#result").textContent = JSON.stringify({ passed: checks, error: error.stack });
    });
}

let browserProcess;
let send;
try {
    const file = join(directory, "test.html");
    writeFileSync(file, `<!doctype html><html lang="pt"><meta charset="utf-8"><main></main><pre id="result">pending</pre><script>${Buffer.from(outputFiles[0].contents).toString()}\n(${browserTests.toString()})();</script></html>`);
    browserProcess = spawn(browser, [
        "--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
        "--disable-background-networking", "--no-first-run", "--no-default-browser-check",
        `--user-data-dir=${join(directory, "profile")}`, "--remote-debugging-pipe", "about:blank"
    ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
    let diagnostic = "";
    browserProcess.stderr.on("data", data => { diagnostic += data.toString(); });
    const pending = new Map();
    let sequence = 0;
    let buffer = "";
    browserProcess.stdio[4].on("data", data => {
        buffer += data.toString();
        let end;
        while ((end = buffer.indexOf("\0")) >= 0) {
            const message = JSON.parse(buffer.slice(0, end));
            buffer = buffer.slice(end + 1);
            const callback = pending.get(message.id);
            if (callback) {
                pending.delete(message.id);
                callback(message);
            }
        }
    });
    send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
        const id = ++sequence;
        const timeout = setTimeout(() => {
            pending.delete(id);
            reject(new Error(`${method} timed out. ${diagnostic}`));
        }, 15000);
        pending.set(id, message => {
            clearTimeout(timeout);
            if (message.error) reject(new Error(JSON.stringify(message.error)));
            else resolve(message.result);
        });
        browserProcess.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
    await new Promise((resolve, reject) => {
        browserProcess.once("spawn", resolve);
        browserProcess.once("error", reject);
    });
    const { targetId } = await send("Target.createTarget", { url: pathToFileURL(file).href });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const result = await send("Runtime.evaluate", {
        expression: `(async () => {
            for (let i = 0; i < 100; i++) {
                const text = document.querySelector('#result')?.textContent;
                if (text && text !== 'pending') return text;
                await new Promise(resolve => setTimeout(resolve, 50));
            }
            throw new Error('Browser checks did not finish: ' + document.body.innerHTML.slice(0, 500));
        })()`, awaitPromise: true, returnByValue: true
    }, sessionId);
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    const report = JSON.parse(result.result.value);
    report.passed.forEach(name => console.log(`PASS ${name}`));
    assert.ok(!report.error, report.error);
    assert.equal(report.passed.length, 9);
    console.log("9 browser checks passed (local fixture; translation responses simulated).");
} finally {
    if (browserProcess?.pid) {
        const exited = new Promise(resolve => browserProcess.once("exit", resolve));
        browserProcess.kill("SIGKILL");
        await exited;
        browserProcess.stdio.forEach(stream => stream?.destroy());
    }
    rmSync(directory, { recursive: true, force: true });
}
