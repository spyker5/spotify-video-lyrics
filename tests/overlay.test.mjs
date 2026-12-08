import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

class Element {
    style = {};
    children = [];
    textContent = "";
    parentElement = null;
    append(...elements) {
        this.children.push(...elements);
        elements.forEach(element => { element.parentElement = this; });
    }
    appendChild(element) { this.append(element); }
    remove() {
        this.parentElement.children = this.parentElement.children.filter(element => element !== this);
        this.parentElement = null;
    }
}
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = Object.assign(new EventTarget(), { createElement: () => new Element() });
globalThis.getComputedStyle = () => ({ position: "static" });
const { outputFiles } = await build({
    stdin: {
        contents: 'export * from "./src/overlay"; export * from "./src/settings";',
        resolveDir: process.cwd()
    }, bundle: true, write: false, platform: "node", format: "esm"
});
const { createOverlay, updateOverlay, removeOverlay, applyStyles, updateSettings } = await import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`
);

test("translation appears below the original, in a smaller font; original-only and silent intervals still work", () => {
    const container = new Element();
    createOverlay({ parentElement: container });
    const overlay = container.children[0];
    const [original, translation] = overlay.children;
    updateSettings({ translationEnabled: true });
    updateOverlay("Good morning", "Bom dia");
    assert.equal(original.textContent, "Good morning");
    assert.equal(translation.textContent, "Bom dia");
    assert.equal(translation.style.fontSize, "0.72em");
    assert.equal(translation.style.display, "block");
    assert.equal(overlay.style.display, "block");
    updateSettings({ fontSize: 40 });
    applyStyles();
    assert.equal(overlay.style.fontSize, "40px");
    updateOverlay("Next verse");
    assert.equal(original.textContent, "Next verse");
    assert.equal(translation.textContent, "");
    assert.equal(translation.style.display, "none");
    assert.equal(overlay.style.display, "block");
    updateOverlay("", "Stale translation");
    assert.equal(translation.textContent, "");
    assert.equal(overlay.style.display, "none");
    updateSettings({ translationEnabled: false });
    updateOverlay("<b>Original</b>", "<img src=x>");
    assert.equal(original.textContent, "<b>Original</b>");
    assert.equal(translation.textContent, "");
    updateSettings({ enabled: false });
    updateOverlay("Hello", "Olá");
    assert.equal(overlay.style.display, "none");
    removeOverlay();
    assert.equal(container.children.length, 0);
});
