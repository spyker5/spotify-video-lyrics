
import type { Settings } from "./types";

const STORAGE_KEY = "spotify-video-lyrics:settings";
const TRACK_OFFSETS_KEY = "spotify-video-lyrics:track-offsets";

const DEFAULT_SETTINGS: Settings = {
    enabled: true,
    fontSize: 30,
    color: "#ffffff",
    backgroundOpacity: 0.65,
    bottomPosition: 8,
    offset: 0
};

// Global settings

function load(): Settings {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        return {
            ...DEFAULT_SETTINGS,
            ...(stored ? JSON.parse(stored) : {})
        };
    } catch {
        return { ...DEFAULT_SETTINGS };
    }
}

export const settings = load();

export function updateSettings(
    values: Partial<Settings>
): void {
    Object.assign(settings, values);

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(settings)
    );
}

export function resetSettings(): void {
    updateSettings(DEFAULT_SETTINGS);
}

// Individual track offsets

function loadTrackOffsets(): Record<string, number> {
    try {
        return JSON.parse(
            localStorage.getItem(TRACK_OFFSETS_KEY) || "{}"
        ) ?? {};
    } catch {
        return {};
    }
}

const trackOffsets = loadTrackOffsets();

function saveTrackOffsets(): void {
    localStorage.setItem(
        TRACK_OFFSETS_KEY,
        JSON.stringify(trackOffsets)
    );
}

export function getTrackOffset(uri: string): number {
    return trackOffsets[uri] ?? settings.offset;
}

export function setTrackOffset(
    uri: string,
    seconds: number
): void {
    if (!Number.isFinite(seconds)) return;

    trackOffsets[uri] = seconds;

    saveTrackOffsets();
}

export function resetTrackOffset(uri: string): void {
    delete trackOffsets[uri];

    saveTrackOffsets();
}

export function getTrackOffsets(): Record<string, number> {
    return { ...trackOffsets };
}


const LYRICS_SELECTION_KEY =
    "spotify-video-lyrics:lyrics-selection";

function loadLyricsSelections(): Record<string, number> {
    try {
        return JSON.parse(
            localStorage.getItem(LYRICS_SELECTION_KEY) || "{}"
        ) ?? {};
    } catch {
        return {};
    }
}

const lyricsSelections = loadLyricsSelections();

export function getLyricsSelection(
    uri: string
): number | undefined {
    return lyricsSelections[uri];
}

export function setLyricsSelection(
    uri: string,
    id: number | null
): void {
    if (id === null) {
        delete lyricsSelections[uri];
    } else {
        lyricsSelections[uri] = id;
    }

    localStorage.setItem(
        LYRICS_SELECTION_KEY,
        JSON.stringify(lyricsSelections)
    );
}
