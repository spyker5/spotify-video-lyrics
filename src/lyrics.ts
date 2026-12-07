
import type {
    Track,
    LyricsLine,
    LyricsResult
} from "./types";

import { parseLRC } from "./parser";

const API_URL = "https://lrclib.net/api";
const MAX_DURATION_DIFFERENCE = 8;
const MAX_VIDEO_DURATION_DIFFERENCE = 30;
const MAX_CACHE_SIZE = 100;

const cache = new Map<string, LyricsLine[]>();

function normalize(value: string): string {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");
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

    const videoMatch = candidates.find(result =>
        Math.abs(result.duration - track.duration)
            <= MAX_VIDEO_DURATION_DIFFERENCE
    );

    if (videoMatch) {
        console.warn(
            "[Video Lyrics] Extended duration match",
            {
                track: track.title,
                videoDuration: track.duration,
                lyricsDuration: videoMatch.duration,
                difference: Math.abs(
                    videoMatch.duration - track.duration
                )
            }
        );
    }

    return videoMatch;
}


export async function fetchLyrics(
    track: Track,
    signal?: AbortSignal
): Promise<LyricsLine[]> {
    const key = track.uri;

    const cached = cache.get(key);

    if (cached) {
        return cached;
    }

    const params = new URLSearchParams({
        track_name: track.title,
        artist_name: track.artist
    });

    const response = await fetch(
        `${API_URL}/search?${params}`,
        { signal }
    );

    if (!response.ok) {
        throw new Error(`LRCLIB HTTP ${response.status}`);
    }

    const results: LyricsResult[] = await response.json();
    console.debug("[Video Lyrics] Search results:", {
    track: track.title,
    artist: track.artist,
    duration: track.duration,
    total: results.length
});

console.table(results.map(result => ({
    id: result.id,
    title: result.trackName,
    artist: result.artistName,
    duration: result.duration,
    synced: Boolean(result.syncedLyrics),
    difference: Math.abs(
        result.duration - track.duration
    ).toFixed(2)
})));

    const best = selectBestResult(results, track);

    if (!best?.syncedLyrics) {
        console.warn(
            "[Video Lyrics] No compatible lyrics:",
            track.title
        );

        return [];
    }

    console.info(
        "[Video Lyrics] Lyrics selected:",
        best.trackName,
        best.albumName,
        best.id
    );

    const lyrics = parseLRC(best.syncedLyrics);

    if (cache.size >= MAX_CACHE_SIZE) {
        const oldest = cache.keys().next().value;

        if (oldest !== undefined) {
            cache.delete(oldest);
        }
    }

    cache.set(key, lyrics);

    return lyrics;
}

export function clearLyricsCache(): void {
    cache.clear();
}
