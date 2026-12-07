
export interface Track {
    uri: string;
    audioUri: string;
    title: string;
    artist: string;
    album: string;
    duration: number;
    isVideo: boolean;
}

export interface LyricsLine {
    time: number;
    text: string;
}

export interface LyricsResult {
    id: number;
    trackName: string;
    artistName: string;
    albumName: string;
    duration: number;
    instrumental: boolean;
    plainLyrics: string | null;
    syncedLyrics: string | null;
}

export interface Settings {
    enabled: boolean;
    fontSize: number;
    color: string;
    backgroundOpacity: number;
    bottomPosition: number;
    offset: number;
}

export interface SpotifyTrack {
    uri: string;
    name: string;
    mediaType: string;
    metadata: Record<string, string>;
}

declare global {
    interface Window {
        Spicetify?: {
            Player?: {
                data?: {
                    item?: SpotifyTrack;
                };
                getProgress(): number;
            };
        };
    }
}
