
// Útvonal generáló függvény
function buildTimelineHtml({ departureTime, arrivalTime, departureCity, departureAirport, arrivalCity, arrivalAirport, duration, stopovers, iconRotation }) {
    return `
        <div class="row align-items-center text-start">
            <div class="col-4 mb-3 mb-0">
                <h4 class="fw-bold mb-1 text-dark">${formatDateTime(departureTime)}</h4>
                <div class="fs-6 fw-medium mb-0 text-dark">${departureCity}</div>
                <div class="text-muted small mb-0">${departureAirport}</div>
            </div>
            <div class="col-4 text-center mb-3 mb-0 px-2 px-4">
                <div class="text-muted small mb-1 fw-medium"><i class="bi bi-clock me-1"></i>${duration}</div>
                <div class="d-flex align-items-center my-2">
                    <hr class="flex-grow-1 my-0 border-secondary opacity-25">
                    <i class="bi bi-airplane-fill text-muted mx-2" style="transform: rotate(${iconRotation});"></i>
                    <hr class="flex-grow-1 my-0 border-secondary opacity-25">
                </div>
                <div>${stopovers < 1 ? `<div class="badge rounded-pill bg-success px-3 fw-medium">Közvetlen</div>`
                    : `<div class="badge rounded-pill bg-warning text-dark px-3 fw-medium">${stopovers} átszállás</div>`}
                </div>
            </div>
            <div class="col-4 text-end">
                <h4 class="fw-bold mb-1 text-dark">${formatDateTime(arrivalTime)}</h4>
                <div class="fs-6 fw-medium mb-0 text-dark">${arrivalCity}</div>
                <div class="text-muted small mb-0">${arrivalAirport}</div>
            </div>
        </div>
    `;
}

// Az útvonalak szegmenseinek részletezése a kártya legalján (retúr esetén két oszlop egymás mellett)
function buildSegmentsBadgeHtml(airlines, flightNumbers, departureCities, arrivalCities) {
    return airlines.map((airline, i) => `
        <div class="d-flex flex-wrap align-items-center bg-light border rounded-3 p-2 small">
            <div class="badge bg-primary me-2">${airline}</div>
            <div class="badge bg-primary me-3">${flightNumbers[i]}</div>
            <div class="fw-medium text-dark">${departureCities[i]} <i class="bi bi-arrow-right mx-1 text-muted"></i> ${arrivalCities[i]}</div>
        </div>
    `).join("");
}

function formatDuration(Duration) { // Időtartam formázása a felhasználó számára
    return Duration.replace("PT", "").replace("H", " óra ").replace("M", " perc");
}

