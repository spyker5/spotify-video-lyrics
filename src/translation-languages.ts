export const TRANSLATION_LANGUAGES = [
    ["pt", "Português"],
    ["en", "Inglês"],
    ["es", "Espanhol"],
    ["de", "Alemão"],
    ["fr", "Francês"],
    ["it", "Italiano"],
    ["ja", "Japonês"],
    ["ko", "Coreano"],
    ["zh-CN", "Chinês (simplificado)"],
    ["ru", "Russo"],
    ["ar", "Árabe"],
    ["hi", "Hindi"]
] as const;

export function isTranslationLanguage(value: unknown): value is string {
    return TRANSLATION_LANGUAGES.some(([code]) => code === value);
}
