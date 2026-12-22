# Web album za vjenčanja

Gosti skeniraju QR kod i dodaju slike u album, bez prijave i instalacije.

Objavljena stranica nije spojena na bazu: na njoj rade naslovnica i ogledni album. Pravi albumi su u drugoj verziji,
https://vedranlugaric.github.io/web-album-v2/.

Aplikacija radi na dva načina, s istim sučeljem (`docs`):

| | Supabase + GitHub Pages | Vlastiti server |
|---|---|---|
| Kartica | ne | ovisi o serveru |
| Slike | smanjene na 2048 px, ukupno do 1 GB | i originali, koliko stane na disk |
| Uključuje se | popunjen `docs/config.js` | pokretanje `server.js` |

## Supabase + GitHub Pages

**Supabase**

1. Na https://supabase.com otvorite račun i novi projekt (regija: Europa).
2. Authentication > Users > Add user > Create new user: upišite svoj e-mail i dugu lozinku, uključite Auto Confirm User.
   To je prijava organizatora.
3. Authentication > Sign In / Providers: isključite "Allow new users to sign up".
4. SQL Editor: zalijepite cijeli `supabase/setup.sql` i pokrenite ga jednom.
5. Project Settings > API Keys: kopirajte **publishable** ključ, a iz Data API adresu projekta (`https://….supabase.co`).
   Upišite ih u `docs/config.js`. **Secret** ključ nikad ne upisujte ni ovdje ni drugdje.

**GitHub Pages**

1. Na https://github.com napravite javni repozitorij, npr. `album`, i u njega stavite sadržaj ovog projekta
   (bez mapa `node_modules` i `data`).
2. Settings > Pages > Deploy from a branch > `main`, mapa `/docs`.
3. Nakon minute-dvije aplikacija je na `https://KORISNIK.github.io/album/`.

**Stranice**

- `/` je naslovnica za mladence. Gumbi "Zatražite album" vode na https://www.zlatkolugaric.com/kontakt; adresa se mijenja
  u `docs/index.html`.
- `/album.html#primjer` je ogledni album. Slike koje posjetitelj doda ostaju samo na njegovom uređaju.
- `/organizator.html` je prijava organizatora. Ondje napravite album i preuzmite karticu za tisak (A5) ili samo QR kod.
  Bez baze i bez vlastitog servera vodi na drugu verziju, kao i poveznica u podnožju naslovnice.

Ne mijenjajte ime repozitorija nakon isprinta, jer je adresa u QR kodu.

**Prije i nakon vjenčanja**

- Besplatni projekt se pauzira nakon 7 dana bez aktivnosti. Dan prije otvorite album, a ako je pauziran, na
  supabase.com kliknite Restore.
- Nakon vjenčanja na računalu kliknite "Preuzmi sve slike".
- Slanje se zaustavlja na 950 MB, oko 1500 slika. Mjesečni promet je 5 GB, plus 5 GB iz predmemorije.

**Test opterećenja na pravom projektu:** napravite probni album pa pokrenite
`npm run loadtest:supabase -- ID_ALBUMA 100` (ID je dio adrese iza `#`).

## Vlastiti server

Na svom računalu: `npm install`, zatim `npm start` i http://localhost:3000/organizator.html. Lozinka je u `data/admin-password.txt`.

Na pravom serveru (Docker, domena, otvoreni portovi 80 i 443): kopirajte `.env.example` u `.env`, popunite ga i
pokrenite `docker compose up -d --build`. HTTPS se postavlja sam. Podaci su u mapi `data`.

## Testovi

    npm test
    npm run loadtest
