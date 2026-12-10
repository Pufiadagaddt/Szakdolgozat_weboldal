const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/auth");
const {
    checkTokenStatus,
    logoutUser,
    requestPasswordReset,
    registerUser,
    loginUser,
    resetPassword
} = require("../controllers/authController");

// Végpontok hozzáadása az útvonalgyűjtemény objektumhoz
router.get("/sessions/current", authenticateToken, checkTokenStatus);
router.delete("/sessions/current", authenticateToken, logoutUser);
router.post("/users/password-reset-tokens", requestPasswordReset);
router.post("/users", registerUser);
router.post("/sessions", loginUser);
router.patch("/users/password-reset-tokens", resetPassword);

module.exports = router;