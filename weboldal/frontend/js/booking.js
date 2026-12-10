import { API_URL, STEPS, showAlert } from "./config.js";
import { logoutUser } from "./auth.js";
import { formatPrice } from "./utils.js";

export function renderPriceDetails(flightOffer) {
    if (!flightOffer) return;

    const priceContainer = $(".price-container");
    priceContainer.empty();

    const passengerTypes = { // Az Amadeus objektumban lévő jegyek típusai
        ADULT: "Felnőtt",
        CHILD: "Gyermek",
        HELD_INFANT: "Csecsemő"
    };

    const ticketTypes = {}; // A jegyárakat típus szerint tartalmazó objektum, ami jegy objektumokat tárol

    flightOffer.travelerPricings.forEach(type => { // Kiválogatjuk a jegyek árát típus szerint
        const typeLabel = passengerTypes[type.travelerType]; // A passengerTypes értéke az Amadeus objektumból megadott kulcsal
        const totalPrice = parseFloat(type.price.total); // A jegy ára (totalPrice, mivel ez az adóval számított ár)

        if (!ticketTypes[typeLabel]) { // Ha nincs ilyen jegytípus, létrehozunk egy új objektumot
            ticketTypes[typeLabel] = {
                count: 1,
                total: totalPrice,
            };
        } else { // Ha már létezik a jegytípus, csak hozzáadjuk az attribútumhoz  értékként
            ticketTypes[typeLabel].count += 1;
            ticketTypes[typeLabel].total += totalPrice;
        }
    });

    // Mivel ez egy objektum, használnunk kell az entries() metódust, hogy tömbé alakítsuk és betudjuk járni map-el
    const pricesHtml = Object.entries(ticketTypes).map(([typeLabel, details]) => { // Az összegzett jegyárak HTML kódja
        return `
        <div class="d-flex justify-content-between align-items-center">
            <div class="text-muted">
                <i class="bi bi-person text-secondary me-2"></i>${details.count} × ${typeLabel}
            </div>
            <div class="fw-medium text-dark">${formatPrice(details.total)}</div>
        </div>
    `;
    }).join("");

    // Összeállítjuk a HTML kódot, amit a price-containerbe illesztünk
    const fullHtml = `
        <div class="d-flex align-items-center mb-4 pb-3 border-bottom">
            <div class="bg-primary bg-opacity-10 text-primary rounded-circle d-flex align-items-center justify-content-center me-3" style="width: 45px; height: 45px;">
                <i class="bi bi-wallet2 fs-5"></i>
            </div>
            <h5 class="card-title fw-bold text-dark mb-0">Ár részletei</h5>
        </div>
        <div class="mb-4">${pricesHtml}</div>
        <div class="p-3 bg-light rounded-4 border-0">
            <div class="d-flex justify-content-between align-items-center">
                <div class="fw-bold text-dark fs-6">Végösszeg</div>
                <div class="fw-bold text-primary fs-5">${formatPrice(parseFloat(flightOffer.price.grandTotal))}</div>
            </div>
        </div>
    `;

    priceContainer.append(fullHtml);
}

export function renderPassengerForms() { // Utaskártyák generálása
    const passengerTypes = [ // Utastípus objektumok eltárolása egy tömbben
        { count: parseInt($("#adult-seats").val()), label: "felnőtt", type: "ADULT" },
        { count: parseInt($("#children-seats").val()), label: "gyerek", type: "CHILD" },
        { count: parseInt($("#infant-seats").val()), label: "csecsemő", type: "HELD_INFANT" }
    ];

    const template = document.getElementById("passenger-template"); // Template elem kijelölése natív JavaScriptel,
    const passengerContainer = $("#passenger-container");           // különben nem működne megfelelően a példányosítás

    // Ha nincs adat, a null helyett egy üres tömböt adunk át, hogy ne dobjon hibát
    const savedPassengers = JSON.parse(localStorage.getItem("bookingPassengers")) || [];
    let passengerIndex = 0;

    passengerTypes.forEach(passenger => { // Megváltoztatjuk a kártyák nevét az utastípustól függően
        for (let i = 1; i <= passenger.count; i++) {
            const clone = $(template.content.cloneNode(true)); // Példányosítjuk az utaskártyát és becsomagoljuk egy jQuery objektumba,
            clone.find(".card-title").text(`${i}. ${passenger.label}`); // hogy tudjunk rajta jQuery metódusokat használni
            clone.find(".card").attr("data-passenger-type", passenger.type); // Elmentjük a kártyában az utastípust,
                                                                             // hogy később feltudjuk használni
            if (savedPassengers[passengerIndex]) { // Ha újratöltjük az oldalt, újrageneráljuk a kártyákat a korábban megadott adatokkal,
                const passengerData = savedPassengers[passengerIndex]; // ha létezik a localSorage-ben
                clone.find(".first-name").val(passengerData.firstName);
                clone.find(".last-name").val(passengerData.lastName);
                clone.find(".gender").val(passengerData.gender);
                clone.find(".birth-year").val(passengerData.birthDate.year);
                clone.find(".birth-month").val(passengerData.birthDate.month);
                clone.find(".birth-day").val(passengerData.birthDate.day);
            }

            passengerContainer.append(clone); // Beillesztjük az utaskáryát
            passengerIndex++;
        }
    });
}

