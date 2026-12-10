const fs = require("fs");
const path = require("path");
const Amadeus = require("amadeus");
const sql = require("mssql");
const { poolPromise } = require("../db");
const { sendBookingConfirmationEmail } = require("../utils/emailService");
const { extractSegmentDetails } = require("../utils/flightHelpers");

const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_API_KEY,
    clientSecret: process.env.AMADEUS_API_SECRET,
});

const locationsRoute = process.env.FLIGHT_LOCATIONS;
const flightResultName = process.env.FLIGHT_SEARCH_NAME;
const flightResultRoute = process.env.FLIGHT_SEARCH_PATH;
const flightPriceName = process.env.FLIGHT_PRICE_NAME;
const flightPriceRoute = process.env.FLIGHT_PRICE_PATH;

const getLocations = async (req, res) => { // Helyszínek lekérdezése a bevitt érték alapján, hogy feltöltsük az autocomplete-t adatokkal
    try {
        const keyword = req.query.keyword;
        const type = req.query.type; // Ez csak az Amadeus API megszűnése és a lementett JSON betöltése miatt szükséges

        /*const locationResponse = await amadeus.referenceData.locations.get({
            keyword,
            subType: "CITY", // Csak város
        });

        const suggestions = locationResponse.data.map(loc => ({
            label: `${loc.address.cityName} – ${loc.address.countryName}`,
            value: loc.address.cityName, 
            iataCode: loc.iataCode 
        }));*/

        let fileName = "honnan_suggestions.json"; // Változó, amely tartalmazza a JSON fájlnevet
        if (type === "to") {
            fileName = "hova_suggestions.json";
        }

        const filePath = path.join(locationsRoute, fileName); // JSON fájlok elérési útvonala

        // Ellenőrizzük, hogy helyes útvonalat adtunk-e meg, és hogy a fájl létezik-e
        if (!fs.existsSync(filePath)) {
            console.error(`A keresett fájl nem található: ${filePath}`);
            return res.status(404).json({ error: "A kért adatok átmenetileg nem elérhetők." });
        }

        // Fájl beolvasása
        const jsonFile = fs.readFileSync(filePath, "utf-8");
        const suggestions = JSON.parse(jsonFile);

        res.status(200).json(suggestions);
    } catch (error) {
        console.error("Autocomplete hiba: ", error);
        res.status(500).json({ message: "Hiba történt a helyszínek lekérdezése során." });
    }
};

const searchFlights = async (req, res) => { // Járatok keresése
    try {
        const { from, to, adultSeats, departureDate, flightType, 
        returnDate, nonStop, travelClass, childrenSeats, infantSeats } = req.query;

        /*let parameters = {
            originLocationCode: from,
            destinationLocationCode: to,
            departureDate: departureDate,
            adults: adultSeats,
            children: childrenSeats,
            infants: infantSeats,
            travelClass: travelClass,
            currencyCode: "HUF"
        }

        if (flightType === "round-trip") {
            parameters.returnDate = returnDate;
        }

        if (nonStop === "true") {
            parameters.nonStop = true;
        }

        console.log("Parameters: ", parameters);

        const flightResponse = await amadeus.shopping.flightOffersSearch.get(parameters);

        console.log("FlightResponse: ", flightResponse);

        const flights = flightResponse.data.map(flight => {
            if (flight.itineraries.length === 1) {
                const segmentDetails = extractSegmentDetails(flight.itineraries[0].segments);
                return { ...flight, ...segmentDetails };
            } 
            else {
                const outboundDetails = extractSegmentDetails(flight.itineraries[0].segments);
                const returnDetails = extractSegmentDetails(flight.itineraries[1].segments);
                
                const formatDetails = (prefix, details) => { // Átnevezzük a kulcsokat retúr esetén,
                    const result = {};                       // hogy ne ütközzenek a kulcsnevek
                    for (const key in details) {
                        const newKey = prefix + key.charAt(0).toUpperCase() + key.slice(1);
                        result[newKey] = details[key];
                    }
                    return result;
                };

                return { 
                    ...flight, 
                    ...formatDetails("outbound", outboundDetails),
                    ...formatDetails("return", returnDetails)
                };
            }
        });
        console.log("Repülőjáratok: ", flights);
        */

        const fileName = flightResultName;
        const filePath = path.join(flightResultRoute, fileName);
        if (!fs.existsSync(filePath)) {
            console.error(`A keresett fájl nem található: ${filePath}`);
            return res.status(404).json({ error: "A kért adatok átmenetileg nem elérhetők." });
        }
        const jsonFile = fs.readFileSync(filePath, "utf-8");
        res.status(200).json(JSON.parse(jsonFile));
    } catch (error) {
        console.error("Amadeus API hiba: ", error);
        res.status(500).json({ message: "Hiba történt a repülőjáratok keresésekor." });
    }
};

