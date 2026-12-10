import { API_URL, showAlert, } from "./config.js";
import { scrollToResults, generateFlightCardHtml } from "./utils.js";

export function setupAutocomplete(inputId, hiddenIataId) { // Autocomplete funkció
    $(`#${inputId}`).autocomplete({
        source: async function (request, response) {
            try {
                const keyword = request.term; // Beviteli mező értéke
                const type = inputId; // Csak a fájlbeolvasás miatt kell
                
                const endpointResponse = await fetch(`${API_URL}/locations?keyword=${keyword}&type=${type}`);
                const data = await endpointResponse.json();
                if (!endpointResponse.ok) throw new Error("Hálózati hiba történt a helyek lekérdezésekor.");
                response(data);
            } catch (error) {
                console.error("Autocomplete hiba: ", error);
                response([]); // Ha nincs találat, egy üres tömböt adunk át
            }
        },
        minLength: 2, // Csakis legalább két karakter megadása után ajánlunk fel városokat
        select: function (event, ui) {
            $(`#${inputId}`).val(ui.item.value); // A városnevet megadjuk a beviteli mező értékeként
            $(`#${hiddenIataId}`).val(ui.item.iataCode); // Az IATA kódot eltároljuk egy rejtett beviteli mezőben, hogy később kitudjak olvasni
            return false;
        }
    });
}

export function toggleReturnDate() { // Visszaút dátum mező megjelenítése/elrejtése az út típusától függően
    const flightType = $("#flight-type");      
    const returnDateElement = $("#return-date-element");
    if (flightType.val() === "round-trip") { // Retúr
        returnDateElement.show();
        $("#return-date").attr("required", true); // Ebben az esetben kötelező mező
    } else { // Egyirányú
        returnDateElement.hide();
        $("#return-date").attr("required", false);
    }
}

export function reloadSearchParameters() { // Ha el van mentve a korábbi keresés paraméterlistája, az oldal újratöltésénél behelyettesítjük a mezők értékeit
    const savedFlightsSearch = JSON.parse(localStorage.getItem("flightsSearch"));
    if (savedFlightsSearch) {
        $("#from-iata").val(savedFlightsSearch.from);
        $("#to-iata").val(savedFlightsSearch.to);
        $("#from").val(savedFlightsSearch.fromCity);
        $("#to").val(savedFlightsSearch.toCity);
        $("#departure-date").val(savedFlightsSearch.departureDate);
        $("#seats").val(savedFlightsSearch.seats);
        $("#children-seats").val(savedFlightsSearch.childrenSeats);
        $("#infant-seats").val(savedFlightsSearch.infantSeats);
        $("#flight-type").val(savedFlightsSearch.flightType);
        if (savedFlightsSearch.flightType === "round-trip") {
            $("#return-date").val(savedFlightsSearch.returnDate);
        }
        $("#no-stops").prop("checked", savedFlightsSearch.nonStop);
        $("#travel-class").val(savedFlightsSearch.travelClass);
        toggleReturnDate();
    }
}

export function reloadFlightResults() { //  Ha el van mentve a korábbi keresés találatlistája, az oldal újratöltésénél visszaépítjük a kártyákat
    const savedFlightsResults = JSON.parse(localStorage.getItem("flightsResults"));
    if (savedFlightsResults) {
        const flightContainer = $("#flight-cards");
        const paginationContainer = $("#pagination-container-flights");
        const savedPage = localStorage.getItem("flightsPaginationPage");

        paginationContainer.pagination({ // Ugyanaz a logika mint a keresés gombra kattintáskor
            dataSource: savedFlightsResults,
            pageSize: 6,
            className: "paginationjs-theme-blue",
            pageNumber: savedPage,
            callback: function (data, pagination) {
                localStorage.setItem("flightsPaginationPage", pagination.pageNumber);
                flightContainer.empty();
                data.forEach((flight, index) => {
                    const cardHtml = generateFlightCardHtml(flight, index);
                    flightContainer.append(cardHtml);
                });
                scrollToResults();
            }
        });
        $("#flights").show();
    }
}

export function initFlightEvents() { // Eseménykezelők
    $("#flight-type").on("change", toggleReturnDate); // Visszaút dátum mező megjelenítése/elrejtése az út alapján

    // Autocomplete funkció beállítása
    setupAutocomplete("from", "from-iata");
    setupAutocomplete("to", "to-iata");

    $("#flight-form").on("submit", async function (event) {
        event.preventDefault();

        const seats = parseInt($("#seats").val());
        const infantSeats = parseInt($("#infant-seats").val());
        if (infantSeats > seats) {
            return showAlert("A csecsemők számának megegyezőnek kell lennie a felnőttek számával!", "warning");
        }
        const childrenSeats = parseInt($("#children-seats").val());
        if (childrenSeats + seats > 9) {
            return showAlert("A felnőttek és gyerekek száma nem lehet nagyobb 9-nél!", "warning");
        }
        const from = $("#from-iata").val();
        const to = $("#to-iata").val();
        const fromCity = $("#from").val();
        const toCity = $("#to").val();
        const flightType = $("#flight-type").val();
        let returnDate;
        if (flightType === "round-trip") {
            returnDate = $("#return-date").val();
        }
        const departureDate = $("#departure-date").val();
        const nonStop = $("#no-stops").is(":checked");
        const travelClass = $("#travel-class").val();

        localStorage.setItem("flightsSearch", JSON.stringify({ 
            from, to, fromCity, toCity, flightType, departureDate, returnDate, 
            nonStop, travelClass, seats, childrenSeats, infantSeats }));

        let url = `${API_URL}/flights?from=${from}&to=${to}&departureDate=${departureDate}&seats=${seats}&flightType=${flightType}
        &nonStop=${nonStop}&travelClass=${travelClass}&childrenSeats=${childrenSeats}&infantSeats=${infantSeats}`;
        if (returnDate) {
            url += `&returnDate=${returnDate}`;
        }

        $("#flights").hide(); // Elrejtjük a találatok részt, hátha vannak már korábbi találatok megjelenítve
        $("#loading-spinner").show(); // Töltés ikon megjelenítése

        try {
            const response = await fetch(url);

            const data = await response.json();
            if (!response.ok) throw new Error(data.message);
            if (data.length === 0) throw new Error("Nincs találat!");

            const flightContainer = $("#flight-cards"); // Ide kerülnek a járatkártyák
            const paginationContainer = $("#pagination-container-flights"); // Lapozás felület

            paginationContainer.empty(); // Töröljük a lapozás felületét, hogy biztosan ne fussunk hibára
            paginationContainer.pagination({ // Lapozás beállítása
                dataSource: data,
                pageSize: 6,
                className: "paginationjs-theme-blue",
                callback: function (data, pagination) { // Visszahívó függvény, lapváltáskor hívjuk meg
                    localStorage.setItem("flightsPaginationPage", pagination.pageNumber);
                    flightContainer.empty(); // Kiürítjük a járatkártyákat, hogy ne pakolódjanak egymásra
                    data.forEach((flight, index) => {
                        const cardHtml = generateFlightCardHtml(flight, index);
                        flightContainer.append(cardHtml);
                    });
                    scrollToResults();
                }
            });
            localStorage.setItem("flightsResults", JSON.stringify(data));
            $("#loading-spinner").hide(); // Töltésikon elrejtése
            $("#flights").show(); // Megjelenítjük a találatokat
            scrollToResults();

        } catch (error) {
            console.error("Járatkeresési hiba: ", error);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
            $("#loading-spinner").hide();
            localStorage.removeItem("flightsResults");
        }
    });
}