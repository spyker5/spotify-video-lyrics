
import { settings } from "./settings";
import { createAppearancePanel } from "./appearance";
import { createLyricsPanel } from "./lyrics-panel";
import { createTranslationPanel } from "./translation-panel";

interface ControlsCallbacks {
    toggle: () => void;
    getOffset: () => number;
    setOffset: (seconds: number) => void;
    resetOffset: () => void;
    selectLyrics: (id: number | null) => void;
    refreshLyrics: () => void;
    refreshTranslations: () => void;
}

let root: HTMLDivElement | null = null;
let panel: HTMLDivElement | null = null;
let ccButton: HTMLButtonElement | null = null;
let offsetLabel: HTMLDivElement | null = null;

let callbacks: ControlsCallbacks | null = null;

let lyricsPanel: HTMLDivElement | null = null;
let translationPanel: HTMLDivElement | null = null;

function refreshTranslationPanel(): void {
    translationPanel?.dispatchEvent(new Event("translation-panel-refresh"));
}

function refreshLyricsPanel(): void {
    lyricsPanel?.dispatchEvent(
        new Event("lyrics-panel-refresh")
    );
}

const AUTO_HIDE_DELAY = 3000;

let hideTimer: number | null = null;
let activeContainer: HTMLElement | null = null;

function cancelAutoHide(): void {
    if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
    }
}

function showControls(): void {
    if (!root) return;

    root.style.opacity = "1";
    root.style.pointerEvents = "auto";

    cancelAutoHide();

    if (panel && panel.style.display !== "none") {
        return;
    }

    hideTimer = window.setTimeout(() => {
        if (!root) return;

        root.style.opacity = "0";
        root.style.pointerEvents = "none";
    }, AUTO_HIDE_DELAY);
}

function handlePointerMove(event: PointerEvent): void {
    if (!activeContainer || !root) return;

    const rect = activeContainer.getBoundingClientRect();

    const insideVideo =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;

    if (insideVideo) {
        showControls();
    }
}

function createButton(
    text: string,
    title: string,
    action: () => void
): HTMLButtonElement {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.title = title;

    button.setAttribute("aria-label", title);

    Object.assign(button.style, {
        background: "rgba(20, 20, 20, 0.9)",
        color: "#ffffff",
        border: "1px solid rgba(255,255,255,0.15)",
        borderRadius: "6px",
        padding: "8px 12px",
        fontSize: "13px",
        fontWeight: "600",
        cursor: "pointer",
        transition: "background 0.15s"
    });

    button.addEventListener("mouseenter", () => {
        button.style.background = "#404040";
    });

    button.addEventListener("mouseleave", () => {
        button.style.background = "rgba(20, 20, 20, 0.9)";
    });

    button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();

        action();
        refreshControls();
    });

    return button;
}

export function refreshControls(): void {
    refreshTranslationPanel();
    if (ccButton) {
        ccButton.style.color = settings.enabled
            ? "#1ed760"
            : "#b3b3b3";

        ccButton.style.borderColor = settings.enabled
            ? "#1ed760"
            : "rgba(255,255,255,0.15)";

        ccButton.setAttribute(
            "aria-pressed",
            String(settings.enabled)
        );
    }

    if (offsetLabel && callbacks) {
        const value = callbacks.getOffset();

        offsetLabel.textContent =
            `${value > 0 ? "+" : ""}${value.toFixed(1)} s`;
    }
}

export function removeControls(): void {
    cancelAutoHide();

    document.removeEventListener(
        "pointermove",
        handlePointerMove,
        true
    );

    document.removeEventListener(
        "video-lyrics-state-change",
        refreshLyricsPanel
    );

    lyricsPanel = null;
    document.removeEventListener("video-lyrics-translation-change", refreshTranslationPanel);
    translationPanel = null;

    activeContainer = null;

    root?.remove();

    root = null;
    panel = null;
    ccButton = null;
    offsetLabel = null;
    callbacks = null;
}

