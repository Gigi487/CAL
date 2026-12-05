# Cal — diario alimentare intelligente (Android)

[![CI](https://github.com/Gigi487/CAL/actions/workflows/ci.yml/badge.svg)](https://github.com/Gigi487/CAL/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Gigi487/CAL?label=versione)](https://github.com/Gigi487/CAL/releases/latest)
![Android](https://img.shields.io/badge/Android-Expo%20SDK%2058-9DB24C)
[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-E9B949)](LICENSE)

Cal è un'app Android per registrare ciò che mangi in pochi tocchi: scrivi (o detti) cosa hai mangiato, inquadri il codice a barre o la tabella nutrizionale, oppure cerchi l'alimento; controlli le quantità e le aggiungi al pasto. La giornata si aggiorna subito: calorie, macronutrienti, acqua e progressi.

È **local-first**: tutti i dati restano sul telefono (SQLite), funzionano offline e si possono esportare o cancellare in qualsiasi momento. Non ci sono intelligenze artificiali in cloud, chiavi API, server, account o database cloud. L'unica richiesta online è Open Food Facts (codici a barre che Cal non conosce e ricerca per nome), facoltativa e senza account.

## Scarica

L'APK pronto da installare è allegato a ogni versione nella pagina [Releases](https://github.com/Gigi487/CAL/releases/latest). Scaricalo sul telefono e aprilo: Android chiede di consentire l'installazione da quella app (browser o file manager). È firmato con la chiave di debug, quindi va bene per l'uso personale ma non per il Play Store. Le novità di ogni versione sono in [CHANGELOG.md](CHANGELOG.md).

---

## Funzionalità

**Home** — barattolo della giornata (energia per macro a strati verso la linea dell'obiettivo), kcal rimanenti, proteine/carboidrati/grassi con obiettivo e "mancano", altri nutrienti (fibre, zuccheri, saturi, sale, sodio, colesterolo), un'osservazione neutrale che apre le Osservazioni, azioni rapide (scrivi, scansiona, cerca, +250 ml acqua; sotto: manuale, peso, copia da ieri), pasti del giorno. Navigazione tra i giorni e calendario.

**Scrivi cosa hai mangiato** — dalla Home, dal pasto o da Aggiungi scrivi una frase come *"ieri a pranzo pasta con un po' d'olio e mezzo cornetto con due bustine di zucchero"* (anche dettata con il microfono della tastiera). Cal la legge sul telefono, senza modelli e senza rete:
- tiene solo parole della frase: non inventa alimenti né numeri; pasto e giorno ("a pranzo", "ieri sera", "stamattina") preselezionano pasto e data;
- abbina ogni alimento in quest'ordine: abbinamenti che ha imparato da te → alimenti personali, ricette e pasti abituali → prodotti scansionati → database locale; i valori nutrizionali arrivano sempre dal database;
- converte la quantità in grammi **per quell'alimento**: "un cucchiaio d'olio" sono 10 g, "un cucchiaio di zucchero" 13 g, "una scatoletta di tonno" la scatoletta del tonno; "un po'", "qualche", "un filo", "tanto" sono una parte della porzione tipica di quell'alimento;
- mostra una riga per alimento con grammi e calorie; le quantità stimate hanno il segno ≈ e i pulsanti poco/normale/tanto, e sono evidenziate solo quando pesano davvero (alimenti molto calorici). Puoi cambiare alimento, scrivere i grammi o togliere la riga; un alimento non trovato apre la ricerca già compilata, e se Cal non riconosce niente la frase finisce nella ricerca, mai in un errore;
- con "Aggiungi" le voci entrano nel pasto (le stime restano marcate ≈ anche nel diario) e, se vuoi, la frase diventa un pasto abituale;
- **impara alimento per alimento**: se cambi l'alimento abbinato ricorda la parola, se scrivi i grammi ricorda la porzione, la parola vaga o l'unità per quell'alimento ("un po'" d'olio = 8 g non cambia "un po'" di patate). Vale l'ultima correzione. Le regole si rivedono e si cancellano in Profilo › Cosa ha imparato Cal.

**Scanner** (pulsante centrale della barra di navigazione) — una sola inquadratura, senza modalità da scegliere:
- *Codice a barre*, letto da solo appena entra nell'inquadratura: EAN-13/EAN-8/UPC con verifica della cifra di controllo → database locale → Open Food Facts (cache) → se non trovato: fotografa la tabella o inserisci a mano, e il prodotto viene salvato nel database personale con il suo codice.
- *Tabella nutrizionale*, con lo scatto: **OCR sul telefono (Google ML Kit)** e **parsing deterministico**: correzione orientamento, ritaglio sul riquadro guida, scala di grigi e contrasto, ricostruzione delle righe dalla geometria (anche con foto inclinate), individuazione automatica dell'area della tabella, colonne per 100 g / 100 ml / porzione / confezione (selezionabili), kJ/kcal, "di cui", "<0,5 g", sale/sodio, sinonimi in IT/EN/FR/DE/ES.
- Si può anche scegliere una foto dalla galleria: Cal cerca prima un codice a barre, poi la tabella.

**Schermata di conferma** — niente viene salvato senza conferma. Ogni valore è modificabile e mostra la propria **provenienza** (letto dall'etichetta, database, calcolato, stimato, inserito da te) con un segno grafico leggibile anche senza colori. I valori **anomali** (es. 900 g di proteine per 100 g, zuccheri > carboidrati, kcal incoerenti con i macro, sale/sodio incoerenti) sono segnalati e richiedono una conferma esplicita: non vengono mai corretti in silenzio.

**Diario** — giorni, calendario con i giorni registrati, totali (kcal, macro, fibre, acqua), pasti modificabili; tocca una voce per modificarla, tieni premuto per spostarla, duplicarla o eliminarla (con Annulla). Copia di un intero giorno o di singoli pasti.

**Pasti** — campo "Scrivi cosa hai mangiato" in cima, orario, note, foto, gradimento, fame prima e sazietà dopo (facoltativi), duplica, copia in un altro giorno, salva come pasto abituale, elimina, osservazioni sul pasto (vedi sotto).

**Ricerca** — istantanea sul database locale (nomi parziali, marche, accenti, codice a barre), ordinata per uso frequente → recenti → preferiti → resto del database; ricerca online per nome su Open Food Facts con cache, limiti di frequenza, timeout, deduplicazione e salvataggio locale. Se scrivi una frase intera, "Leggila come frase" la passa a "Scrivi cosa hai mangiato".

**Database alimentare** — circa 540 alimenti e piatti con valori medi di riferimento (coerenti con le tabelle CREA e USDA e con le etichette UE): ingredienti di base, piatti pronti italiani, fast food e rosticceria, merendine e dolci, formaggi, salumi, pesce, bevande e alcolici. Si aggiungono alimenti personali, prodotti scansionati e ricette; le nuove versioni del database entrano anche nelle installazioni esistenti senza toccare i dati dell'utente. Ogni voce del diario conserva una **copia dei valori** al momento del consumo.

**Porzioni** — grammi, millilitri, porzioni, pezzi, confezioni, cucchiai, cucchiaini (con densità per passare da volume a peso). Il calcolo è centralizzato in un unico servizio.

**Progressi** — 7 giorni, 30 giorni, 90 giorni, 6 mesi, 1 anno; calorie a strati (lo "scaffale" dei barattoli) e singoli nutrienti con linea obiettivo, media giornaliera sui giorni registrati, costanza, giorni in linea con l'obiettivo (±10%), media settimanale, confronto con il periodo precedente, distribuzione dei macro.

**Peso** (facoltativo) — kg o lb, data, note. In alto l'ultima pesata con il ritmo settimanale ("stabile", "in calo", "in aumento": la pendenza delle pesate delle ultime 4 settimane, mostrata dopo una settimana di pesate) e la differenza dalla pesata precedente. Il grafico offre solo i periodi che i dati riempiono (1 mese, 3 mesi, 1 anno, tutto) e traccia una linea che passa per ogni pesata, interrotta nelle pause lunghe; toccando o scorrendo col dito si legge ogni pesata sul riquadro in alto, con un leggero feedback aptico. Sopra il grafico, il periodo e il numero di pesate. Sotto, la variazione nel periodo (dalla prima all'ultima pesata) e lo storico raggruppato per settimana con la media di ciascuna. Dal foglio di modifica si può anche eliminare una pesata.

**Acqua** — 250/330/500/750 ml, 1 l o quantità libera, obiettivo e percentuale, modifica e annulla.

**Ricette** — ingredienti con quantità, porzioni, peso finale cotto, preparazione, foto, note; valori per ricetta intera, per porzione e per 100 g; la ricetta diventa un alimento registrabile a porzioni.

**Pasti salvati** — "Colazione abituale" e simili, riaggiunti con un tocco.

**Osservazioni** — calcolate da Cal con regole fisse, sui dati registrati: per la giornata (dalla Home), per ogni pasto (quota della giornata, ripartizione dell'energia tra proteine, carboidrati e grassi, alimento che pesa di più, proteine e fibre rispetto all'obiettivo, zuccheri, sale, quantità stimate, valori mancanti) e per gli ultimi 7 giorni (giorni registrati, media, giorni in linea con l'obiettivo, macro, fibre, acqua). Tono neutrale, nessun giudizio, nessun consiglio medico.

**Altro** — preferiti, recenti, frequenti, alimenti personali, confronto tra due alimenti, densità nutrizionale (proteine e fibre per 100 kcal), analisi ingredienti offline (ingredienti principali, 14 allergeni UE, "può contenere", additivi E con nome), aggiunta rapida (solo kcal e macro), storico foto, notifiche locali facoltative (pasti, solo se a quell'ora il pasto è ancora vuoto; acqua con tetto massimo; peso settimanale; riepilogo serale), esportazione CSV/JSON con intervallo di date (regole imparate incluse), eliminazione di storico, pesi, foto e regole imparate, tema scuro (predefinito) e chiaro, italiano e inglese.

---

## Stack tecnologico

| Ambito | Scelta | Perché |
|---|---|---|
| App | React Native 0.88 + **Expo SDK 58**, TypeScript strict | Mobile-first, build Android locale, moduli nativi quando servono |
| Navigazione | **Expo Router** (Stack + Tabs con barra Material personalizzata) | Routing a file, back di sistema e predictive back |
| Stato | **Zustand** + bus di modifiche del database | Home aggiornata subito dopo ogni scrittura, senza polling |
| Database | **expo-sqlite** + **Drizzle ORM**, migrazioni SQL versionate | Schema tipizzato, query efficienti, test con SQLite reale |
| OCR | Modulo Expo locale in **Kotlin** con **Google ML Kit Text Recognition** (sul telefono, offline) | Lettura precisa dei numeri, nessuna foto inviata |
| Testo libero | Parser deterministico in TypeScript (`src/services/meal-text`) con tabelle di parole italiane | Istantaneo, offline, non può inventare alimenti o numeri |
| Fotocamera / barcode | **expo-camera** (CameraView + scanner EAN/UPC) | Scansione live e da foto |
| Grafici | **react-native-svg** con componenti propri | Controllo completo su leggibilità e stile |
| Motion | **Reanimated 4** | Il "versamento" degli strati nel barattolo, rispettando "Rimuovi animazioni" |
| Test | Jest (jest-expo) + **sql.js** | Unit test e test d'integrazione sul database vero |

Non c'è un backend: l'app è stata scelta come **solo locale**. La sincronizzazione è predisposta (vedi *Architettura*).

---

## Installazione

Requisiti: Node.js 20+ (testato con 24), JDK 17, Android SDK (platform 36/37, build-tools 36/37, NDK 27.1, CMake 3.22).

```powershell
npm install
copy .env.example .env   # facoltativo: serve solo per disattivare Open Food Facts
```

Lo script di build per Windows si aspetta il JDK 17 e l'Android SDK in `%USERPROFILE%\Android` (cambiabili con i parametri `-JavaHome` e `-AndroidHome`). Per usarli anche nella shell:

```powershell
$env:JAVA_HOME = "$env:USERPROFILE\Android\jdk17"
$env:ANDROID_HOME = "$env:USERPROFILE\Android\Sdk"
```

## Avvio

**Sviluppo** (telefono collegato via USB con Debug USB, oppure emulatore):

```powershell
npx expo run:android
```

Compila la versione di sviluppo con i moduli nativi (ML Kit incluso), la installa e avvia Metro con il ricaricamento rapido.

**APK installabile** (senza Metro), su Windows:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -Install
```

Lo script compila da una giunzione corta (`C:\Users\<nome>\cal`, creata da sé con `mklink /J`, senza permessi di amministratore, e ripuntata se il progetto è stato spostato) e il config plugin `plugins/with-short-object-paths.js` fa accorciare a CMake i percorsi dei file oggetto: così i moduli C++ di React Native (Reanimated, Worklets, Gesture Handler) restano sotto il limite di 260 caratteri di Windows anche se il progetto sta in una cartella lunga come `C:\Users\<nome>\Desktop\APP CAL`. L'APK finale è in `dist\cal-release.apk` (firmato con la chiave di debug: adatto all'uso personale, non al Play Store); con `-Install` viene installato sul telefono o sull'emulatore collegato.

Su macOS/Linux, o con il progetto in un percorso corto, basta:

```powershell
npx expo prebuild --platform android
cd android
.\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

**Installare l'APK già compilato sul telefono**: sul telefono attiva *Opzioni sviluppatore › Debug USB*, collegalo con il cavo, accetta la richiesta di autorizzazione e poi:

```powershell
& "$env:USERPROFILE\Android\Sdk\platform-tools\adb.exe" install -r "dist\cal-release.apk"
```

In alternativa copia `dist\cal-release.apk` sul telefono e aprilo dal file manager (Android chiede di consentire l'installazione da quella app). L'APK contiene le architetture `arm64-v8a` (telefoni) e `x86_64` (emulatore).

> In Expo Go l'app funziona ma senza l'OCR (ML Kit è un modulo nativo): le tabelle nutrizionali non si leggono, restano codice a barre, ricerca, frase e inserimento a mano.

---

## Configurazione

### Variabili d'ambiente (`.env`)

Cal non usa chiavi API. Il `.env` è facoltativo e ha una sola variabile:

| Variabile | Valori | Uso |
|---|---|---|
| `OPEN_FOOD_FACTS_ENABLED` | `true` (predefinito) / `false` | Codici a barre sconosciuti e ricerca per nome su Open Food Facts |

Chi aggiorna da una versione con l'IA in cloud non deve fare niente: all'avvio Cal cancella dal telefono le chiavi salvate e la cronologia dell'assistente. Le voci del diario registrate con l'IA restano, con la loro provenienza.

### OCR delle etichette

ML Kit, sul telefono, offline, gratuito. Modulo in `modules/mlkit-ocr` (Kotlin): orientamento EXIF, ridimensionamento, ritaglio, scala di grigi, stiramento del contrasto (1°–99° percentile), riconoscimento con riquadri e angolo delle righe. I numeri passano dal parser deterministico (`src/services/ocr/label-parser.ts`) e dalla validazione (`src/services/nutrition/validation.ts`).

### "Scrivi cosa hai mangiato": dove stanno le regole

- `src/services/meal-text/lexicon.ts`: numeri in lettere, parole vaghe e quanta porzione valgono, unità di casa (cucchiaio, fetta, piatto, scatoletta, manciata…) con i grammi per categoria di alimento, pasti e giorni, parole di riempimento, significato predefinito delle parole brevi e delle marche ("olio" → olio extravergine, "coca" → bevanda tipo cola).
- `parse.ts` divide la frase, `match.ts` abbina gli alimenti, `quantity.ts` converte in grammi per quell'alimento; `src/features/write/draft.ts` gestisce le correzioni e decide cosa imparare; le regole imparate sono nella tabella `food_rules`.
- Cosa impara: cambiare l'alimento → abbinamento parola → alimento; scrivere i grammi → la parola vaga, l'unità o la porzione di quell'alimento. Non insegnano niente i pulsanti poco/normale/tanto (valgono per quella volta) né i grammi scritti nella frase ("200 g di pasta" è già esatto).
- Banco di prova: 73 frasi in `src/services/meal-text/__tests__/sentences.ts`, misurate da `benchmark.test.ts` (soglia: almeno il 90% capite per intero, nessun alimento inventato).

```powershell
npx jest --runTestsByPath src/services/meal-text/__tests__/benchmark.test.ts
```

---

## Database

SQLite locale (`cal.db`), schema in `src/database/schema/index.ts`, migrazioni in `src/database/migrations` (generate con Drizzle Kit, applicate all'avvio).

Tabelle principali: `users`, `user_settings`, `nutrition_goals` (storico: i giorni passati restano confrontati con gli obiettivi di allora), `foods`, `food_nutrition` (con la provenienza di ogni valore), `food_barcodes`, `food_images`, `food_portions`, `favorite_foods`, `food_usage` (recenti e frequenti), `meals`, `meal_entries` (con la **copia dei valori per 100** e dei valori consumati), `recipes`, `recipe_ingredients`, `meal_templates`, `meal_template_items`, `weight_entries`, `water_entries`, `daily_summaries` (totali materializzati per grafici veloci), `external_cache`, `food_rules` (quello che Cal ha imparato dalle correzioni: abbinamento, porzione, parola vaga, unità; una riga per tipo, parola e alimento), `deleted_records` (tombstone), `sync_meta`.

Chiavi esterne con cascata, indici sulle colonne di ricerca e di data, ID UUID, timestamp in millisecondi. I valori nutrizionali sconosciuti sono `NULL`, non zero.

Dopo una modifica allo schema:

```powershell
npx drizzle-kit generate
```

---

## Test

```powershell
npm test               # tutti i test
npm run typecheck      # TypeScript strict
npm run lint           # ESLint (config Expo)
```

Gli stessi tre controlli girano su GitHub Actions a ogni push su `main` e a ogni pull request (`.github/workflows/ci.yml`).

- **Unit**: calcolo calorie e macro, conversione porzioni e grammi/ml, ricette, obiettivi e suggerimenti, validazione dei valori anomali, totali giornalieri, statistiche, ritmo settimanale del peso, pianificazione notifiche, suggerimenti contestuali, osservazioni su giornata, pasto e settimana.
- **Frasi**: lettura delle frasi (numeri, unità, parole vaghe, pasti e giorni, marche, refusi, piatti composti), banco di prova con 73 frasi, correzioni e regole imparate (una correzione su un alimento non tocca gli altri; la stessa frase ridà i grammi corretti).
- **OCR parsing**: testo semplice, tabelle con geometria e colonne per porzione, %AR ignorata, foto inclinate, bevande per 100 ml, "<0,01 g", confusioni O/0, sodio in g, valori impossibili segnalati.
- **Integrazione database** (SQLite reale via sql.js con le stesse migrazioni): registrazione pasti, snapshot dei valori, modifica, spostamento, duplicazione, eliminazione con ripristino, copia pasti e giorni, ricerca e ordinamento, barcode, preferiti, storico obiettivi, acqua, peso, ricette, pasti salvati, cache, regole imparate (vale l'ultima correzione, una parola → un solo alimento, cancellazione a cascata, esportazione).
- **UI**: componenti principali della Home e della conferma; "Scrivi cosa hai mangiato" dalla frase al diario.

---

## Architettura

```
src/
  app/                 schermate (Expo Router): (tabs) Home, Diario, Scanner, Progressi, Profilo;
                       scan/ (fotocamera, conferma), add, write (frase), insights (osservazioni),
                       rules (cosa ha imparato Cal), food/, entry/, meal/, water, weight,
                       goals, recipes/, templates, settings/, compare, photos, welcome
  components/
    ui/                design system: Txt, Tap, Button, Chip, Field, Sheet, Dialog, Snackbar,
                       Skeleton, EmptyState, ListRow, ProvenanceMark, Rail…
    nutrition/         DayJar (barattolo), RemainingPlate, MacroRows, NutrientGrid, NutrientTable
    food/ meals/ charts/
  features/scanner/    pipeline di scansione, revisione dell'etichetta, salvataggio
  features/write/      righe di conferma della frase, correzioni, cosa imparare
  database/            schema, migrazioni, repository (pattern repository), seed, client
  services/
    nutrition/         calcolo centrale, porzioni, validazione, obiettivi, ricette, ingredienti
    ocr/               provider OCR, parser della tabella, pipeline etichetta
    meal-text/         lettura delle frasi: tabelle di parole, divisione, abbinamento, grammi
    external-food/     Open Food Facts, barcode, ricerca online
    export, notifications, insights, stats, images, network, sync, legacy-keys
  i18n/                italiano (sorgente) e inglese, tipizzati
  theme/               token "Dispensa" (scuro/chiaro), tipografia Archivo, movimento
  stores/ hooks/ types/ utils/ constants/
modules/mlkit-ocr/     modulo Expo locale in Kotlin (OCR + preprocessing)
plugins/               config plugin Expo (percorsi CMake corti per le build su Windows)
scripts/               build-apk.ps1 (build Windows), generate-icons.py (icona geometrica)
```

Principi: un solo calcolo nutrizionale (`services/nutrition/calc.ts`, `portions.ts`) usato da tutte le schermate; i repository emettono eventi di modifica e gli hook (`useDbQuery`) rileggono solo i dati interessati; gli errori hanno un codice e un messaggio comprensibile, mai stack trace; ogni numero porta la sua provenienza.

**Sincronizzazione (predisposta, non attiva)**: ogni riga ha UUID e `updated_at`, le cancellazioni scrivono tombstone, `sync_meta` tiene i cursori; un backend si collega implementando `SyncAdapter` in `src/services/sync`.

### Design

Sistema visivo "Dispensa": fondo melanzana scuro, i macro hanno i colori degli alimenti che li portano (bresaola = proteine, semola = carboidrati e accento principale, olio = grassi, acqua), un solo carattere (Archivo) con cifre tabellari, una sola "lastra" chiara invertita per schermata per il numero che conta, componenti e navigazione Material 3. Vedi `PRODUCT.md` e `DESIGN.md`.

---

## Roadmap

- Sincronizzazione cloud e account (implementando `SyncAdapter` e un backend con autenticazione).
- Notifica di riepilogo serale con i totali reali del giorno (riprogrammata a ogni modifica).
- Widget Android per la Home (kcal rimanenti, acqua +250 ml).
- Ritaglio prospettico automatico della tabella (ML Kit Document Scanner) prima dell'OCR.
- Microfono dentro "Scrivi cosa hai mangiato" (oggi si detta con il microfono della tastiera).
- Importazione dei dati da CSV/JSON esportati.
- Altre lingue (aggiungere un dizionario in `src/i18n`).
- Layout per tablet (navigation rail).

---

## Licenza

Distribuito con licenza [MIT](LICENSE): puoi usare, modificare e ridistribuire il codice, anche a fini commerciali, mantenendo l'avviso di copyright e la licenza.

---

Cal è uno strumento informativo e non sostituisce il parere di un professionista della salute.
