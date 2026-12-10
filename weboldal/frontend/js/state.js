export const appState = { // Webalkalmazás állapota
    currentStep: "search", // Alapértelmezetten a keresési nézetet jelenítjük meg
};

export function saveState() { // Aktuális állapot mentése a localStorage-be
    localStorage.setItem("appState", JSON.stringify(appState));
}

export function loadState(onLoadComplete) { // Betöltjük az aktuális állapotot a localStorage-ből az oldal betöltésekor
    const savedState = localStorage.getItem("appState");
    if (savedState) {
        Object.assign(appState, JSON.parse(savedState));
    }
    if (onLoadComplete) onLoadComplete(appState.currentStep);
}

export function setStep(step, renderCallback) { // Nézetváltáskor eltároljuk az új nézet értékét és átváltunk az új nézetre
    appState.currentStep = step;
    saveState();
    if (renderCallback) renderCallback();
}