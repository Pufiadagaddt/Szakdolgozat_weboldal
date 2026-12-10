const sql = require("mssql");
require("dotenv").config();

// SQL Server adatbázis konfiguráció
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    options: {
        trustServerCertificate: true
    }
};

// Csatlakozás az adatbázishoz
async function connectToDB() {
    const pool = new sql.ConnectionPool(dbConfig);
    try {
        await pool.connect();
        console.log("SQL Server sikeresen csatlakoztatva!");
        return pool; // Kapcsolatgyűjtemény-kezelő visszaadása, hogy használni tudják a controllerek
    } catch (error) {
        console.error("Adatbázis csatlakozási hiba: ", error);
    }
}

const poolPromise = connectToDB();

module.exports = { poolPromise };
