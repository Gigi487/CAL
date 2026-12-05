# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Stack

React Native + Expo (SDK 58) + TypeScript strict, Expo Router, Zustand, expo-sqlite + Drizzle ORM, expo-camera (foto + barcode), modulo Expo locale in Kotlin per OCR on-device (Google ML Kit Text Recognition), parser deterministico delle frasi in TypeScript per "Scrivi cosa hai mangiato", react-native-svg + Reanimated per grafici e motion. Scelta indicata come preferita nel brief (INSTRUZIONI.txt); dettagli delegati. Build Android locale (Android SDK + JDK 17 installati su questo PC, su richiesta dell'utente). Nessun backend: l'utente ha scelto "solo app locale".

## Users

Una persona sola (il proprietario del progetto), uso personale su un telefono Android. Registra ciò che mangia durante la giornata, spesso con le mani occupate o a tavola: scrive o detta cosa ha mangiato, inquadra il codice a barre o la tabella nutrizionale, conferma le quantità e torna a ciò che stava facendo. Consulta la Home più volte al giorno per vedere calorie e macro rimanenti, e i Progressi di tanto in tanto.

## Product Purpose

Assistente personale per la nutrizione: registrare un alimento deve richiedere il minor numero di passaggi possibile, e il totale della giornata deve aggiornarsi subito. Successo = l'utente scrive "a pranzo pasta con un po' d'olio" o inquadra un codice a barre, verifica le quantità, le aggiunge al pasto e vede immediatamente cambiare calorie e macronutrienti, senza dati inventati. Più usa Cal, meno deve correggere: le correzioni diventano regole per quell'alimento.

## Positioning

Tutto avviene sul telefono, senza IA in cloud né chiavi: le tabelle nutrizionali si leggono con OCR on-device e parsing strutturato, le frasi con regole deterministiche che copiano solo parole scritte dall'utente (nessun alimento o numero inventato) e i valori nutrizionali arrivano sempre dal database. Ogni valore porta con sé la propria provenienza (letto dall'etichetta, da database, calcolato, stimato, inserito dall'utente) e questa distinzione è visibile. Le quantità stimate sono dichiarate come stime (≈), mai come misure.

## Operating Context

- Telefono Android, spesso a una mano, in cucina, al ristorante, al supermercato (barcode) o a tavola; luce variabile.
- Deve funzionare offline per tutto: diario, frasi, etichette, ricerca locale, statistiche e preferiti. Unica eccezione online, facoltativa: Open Food Facts per i codici a barre sconosciuti e la ricerca per nome (nessuna chiave, nessun account).
- Nessuna chiave API (decisione dell'utente, dicembre 2026: l'IA in cloud era lenta, inaffidabile e richiedeva una chiave).
- Lingue: italiano (principale) e inglese, sistema pronto per altre lingue.

## Capabilities and Constraints

- Navigazione inferiore a 5 sezioni: Home, Diario, Scanner, Progressi, Profilo; lo Scanner è il punto d'accesso più rapido.
- Scanner senza modalità: il codice a barre EAN/UPC si legge da solo (database locale, poi Open Food Facts); la tabella nutrizionale si legge con lo scatto (OCR + parsing per 100 g / 100 ml / porzione / confezione).
- "Scrivi cosa hai mangiato": frase libera in italiano → righe di conferma con alimento, grammi e calorie; le correzioni diventano regole personali per alimento, rivedibili e cancellabili dal Profilo.
- Nessun salvataggio automatico di dati potenzialmente errati: sempre una schermata di conferma modificabile. Valori anomali segnalati, mai corretti in silenzio.
- Le voci del diario conservano una copia dei valori nutrizionali al momento del consumo.
- Calcolo nutrizionale centralizzato (valore per 100 g × quantità / 100), conversioni porzione/unità centralizzate.
- Ricette, pasti salvati, acqua, peso, export CSV/JSON (regole imparate incluse), notifiche locali opzionali, osservazioni su giornata, pasto e settimana calcolate con regole fisse sui dati registrati.
- Sync cloud e account: architettura predisposta (timestamp, soft delete, interfaccia di sync), non attiva. Nessun backend.
- Nome del prodotto: non deciso. Nome di lavoro "Cal" (dalla cartella del progetto "APP CAL").

## Brand Commitments

- Dark mode come tema principale, light mode opzionale (vincolo esplicito del brief).
- Riferimenti di qualità citati dall'utente: Apple Health, Linear, Arc, app fitness moderne. Fissano il livello di cura, non l'estetica da copiare.
- Da evitare (brief): UI affollata, card inutili, gradienti abusati, decorazioni senza scopo, grafici incomprensibili, font troppo piccoli, aspetto da pannello amministrativo o da template.
- Linguaggio neutrale, positivo, non giudicante e non ossessivo. Mai "hai fallito", "hai mangiato troppo", "devi compensare".

## Evidence on Hand

Nessun asset di marca, logo, foto o contenuto reale esistente. Il database alimentare generico va costruito con valori medi di riferimento da fonti pubbliche (tabelle CREA / USDA), dichiarandone la fonte. Nessuna testimonianza, metrica o affermazione commerciale da inventare.

## Product Principles

1. Velocità prima di tutto: dall'apertura al pasto registrato nel minor numero di tap; scrivere e scansionare sono sempre a un gesto.
2. Onestà del dato: ogni numero dichiara da dove viene; le stime si presentano come stime, i valori sospetti si segnalano.
3. Informare, non giudicare: obiettivi impostati dall'utente, nessun obiettivo medico o restrittivo automatico, nessun linguaggio colpevolizzante, variazioni giornaliere di peso non enfatizzate.
4. Local-first: i dati restano sul telefono, funzionano offline e si possono esportare o cancellare in ogni momento.
5. Un solo calcolo, ovunque: formule nutrizionali in un unico servizio, così Home, Diario, ricette e Progressi mostrano sempre gli stessi numeri.

## Accessibility & Inclusion

Testo leggibile (nessun font troppo piccolo), rispetto della scala caratteri di sistema (sp), touch target da 48 dp, contrasto adeguato in dark e light, rispetto dell'impostazione "Rimuovi animazioni". Tono attento a chi ha un rapporto difficile con il cibo.
