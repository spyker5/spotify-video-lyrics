
import { settings } from "./settings";

const OVERLAY_ID = "spotify-video-lyrics-overlay";

let element: HTMLDivElement | null = null;
let originalElement: HTMLDivElement | null = null;
let translationElement: HTMLDivElement | null = null;

export function createOverlay(
    video: HTMLVideoElement
): void {
    const container = video.parentElement;

    if (!container) return;

    if (element?.parentElement === container) {
        return;
    }

    removeOverlay();

    if (getComputedStyle(container).position === "static") {
        container.style.position = "relative";
    }

    element = document.createElement("div");
    element.id = OVERLAY_ID;

    Object.assign(element.style, {
        position: "absolute",
        left: "50%",
        transform: "translateX(-50%)",
        fontWeight: "600",
        fontFamily: "Arial, sans-serif",
        textAlign: "center",
        padding: "8px 20px",
        borderRadius: "6px",
        textShadow: "0 2px 4px #000",
        pointerEvents: "none",
        zIndex: "99999",
        maxWidth: "90%",
        width: "max-content",
        boxSizing: "border-box",
        lineHeight: "1.4",
        display: "none"
    });

    originalElement = document.createElement("div");
    originalElement.dir = "auto";
    translationElement = document.createElement("div");
    translationElement.dir = "auto";
    Object.assign(translationElement.style, {
        fontSize: "0.72em",
        fontWeight: "400",
        marginTop: "4px",
        display: "none"
    });
    element.append(originalElement, translationElement);
    container.appendChild(element);

    applyStyles();
}

export function applyStyles(): void {
    if (!element) return;

    Object.assign(element.style, {
        bottom: `${settings.bottomPosition}%`,
        color: settings.color,
        fontSize: `${settings.fontSize}px`,
        background:
            `rgba(0, 0, 0, ${settings.backgroundOpacity})`
    });
}

export function updateOverlay(text: string, translation = ""): void {
    if (!element || !originalElement || !translationElement) return;

    if (originalElement.textContent !== text) {
        originalElement.textContent = text;
    }

    const translatedText = text && settings.translationEnabled ? translation : "";
    if (translationElement.textContent !== translatedText) {
        translationElement.textContent = translatedText;
    }
    translationElement.style.display = translatedText ? "block" : "none";

    element.style.display =
        settings.enabled && text
            ? "block"
            : "none";
}

export function hideOverlay(): void {
    if (element) {
        element.style.display = "none";
    }
}

export function removeOverlay(): void {
    element?.remove();
    element = null;
    originalElement = null;
    translationElement = null;
}
