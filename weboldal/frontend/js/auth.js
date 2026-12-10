import { API_URL, STEPS, showAlert } from "./config.js";

export function updateNavbar(isLoggedIn, setStepCallback) { // Navigációs sávon lévő gombok megjelenítése/elrejtése
    if (isLoggedIn) {
        $("#login-button").hide();
        $("#register-button").hide();
        $("#logout-button").show();
        const userName = localStorage.getItem("userName");
        $("#userNameDisplay").text(`Üdv, ${userName}!`);
    } else {
        $("#logout-button").hide();
        $("#login-button").show();
        $("#register-button").show();
        $("#userNameDisplay").text("");
        setStepCallback(STEPS.SEARCH); // Beállítjuk az aktuális állapotot
    }
}

export async function checkTokenValidity(updateNavbarCallback) { // Ellenőrizzük a süti érvényességét
    if (!localStorage.getItem("isLoggedIn")) { // Ha nincs isLoggedIn, akkor amúgy sincs token
        updateNavbarCallback(false); // Kijelentkeztetett állapot
        return false;
    }

    try {
        const response = await fetch(`${API_URL}/sessions/current`, { // Süti ellenőrző végpont
            method: "GET",
            credentials: "include"
        });

        if (!response.ok) throw new Error();

        updateNavbarCallback(true);
        return true;
    } catch (error) {
        console.error("Token validálási hiba: ", error);
        if (error instanceof TypeError) {
            updateNavbarCallback(true); // Ha nem elérhető a szerver, feltételezzük, hogy még nem járt le a süti
            return true;
        } else {
            logoutUser(false, updateNavbarCallback);
            return false;
        }
    }
}

export async function logoutUser(validToken, updateNavbarCallback) { // Felhasználó kijelentkeztetése
    try {
        await fetch(`${API_URL}/sessions/current`, { // Töröljük a sütit
            method: "DELETE",
            credentials: "include"
        });
    } catch (error) {
        console.error("Hiba a kijelentkezés során a szerveren: ", error);
    }

    ["bookingPassengers", "flightConfirmedPrice", "flightsSearch", "flightsResults", "appState", "flightsPaginationPage"].forEach(item => {
        if (localStorage.getItem(item)) localStorage.removeItem(item); // Ha léteznek a localStorage-ben, töröljük
    });

    updateNavbarCallback(false);

    if (validToken) {
        showAlert("Sikeres kijelentkezés!", "success");
    } else if (localStorage.getItem("isLoggedIn")) {
        showAlert("A token érvénytelen vagy lejárt. Kérlek jelentkezz be újra!", "warning");
    }
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userName");
}

export function initAuthEvents(updateNavbarCallback) { // Eseménykezelők
    $("#login-form").on("submit", async function (event) { // Bejelentkezés gomb eseménykezelője
        event.preventDefault();
        const email = $("#login-email").val().trim();
        const password = $("#login-password").val().trim();

        try {
            const response = await fetch(`${API_URL}/sessions`, { // Bejelentkezés végpont hívása
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message);

            showAlert(data.message, "success");
            $("#login-modal").modal("hide");
            localStorage.setItem("userName", data.userName);
            localStorage.setItem("isLoggedIn", "true");
            updateNavbarCallback(true); // Nézetváltás a bejelentkezés után
            $("#login-form")[0].reset();
        } catch (error) {
            console.error("Hiba a bejelentkezés során: ", error);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
        }
    });

    $("#forgot-password-form").on("submit", async function (event) { // Elfelejtett jelszó
        event.preventDefault();
        const email = $("#forgot-email").val().trim();
        try {
            const response = await fetch(`${API_URL}/users/password-reset-tokens`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message);

            showAlert(data.message, "success");
            $("#forgot-password-modal").modal("hide");
            $("#forgot-password-form")[0].reset();
        } catch (error) {
            console.error("Hiba az elfelejtett jelszó kérelem során: ", error);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
        }
    });

    $("#reset-password-form").on("submit", async function (event) { // Jelszó visszaállítás
        event.preventDefault();
        const password = $("#new-password").val().trim();
        const token = $("#reset-token-input").val();

        if (!token) {
            showAlert("Hiányzó vagy érvénytelen ellenőrző kód!", "danger");
            return;
        }

        try {
            const response = await fetch(`${API_URL}/users/password-reset-tokens`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, password })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message);

            showAlert(data.message, "success");
            $("#reset-password-modal").modal("hide");
            $("#reset-password-form")[0].reset();
        } catch (error) {
            console.error("Hiba a jelszó visszaállítása során: ", error);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
        }
    });

    $("#register-form").on("submit", async function (event) { // Regisztráció
        event.preventDefault();
        const name = $("#register-name").val().trim();
        const email = $("#register-email").val().trim();
        const password = $("#register-password").val().trim();

        try {
            const response = await fetch(`${API_URL}/users`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message);

            showAlert(data.message, "success");
            $("#register-modal").modal("hide");
            $("#register-form")[0].reset();
        } catch (error) {
            console.error("Hiba a regisztráció során: ", error);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
        }
    });

    $(".email-validation").on("input", function() { // E-mail típusú beviteli mező szintaktikai ellenőrzése
        this.setCustomValidity(""); // Alaphelyzetbe állítjuk a mezőt
        if (this.validity.valueMissing) return; // Ha nincs megadva érték, hagyjuk, hogy a böngésző maga végezze el a validálást

        const emailValue = $(this).val().trim();
        const atIndex = emailValue.indexOf('@'); // Ha nincs megadva @ jel

        if (atIndex === -1) {
            this.setCustomValidity("Az e-mail cím nem teljes. Hiányzik belőle az @ jel.");
            return;
        }

        const domainPart = emailValue.substring(atIndex + 1);
        const dotIndex = domainPart.indexOf('.'); // Ha nincs megadva . a TLD előtt

        if (dotIndex === -1) {
            this.setCustomValidity("Az e-mail cím nem teljes. Hiányzik belőle a pont.");
            return;
        }

        const extension = domainPart.substring(dotIndex + 1); // Ha nincs TLD

        if (extension.length === 0) {
            this.setCustomValidity("Az e-mail cím nem teljes. A pont után hiányzik a végződés.");
        } else if (extension.length < 2) {
            this.setCustomValidity("Az e-mail cím nem teljes. A végződésnek legalább 2 karakterből kell állnia.");
        }
    });

    $(".password-validation").on("input", function() { // Jelszó egyezés ellenőrzése regisztrációnál és jelszó visszaállításnál
        this.setCustomValidity("");
        if (this.validity.valueMissing) return;
        
        if (this.id === "confirm-password") {
            const registerPasswordValue = $("#register-password").val().trim();
            
            if (registerPasswordValue !== this.value.trim()) {
                this.setCustomValidity("A jelszavak nem egyeznek meg.");
            }
        } else if (this.id === "new-password-again") {
            const newPasswordValue = $("#new-password").val().trim();

            if (newPasswordValue !== this.value.trim()) {
                this.setCustomValidity("A jelszavak nem egyeznek meg.");
            }
        }
    });

    $("#logout-button").on("click", function () { // Kijelentkezés gomb
        logoutUser(true, updateNavbarCallback);
    });
}