export function createControls(
    video: HTMLVideoElement,
    actions: ControlsCallbacks
): void {
    const container = video.parentElement;

    if (!container) return;

    if (root?.parentElement === container) {
        callbacks = actions;
        refreshControls();
        return;
    }

    removeControls();

    callbacks = actions;

    if (getComputedStyle(container).position === "static") {
        container.style.position = "relative";
    }

    root = document.createElement("div");
    root.id = "spotify-video-lyrics-controls";

    Object.assign(root.style, {
        position: "absolute",
        top: "106px",
        left: "16px",
        zIndex: "100000",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "8px",
        fontFamily: "Arial, sans-serif",
        pointerEvents: "auto",
        opacity: "1",
        transition: "opacity 0.25s ease-in-out",
    });

    root.addEventListener("click", event => {
        event.stopPropagation();
    });

    root.addEventListener("dblclick", event => {
        event.stopPropagation();
    });

    const toolbar = document.createElement("div");

    Object.assign(toolbar.style, {
        display: "flex",
        gap: "6px"
    });

    ccButton = createButton(
        "CC",
        "Ativar ou desativar legendas",
        () => callbacks?.toggle()
    );

    const settingsButton = createButton(
        "⚙",
        "Configurações de legendas",
        () => {
            if (!panel) return;

            const opened = panel.style.display !== "none";

            panel.style.display = opened
                ? "none"
                : "flex";

            settingsButton.setAttribute(
                "aria-expanded",
                String(!opened)
            );
            showControls();
        }
    );

    settingsButton.setAttribute("aria-expanded", "false");

    toolbar.append(ccButton, settingsButton);

    panel = document.createElement("div");

    Object.assign(panel.style, {
        display: "none",
        flexDirection: "column",
        gap: "12px",
        width: "260px",
        maxWidth: "80vw",
        background: "rgba(18,18,18,0.97)",
        color: "#ffffff",
        padding: "16px",
        borderRadius: "10px",
        boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
        border: "1px solid rgba(255,255,255,0.12)",
        boxSizing: "border-box"
    });

    const heading = document.createElement("div");

    heading.textContent = "Video Lyrics";

    Object.assign(heading.style, {
        fontSize: "16px",
        fontWeight: "700"
    });

    const description = document.createElement("div");

    description.textContent = "Sincronização da legenda";

    Object.assign(description.style, {
        color: "#b3b3b3",
        fontSize: "12px",
        textAlign: "center"
    });

    offsetLabel = document.createElement("div");

    Object.assign(offsetLabel.style, {
        color: "#1ed760",
        fontSize: "28px",
        fontWeight: "700",
        textAlign: "center"
    });

    const offsetButtons = document.createElement("div");

    Object.assign(offsetButtons.style, {
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gap: "4px"
    });

    for (const delta of [-1, -0.1, 0.1, 1]) {
        const text = delta > 0
            ? `+${delta}`
            : String(delta);

        const button = createButton(
            text,
            delta < 0
                ? "Atrasar legenda"
                : "Adiantar legenda",
            () => {
                if (!callbacks) return;

                const next = callbacks.getOffset() + delta;

                callbacks.setOffset(
                    Math.round(next * 10) / 10
                );
            }
        );

        button.style.padding = "8px 4px";

        offsetButtons.appendChild(button);
    }

    const resetButton = createButton(
        "Restaurar sincronização",
        "Remover ajuste individual",
        () => callbacks?.resetOffset()
    );

    const footer = document.createElement("div");

    footer.textContent = "Ajuste salvo por videoclipe";

    Object.assign(footer.style, {
        color: "#777777",
        fontSize: "11px",
        textAlign: "center"
    });

const tabs = document.createElement("div");

Object.assign(tabs.style, {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "4px",
    paddingBottom: "10px",
    borderBottom: "1px solid #333333"
});

const appearancePanel = createAppearancePanel();

const syncPanel = document.createElement("div");

Object.assign(syncPanel.style, {
    display: "flex",
    flexDirection: "column",
    gap: "12px"
});

syncPanel.append(
    description,
    offsetLabel,
    offsetButtons,
    resetButton,
    footer
);

const lyricsContent = createLyricsPanel({
    select: id => callbacks?.selectLyrics(id),
    refresh: () => callbacks?.refreshLyrics()
});

lyricsPanel = lyricsContent;
const translationContent = createTranslationPanel(() => callbacks?.refreshTranslations());
translationPanel = translationContent;
document.addEventListener("video-lyrics-translation-change", refreshTranslationPanel);

document.addEventListener(
    "video-lyrics-state-change",
    refreshLyricsPanel
);

function selectTab(
    tab: "appearance" | "sync" | "lyrics" | "translation"
): void {
    const panels = {
        appearance: appearancePanel,
        sync: syncPanel,
        lyrics: lyricsContent,
        translation: translationContent
    };

    const buttons = {
        appearance: appearanceButton,
        sync: syncButton,
        lyrics: lyricsButton,
        translation: translationButton
    };

    for (const key of [
        "appearance",
        "sync",
        "lyrics",
        "translation"
    ] as const) {
        const active = key === tab;

        panels[key].style.display =
            active ? "flex" : "none";

        buttons[key].style.color =
            active ? "#1ed760" : "#b3b3b3";

        buttons[key].style.borderColor =
            active ? "#1ed760" : "#333333";
    }

    if (tab === "lyrics") {
        refreshLyricsPanel();
    }
}

const appearanceButton = createButton(
    "Visual",
    "Personalizar legendas",
    () => selectTab("appearance")
);

const syncButton = createButton(
    "Sync",
    "Ajustar sincronização",
    () => selectTab("sync")
);

const lyricsButton = createButton(
    "Letras",
    "Gerenciar letras",
    () => selectTab("lyrics")
);

const translationButton = createButton(
    "Tradução",
    "Escolher idioma da tradução",
    () => selectTab("translation")
);

tabs.append(
    appearanceButton,
    syncButton,
    lyricsButton,
    translationButton
);

panel.append(
    heading,
    tabs,
    appearancePanel,
    syncPanel,
    lyricsContent,
    translationContent
);

selectTab("appearance");



    root.append(toolbar, panel);
container.appendChild(root);

activeContainer = container;

document.addEventListener(
    "pointermove",
    handlePointerMove,
    true
);

root.addEventListener("focusin", showControls);

refreshControls();
showControls();
}