export function initBookingEvents(setStepCallback, checkTokenValidityCallback, updateNavbarCallback) { // Eseménykezelők beállítása
    $("#flight-cards").on("click", ".foglalas-gomb-repjegy", async function () {  // Foglalás gomb
        if (!localStorage.getItem("isLoggedIn")) {  
            showAlert("Kérlek, jelentkezz be a foglaláshoz!", "warning");  // Ellenőrizzük, hogy rendelkezik-e aktív munkamenettel a felhasználó
            $("#login-modal").modal("show");  
            return;  
        }

        const flightID = $(this).data("id"); // Azon kártya azonosítója, amelyiken a felhasználó rákattintott a foglalás gombra
        const savedFlightsResults = JSON.parse(localStorage.getItem("flightsResults")); // Az elmentett keresési találat tömb
        const selectedFlight = savedFlightsResults ? savedFlightsResults[flightID] : null;
        // Ha nem létezik ez a járat (nem valószínű), akkor hibát dobunk
        if (!selectedFlight) {
            showAlert("Hiba történt a foglalás során: nem található a kiválasztott járat.", "danger");
            return;
        }

        try { // Jegyárak megerősítése
            const response = await fetch(`${API_URL}/flights/price-confirmations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ flightOffer: selectedFlight })
            });

            const data = await response.json();
            
            if (!response.ok) {
                const error = new Error(data.message || "");
                if (data.valid === false) error.valid = false;
                throw error;
            }
            if (data.length === 0) throw new Error("Nem elérhető árajánlat erre a járatra!"); // Ha üres a tömb, nincs ármegerősítés

            const flightOffer = data.flightOffers[0];
            localStorage.setItem("flightConfirmedPrice", JSON.stringify(flightOffer));
            renderPriceDetails(flightOffer);
            renderPassengerForms();
            setStepCallback(STEPS.PASSENGERS);

        } catch (error) {
            console.error("Hiba az ármegerősítés során: ", error);
            if (error.valid === false) return logoutUser(false, updateNavbarCallback);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
        }
    });

    $("#passenger-form").on("submit", async function (event) { // Tovább gomb az utaskártya nézeten
        event.preventDefault();
        const isTokenValid = await checkTokenValidityCallback();
        if (!isTokenValid) return;

        const passengers = [];
        $("#passenger-container .card").each(function () {  // Minden utaskártya osztályú kártyára meghívjuk
            passengers.push({
                firstName: $(this).find(".first-name").val().trim(),
                lastName: $(this).find(".last-name").val().trim(),
                gender: $(this).find(".gender").val(),
                type: $(this).data("passenger-type"),
                birthDate: {
                    year: $(this).find(".birth-year").val(),
                    month: $(this).find(".birth-month").val(),
                    day: $(this).find(".birth-day").val()
                }
            });
        });

        localStorage.setItem("bookingPassengers", JSON.stringify(passengers));
        setStepCallback(STEPS.PAYMENT);
    });

    $("#payment-form").on("submit", async function (event) { // Fizetés gomb
        event.preventDefault();

        const flightOffer = JSON.parse(localStorage.getItem("flightConfirmedPrice"));
        const flightID = flightOffer.id;
        const flight = JSON.parse(localStorage.getItem("flightsResults"))[flightID];

        const totalPrice = parseFloat(flightOffer.price.total);
        const currency = flightOffer.price.currency;
        const adults = parseInt($("#adult-seats").val());
        const children = parseInt($("#children-seats").val());
        const infants = parseInt($("#infant-seats").val());
        const origin = $("#from").val();
        const destination = $("#to").val();

        // Kiválogatjuk azokat az adatokat egy tömbbe, amikre szükségünk lesz a foglalás adatbázisba való rögzítésekor
        const itineraries = flight.itineraries.map((itinerary, index) => {
            const isOutbound = index === 0; // Ha 0. index, akkor odaút
            const segments = itinerary.segments.map((segment, segmentIndex) => {
                let departureAirportName, arrivalAirportName, departureCity, arrivalCity, airlineName;

                if (flight.itineraries.length === 1) { // Egyirányú út
                    departureAirportName = flight.departureAirports[segmentIndex];
                    arrivalAirportName = flight.arrivalAirports[segmentIndex];
                    departureCity = flight.departureCities[segmentIndex];
                    arrivalCity = flight.arrivalCities[segmentIndex];
                    airlineName = flight.airlines[segmentIndex];
                } else { // Retúr
                    departureAirportName = isOutbound ? flight.outboundDepartureAirports[segmentIndex] : flight.returnDepartureAirports[segmentIndex];
                    arrivalAirportName = isOutbound ? flight.outboundArrivalAirports[segmentIndex] : flight.returnArrivalAirports[segmentIndex];
                    departureCity = isOutbound ? flight.outboundDepartureCities[segmentIndex] : flight.returnDepartureCities[segmentIndex];
                    arrivalCity = isOutbound ? flight.outboundArrivalCities[segmentIndex] : flight.returnArrivalCities[segmentIndex];
                    airlineName = isOutbound ? flight.outboundAirlines[segmentIndex] : flight.returnAirlines[segmentIndex];
                }

                return {
                    departureAirport: segment.departure.iataCode,
                    arrivalAirport: segment.arrival.iataCode,
                    departureAirportName,
                    arrivalAirportName,
                    departureCity,
                    arrivalCity,
                    airlineName,
                    departureDate: segment.departure.at,
                    arrivalDate: segment.arrival.at,
                    carrierCode: segment.carrierCode,
                    flightNumber: segment.number,
                    duration: segment.duration,
                    segmentOrder: segmentIndex + 1
                };
            });

            return {
                direction: isOutbound ? "Outbound" : "Return",
                itineraryOrder: index + 1,
                duration: itinerary.duration,
                segments
            };
        });

        const departureDate = flight.itineraries[0].segments[0].departure.at;
        const returnDate = flight.itineraries.length > 1 ? flight.itineraries[1].segments[0].departure.at : null;
        const passengerData = JSON.parse(localStorage.getItem("bookingPassengers"));

        const passengerPricings = []; // Jegyárak típusonként
        flightOffer.travelerPricings.forEach(ticket => {
            if (!passengerPricings.some(traveler => traveler.travelerType === ticket.passengerType)) {
                passengerPricings.push({
                    passengerType: ticket.travelerType,
                    price: ticket.price.total
                });
            }
        });

        const bookingData = {
            totalPrice, currency, origin, destination, departureDate, returnDate,
            adults, children, infants, passengers: passengerData, passengerPricings, itineraries
        };

        try {
            const response = await fetch(`${API_URL}/flight-reservations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(bookingData)
            });

            const data = await response.json();
            if (!response.ok) {
                const error = new Error(data.message || "");
                if (data.valid === false) error.valid = false;
                throw error;
            }

            const modal = $("#success-booking-modal"); // Sikeres fizetés modális ablak
            const progressBar = $("#modalProgressBar"); // Zöld csík
            modal.one("hidden.bs.modal", function () { // Amikor bezáródik az ablak, visszaállítjuk a zöld csíkot az alaphelyzetbe
                progressBar.css({ transition: "none", width: "0%" }); // Ez az oldal újratöltése nélküli, többszöri foglalásnál szükséges
            });
            modal.one("shown.bs.modal", function () { // Amikor teljesen betöltődött az ablak, elindítjuk a zöld csíkot (enélkül nem működne a progressBar megfelelően)
                progressBar.css({ transition: "width 5s linear", width: "100%" }); // 5 másodperc alatt érjen végig
                setTimeout(() => {
                    modal.modal("hide");
                    setStepCallback(STEPS.SEARCH);
                }, 5000);
            });
            modal.modal("show");
            localStorage.removeItem("bookingPassengers");
	        $("#passenger-container").empty();
            $("#payment-form")[0].reset();
            $("#passenger-form")[0].reset();

        } catch (error) {
            console.error("Hiba a foglalás során: ", error);
            if (error.valid === false) return logoutUser(false, updateNavbarCallback);
            if (error instanceof TypeError) {
                showAlert("Nem sikerült kapcsolódni a szerverhez. Kérlek, próbáld újra később!", "danger");
            } else {
                showAlert(error.message, "danger");
            }
        }
    });
}