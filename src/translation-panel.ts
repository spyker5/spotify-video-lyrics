import { settings, updateSettings } from "./settings";
import { TRANSLATION_LANGUAGES } from "./translation-languages";
import { getTranslationState } from "./translation";

export function createTranslationPanel(retry: () => void): HTMLDivElement {
    const root = document.createElement("div");
    Object.assign(root.style, {
        display: "flex", flexDirection: "column", gap: "12px", fontSize: "12px"
    });

    const toggleLabel = document.createElement("label");
    Object.assign(toggleLabel.style, {
        display: "flex", gap: "8px", alignItems: "center", cursor: "pointer"
    });
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.style.accentColor = "#1ed760";
    toggle.addEventListener("change", () => {
        updateSettings({ translationEnabled: toggle.checked });
    });
    toggleLabel.append(toggle, document.createTextNode("Mostrar tradução abaixo da letra"));

    const languageLabel = document.createElement("label");
    languageLabel.textContent = "Traduzir para";
    Object.assign(languageLabel.style, {
        display: "flex", flexDirection: "column", gap: "6px", color: "#b3b3b3"
    });
    const language = document.createElement("select");
    Object.assign(language.style, {
        background: "#282828", color: "#ffffff", border: "1px solid #444444",
        borderRadius: "6px", padding: "8px", width: "100%"
    });
    for (const [code, label] of TRANSLATION_LANGUAGES) {
        const option = document.createElement("option");
        option.value = code;
        option.textContent = label;
        language.append(option);
    }
    language.addEventListener("change", () => {
        updateSettings({ translationLanguage: language.value });
    });
    languageLabel.append(language);

    const description = document.createElement("div");
    description.textContent = "Idioma de origem detectado automaticamente. Tradução em fonte menor, no mesmo tempo do verso original.";
    description.style.color = "#b3b3b3";
    const status = document.createElement("div");
    status.setAttribute("role", "status");

    const retryButton = document.createElement("button");
    retryButton.type = "button";
    retryButton.textContent = "Tentar tradução novamente";
    Object.assign(retryButton.style, {
        background: "#282828", color: "#ffffff", border: "1px solid #444444",
        borderRadius: "6px", padding: "10px", fontSize: "12px", cursor: "pointer"
    });
    retryButton.addEventListener("click", retry);
    const provider = document.createElement("div");
    provider.textContent = "Ao ativar, o texto da letra é enviado ao Google Translate. Serviço não oficial, sem chave de API, sujeito a limites.";
    Object.assign(provider.style, { color: "#888888", fontSize: "11px" });

    function refresh(): void {
        toggle.checked = settings.translationEnabled;
        language.value = settings.translationLanguage;
        const state = getTranslationState();
        status.textContent = !settings.translationEnabled
            ? "Tradução desativada"
            : state.status === "idle" ? "Aguardando letra sincronizada"
            : state.status === "loading" ? `Traduzindo: ${state.completed}/${state.total} versos…`
            : state.status === "available" ? "Tradução pronta"
            : state.error;
        status.style.color = state.status === "error" && settings.translationEnabled
            ? "#ff6464" : "#b3b3b3";
        retryButton.disabled = !settings.translationEnabled || state.status !== "error";
        retryButton.style.display = state.status === "error" ? "block" : "none";
    }
    root.addEventListener("translation-panel-refresh", refresh);
    root.append(toggleLabel, languageLabel, description, status, retryButton, provider);
    refresh();
    return root;
}
