export const API_URL = "http://localhost:3000/api"; // Backend elérési útvonala

export const STEPS = { // A foglalási folyamat lépései
    SEARCH: "search",
    PASSENGERS: "passengers",
    PAYMENT: "payment"
};

export function showAlert(message, type) { // Visszajelző üzenet megjelenítése a felhasználónak
    const alertId = `alert-${Date.now()}`;
    const alertHTML = `
        <div id="${alertId}" class="alert overflow-hidden bg-white text-dark border-0 fw-medium rounded-2 alert-${type} alert-dismissible fade show">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;
    $("#alertContainer").append(alertHTML);

    setTimeout(() => { // 5 másodperc után automatikusan bezárjuk az üzenetet
        $(`#${alertId}`).alert("close");
    }, 5000);
}