function formatDateTime(dateString) { // Dátum és idő formázása a felhasználó számára
    const date = new Date(dateString);
    return date.toLocaleString("hu-HU", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}

export function generateFlightCardHtml(flight, index) { // Járatkártya generáló függvény
    const price = parseFloat(flight.price.total);
    const seats = flight.numberOfBookableSeats;
    const isRoundTrip = flight.itineraries.length > 1;

    const itinerary1 = flight.itineraries[0];
    const departure1 = itinerary1.segments[0].departure.at;
    const arrival1 = itinerary1.segments[itinerary1.segments.length - 1].arrival.at;
    const duration1 = formatDuration(itinerary1.duration);
    const segmentsCount1 = itinerary1.segments.length - 1;

    const outboundDepartureCities = isRoundTrip ? flight.outboundDepartureCities : flight.departureCities;
    const outboundDepartureAirports = isRoundTrip ? flight.outboundDepartureAirports : flight.departureAirports;
    const outboundArrivalCities = isRoundTrip ? flight.outboundArrivalCities : flight.arrivalCities;
    const outboundArrivalAirports = isRoundTrip ? flight.outboundArrivalAirports : flight.arrivalAirports;
    const outboundAirlines = isRoundTrip ? flight.outboundAirlines : flight.airlines;
    const outboundFlightNumbers = isRoundTrip ? flight.outboundFlightNumbers : flight.flightNumbers;

    let leftSideHtml = ""; // A kártya baloldali (középső) része

    if (!isRoundTrip) { // Ha egyirányú, csak egyetlen útvonal van
        leftSideHtml = `
            <div class="d-flex justify-content-between align-items-center mb-4">
                <div class="badge bg-primary bg-opacity-10 text-primary rounded-pill px-3 py-2 fw-semibold">
                    <i class="bi bi-airplane-fill me-2 d-inline-block" id="outbound-flight-icon"></i>Odaút
                </div>
                <div class="text-secondary small fw-medium">
                    <i class="bi bi-person-check-fill me-1"></i> Szabad helyek: <strong class="text-dark">${seats}</strong>
                </div>
            </div>
            ${buildTimelineHtml({ // Útvonal (ez a középső része a kártyának)
                departureTime: departure1, arrivalTime: arrival1,
                departureCity: outboundDepartureCities[0], departureAirport: outboundDepartureAirports[0],
                arrivalCity: outboundArrivalCities[outboundArrivalCities.length - 1],
                arrivalAirport: outboundArrivalAirports[outboundArrivalAirports.length - 1],
                duration: duration1, stopovers: segmentsCount1, iconRotation: "90deg"
            })}
            <div class="mt-4 pt-3 border-top">
                <div class="text-muted small mb-2 fw-medium"><i class="bi bi-info-circle me-1"></i>Útvonal részletei:</div>
                <div class="d-flex flex-column gap-2">${buildSegmentsBadgeHtml(outboundAirlines, outboundFlightNumbers, 
                    outboundDepartureCities, outboundArrivalCities)}</div>
            </div>
        `;
    } else { // Retúrnál egy odaút, egy visszaút
        const itinerary2 = flight.itineraries[1];
        const departure2 = itinerary2.segments[0].departure.at;
        const arrival2 = itinerary2.segments[itinerary2.segments.length - 1].arrival.at;
        const duration2 = formatDuration(itinerary2.duration);
        const segmentsCount2 = itinerary2.segments.length - 1;

        const returnDepartureCities = flight.returnDepartureCities;
        const returnDepartureAirports = flight.returnDepartureAirports;
        const returnArrivalCities = flight.returnArrivalCities;
        const returnArrivalAirports = flight.returnArrivalAirports;
        const returnAirlines = flight.returnAirlines;
        const returnFlightNumbers = flight.returnFlightNumbers;

        leftSideHtml = `
            <div class="d-flex justify-content-between align-items-center mb-4">
                <div class="badge bg-primary bg-opacity-10 text-primary rounded-pill px-3 py-2 fw-semibold">
                    <i class="bi bi-airplane-fill me-2 d-inline-block" id="outbound-flight-icon"></i>Odaút
                </div>
                <div class="text-secondary small fw-medium">
                    <i class="bi bi-person-check-fill me-1"></i> Szabad helyek: <strong class="text-dark">${seats}</strong>
                </div>
            </div>
            ${buildTimelineHtml({
                departureTime: departure1, arrivalTime: arrival1,
                departureCity: outboundDepartureCities[0], departureAirport: outboundDepartureAirports[0],
                arrivalCity: outboundArrivalCities[outboundArrivalCities.length - 1], 
                arrivalAirport: outboundArrivalAirports[outboundArrivalAirports.length - 1],
                duration: duration1, stopovers: segmentsCount1, iconRotation: "90deg"
            })}
            <hr class="my-4 border-secondary opacity-25">
            <div class="d-flex justify-content-start align-items-center mb-4">
                <div class="badge bg-primary bg-opacity-10 text-primary rounded-pill px-3 py-2 fw-semibold">
                    <i class="bi bi-airplane-fill me-2 d-inline-block" id="return-flight-icon"></i>Visszaút
                </div>
            </div>
            ${buildTimelineHtml({
                departureTime: departure2, arrivalTime: arrival2,
                departureCity: returnDepartureCities[0], departureAirport: returnDepartureAirports[0],
                arrivalCity: returnArrivalCities[returnArrivalCities.length - 1], 
                arrivalAirport: returnArrivalAirports[returnArrivalAirports.length - 1],
                duration: duration2, stopovers: segmentsCount2, iconRotation: "270deg"
            })}
            <div class="mt-4 pt-3 border-top">
                <div class="text-muted small mb-3 fw-medium"><i class="bi bi-info-circle me-1"></i>Útvonal részletei:</div>
                <div class="row g-3">
                    <div class="col-6">
                        <div class="text-dark small fw-bold mb-2">Odaút</div>
                        <div class="d-flex flex-column gap-2">${buildSegmentsBadgeHtml(outboundAirlines, outboundFlightNumbers,
                            outboundDepartureCities, outboundArrivalCities)}</div>
                    </div>
                    <div class="col-6">
                        <div class="text-dark small fw-bold mb-2">Visszaút</div>
                        <div class="d-flex flex-column gap-2">${buildSegmentsBadgeHtml(returnAirlines, returnFlightNumbers,
                            returnDepartureCities, returnArrivalCities)}</div>
                    </div>
                </div>
            </div>
        `;
    }
    // A teljes kártya HTML kódja (a jobb oldali rész mindig azonos)
    return `
        <div class="card border-0 shadow-sm rounded-4 mb-4 flight-card">
            <div class="row g-0 h-100">
                <div class="col-9 p-4">${leftSideHtml}</div>
                <div class="col-3 bg-light d-flex flex-column justify-content-center align-items-center p-4 border-start">
                    <div class="mb-1 fw-bold fs-3 text-uppercase">Fizetendő</div>
                    <h3 class="fw-bold text-primary">${formatPrice(price)}</h3>
                    <div class="text-muted mb-1 small text-uppercase mb-4">Poggyász az árban</div>
                    <button class="btn btn-primary btn-lg rounded-pill w-100 shadow-sm fw-bold foglalas-gomb-repjegy" data-id="${index}">Kiválasztom</button>
                </div>
            </div>
        </div>
    `;
}

// Segédfüggvény a keresési találatokhoz való görgetéshez lapváltáskor és kereséskor
export function scrollToResults() {
    document.getElementById("flights").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

export function formatPrice(price) { // Ár formázása a felhasználó számára
    return new Intl.NumberFormat("hu-HU", {
        style: "currency",
        currency: "HUF",
        minimumFractionDigits: 0,
        maximumFractionDigits: 4
    }).format(price);
}