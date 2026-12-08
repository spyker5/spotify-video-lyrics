import type { LyricsLine } from "./types";
import { settings } from "./settings";
import { isTranslationLanguage } from "./translation-languages";

// Public Google Translate web endpoint; unofficial, without an API key.
const API_URL = "https://translate.googleapis.com/translate_a/single";
const MAX_BATCH_LENGTH = 4500; // URL-encoded text, keeping GET URLs bounded.
const MAX_BATCH_LINES = 12;
const MAX_CACHE_SIZE = 1500;
const cache = new Map<string, string>();

type TranslationStatus = "idle" | "loading" | "available" | "error";
interface TranslationState {
    status: TranslationStatus;
    completed: number;
    total: number;
    error: string | null;
}

let state: TranslationState = {
    status: "idle", completed: 0, total: 0, error: null
};
let request: AbortController | null = null;
let translations = new Map<string, string>();

function updateState(values: Partial<TranslationState>): void {
    state = { ...state, ...values };
    document.dispatchEvent(new Event("video-lyrics-translation-change"));
}

export function getTranslationState(): TranslationState {
    return state;
}

export function getTranslatedText(text: string): string {
    return settings.translationEnabled
        ? translations.get(text.trim()) ?? ""
        : "";
}

async function translateText(
    text: string,
    target: string,
    signal?: AbortSignal
): Promise<string> {
    signal?.throwIfAborted();
    const params = new URLSearchParams({
        client: "gtx", sl: "auto", tl: target, dt: "t", q: text
    });
    const timeout = AbortSignal.timeout(12000);
    const response = await fetch(`${API_URL}?${params}`, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        credentials: "omit",
        referrerPolicy: "no-referrer"
    });
    if (!response.ok) {
        throw new Error(response.status === 429
            ? "Limite de traduções atingido. Tente novamente mais tarde."
            : `Serviço de tradução indisponível (HTTP ${response.status}).`);
    }
    const data: unknown = await response.json();
    signal?.throwIfAborted();
    if (!Array.isArray(data) || !Array.isArray(data[0]) || !data[0].length) {
        throw new Error("Resposta inválida do serviço de tradução.");
    }
    const segments: unknown[] = data[0];
    if (segments.some(segment => !Array.isArray(segment) || typeof segment[0] !== "string")) {
        throw new Error("Resposta inválida do serviço de tradução.");
    }
    return segments.map(segment => (segment as string[])[0]).join("").trim();
}

export async function translateLyrics(
    lines: LyricsLine[],
    target: string,
    signal?: AbortSignal,
    onProgress?: (result: Map<string, string>) => void
): Promise<Map<string, string>> {
    signal?.throwIfAborted();
    if (!isTranslationLanguage(target)) {
        throw new Error("Idioma de tradução inválido.");
    }
    const texts = [...new Set(lines.map(line => line.text.trim()).filter(Boolean))];
    const result = new Map<string, string>();
    const pending: string[] = [];
    const key = (text: string) => JSON.stringify([target, text]);
    for (const text of texts) {
        const cached = cache.get(key(text));
        if (cached !== undefined) result.set(text, cached);
        else pending.push(text);
    }
    onProgress?.(new Map(result));

    function save(text: string, translation: string): void {
        if (!translation) throw new Error("O serviço retornou uma tradução vazia.");
        if (cache.size >= MAX_CACHE_SIZE) {
            const oldest = cache.keys().next().value;
            if (oldest !== undefined) cache.delete(oldest);
        }
        cache.set(key(text), translation);
        result.set(text, translation);
    }

    while (pending.length) {
        signal?.throwIfAborted();
        const batch = [pending.shift()!];
        while (pending.length && batch.length < MAX_BATCH_LINES &&
            encodeURIComponent([...batch, pending[0]].join("\n")).length <= MAX_BATCH_LENGTH) {
            batch.push(pending.shift()!);
        }
        const translated = await translateText(batch.join("\n"), target, signal);
        const translatedLines = translated.split(/\r?\n/).map(line => line.trim());
        if (translatedLines.length === batch.length && translatedLines.every(Boolean)) {
            batch.forEach((text, index) => save(text, translatedLines[index]));
        } else if (batch.length === 1) {
            save(batch[0], translated);
        } else {
            // If the provider merges lines, translate them separately to retain alignment.
            for (const text of batch) {
                save(text, await translateText(text, target, signal));
                onProgress?.(new Map(result));
            }
        }
        onProgress?.(new Map(result));
    }
    return result;
}

export function clearTranslationCache(): void {
    cache.clear();
}

export function startTranslations(lines: LyricsLine[]): void {
    request?.abort();
    request = null;
    translations = new Map();
    const total = new Set(lines.map(line => line.text.trim()).filter(Boolean)).size;
    if (!settings.translationEnabled || !total) {
        updateState({ status: "idle", completed: 0, total: 0, error: null });
        return;
    }

    const controller = new AbortController();
    request = controller;
    updateState({ status: "loading", completed: 0, total, error: null });
    void translateLyrics(lines, settings.translationLanguage, controller.signal, result => {
        if (controller.signal.aborted) return;
        translations = result;
        updateState({ completed: result.size });
    }).then(() => {
        if (!controller.signal.aborted) updateState({ status: "available" });
    }).catch(error => {
        if (controller.signal.aborted) return;
        updateState({
            status: "error",
            error: error instanceof Error && error.name === "TimeoutError"
                ? "O serviço demorou mais de 12 segundos. Tente novamente."
                : error instanceof TypeError
                    ? "Não foi possível acessar a tradução. Confira sua conexão e tente novamente."
                    : error instanceof Error ? error.message : String(error)
        });
    }).finally(() => {
        if (request === controller) request = null;
    });
}
