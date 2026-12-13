A webalkalmazás futtatásához a Node futtatókörnyezetre van szükség:
https://nodejs.org/en/download

A Node szerver futtatásához a node konzolparancsot kell használni.
Érdemes egy szöveges fájlba menteni a parancssorok tartalmát, majd a fájlformátumot átírni .cmd kiterjesztésre.
Így dupla kattintással bármikor elindítható.
Például:	cd C:\Users\user\weboldal\backend  (az elérési útvonal, ahova a webalkalmazás mappája mentésre került)
		node server.js			   (a szerver fájl neve)

A webfelületet kiszolgáló http szerver futtatása hasonló módon működik:
Például:	cd C:\Users\user\weboldal\frontend	(az elérési útvonal, ahova a webalkalmazás mappája mentésre került)
		http-server				(a http szerver elindításához szükséges parancs)

A http-server bárhonnani futtatásához jó globálisan telepíteni a modult: npm install -g http-server
A weboldal mappájában megtalálhatók ezek a parancsfájlok, csak az elérési útvonalat kell átírni.

A Node függőségeket a package.json tartalmazza.
A feltöltött verzióban szerepelnek a használt modulok.
Ha mégis hiányzik valami, hiba van vagy nem indulnak el a szerverek, a webalkalmazás mappájában az npm install, illetve npm update konzolparancsokat kell futtatni.

A backend mappában szerepel a .env konfigurációs fájl.
A feltöltött teszt .json fájlok közti váltáshoz ebben a fájlban kell átírni az elérési útvonalat a megfelelő változóknál.
(mivel minden .json fájl alapesetben egyetlen mappában van, ebben az esetben csak a fájlnevet kell átírni.)

A .env fájl tartalmazza az adatbázis konfigurációhoz szükséges adatokat is.
Ezeket a saját adatbázis adataira kell kicserélni.
A fejlesztéshez az SQL Server Management Studio adatbázis kezelő alkalmazást használtam. Letöltési link: https://learn.microsoft.com/en-us/ssms/install/install
Adatbázis szerverként az SQL Express szervert használtam. Letöltési link: https://www.microsoft.com/en-us/download/details.aspx?id=108836
Mivel a webalkalmazás az mssql csomagot használja az adatbázis kapcsolathoz, ezért fontos az SQLEXPRESS szerver használata a webalkalmazás megfelelő működéséhez.
Az SQL Server Management Studio-ba való belépéshez az SQL Authenticationt kell használni azonosításként.
A Trust Server Certificate legyen bekapcsolva.

Szerver név: számítógép-neve\SQLEXPRESS (a .env fájlban DB_NAME)
A számítógép neve a névjegyben található: Gépház -> Kezdőlap (lap teteje)

Az SQL felhasználónévnek és a jelszónak azonosnak kell lennie a .env fájlban szerepeltekkel.
Az adatbázishoz való kapcsolódáshoz az SQL Express Server és SQL Browser szolgáltatásoknak futniuk kell.
Továbbá engedélyezni kell a TCP/IP használatot az SQL szerver számára.

Nyissuk meg az SQL Server Configuration Manager-t, majd: SQL Server Network Configuration -> Protocols for SQLEXPRESS -> TCP/IP -> ENABLED

Az adatbázis szerkezete egy .sql kiterjesztésű fájlban található.

Importáláshoz nyissuk meg az SQL Server Management Studio-t: File menü -> Open File (itt válasszuk ki a script fájlt) -> Execute (F5 billentyű)

Az e-mail küldéshez egy alkalmazásjelszót kell létrehozni:
Gmail fiók kezelése (pl. Gmailen keresztül a jobb felső sarokban lévő profilra kattinta)
"Keresés a Google-fiókban" keresősávba írjuk be: "Alkalamzásjelszavak" és kattintsunk rá
Hozzunk létre egy alkalmazásjeslzót tetsző névvel.
A generált 16 karakteres kódot másoljuk ki és illesszük be a .env fájlba az e-mail címmel együtt.