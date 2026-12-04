# Cal — diario alimentare intelligente (Android)

[![CI](https://github.com/Gigi487/CAL/actions/workflows/ci.yml/badge.svg)](https://github.com/Gigi487/CAL/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Gigi487/CAL?label=versione)](https://github.com/Gigi487/CAL/releases/latest)
![Android](https://img.shields.io/badge/Android-Expo%20SDK%2058-9DB24C)
[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-E9B949)](LICENSE)

Cal è un'app Android per registrare ciò che mangi in pochi tocchi: fotografi un piatto, una confezione o la tabella nutrizionale, controlli i valori letti e li aggiungi al pasto. La giornata si aggiorna subito: calorie, macronutrienti, acqua e progressi.

È **local-first**: tutti i dati restano sul telefono (SQLite), funzionano offline e si possono esportare o cancellare in qualsiasi momento. Le funzioni online (AI, Open Food Facts, USDA, OCR cloud) sono facoltative e degradano con messaggi chiari quando mancano. Non ci sono server, account o database cloud.

## Scarica

L'APK pronto da installare è allegato a ogni versione nella pagina [Releases](https://github.com/Gigi487/CAL/releases/latest). Scaricalo sul telefono e aprilo: Android chiede di consentire l'installazione da quella app (browser o file manager). È firmato con la chiave di debug, quindi va bene per l'uso personale ma non per il Play Store. Le novità di ogni versione sono in [CHANGELOG.md](CHANGELOG.md).

---

## Funzionalità

**Home** — barattolo della giornata (energia per macro a strati verso la linea dell'obiettivo), kcal rimanenti, proteine/carboidrati/grassi con obiettivo e "mancano", altri nutrienti (fibre, zuccheri, saturi, sale, sodio, colesterolo), un suggerimento neutrale, azioni rapide (foto, barcode, cerca, manuale, +250 ml acqua, peso, copia da ieri, assistente), pasti del giorno. Navigazione tra i giorni e calendario.

**Scanner** (pulsante centrale della barra di navigazione)
- *Piatto*: l'AI riconosce gli alimenti (anche olio e condimenti ipotizzati), stima i grammi; i valori per 100 g vengono presi dal database locale quando l'alimento è riconosciuto, altrimenti sono stime AI. Tutto è dichiarato come **stima** ed è modificabile: nome, grammi, ingredienti da aggiungere/rimuovere, abbinamento al database. Registrazione come piatto unico o alimenti separati.
- *Alimento*: un singolo alimento con variante e peso stimato.
- *Confezione*: nome, marca, variante, peso, porzione, ingredienti, allergeni; il codice a barre presente nella foto viene cercato su Open Food Facts; la tabella, se visibile, viene letta con OCR.
- *Etichetta*: lettura della tabella nutrizionale con **OCR on-device (Google ML Kit)** e **parsing deterministico**: correzione orientamento, ritaglio sul riquadro guida, scala di grigi e contrasto, ricostruzione delle righe dalla geometria (anche con foto inclinate), individuazione automatica dell'area della tabella, colonne per 100 g / 100 ml / porzione / confezione (selezionabili), kJ/kcal, "di cui", "<0,5 g", sale/sodio, sinonimi in IT/EN/FR/DE/ES. L'AI viene usata **solo come ripiego** se l'OCR non legge la tabella.
- *Barcode*: EAN-13/EAN-8/UPC con verifica della cifra di controllo → database locale → Open Food Facts (cache) → se non trovato: fotografa la tabella o inserisci a mano, e il prodotto viene salvato nel database personale con il suo codice.

**Schermata di conferma** — niente viene salvato senza conferma. Ogni valore è modificabile e mostra la propria **provenienza** (letto dall'etichetta, letto dall'AI, database, calcolato, stimato dall'AI, inserito da te) con un segno grafico leggibile anche senza colori. I valori **anomali** (es. 900 g di proteine per 100 g, zuccheri > carboidrati, kcal incoerenti con i macro, sale/sodio incoerenti) sono segnalati e richiedono una conferma esplicita: non vengono mai corretti in silenzio.

**Diario** — giorni, calendario con i giorni registrati, totali (kcal, macro, fibre, acqua), pasti modificabili; tocca una voce per modificarla, tieni premuto per spostarla, duplicarla o eliminarla (con Annulla). Copia di un intero giorno o di singoli pasti.

**Pasti** — orario, note, foto, gradimento, fame prima e sazietà dopo (facoltativi), duplica, copia in un altro giorno, salva come pasto abituale, elimina, analisi neutrale del pasto con l'AI.

**Ricerca** — istantanea sul database locale (nomi parziali, marche, accenti, codice a barre), ordinata per uso frequente → recenti → preferiti → resto del database; ricerca online su Open Food Facts e USDA con cache, limiti di frequenza, timeout, deduplicazione e salvataggio locale.

**Database alimentare** — circa 540 alimenti e piatti con valori medi di riferimento (coerenti con le tabelle CREA e USDA e con le etichette UE): ingredienti di base, piatti pronti italiani, fast food e rosticceria, merendine e dolci, formaggi, salumi, pesce, bevande e alcolici. Si aggiungono alimenti personali, prodotti scansionati e ricette; le nuove versioni del database entrano anche nelle installazioni esistenti senza toccare i dati dell'utente. Ogni voce del diario conserva una **copia dei valori** al momento del consumo.

**Porzioni** — grammi, millilitri, porzioni, pezzi, confezioni, cucchiai, cucchiaini (con densità per passare da volume a peso). Il calcolo è centralizzato in un unico servizio.

**Progressi** — 7 giorni, 30 giorni, 90 giorni, 6 mesi, 1 anno; calorie a strati (lo "scaffale" dei barattoli) e singoli nutrienti con linea obiettivo, media giornaliera sui giorni registrati, costanza, giorni in linea con l'obiettivo (±10%), media settimanale, confronto con il periodo precedente, distribuzione dei macro.

**Peso** (facoltativo) — kg o lb, data, note. In alto la media degli ultimi 7 giorni con il ritmo settimanale ("stabile", "in calo", "in aumento", mostrato dopo una settimana di pesate) e l'ultima pesata; le oscillazioni di un giorno non vengono enfatizzate. Il grafico offre solo i periodi che i dati riempiono (1 mese, 3 mesi, 1 anno, tutto), mostra le pesate come punti e la media come linea, interrotta nelle pause lunghe; toccando o scorrendo col dito si legge ogni pesata sul riquadro in alto, con un leggero feedback aptico. Sopra il grafico, il periodo e il numero di pesate. Sotto, la variazione della media nel periodo (indicata solo con almeno 7 giorni di pesate, per non dare peso alle oscillazioni di un giorno) e lo storico raggruppato per settimana con la media di ciascuna. Dal foglio di modifica si può anche eliminare una pesata.

**Acqua** — 250/330/500/750 ml, 1 l o quantità libera, obiettivo e percentuale, modifica e annulla.

**Ricette** — ingredienti con quantità, porzioni, peso finale cotto, preparazione, foto, note; valori per ricetta intera, per porzione e per 100 g; la ricetta diventa un alimento registrabile a porzioni.

**Pasti salvati** — "Colazione abituale" e simili, riaggiunti con un tocco.

**Assistente AI** — risponde usando solo i dati registrati (oggi, ieri, ultimi 7 giorni, alimenti più frequenti); tono neutrale, nessun giudizio, nessun consiglio medico.

**Altro** — preferiti, recenti, frequenti, alimenti personali, confronto tra due alimenti, densità nutrizionale (proteine e fibre per 100 kcal), analisi ingredienti offline (ingredienti principali, 14 allergeni UE, "può contenere", additivi E con nome), aggiunta rapida (solo kcal e macro), storico foto, notifiche locali facoltative (pasti, solo se a quell'ora il pasto è ancora vuoto; acqua con tetto massimo; peso settimanale; riepilogo serale), esportazione CSV/JSON con intervallo di date, eliminazione di storico, pesi e foto, tema scuro (predefinito) e chiaro, italiano e inglese.

---

## Stack tecnologico

| Ambito | Scelta | Perché |
|---|---|---|
| App | React Native 0.88 + **Expo SDK 58**, TypeScript strict | Mobile-first, build Android locale, moduli nativi quando servono |
| Navigazione | **Expo Router** (Stack + Tabs con barra Material personalizzata) | Routing a file, back di sistema e predictive back |
| Stato | **Zustand** + bus di modifiche del database | Home aggiornata subito dopo ogni scrittura, senza polling |
| Database | **expo-sqlite** + **Drizzle ORM**, migrazioni SQL versionate | Schema tipizzato, query efficienti, test con SQLite reale |
| OCR | Modulo Expo locale in **Kotlin** con **Google ML Kit Text Recognition** (on-device, offline) + Google Cloud Vision opzionale | Lettura precisa dei numeri senza dipendere dall'AI |
| AI | Interfaccia `AIProvider` con **Gemini** (predefinito), **Anthropic Claude**, **OpenAI** via REST | Provider intercambiabili, output JSON validato |
| Validazione | **Zod** | Schema dei risultati AI, riparazione di JSON invalido |
| Fotocamera / barcode | **expo-camera** (CameraView + scanner EAN/UPC) | Scansione live e da foto |
| Grafici | **react-native-svg** con componenti propri | Controllo completo su leggibilità e stile |
| Motion | **Reanimated 4** | Il "versamento" degli strati nel barattolo, rispettando "Rimuovi animazioni" |
| Chiavi | **expo-secure-store** (Android Keystore) | Nessuna chiave in chiaro nel codice |
| Test | Jest (jest-expo) + **sql.js** | Unit test e test d'integrazione sul database vero |

Non c'è un backend: l'app è stata scelta come **solo locale**. La sincronizzazione è predisposta (vedi *Architettura*).

---

## Installazione

Requisiti: Node.js 20+ (testato con 24), JDK 17, Android SDK (platform 36/37, build-tools 36/37, NDK 27.1, CMake 3.22).

```powershell
npm install
copy .env.example .env   # poi compila le chiavi che ti servono (tutte facoltative)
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

Lo script compila da una giunzione corta (`C:\Users\<nome>\cal`, creata da sé con `mklink /J`, senza permessi di amministratore) e il config plugin `plugins/with-short-object-paths.js` fa accorciare a CMake i percorsi dei file oggetto: così i moduli C++ di React Native (Reanimated, Worklets, Gesture Handler) restano sotto il limite di 260 caratteri di Windows anche se il progetto sta in una cartella lunga come `C:\Users\<nome>\Desktop\APP CAL`. L'APK finale è in `dist\cal-release.apk` (firmato con la chiave di debug: adatto all'uso personale, non al Play Store); con `-Install` viene installato sul telefono o sull'emulatore collegato.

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

> In Expo Go l'app funziona ma senza l'OCR on-device (ML Kit è un modulo nativo): le etichette vengono lette con Google Vision o con l'AI se configurati.

---

## Configurazione

### Variabili d'ambiente (`.env`)

| Variabile | Valori | Uso |
|---|---|---|
| `AI_PROVIDER` | `gemini` (predefinito), `anthropic`, `openai` | Provider AI |
| `AI_API_KEY` | chiave | Chiave del provider scelto |
| `AI_MODEL` | es. `gemini-3-flash-preview` | Vuoto = Gemini sceglie automaticamente il modello Flash più recente disponibile per la chiave; per gli altri provider vale il predefinito |
| `OCR_PROVIDER` | `mlkit` (predefinito), `google-vision`, `ai` | Motore OCR delle etichette |
| `GOOGLE_VISION_API_KEY` | chiave | Solo con `google-vision` |
| `USDA_API_KEY` | chiave | Ricerca USDA FoodData Central (facoltativa) |
| `OPEN_FOOD_FACTS_ENABLED` | `true` / `false` | Barcode e ricerca su Open Food Facts |

> Le variabili del `.env` vengono incluse nell'APK al momento della build. Per uso personale va bene; l'alternativa consigliata è lasciare vuota la chiave e incollarla in **Profilo › Intelligenza artificiale**: viene salvata cifrata nel Keystore di Android e ha la precedenza sul `.env`.

### Configurazione AI

1. Ottieni una chiave: Gemini da Google AI Studio (ha un piano gratuito), oppure Anthropic / OpenAI.
2. Profilo › Intelligenza artificiale → scegli il provider, incolla la chiave, **Verifica chiave** (elenca i modelli disponibili) e, se vuoi, scegli il modello.
3. Senza chiave l'app funziona comunque: etichette (OCR sul telefono), barcode, ricerca, diario. Le modalità Piatto/Alimento/Confezione e l'assistente mostrano un messaggio con il collegamento alle impostazioni.

Le funzioni AI sono separate, ognuna con il proprio prompt e il proprio schema JSON (`src/services/ai/tasks.ts`): riconoscimento alimenti e stima porzioni, analisi confezione, trascrizione etichetta (ripiego), parsing del testo OCR, analisi ingredienti, analisi del pasto, assistente. Ogni risposta passa da: timeout → retry con backoff → estrazione JSON → validazione Zod → un tentativo di riparazione → eventuale provider alternativo configurato.

### Configurazione OCR

- **ML Kit (predefinito)**: sul telefono, offline, gratuito. Modulo in `modules/mlkit-ocr` (Kotlin): orientamento EXIF, ridimensionamento, ritaglio, scala di grigi, stiramento del contrasto (1°–99° percentile), riconoscimento con riquadri e angolo delle righe.
- **Google Cloud Vision**: `DOCUMENT_TEXT_DETECTION`, utile per etichette difficili; serve la chiave.
- **Solo AI**: trascrizione della tabella da parte del modello (valori marcati "letti dall'AI").

In tutti i casi i numeri passano dal parser deterministico (`src/services/ocr/label-parser.ts`) e dalla validazione (`src/services/nutrition/validation.ts`).

---

## Database

SQLite locale (`cal.db`), schema in `src/database/schema/index.ts`, migrazioni in `src/database/migrations` (generate con Drizzle Kit, applicate all'avvio).

Tabelle principali: `users`, `user_settings`, `nutrition_goals` (storico: i giorni passati restano confrontati con gli obiettivi di allora), `foods`, `food_nutrition` (con la provenienza di ogni valore), `food_barcodes`, `food_images`, `food_portions`, `favorite_foods`, `food_usage` (recenti e frequenti), `meals`, `meal_entries` (con la **copia dei valori per 100** e dei valori consumati), `recipes`, `recipe_ingredients`, `meal_templates`, `meal_template_items`, `weight_entries`, `water_entries`, `daily_summaries` (totali materializzati per grafici veloci), `external_cache`, `assistant_messages`, `deleted_records` (tombstone), `sync_meta`.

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

- **Unit**: calcolo calorie e macro, conversione porzioni e grammi/ml, ricette, obiettivi e suggerimenti, validazione dei valori anomali, totali giornalieri, statistiche, media mobile del peso, pianificazione notifiche, suggerimenti contestuali.
- **OCR parsing**: testo semplice, tabelle con geometria e colonne per porzione, %AR ignorata, foto inclinate, bevande per 100 ml, "<0,01 g", confusioni O/0, sodio in g, valori impossibili segnalati.
- **Integrazione database** (SQLite reale via sql.js con le stesse migrazioni): registrazione pasti, snapshot dei valori, modifica, spostamento, duplicazione, eliminazione con ripristino, copia pasti e giorni, ricerca e ordinamento, barcode, preferiti, storico obiettivi, acqua, peso, ricette, pasti salvati, cache.
- **UI**: componenti principali della Home e della conferma.

---

## Architettura

```
src/
  app/                 schermate (Expo Router): (tabs) Home, Diario, Scanner, Progressi, Profilo;
                       scan/ (fotocamera, conferma), add, food/, entry/, meal/, water, weight,
                       goals, recipes/, templates, assistant, settings/, compare, photos, welcome
  components/
    ui/                design system: Txt, Tap, Button, Chip, Field, Sheet, Dialog, Snackbar,
                       Skeleton, EmptyState, ListRow, ProvenanceMark, Rail…
    nutrition/         DayJar (barattolo), RemainingPlate, MacroRows, NutrientGrid, NutrientTable
    food/ meals/ charts/
  features/scanner/    pipeline di scansione, revisione etichetta/piatto/confezione, salvataggio
  database/            schema, migrazioni, repository (pattern repository), seed, client
  services/
    nutrition/         calcolo centrale, porzioni, validazione, obiettivi, ricette, ingredienti
    ocr/               provider OCR, parser della tabella, pipeline etichetta
    ai/                provider (Gemini, Anthropic, OpenAI), client strutturato, task, schemi
    external-food/     Open Food Facts, USDA, barcode, ricerca online
    export, notifications, insights, stats, assistant, images, secrets, network, sync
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
- Importazione dei dati da CSV/JSON esportati.
- Altre lingue (aggiungere un dizionario in `src/i18n`).
- Layout per tablet (navigation rail).

---

## Licenza

Distribuito con licenza [MIT](LICENSE): puoi usare, modificare e ridistribuire il codice, anche a fini commerciali, mantenendo l'avviso di copyright e la licenza.

---

Cal è uno strumento informativo e non sostituisce il parere di un professionista della salute.
