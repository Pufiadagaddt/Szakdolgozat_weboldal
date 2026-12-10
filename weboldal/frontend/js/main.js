import { STEPS, showAlert } from "./config.js";
import { appState, loadState, setStep } from "./state.js";
import { updateNavbar, checkTokenValidity, initAuthEvents } from "./auth.js";
import { reloadSearchParameters, reloadFlightResults, initFlightEvents } from "./flight.js";
import { renderPriceDetails, renderPassengerForms, initBookingEvents } from "./booking.js";

(function () { // IIFE (Immediately Invoked Function Expression), hogy azonnal lefusson a kód

    // A felhasználói felület frissítése az aktuális lépés alapján
    function render() {
        if (appState.currentStep === STEPS.SEARCH) { // Ha a felhasználó járatokat keres
            $("#flight-search-container").show();
            if (localStorage.getItem("flightsResults")) {
                $("#flights").show();
            }
            $("#flight-search").show();
            $("#details-fill").hide();
        } else if (appState.currentStep === STEPS.PASSENGERS) { // Ha a felhasználó az utasadatokat adja meg
            $("#flight-search-container").hide();
            $("#flights").hide();
            $("#flight-search").hide();
            $("#details-fill").show();
            $("#passenger-form").show();
            $("#payment-form").hide();
        } else if (appState.currentStep === STEPS.PAYMENT) { // Ha a felhasználó a fizetési adatokat adja meg
            $("#flights").hide();
            $("#flight-search").hide();
            $("#flight-search-container").hide();
            $("#details-fill").show();
            $("#passenger-form").hide();
            $("#payment-form").show();
        }
    }

    // A függvények becsomagolása, hogy áttudjuk őket adni visszahívási függvény paraméterként más függvényeknek
    const wrappedSetStep = (step) => setStep(step, render);
    const wrappedUpdateNavbar = (isLoggedIn) => updateNavbar(isLoggedIn, wrappedSetStep);
    const wrappedCheckTokenValidity = () => checkTokenValidity(wrappedUpdateNavbar);

    // Eseménykezelők regisztrálása
    initAuthEvents(wrappedUpdateNavbar);
    initFlightEvents();
    initBookingEvents(wrappedSetStep, wrappedCheckTokenValidity, wrappedUpdateNavbar);

    // A keresési paraméterek és a járatkeresési eredmények újratöltése, ha újratöltődik az oldal
    reloadSearchParameters();
    reloadFlightResults();

    // Vissza gombok kezelése
    $("#back-button").on("click", function () { // Utaskártya nézet vissza gombja
        $("#passenger-container").empty(); // Töröljük az utaskártyákat, hogy ne duplikálódjanak, ha újra foglalást kezdünk
        if (localStorage.getItem("bookingPassengers")) { // Ha van utasadat a helyi tárolóban, akkor töröljük
            localStorage.removeItem("bookingPassengers");
        }
        wrappedSetStep(STEPS.SEARCH);
    });

    $("#back-to-passengers-button").on("click", function() { // Fizetési nézet vissza gombja
        wrappedSetStep(STEPS.PASSENGERS);
    });

    // Jelszó visszaállító token ellenőrzése URL-ből
    $(window).on("load", function () {
        const urlParams = new URLSearchParams(window.location.search);
        const token = urlParams.get("token");

        if(!token) return; // Ha valamiért nincs token a URL-ben, akkor nem csinálunk semmit

        const decoded = jwt_decode(token); // Ellenőrizzük a token érvényességét és lejárati idejét
        const currentTime = Date.now() / 1000;

        if (decoded.exp < currentTime) { // Ha a token lejárt, akkor figyelmeztetjük a felhasználót
            return showAlert("A jelszó visszaállító link lejárt. Kérjük, kérjen új linket.", "danger");
        }
        $("#reset-token-input").val(token);
        $("#reset-password-modal").modal("show");
        // A token eltávolítása az URL-ből és az előzményekből, hogy ne lehessen újra felhasználni
        window.history.replaceState(null, "", window.location.pathname);
    });

    // Állapot betöltése és token validálás induláskor
    loadState((step) => { // Névtelen függvény, ami a betöltött lépést kapja paraméterként, hogy elkerüljök a körkörös hivatkozást
        if (step === STEPS.PASSENGERS || step === STEPS.PAYMENT) {
            const flightOffer = JSON.parse(localStorage.getItem("flightConfirmedPrice"));
            renderPriceDetails(flightOffer);
            renderPassengerForms();
        }
        render();
    });

    wrappedCheckTokenValidity();

})();