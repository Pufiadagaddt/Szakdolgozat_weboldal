require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

// Útvonalgyűjtemények importálása
const authRoutes = require("./routes/authRoutes");
const flightRoutes = require("./routes/flightRoutes");

const app = express(); // Express alkalmazás létrehozása
const PORT = process.env.PORT; // A szerver portjának beállítása a környezeti változóból

// Express middleware beállítása
app.use(cors({ // CORS konfiguráció, mivel a frontend és a backend különböző portokon fut, engedélyezni kell a kéréseket
    origin: "http://localhost:8080",
    credentials: true // Engedélyezzük a sütik küldését a frontend felé
}));
app.use(express.json()); // JSON body parser middleware, hogy a bejövő JSON kéréseket automatikusan feldolgozza
app.use(cookieParser()); // Cookie parser middleware, hogy feltudjuk dolgozni a bejövő sütiket a kérésekben

// Útvonalgyűjtemények hozzárendelése az Express alkalmazáshoz
app.use("/api", authRoutes);
app.use("/api", flightRoutes);

// Szerver indítása
app.listen(PORT, () => {
    console.log(`Backend fut a http://localhost:${PORT} címen.`);
});