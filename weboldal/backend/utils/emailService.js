const transporter = require("../config/transporter");
const { setTimeout } = require("timers/promises");

async function sendEmailWithRetry(mailOptions, delayMs = 5000) { // Garantált e-mail küldés, újrapróbálkozás 5 másodpercenként, amíg sikeres nem lesz
    let attempt = 1;
    
    while (true) {
        try {
            await transporter.sendMail(mailOptions); // E-mail küldés próbálkozás
            console.log(`Az email sikeresen elküldve a(z) ${attempt}. próbálkozásra.`);
            break; // Ha elment (nem dob hibát), kilépünk a ciklusból
        } catch (error) {
            console.log(`${attempt}. email küldési kísérlet sikertelen: ${error.message}. Újrapróbálkozás ${delayMs / 1000} másodperc múlva...`);
            await setTimeout(delayMs); // Ha nem sikerült elküldeni, várunk, mert nem akarjuk leterhelni az SMTP szervert
            attempt++;
        }
    }
}

function sendBookingConfirmationEmail(userEmail, userName, bookingData) { // Foglalást megerősítő e-mail küldése a felhasználónak, a foglalás adataival
    try {
        const formatDateTime = (dateString) => { // Dátum és idő formázása a magyar helyi időzónához
            const date = new Date(dateString);
            return date.toLocaleString("hu-HU", { 
                year: "numeric",
                month: "2-digit",
                day: "2-digit", 
                hour: "2-digit",
                minute: "2-digit" 
            });
        };

        const formatPrice = (price) => { // Ár formázása a felhasználó számára
            return new Intl.NumberFormat("hu-HU", {
                style: "currency",
                currency: "HUF",
                minimumFractionDigits: 0,
                maximumFractionDigits: 4
            }).format(price);
        };

        const formatDuration = (isoDuration) => { // Időtartam formázása a felhasználó számára
            return isoDuration.replace("PT", "").replace("H", " óra ").replace("M", " perc");
        };

        // HTML e-mail sablon létrehozása a foglalás adataival
        // Utasok adatainak részletes megjelenítése lista nézetben
        const passengersHtml = bookingData.passengers.map(passenger => `
            <li style="padding: 5px 0; border-bottom: 1px dashed #eee;">
                👤 <strong>${passenger.lastName} ${passenger.firstName}</strong> 
                <div style="color: #777; font-size: 12px; display: inline-block;">(${passenger.type === "ADULT" ? "Felnőtt" : passenger.type === "CHILD" ? "Gyermek" : "Csecsemő"},
                ${passenger.gender === "male" ? "Férfi" : "Nő"})</div>
            </li>
        `).join("");

        // Járatadatok részletes megjelenítése
        const itinerariesHtml = bookingData.itineraries.map(itinerary => `
            <div style="margin-top: 15px; padding: 10px; background-color: #f8f9fa; border-left: 4px solid #0056b3;">
                <h4 style="margin: 0 0 10px 0; color: #0056b3;">
                    ${itinerary.direction === "OUTBOUND" ? "🛫 Odaút részletei" : "🛬 Visszaút részletei"}
                </h4>
                ${itinerary.segments.map(segment => `
                    <div style="margin-bottom: 10px; font-size: 14px;">
                        <strong>Járat:</strong> ${segment.airlineName || segment.carrierCode} (${segment.carrierCode}-${segment.flightNumber})<br>
                        📍 <strong>${segment.departureCity}</strong> (${segment.departureAirport}) ➡️ <strong>${segment.arrivalCity}</strong> (${segment.arrivalAirport})<br>
                        🕒 <strong>Indulás:</strong> ${formatDateTime(segment.departureDate)}<br>
                        🕒 <strong>Érkezés:</strong> ${formatDateTime(segment.arrivalDate)}<br>
                        ⏳ <strong>Időtartam:</strong> ${formatDuration(segment.duration)}
                    </div>
                    ${segment.segmentOrder < itinerary.segments.length ?
                        '<div style="color: #d9534f; font-size: 12px; margin: 5px 0;">⚠️ Átszállás</div>' : ""}
                `).join("")}
            </div>
        `).join("");

        // Teljes e-mail HTML sablon összeállítása
        const emailHtml = `
            <div style="font-family: Arial, sans-serif; color: #333; margin: 0 auto; line-height: 1.6;">
                <h2 style="color: #0056b3; border-bottom: 2px solid #0056b3; padding-bottom: 10px;">Sikeres repülőjegy foglalás!</h2>
                <p>Kedves ${userName},</p>
                <p>Köszönjük, hogy minket választottál. A foglalásodat sikeresen rögzítettük a rendszerünkben.</p>
                    
                <h3 style="color: #333; margin-top: 20px;">👥 Utasok</h3>
                <p style="font-size: 14px; color: #555;">
                    Összesen: <strong>${bookingData.adults > 0 ? `${bookingData.adults} felnőtt` : ""}</strong>
                    ${bookingData.children > 0 ? `, <strong>${bookingData.children} gyermek</strong>` : ""}
                    ${bookingData.infants > 0 ? `, <strong>${bookingData.infants} csecsemő</strong>` : ""}
                </p>
                <ul style="list-style-type: none; padding-left: 0;">
                    ${passengersHtml}
                </ul>

                <h3 style="color: #333; margin-top: 25px;">📅 Menetrend</h3>
                ${itinerariesHtml}

                <h3 style="color: #333; margin-top: 25px; border-top: 1px solid #ccc; padding-top: 15px;">💰 Fizetési információk</h3>
                <p style="font-size: 18px; color: #28a745;"><strong>Végösszeg: ${formatPrice(bookingData.totalPrice)}</strong></p>
                    
                <div style="margin-top: 40px; padding-top: 10px; border-top: 1px solid #eee; font-size: 12px; color: #777; text-align: center;">
                    Ez egy automatikus visszaigazoló e-mail, kérjük ne válaszoljon rá.<br>
                    Jó utat kívánunk!
                </div>
            </div>
        `;

        // Teljes e-mail konfiguráció összeállítása a felhasználó e-mail címével és a foglalás adataival
        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: userEmail,
            subject: `Sikeres repülőjegy foglalás: ${bookingData.origin} - ${bookingData.destination}`,
            html: emailHtml
        };

        sendEmailWithRetry(mailOptions); // E-mail küldése újrapróbálkozással, amíg sikeres nem lesz
    } catch (error) {
        console.error("Hiba az e-mail küldésekor: ", error);
    }
}

module.exports = { sendBookingConfirmationEmail, sendEmailWithRetry };