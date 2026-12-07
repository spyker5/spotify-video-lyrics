
import type {
    Track,
    LyricsLine,
    LyricsResult,
    LyricsState
} from "./types";

import { parseLRC } from "./parser";
import { getLyricsSelection } from "./settings";

const API_URL = "https://lrclib.net/api";

const MAX_DURATION_DIFFERENCE = 8;
const MAX_VIDEO_DURATION_DIFFERENCE = 30;
const MAX_CACHE_SIZE = 100;

const cache = new Map<string, LyricsResult[]>();

let state: LyricsState = {
    status: "idle",
    trackUri: null,
    provider: "LRCLIB",
    results: [],
    selectedId: null,
    error: null
};

export function getLyricsState(): LyricsState {
    return state;
}

function updateState(
    values: Partial<LyricsState>
): void {
    state = { ...state, ...values };

    document.dispatchEvent(
        new Event("video-lyrics-state-change")
    );
}

function normalize(value: string): string {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[^\p{L}\p{N}]/gu, "");
}

function normalizeArtist(value: string): string {
    const artists = value
        .split(",")
        .map(artist => normalize(artist.trim()));

    return [...new Set(artists)].join("");
}

function selectBestResult(
    results: LyricsResult[],
    track: Track
): LyricsResult | undefined {
    const candidates = results
        .filter(result =>
            result.syncedLyrics &&
            !result.instrumental &&
            normalize(result.trackName) ===
                normalize(track.title) &&
            normalizeArtist(result.artistName) ===
                normalizeArtist(track.artist)
        )
        .sort((a, b) =>
            Math.abs(a.duration - track.duration) -
            Math.abs(b.duration - track.duration)
        );

    const exactMatch = candidates.find(result =>
        Math.abs(result.duration - track.duration)
            <= MAX_DURATION_DIFFERENCE
    );

    if (exactMatch) {
        return exactMatch;
    }

    if (!track.isVideo) {
        return undefined;
    }

    return candidates.find(result =>
        Math.abs(result.duration - track.duration)
            <= MAX_VIDEO_DURATION_DIFFERENCE
    );
}

export async function fetchLyrics(
    track: Track,
    signal?: AbortSignal,
    forceRefresh = false
): Promise<LyricsLine[]> {

    signal?.throwIfAborted();

    updateState({
        status: "loading",
        trackUri: track.uri,
        results: [],
        selectedId: null,
        error: null
    });

    try {
        let results = forceRefresh
            ? undefined
            : cache.get(track.uri);

        if (!results) {
            const params = new URLSearchParams({
                track_name: track.title,
                artist_name: track.artist
            });

            const response = await fetch(
                `${API_URL}/search?${params}`,
                { signal }
            );

            if (!response.ok) {
                throw new Error(
                    `LRCLIB HTTP ${response.status}`
                );
            }

            const data: LyricsResult[] =
                await response.json();

            signal?.throwIfAborted();

            results = data.filter(result =>
                result.syncedLyrics &&
                !result.instrumental
            );

            if (cache.size >= MAX_CACHE_SIZE) {
                const oldest = cache.keys().next().value;

                if (oldest !== undefined) {
                    cache.delete(oldest);
                }
            }

            cache.set(track.uri, results);
        }

        signal?.throwIfAborted();

        const savedId = getLyricsSelection(track.uri);

        const manualSelection = results.find(
            result => result.id === savedId
        );

        const selected =
            manualSelection ||
            selectBestResult(results, track);

        if (!selected?.syncedLyrics) {
            updateState({
                status: "unavailable",
                results,
                selectedId: null
            });

            return [];
        }

        const lyrics = parseLRC(selected.syncedLyrics);

        updateState({
            status: lyrics.length
                ? "available"
                : "unavailable",
            results,
            selectedId: selected.id
        });

        console.info(
            "[Video Lyrics] Lyrics selected:",
            selected.trackName,
            selected.albumName,
            selected.id
        );

        return lyrics;

    } catch (error) {
        if (!signal?.aborted) {
            updateState({
                status: "error",
                error: error instanceof Error
                    ? error.message
                    : String(error)
            });
        }

        throw error;
    }
}

export function clearLyricsCache(): void {
    cache.clear();
}

export function resetLyricsState(): void {
    updateState({
        status: "idle",
        trackUri: null,
        results: [],
        selectedId: null,
        error: null
    });
}
