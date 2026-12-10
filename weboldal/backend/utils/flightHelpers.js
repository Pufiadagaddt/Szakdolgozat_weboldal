const aircodes = require("aircodes");

function extractSegmentDetails(segments) { // Az Amadeus objektumból kiválogatjuk az IATA kódokat
    const details = {
        departureAirports: [], arrivalAirports: [],
        departureCities: [], arrivalCities: [],
        airlines: [], flightNumbers: [] // A járatszámok csak a későbbi adatfeldolgozás könnyítéséhez kellenek
    };

    segments.forEach(segment => { // Lefordítjuk az IATA kódokat
        const departureAirport = aircodes.getAirportByIata(segment.departure.iataCode); 
        const arrivalAirport = aircodes.getAirportByIata(segment.arrival.iataCode);
        const airline = aircodes.getAirlineByIata(segment.carrierCode);
        // Ha nem sikerül lefordítani (nem valószínű hibaeset), akkor átadjuk magát az IATA kódot
        details.departureAirports.push(departureAirport ? departureAirport.name : segment.departure.iataCode);
        details.arrivalAirports.push(arrivalAirport ? arrivalAirport.name : segment.arrival.iataCode);
        details.departureCities.push(departureAirport ? departureAirport.city : segment.departure.iataCode);
        details.arrivalCities.push(arrivalAirport ? arrivalAirport.city : segment.arrival.iataCode);
        details.airlines.push(airline ? airline.name : segment.carrierCode);
        details.flightNumbers.push(segment.number);
    });

    return details;
}

module.exports = { extractSegmentDetails };