const confirmFlightPrice = async (req, res) => { // A foglaláshoz kiválasztott járat jegyárainak megerősítése
    /*try {
        const { flightOffer } = req.body;
        const pricingResponse = await amadeus.shopping.flightOffers.pricing.post(
            {
                data: {
                    type: "flight-offers-pricing",
                    flightOffers: [flightOffer],
                },
            },
            { include: "credit-card-fees,detailed-fare-rules" }
        );
        console.log("Ár megerősítési válasz: ", pricingResponse.data);
        res.status(200).json(pricingResponse.data);
    } catch (error) {
        console.error("Ár megerősítési hiba: ", error);
        res.status(500).json({ message: "Hiba történt az ár megerősítésekor." });
    }*/

    const fileName = flightPriceName;
    const filePath = path.join(flightPriceRoute, fileName);
    if (!fs.existsSync(filePath)) {
        console.error(`A keresett fájl nem található: ${filePath}`);
        return res.status(404).json({ error: "A kért adatok átmenetileg nem elérhetők." });
    }
    const jsonFile = fs.readFileSync(filePath, "utf-8");
    res.status(200).json(JSON.parse(jsonFile));
};

const createFlightReservation = async (req, res) => { // Foglalás rögzítése az adatbázisban
    const userId = req.user.userId;

    const { 
        totalPrice, currency, origin, destination, 
        departureDate, returnDate, adults, children, infants, 
        passengers, passengerPricings, itineraries 
    } = req.body;

    let transaction; // a try/catch blokkon kívül hozzuk létre, hogy a catch ág is elérje

    try {
        const pool = await poolPromise;
        transaction = pool.transaction();   // Tranzakciót használunk, mert egymás után több SQL lekérdezést hajtunk végre,
        await transaction.begin();          // és függenek egymástól, így ha az egyik sikertelen, a többit is vissza kell vonni

        const bookingsRequest = transaction.request(); // Rekord létrehozása a Bookings táblában
        bookingsRequest.input("userId", sql.Int, userId);
        bookingsRequest.input("totalPrice", sql.Decimal(10, 2), totalPrice);
        bookingsRequest.input("currency", sql.Char(3), currency);
        bookingsRequest.input("origin", sql.NVarChar(50), origin);
        bookingsRequest.input("destination", sql.NVarChar(50), destination);
        bookingsRequest.input("departureDate", sql.DateTime2, departureDate);
        bookingsRequest.input("returnDate", sql.DateTime2, returnDate);
        bookingsRequest.input("adults", sql.TinyInt, adults);
        bookingsRequest.input("children", sql.TinyInt, children);
        bookingsRequest.input("infants", sql.TinyInt, infants);

        const bookingResult = await bookingsRequest.query(`
            INSERT INTO Bookings (UserId, TotalPrice, Currency, Origin, Destination, DepartureDate, ReturnDate, Adults, Children, Infants)
            OUTPUT INSERTED.BookingId
            VALUES (@userId, @totalPrice, @currency, @origin, @destination, @departureDate, @returnDate, @adults, @children, @infants)
        `);
        
        // Eltároljuk a foglalás rekord azonosítóját, hogy áttudjuk adni paraméterként a többi rekordnak
        const currentBookingId = bookingResult.recordset[0].BookingId;

        if (passengers && passengers.length > 0) {
            for (const pas of passengers) { // Megkeressük az aktuális utas típusához tartozó jegyárat
                const matchedPricing = passengerPricings.find(tp => tp.passengerType === pas.type);
                const pasPrice = matchedPricing.price;

                const passengersRequest = transaction.request(); // Utas rekord létrehozása a Passengers táblában
                passengersRequest.input("bookingId", sql.Int, currentBookingId);
                passengersRequest.input("passengerType", sql.NVarChar(11), pas.type); 
                passengersRequest.input("firstName", sql.NVarChar(50), pas.firstName);
                passengersRequest.input("lastName", sql.NVarChar(50), pas.lastName);
                passengersRequest.input("ticketPrice", sql.Decimal(10, 2), pasPrice); 
                passengersRequest.input("currency", sql.Char(3), currency);
                passengersRequest.input("gender", sql.VarChar(6), pas.gender);
                passengersRequest.input("birthYear", sql.Char(4), pas.birthDate.year);
                passengersRequest.input("birthMonth", sql.Char(2), pas.birthDate.month);
                passengersRequest.input("birthDay", sql.Char(2), pas.birthDate.day);

                await passengersRequest.query(`
                    INSERT INTO Passengers (BookingId, PassengerType, FirstName, LastName, 
                        TicketPrice, Currency, Gender, BirthYear, BirthMonth, BirthDay)
                    VALUES (
                        @bookingId, @passengerType, @firstName, @lastName, @ticketPrice, 
                        @currency, @gender, @birthYear, @birthMonth, @birthDay)
                `);
            }
        }

        if (itineraries && itineraries.length > 0) {
            for (let i = 0; i < itineraries.length; i++) {
                const itinerary = itineraries[i];
                
                const itinerariesRequest = transaction.request(); // Útvonal rekord létrehozása a FlightItineraries táblában
                itinerariesRequest.input("bookingId", sql.Int, currentBookingId);
                itinerariesRequest.input("direction", sql.VarChar(10), itinerary.direction);
                itinerariesRequest.input("itineraryOrder", sql.Int, i + 1);
                itinerariesRequest.input("duration", sql.VarChar(10), itinerary.duration);

                const itinerariesResult = await itinerariesRequest.query(`
                    INSERT INTO FlightItineraries (BookingId, Direction, ItineraryOrder, Duration)
                    OUTPUT INSERTED.ItineraryId
                    VALUES (@bookingId, @direction, @itineraryOrder, @duration)
                `);

                // Eltároljuk az útvonal rekord azonosítóját, hogy áttudjuk adni paraméterként a szegmens rekordoknak
                const currentItineraryId = itinerariesResult.recordset[0].ItineraryId;

                if (itinerary.segments && itinerary.segments.length > 0) {
                    for (let j = 0; j < itinerary.segments.length; j++) {
                        const segment = itinerary.segments[j];
                        
                        const segmentsRequest = transaction.request(); // Szegmens rekord létrehozása a FlightSegments táblában
                        segmentsRequest.input("itineraryId", sql.Int, currentItineraryId);
                        segmentsRequest.input("departureAirport", sql.Char(3), segment.departureAirport);
                        segmentsRequest.input("arrivalAirport", sql.Char(3), segment.arrivalAirport);
                        segmentsRequest.input("departureDate", sql.DateTime2, segment.departureDate);
                        segmentsRequest.input("arrivalDate", sql.DateTime2, segment.arrivalDate);
                        segmentsRequest.input("departureAirportName", sql.NVarChar(50), segment.departureAirportName);
                        segmentsRequest.input("arrivalAirportName", sql.NVarChar(50), segment.arrivalAirportName);
                        segmentsRequest.input("departureCityName", sql.NVarChar(50), segment.departureCity);
                        segmentsRequest.input("arrivalCityName", sql.NVarChar(50), segment.arrivalCity);
                        segmentsRequest.input("airline", sql.NVarChar(50), segment.carrierCode);
                        segmentsRequest.input("flightNumber", sql.SmallInt, segment.flightNumber);
                        segmentsRequest.input("duration", sql.VarChar(10), segment.duration);
                        segmentsRequest.input("segmentOrder", sql.TinyInt, j + 1);

                        await segmentsRequest.query(`
                            INSERT INTO FlightSegments (
                                ItineraryId, DepartureAirport, ArrivalAirport, DepartureDate, ArrivalDate, 
                                DepartureAirportName, ArrivalAirportName, DepartureCityName, ArrivalCityName, 
                                Airline, FlightNumber, Duration, SegmentOrder)
                            VALUES (
                                @itineraryId, @departureAirport, @arrivalAirport, @departureDate, @arrivalDate, 
                                @departureAirportName, @arrivalAirportName, @departureCityName, @arrivalCityName, 
                                @airline, @flightNumber, @duration, @segmentOrder)
                        `);
                    }
                }
            }
        }

        await transaction.commit();

        const userEmail = req.user.email;
        const userName = req.user.name;

        sendBookingConfirmationEmail(userEmail, userName, req.body);

        res.status(201).json({ message: "Foglalás sikeresen létrehozva!" });

    } catch (error) {
        if (transaction) {
            await transaction.rollback(); // Ha hiba van a tranzakció közben, mindent visszavonunk
        }
        console.error("Hiba a repülő foglalás során: ", error);
        res.status(500).json({ message: "Hiba történt a repülőjegy foglalás során." });
    }
};

module.exports = {
    getLocations,
    searchFlights,
    confirmFlightPrice,
    createFlightReservation
};