const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/auth");
const {
    getLocations,
    searchFlights,
    confirmFlightPrice,
    createFlightReservation
} = require("../controllers/flightController");

// Végpontok hozzáadása az útvonalgyűjtemény objektumhoz
router.get("/locations", getLocations);
router.get("/flights", searchFlights);
router.post("/flights/price-confirmations", authenticateToken, confirmFlightPrice);
router.post("/flight-reservations", authenticateToken, createFlightReservation);

module.exports = router;