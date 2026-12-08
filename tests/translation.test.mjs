import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { build } from "esbuild";

globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = new EventTarget();

const { outputFiles } = await build({
    stdin: {
        contents: 'export * from "./src/translation"; export * from "./src/settings";',
        resolveDir: process.cwd()
    },
    bundle: true, write: false, platform: "node", format: "esm"
});
const {
    translateLyrics, clearTranslationCache, startTranslations,
    getTranslationState, getTranslatedText, updateSettings
} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);

const lines = (...texts) => texts.map((text, index) => ({ time: index * 10, text }));
const googleResponse = text => Response.json([
    text.split("\n").map((line, index, all) => [line + (index < all.length - 1 ? "\n" : "")]),
    null, "en"
]);
let calls;
let respond;
beforeEach(() => {
    updateSettings({ translationEnabled: false, translationLanguage: "pt" });
    startTranslations([]);
    clearTranslationCache();
    calls = [];
    respond = url => googleResponse(url.searchParams.get("q").split("\n").map(text => `pt:${text}`).join("\n"));
    globalThis.fetch = async (url, options) => {
        const parsed = new URL(url);
        calls.push({ url: parsed, options });
        return respond(parsed, options);
    };
});

test("original verses and timestamps stay intact; duplicate and silent verses need no extra requests", async () => {
    const original = lines("Hello", "", "  Hello  ", "World");
    const snapshot = structuredClone(original);
    const result = await translateLyrics(original, "pt");
    assert.deepEqual([...result], [["Hello", "pt:Hello"], ["World", "pt:World"]]);
    assert.deepEqual(original, snapshot);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url.searchParams.get("sl"), "auto");
    assert.equal(calls[0].url.searchParams.get("tl"), "pt");
    assert.equal(calls[0].options.credentials, "omit");
});

test("cache follows lyric text and target language, including when a recording changes", async () => {
    await translateLyrics(lines("Hello"), "pt");
    await translateLyrics(lines("Hello"), "pt");
    assert.equal(calls.length, 1);
    await translateLyrics(lines("Different version"), "pt");
    await translateLyrics(lines("Hello"), "de");
    assert.equal(calls.length, 3);
    assert.equal(calls.at(-1).url.searchParams.get("tl"), "de");
});

test("empty lyrics and invalid targets do not contact the service", async () => {
    assert.equal((await translateLyrics(lines("", "  "), "pt")).size, 0);
    await assert.rejects(translateLyrics(lines("Hello"), "invalid"), /Idioma/);
    assert.equal(calls.length, 0);
});

test("merged translated lines are retried individually to keep the right translation under each verse", async () => {
    respond = url => googleResponse(`translated:${url.searchParams.get("q").replaceAll("\n", " ")}`);
    const result = await translateLyrics(lines("First", "Second"), "pt");
    assert.deepEqual([...result], [["First", "translated:First"], ["Second", "translated:Second"]]);
    assert.equal(calls.length, 3);
});

test("larger lyrics report partial progress and keep URL sizes bounded for Unicode", async () => {
    const source = lines(...Array.from({ length: 30 }, (_, index) => `${index} ${"日本語".repeat(15)}`));
    const progress = [];
    const result = await translateLyrics(source, "pt", undefined, result => progress.push(result.size));
    assert.equal(result.size, 30);
    assert.ok(calls.length > 1);
    assert.ok(calls.every(({ url }) => url.href.length < 5000));
    assert.ok(progress.some(size => size > 0 && size < 30));
    assert.equal(progress.at(-1), 30);
});

test("rate limits and server errors stop the queue and are not cached as successful translations", async () => {
    for (const status of [429, 503]) {
        respond = () => new Response("Unavailable", { status });
        await assert.rejects(translateLyrics(lines("Hello"), "pt"), status === 429 ? /Limite/ : /503/);
    }
    respond = () => googleResponse("Olá");
    assert.equal((await translateLyrics(lines("Hello"), "pt")).get("Hello"), "Olá");
    assert.equal(calls.length, 3);
});

