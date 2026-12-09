import { getCurrentTrack } from "./player";
import { settings, updateSettings } from "./settings";
import { translateLyrics } from "./translation";
import { TRANSLATION_LANGUAGES } from "./translation-languages";

// Semantic Spicetify selectors, test IDs and the classes in Spotify's current
// desktop bundle. Keep discovery limited to lyric rows, not arbitrary text.
const LINE_SELECTOR = '[data-testid="lyrics-line"], .lyrics-lyricsContent-lyric, .MFEBmMwUCW5Qmg8VwGim';
const CONTENT_SELECTOR = ".lyrics-lyricsContent-syncLyricsContent, .lyrics-lyricsContent-unsyncedLyricsContent, .t3jTARRdoLQZ0LowMbxg";
const ORIGINAL_SELECTOR = ".lyrics-lyricsContent-text, .tUO1WBVA3vpkKoCsTCU_";
const TRANSLATION_SELECTOR = '[data-svl-translation]';
const OWN_SELECTOR = '[data-svl-owned]';

interface Verse {
    element: HTMLElement;
    text: string;
}

interface Toolbar {
    root: HTMLDivElement;
    toggle: HTMLButtonElement;
    language: HTMLSelectElement;
    status: HTMLSpanElement;
    retry: HTMLButtonElement;
}

let verses: Verse[] = [];
let signature = "";
let request: AbortController | null = null;
let translations = new Map<string, string>();
let statusText = "Tradução desativada";
let failed = false;
let initialized = false;
const toolbars = new Map<HTMLElement, Toolbar>();

function readVerse(element: HTMLElement): string {
    const original = element.querySelector(ORIGINAL_SELECTOR);
    if (original) return original.textContent?.trim() ?? "";
    const copy = element.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(`${OWN_SELECTOR}, .ULuul4Syvtoi_fq4QdBs`).forEach(node => node.remove());
    return copy.textContent?.trim() ?? "";
}

function removeTranslations(): void {
    document.querySelectorAll(TRANSLATION_SELECTOR).forEach(node => node.remove());
}

function render(): void {
    for (const { element, text } of verses) {
        const translated = settings.translationEnabled ? translations.get(text) : undefined;
        let line = element.querySelector<HTMLElement>(TRANSLATION_SELECTOR);
        if (!translated) {
            line?.remove();
            continue;
        }
        if (!line) {
            line = document.createElement("div");
            line.dataset.svlOwned = "translation";
            line.dataset.svlTranslation = "";
            line.dir = "auto";
            Object.assign(line.style, {
                display: "block", fontSize: "0.6em", fontWeight: "400",
                lineHeight: "1.4", marginTop: "0.2em", color: "inherit",
                opacity: "0.8", whiteSpace: "pre-wrap", pointerEvents: "none"
            });
            element.append(line);
        }
        line.lang = settings.translationLanguage;
        if (line.textContent !== translated) line.textContent = translated;
    }
    for (const { toggle, language, status, retry } of toolbars.values()) {
        const enabled = settings.translationEnabled;
        toggle.textContent = enabled ? "Desativar tradução" : "Ativar tradução";
        toggle.setAttribute("aria-pressed", String(enabled));
        toggle.style.background = enabled ? "#1ed760" : "#333333";
        toggle.style.color = enabled ? "#000000" : "#ffffff";
        language.value = settings.translationLanguage;
        status.textContent = statusText;
        status.style.color = failed ? "#ffb4b4" : "#b3b3b3";
        retry.hidden = !failed;
    }
}

