
import type { Track } from "./types";

export function getVideo(): HTMLVideoElement | null {
    return document.querySelector<HTMLVideoElement>(
        ".VideoPlayer__container video"
    );
}

export function getCurrentTrack(): Track | null {
    const item = window.Spicetify?.Player?.data?.item;

    if (!item?.metadata) {
        return null;
    }

    const metadata = item.metadata;

    return {
        uri: item.uri,
        audioUri: metadata.audio_association || item.uri,
        title: metadata.title || item.name || "",
        artist: metadata.artist_name || "",
        album: metadata.album_title || "",
        duration: Number(metadata.duration || 0) / 1000,
        isVideo:
            item.mediaType === "video" ||
            metadata["media.type"] === "video"
    };
}

export function getPlaybackTime(): number {
    const video = getVideo();

    if (video) {
        return video.currentTime;
    }

    return (
        window.Spicetify?.Player?.getProgress() || 0
    ) / 1000;
}
