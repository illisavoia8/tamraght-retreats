# Audit prenotazioni — Tamraght Retreats

**Data:** 2026-10-23  
**Ambiente verificato:** codice in workspace + `.env` locale. **Produzione non verificata** (nessun deploy, dominio live, o health-check esterno eseguito).  
**Identità grafica:** non toccata.  
**Modello economico vigente:** due pagamenti, un prezzo — 20% conto società marocchina (hold dopo verifica manuale) + 80% organizzatore (scadenza 30 giorni prima dell’inizio; entrambi subito se la conferma è dentro la finestra). Il 20% **è** la commissione. Nessuno split Stripe Connect. Nessuna seconda fattura 20% all’organizzatore.

**Come leggere gli stati:** il codice o una schermata **non** è operatività. Locale ≠ produzione.

| Funzione | Stato verificato | Evidenza | Problema | Intervento necessario | Priorità |
|---|---|---|---|---|---|
| Sito pubblico / link | **parziale** (locale, codice) | Header/footer, home, catalogo `/retreats`, scheda retreat, mailto “Contact us to book”. Pagina wizard `/retreats/[slug]/book` esiste. | La scheda retreat e le card **non linkano** al wizard; l’utente arriva al book solo se conosce l’URL. `BOOKING_CONTACT_EMAIL` vuoto → nessun indirizzo inventato (corretto), quindi mailto ufficiale assente. Produzione: non verificata. | Aggiungere link al wizard con i button esistenti. Lasciare email vuota finché non c’è l’indirizzo ufficiale. Verificare produzione a parte. | P1 |
| API / DB | **parziale** (locale, codice) | Prisma/Postgres, schema two-share (`platformShareAmount`, lifecycle, due dates). Migrazioni `step2`, `marketplace_split`, `two_payments_one_price`. Docker Compose definito. | `docker` **non è nel PATH** su questa macchina (compose fallito). `DATABASE_URL` punta a `localhost:5432`. Connessione DB e apply migrazioni da confermare in runtime. Produzione: assente da questa sessione. | Avviare Postgres locale (o Docker Desktop) e `prisma migrate`. Piano restore prima di schema distruttivi (nessuno in questo ciclo). | P0 |
| Register / login / reset / area cliente | **parziale** (locale, codice) | Better Auth email+password, verifica email obbligatoria, reset, middleware cookie su `/account` `/host` `/admin`. Area cliente elenca `Booking` (non `Enquiry`). | Signup dipende da email (console se `RESEND_API_KEY` vuoto). Seed `emailVerified: true` per demo. Login runtime non esercitato in questa sessione. Produzione: non verificata. | Esercitare login demo in locale. Tenere email console in test. | P1 |
| Admin / autorizzazioni | **parziale** (locale, codice) | `requireAdmin` + `isAdmin` non assegnabile in signup. Admin bookings ha il flusso two-share. `sendMessage` / `guestAcceptSummary` filtrano guest/host/admin. Dettaglio account: `findFirst({ id, guestId })` → 404 IDOR. | Middleware protegge solo presenza cookie, non `isAdmin` (le pagine sì). Admin bookings mostra tutti i pulsanti senza gating di lifecycle. | Non aprire `/admin` al solo cookie. Gating UI opzionale; il server già rifiuta stati sbagliati. | P2 |
| Catalogo / prezzi / calendari / disponibilità | **parziale** (locale, codice) | Catalogo filtrabile. Seed `atlantic-yoga-week` (edizione +45 giorni, 10 posti, €890/persona + extra €35). Prezzo wizard è preview client; `createBooking` ricalcola server-side. | Seed ancora ha `depositPercent: 30` e `balanceDueDaysBefore: 21` (vecchio modello). Disponibilità **manuale** (`bookingMode: REQUEST`): non è inventario istantaneo. Hold 48h = scadenza pagamento dopo richiesta, **non** preavviso 48h prima della partenza. | Allineare seed al 20/80 e 30 giorni. Dichiarare disponibilità manuale. | P1 |
| Richieste / prenotazioni | **parziale** (locale, codice) | Wizard ora chiama `placeBooking` → `Booking` con ref `TR-YYYY-NNNNNN`, hold, audit, email. `alreadyOpen` blocca doppia richiesta attiva. Host accept/decline. Admin confirm availability. | Percorso `Enquiry` (`EN-…`) resta parallelo e **non** compare in admin/account bookings. Wizard senza campi companion se guests>1. `guestAcceptSummary` / `guestCancelRequest` esistono ma **non sono in UI** area cliente. | Link al book + UI guest accept/cancel. Mostrare enquiry in admin o deprecarle. | P0 |
| Pagamenti / commissioni | **parziale** (locale, codice) | `splitTwoShare` 20%+resto. `buildQuote` default 20%. `markCommissionPaid` rifiuta seconda fattura. Istruzioni email gate: banca + accordo organizzatore + termini cliente. Verifica 20%/80% solo con checkbox admin. | Gate **chiuso** in locale: banca, termini, accordo assenti. Seed payout `CONNECTED_ACCOUNT` (leftover). `reportExternalPayment` + `splitPaymentAmount` sono il vecchio split-per-pagamento. Override 15% ancora possibili (voluto per override espliciti). | Completare **solo TEST** banca/termini/accordo. Non assumere Stripe Connect. Non usare `reportExternalPayment` per il live path. | P0 |
| Email transazionale | **parziale** (locale, codice) | `dispatchEmail` idempotente; Resend se chiave, altrimenti console. Template richiesta/accetto/rifiuto/istruzioni/hold. | `RESEND_API_KEY` vuoto → console only (OK per test). Istruzioni di pagamento non partono se il gate è chiuso. Retry admin rispedisce body generico, non l’HTML originale. | Accettare console in test. Completare gate TEST per il pilot. | P1 |
| Hosting / domini | **assente** (produzione) | `.env` `NEXT_PUBLIC_SITE_URL=http://localhost:3000`. Nessun Vercel/host verificato. `LEGAL_ENTITY_NAME` vuoto. | Nessuna prova che il sito pubblico o il DB di produzione esistano o siano allineati. | Non dichiarare go-live. Configurare dominio, segreti, email ufficiale e banca reale **fuori** da questo pilot. | P2 |
| Flusso 20/80 vs implementazioni vecchie | **parziale** | Two-share è il path live. Stripe Connect esplicitamente `unavailable` (MA non è paese platform). | Conflitti residui: seed 30%/21 giorni; `depositPercent` in host UI; `split.ts` / `reportExternalPayment`; payout `CONNECTED_ACCOUNT`; test commission 15% come override. | Seed + copy host: il deposit % non è il 20% live. Non fatturare un secondo 20%. | P1 |
| Affidabilità (IDOR, double submit, expire) | **parziale** (codice, non runtime) | Doppia richiesta attiva bloccata. Sold-out via `takeInventory`. Expire holds + cron. Cancel rilascia hold. Account booking scoped a `guestId`. | Double-click sul wizard non ha lock atomico oltre `alreadyOpen`. Expire marca `paymentStatus: FAILED` anche senza tentativo di pagamento. Cron senza `CRON_SECRET` è aperto. Email fail fa rollback create? no — create già committed, email può throw dopo. | Test runtime Phase 4. Non esporre cron in produzione senza secret. | P1 |
| Trail admin / segreti | **parziale** | `AuditLog` su enquiry/accept/verify. Banca solo in settings/env, non nel frontend pubblico. Stripe keys opzionali e non abilitano split. | `saveFinanceSettings` mette IBAN in metadata audit. Console email stampa HTML (OK locale). | Non loggare IBAN in audit. Non committare `.env`. | P2 |