function createToolbar(container: HTMLElement): Toolbar {
    const root = document.createElement("div");
    root.dataset.svlOwned = "controls";
    root.setAttribute("role", "group");
    root.setAttribute("aria-label", "Tradução da letra");
    Object.assign(root.style, {
        display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px",
        position: "sticky", top: "8px", zIndex: "10", padding: "12px 16px",
        marginBottom: "24px", borderRadius: "12px", background: "#181818f2",
        color: "#ffffff", fontSize: "14px", fontWeight: "400", lineHeight: "1.5",
        fontFamily: "var(--encore-body-font-stack, sans-serif)", textWrap: "wrap"
    });
    const buttonStyle = {
        border: "none", borderRadius: "20px", padding: "8px 16px",
        font: "inherit", fontWeight: "700", cursor: "pointer"
    };
    const toggle = document.createElement("button");
    toggle.type = "button";
    Object.assign(toggle.style, buttonStyle);
    toggle.addEventListener("click", () => updateSettings({ translationEnabled: !settings.translationEnabled }));

    const label = document.createElement("label");
    label.textContent = "Traduzir para ";
    const language = document.createElement("select");
    language.setAttribute("aria-label", "Idioma da tradução");
    Object.assign(language.style, {
        background: "#282828", color: "#ffffff", border: "1px solid #666666",
        borderRadius: "6px", padding: "8px", font: "inherit", maxWidth: "100%"
    });
    for (const [code, name] of TRANSLATION_LANGUAGES) {
        const option = document.createElement("option");
        option.value = code;
        option.textContent = name;
        language.append(option);
    }
    language.addEventListener("change", () => updateSettings({ translationLanguage: language.value }));
    label.append(language);

    const status = document.createElement("span");
    status.setAttribute("role", "status");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Tentar novamente";
    Object.assign(retry.style, buttonStyle, { background: "#333333", color: "#ffffff" });
    retry.addEventListener("click", () => {
        signature = "";
        refreshNativeLyricsTranslation();
    });
    const provider = document.createElement("small");
    provider.textContent = "Ao ativar, a letra é enviada ao Google Translate (serviço não oficial).";
    Object.assign(provider.style, { flexBasis: "100%", color: "#b3b3b3", fontSize: "11px" });
    root.append(toggle, label, status, retry, provider);
    container.prepend(root);
    return { root, toggle, language, status, retry };
}

export function refreshNativeLyricsTranslation(): void {
    const track = getCurrentTrack();
    verses = track ? Array.from(document.querySelectorAll<HTMLElement>(LINE_SELECTOR))
        .map(element => ({ element, text: readVerse(element) }))
        .filter(({ text }) => text && !/^[\s♪♫♬♩]+$/.test(text)) : [];
    const containers = new Set(verses.map(({ element }) =>
        element.closest<HTMLElement>(CONTENT_SELECTOR) ?? element.parentElement!
    ));
    for (const [container, toolbar] of toolbars) {
        if (!containers.has(container) || !toolbar.root.isConnected) {
            toolbar.root.remove();
            toolbars.delete(container);
        }
    }
    for (const container of containers) {
        if (!toolbars.has(container)) toolbars.set(container, createToolbar(container));
    }

    const texts = [...new Set(verses.map(({ text }) => text))];
    const next = JSON.stringify([track?.uri, settings.translationEnabled, settings.translationLanguage, texts]);
    if (next === signature) {
        render();
        return;
    }
    signature = next;
    request?.abort();
    request = null;
    translations = new Map();
    failed = false;
    removeTranslations();
    if (!settings.translationEnabled || !texts.length) {
        statusText = settings.translationEnabled ? "Aguardando letra do Spotify" : "Tradução desativada";
        render();
        return;
    }

    const controller = new AbortController();
    request = controller;
    statusText = `Traduzindo: 0/${texts.length} versos…`;
    render();
    // This request has its own lifecycle: hiding the video overlay must not
    // cancel native lyrics, and each view reuses the existing translation cache.
    void translateLyrics(texts.map(text => ({ time: 0, text })), settings.translationLanguage,
        controller.signal, result => {
            if (controller.signal.aborted) return;
            translations = result;
            statusText = `Traduzindo: ${result.size}/${texts.length} versos…`;
            render();
        }).then(() => {
            if (controller.signal.aborted) return;
            statusText = "Tradução pronta";
            render();
        }).catch(error => {
            if (controller.signal.aborted) return;
            failed = true;
            statusText = error instanceof TypeError ? "Não foi possível traduzir. Confira sua conexão."
                : error instanceof Error && error.name === "TimeoutError" ? "O serviço demorou mais de 12 segundos. Tente novamente."
                : error instanceof Error ? error.message : String(error);
            render();
        }).finally(() => {
            if (request === controller) request = null;
        });
}

export function initializeNativeLyricsTranslation(): void {
    if (initialized) return;
    initialized = true;
    document.addEventListener("video-lyrics-settings-change", refreshNativeLyricsTranslation);
    let scheduled = false;
    const observer = new MutationObserver(records => {
        if (scheduled || records.every(record => record.target instanceof Element && record.target.closest(OWN_SELECTOR))) return;
        scheduled = true;
        window.requestAnimationFrame(() => {
            scheduled = false;
            refreshNativeLyricsTranslation();
        });
    });
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    // Also detect track changes with no DOM mutation, including playback stop.
    window.setInterval(refreshNativeLyricsTranslation, 500);
    refreshNativeLyricsTranslation();
}