test("malformed, HTML and empty responses never become translations", async () => {
    for (const body of [{}, [null], [[]], [[[null]]], [[[""]]]]) {
        respond = () => Response.json(body);
        await assert.rejects(translateLyrics(lines("Hello"), "pt"));
    }
    respond = () => new Response("<html>Unavailable</html>");
    await assert.rejects(translateLyrics(lines("Hello"), "pt"));
});

test("aborting during a response prevents cache pollution and further batches", async () => {
    const controller = new AbortController();
    respond = () => { controller.abort(); return googleResponse("Old translation"); };
    await assert.rejects(translateLyrics(lines("Hello", "World"), "pt", controller.signal), { name: "AbortError" });
    assert.equal(calls.length, 1);
    respond = () => googleResponse("New translation");
    assert.equal((await translateLyrics(lines("Hello"), "pt")).get("Hello"), "New translation");
    assert.equal(calls.length, 2);
});

const settle = () => new Promise(resolve => setImmediate(resolve));

test("disabled translation makes no request; enabling it publishes translated verses", async () => {
    startTranslations(lines("Hello"));
    await settle();
    assert.equal(calls.length, 0);
    assert.equal(getTranslationState().status, "idle");
    updateSettings({ translationEnabled: true });
    startTranslations(lines("Hello"));
    await settle();
    assert.equal(getTranslatedText("Hello"), "pt:Hello");
    assert.equal(getTranslationState().status, "available");
    updateSettings({ translationEnabled: false });
    startTranslations(lines("Hello"));
    assert.equal(getTranslatedText("Hello"), "");
});

test("changing tracks or language cancels stale work even if the provider ignores abort", async () => {
    updateSettings({ translationEnabled: true });
    let resolveOld;
    respond = () => new Promise(resolve => { resolveOld = resolve; });
    startTranslations(lines("Old verse"));
    const oldSignal = calls[0].options.signal;
    updateSettings({ translationLanguage: "de" });
    respond = () => googleResponse("New translation");
    startTranslations(lines("New verse"));
    await settle();
    assert.equal(oldSignal.aborted, true);
    resolveOld(googleResponse("Stale translation"));
    await settle();
    assert.equal(getTranslatedText("Old verse"), "");
    assert.equal(getTranslatedText("New verse"), "New translation");
    assert.equal(getTranslationState().status, "available");
    assert.equal(calls.at(-1).url.searchParams.get("tl"), "de");
    startTranslations([]);
    assert.equal(getTranslatedText("New verse"), "");
});

test("partial translations survive a later failure and retry reuses successful verses", async () => {
    updateSettings({ translationEnabled: true });
    const source = lines(...Array.from({ length: 13 }, (_, index) => `Verse ${index}`));
    respond = url => calls.length === 2 ? new Response("Unavailable", { status: 503 })
        : googleResponse(url.searchParams.get("q").split("\n").map(text => `pt:${text}`).join("\n"));
    startTranslations(source);
    await settle();
    assert.equal(getTranslationState().status, "error");
    assert.equal(getTranslatedText("Verse 0"), "pt:Verse 0");
    assert.equal(getTranslatedText("Verse 12"), "");
    startTranslations(source);
    await settle();
    assert.equal(getTranslationState().status, "available");
    assert.equal(calls.length, 3);
    assert.equal(getTranslatedText("Verse 12"), "pt:Verse 12");
});

test("network errors and timeouts leave useful status messages and can be retried", async () => {
    updateSettings({ translationEnabled: true });
    respond = () => { throw new TypeError("Failed to fetch"); };
    startTranslations(lines("Hello"));
    await settle();
    assert.equal(getTranslationState().status, "error");
    assert.match(getTranslationState().error, /conexão/);
    respond = () => { throw new DOMException("Timed out", "TimeoutError"); };
    startTranslations(lines("Hello"));
    await settle();
    assert.match(getTranslationState().error, /12 segundos/);
});