## Locale vs produzione

| | Locale (questa sessione) | Produzione |
|---|---|---|
| App | Codice presente; `next dev` da avviare se assente | **Non verificata** |
| Postgres | Compose definito; Docker CLI assente; URL localhost | **Non verificata** |
| Email | Console (`RESEND_API_KEY` vuoto) | **Non verificata** |
| Banca società | Non configurata | **Non configurata da questa sessione** |
| Email prenotazioni ufficiale | Vuota — UI non inventa indirizzo | **Non configurata** |
| Dati | Seed demo (`guest@example.com`, `organizer@example.com`, `admin@tamraghtretreats.com`) | Non toccare prenotazioni reali |

## Piano migrazione / restore (prima di schema distruttivi)

1. `pg_dump` del DB (`tamraght_retreats`) → file timestampato.  
2. `npx prisma migrate dev` (preferito) — non `db push` su dati che importano.  
3. Se una migrate fallisce: `psql` restore del dump, **non** hard-reset.  
4. Questo ciclo **non** richiede nuove colonne: riusa lo schema two-share già migrato.

## Disponibilità

**Manuale.** Default `BookingMode.REQUEST`. L’accettazione host/admin conferma disponibilità; l’email o il submit **non** tengono il posto in modo confermato. Hold inventario = blocco temporaneo fino a scadenza/`requestPayByHours` (default 48h **dopo** la richiesta, non “preavviso 48h prima della partenza”). **Nessuna regola 48h-before-start trovata** — non inventata.

## Stati distinti

| Piano | Campi |
|---|---|
| Richiesta / booking | `Booking.status` (`REQUESTED`, `ACCEPTED`, `DECLINED`, `HOLD`, `CONFIRMED`, `CANCELLED`, `EXPIRED`…) + `enquiryLifecycle` |
| Pagamento | `paymentStatus` + `platformShareStatus` / `organizerShareStatus` |
| Prenotazione confermata | `CONFIRMED` / lifecycle `CONFIRMED` solo dopo verifica manuale (20%, e 80% se dentro la finestra) |

## Phase 1 status

- **completed** (audit su codice + env; runtime DB/app ancora da esercitare)  
- **tests passed:** no (nessun test end-to-end in questa phase)  
- **blocked:** Docker CLI assente; produzione non ispezionabile  
- **next step:** collegare il wizard dalla scheda, aprire il gate TEST, seed 20/80, pilot su `atlantic-yoga-week`
