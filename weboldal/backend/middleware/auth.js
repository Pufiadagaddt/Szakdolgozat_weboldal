const jwt = require("jsonwebtoken");
const SECRET_KEY = process.env.SECRET_KEY;

function authenticateToken(req, res, next) { // Süti ellenőrző middleware
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({ valid: false });
    }

    jwt.verify(token, SECRET_KEY, (error, user) => { // Token érvényességének ellenőrzése
        if (error) {
            return res.status(401).json({ valid: false });
        }
        
        req.user = user; // Továbbadjuk a kezelőfüggvénynek a token tartalmát
        next(); // Átadjuk az irányítást a kezelőfüggvénynek
    });
}

module.exports = authenticateToken;