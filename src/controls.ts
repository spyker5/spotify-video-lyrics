
import { settings } from "./settings";

interface ControlsCallbacks {
    toggle: () => void;
    getOffset: () => number;
    setOffset: (seconds: number) => void;
    resetOffset: () => void;
}

let root: HTMLDivElement | null = null;
let panel: HTMLDivElement | null = null;
let ccButton: HTMLButtonElement | null = null;
let offsetLabel: HTMLDivElement | null = null;

let callbacks: ControlsCallbacks | null = null;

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
        top: "32px",
        left: "16px",
        zIndex: "100000",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "8px",
        fontFamily: "Arial, sans-serif",
        pointerEvents: "auto"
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

    panel.append(
        heading,
        description,
        offsetLabel,
        offsetButtons,
        resetButton,
        footer
    );

    root.append(toolbar, panel);
    container.appendChild(root);

    refreshControls();
}
