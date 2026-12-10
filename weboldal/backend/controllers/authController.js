const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const sql = require("mssql");
const { poolPromise } = require("../db");
const { sendEmailWithRetry } = require("../utils/emailService");
const SECRET_KEY = process.env.SECRET_KEY;

const checkTokenStatus = (req, res) => { // Süti ellenőrzése
    res.sendStatus(204);
};

const logoutUser = (req, res) => { // Süti törlése
    res.clearCookie("token", {
        httpOnly: true,
        secure: false,
        sameSite: "lax"
    });
    res.sendStatus(204);
};

const requestPasswordReset = async (req, res) => { // Jelszó visszaállítási kérelem e-mail küldése
    try {
        const { email } = req.body;
        const pool = await poolPromise;

        const userResult = await pool.request() // Lekérdezzük, van-e a megadott e-mail címmel regisztrált felhasználó
            .input("email", sql.NVarChar, email)
            .query("SELECT UserId FROM Users WHERE Email = @email");

        if (userResult.recordset.length > 0) { // Ha van, elküldjük a jelszó visszaállító e-mailt
            const userId = userResult.recordset[0].UserId;

            const resetToken = jwt.sign( // Jelszó visszaállító token generálása
                { id: userId },
                SECRET_KEY,
                { expiresIn: "15m" }
            );

            await pool.request() // Eltároljuk a tokent a felhasználó adatbázis rekordjában
                .input("token", sql.VarChar, resetToken)
                .input("userId", sql.Int, userId)
                .query("UPDATE Users SET ResetToken = @token WHERE UserId = @userId");

            const frontendUrl = "http://localhost:8080";
            const resetLink = `${frontendUrl}/?token=${resetToken}`;

            const mailOptions = { // E-mail összeállítása
                from: process.env.EMAIL_FROM,
                to: email,
                subject: "Jelszó visszaállítása",
                html: `
                <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; line-height: 1.6;
                text-align: center; align-items: center;">
                    <h1>Jelszó visszaállítás</h1>
                    <p>Kedves felhasználó!</p>
                    <p>Kaptunk egy kérést a jelszavad visszaállítására. Kattints az alábbi linkre az új jelszó megadásához:</p>
                    <a href="${resetLink}" style="padding: 10px 15px; background-color: #007bff; color: #ffffff; text-decoration:none;
                    border-radius: 5px;">Új jelszó megadása</a>
                    <p>Ez a link 15 percig érvényes. Ha nem te kérted a visszaállítást, nyugodtan hagyd figyelmen kívül ezt az e-mailt,
                    a jelszavad nem fog megváltozni.</p>
                </div>
                `,
            };

            sendEmailWithRetry(mailOptions); // E-mail elküldése
        }

        res.status(200).json({ message: "Ha az e-mail cím létezik a rendszerünkben, elküldtük a visszaállító linket!" });
    } catch (error) {
        console.error("Hiba az elfelejtett jelszó folyamatban: ", error);
        res.status(500).json({ message: "Szerverhiba történt a kérés feldolgozása során." });
    }
};

const registerUser = async (req, res) => { // Felhasználó regisztrálása
    try {
        const { name, email, password } = req.body;
        const pool = await poolPromise;

        const checkUser = await pool.request() // SQL lekérdezés a felhasználó ellenőrzésére az e-mail cím alapján
            .input("email", sql.NVarChar, email)
            .query("SELECT * FROM Users WHERE Email = @email");

        if (checkUser.recordset.length > 0) {
            return res.status(409).json({ message: "Ez az e-mail cím már foglalt!" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await pool.request() // Felhasználó rögzítése az adatbázisban
            .input("name", sql.NVarChar, name)
            .input("email", sql.NVarChar, email)
            .input("password", sql.NVarChar, hashedPassword)
            .query("INSERT INTO Users (Name, Email, Password) VALUES (@name, @email, @password)");

        res.status(201).json({ message: "Sikeres regisztráció!" });
    } catch (error) {
        console.error("Hiba a regisztráció során: ", error);
        res.status(500).json({ message: "Belső szerverhiba történt a regisztráció során." });
    }
};

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;
        const pool = await poolPromise;

        const userResult = await pool.request() // SQL lekérdezés a felhasználó adatainak lekérésére az e-mail cím alapján
            .input("email", sql.NVarChar, email)
            .query("SELECT * FROM Users WHERE Email = @email");

        if (userResult.recordset.length === 0) {
            return res.status(401).json({ message: "Érvénytelen e-mail vagy jelszó!" });
        } // Biztonsági okokból nem áruljuk el, hogy melyik adat hibás

        const user = userResult.recordset[0]; // A felhasználó adatainak lekérése az eredményből
        const validPassword = await bcrypt.compare(password, user.Password); // Hashelt jelszó ellenőrzése a megadott jelszóval
        if (!validPassword) {
            return res.status(401).json({ message: "Érvénytelen e-mail vagy jelszó!" });
        }

        const token = jwt.sign( // JWT token generálása a felhasználó azonosításához
            { userId: user.UserId, name: user.Name, email: user.Email }, 
            SECRET_KEY, 
            { expiresIn: "1h" }
        );

        res.cookie("token", token, { // A token beállítása sütiként
            httpOnly: true, // A süti nem érhető el JavaScriptből
            secure: false, // Localhosthoz ez kell, éles környezetben true-ra kell állítani
            sameSite: "lax", // Ha más domainről érkezik a kérés, a süti el lesz küldve
            maxAge: 1000 * 60 * 60 // 1 óra
        });

        res.status(200).json({ // Visszaküldjük a sikeres bejelentkezés üzenetét és a felhasználó nevét
            message: "Sikeres bejelentkezés!",
            userName: user.Name
        });
    } catch (error) {
        console.error("Hiba a token generálása során: ", error);
        res.status(500).json({ message: "Belső szerverhiba történt." });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;
        const decoded = jwt.verify(token, SECRET_KEY, (error, user) => { // Ellenőrizzük a token érvényességét
            if (error) {
                return res.status(401).json({ message: "A visszaállító link érvénytelen vagy lejárt." });
            }
            return user;
        });

        const userId = decoded.id;
        const pool = await poolPromise;

        const checkUser = await pool.request() // SQL lekérdezéssel megnézzük, van-e visszaállító token eltárolva
            .input("userId", sql.Int, userId)
            .input("token", sql.NVarChar, token)
            .query("SELECT UserId FROM Users WHERE UserId = @userId AND ResetToken = @token");

        if (checkUser.recordset.length === 0) {
            return res.status(410).json({ message: "Ez a visszaállító link már fel lett használva!" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await pool.request() // SQL lekérdezéssel rögzítjük az új jelszót
            .input("userId", sql.Int, userId)
            .input("password", sql.NVarChar, hashedPassword)
            .query("UPDATE Users SET Password = @password, ResetToken = NULL WHERE UserId = @userId");

        res.status(200).json({ message: "Jelszó sikeresen megváltoztatva! Most már bejelentkezhetsz." });
    } catch (error) {
        console.error("Hiba a jelszó visszaállítása során: ", error);
        res.status(500).json({ message: "Szerverhiba történt a kérés feldolgozása során." });
    }
};

module.exports = {
    checkTokenStatus,
    logoutUser,
    requestPasswordReset,
    registerUser,
    loginUser,
    resetPassword
};