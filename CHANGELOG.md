# Changelog

Le versioni seguono il [versionamento semantico](https://semver.org/lang/it/). La versione dell'app è in `app.config.ts` (`version` e `android.versionCode`).

## [1.1.0] — 2026-12-05

Cal funziona tutto sul telefono: niente IA in cloud, niente chiavi API.

### Novità
- **Scrivi cosa hai mangiato.** Dalla Home, dal pasto o da Aggiungi scrivi (o detti con il microfono della tastiera) una frase come "ieri a pranzo pasta con un po' d'olio e mezzo cornetto con due bustine di zucchero". Cal la legge sul telefono con regole fisse: usa solo parole della frase, quindi non inventa alimenti né numeri, e preseleziona pasto e giorno. Gli alimenti si abbinano prima a quello che Cal ha imparato da te, poi ai tuoi alimenti, ricette e pasti abituali, ai prodotti scansionati e infine al database. Le quantità diventano grammi per quell'alimento: un cucchiaio d'olio non pesa come un cucchiaio di zucchero.
- Ogni riga mostra alimento, grammi e calorie. Le quantità stimate hanno il segno ≈ e i pulsanti Poco, Normale e Tanto; sono evidenziate solo quelle che pesano davvero (alimenti molto calorici). Si può cambiare alimento, scrivere i grammi o togliere la riga. Un alimento non trovato apre la ricerca già compilata, e una frase senza alimenti riconosciuti porta alla ricerca, mai a un errore.
- Le stime restano marcate ≈ anche nel diario finché non cambi la quantità. La frase si può salvare come pasto abituale; nessun piatto viene creato in automatico.
- **Cal impara, alimento per alimento.** Se cambi l'alimento abbinato ricorda la parola; se scrivi i grammi ricorda la porzione, la parola vaga o l'unità per quell'alimento ("un po'" d'olio = 8 g non cambia "un po'" di patate). Vale l'ultima correzione. Le regole si rivedono e si cancellano in Profilo › Cosa ha imparato Cal, sono incluse nell'esportazione e si eliminano da Dati.
- **Osservazioni**, calcolate da Cal con regole fisse sui dati registrati: per la giornata (tocca l'osservazione in Home), per ogni pasto (nella schermata del pasto) e per gli ultimi 7 giorni.
- Scanner senza modalità: il codice a barre si legge da solo, la tabella nutrizionale con lo scatto. Anche una foto dalla galleria: Cal cerca prima il codice, poi la tabella.
- Home: le azioni rapide sono Scrivi, Scansiona, Cerca e +250 ml. In Aggiungi, una frase intera si può leggere come frase.
- Database: peso del singolo pezzo per frutta secca, olive, fragole e ciliegie ("qualche mandorla", "dieci olive"); nuovi Panino (rosetta), Spaghetti allo scoglio e Risotto ai frutti di mare. Entrano anche nelle installazioni esistenti.

### Tolto
- IA in cloud (Gemini, Anthropic, OpenAI), chiavi API e Profilo › Intelligenza artificiale.
- Modalità Piatto, Alimento e Confezione dello scanner, trascrizione dell'etichetta con l'IA, assistente, analisi del pasto con l'IA, OCR Google Vision, ricerca USDA. La ricerca online per nome resta su Open Food Facts.
- All'aggiornamento Cal cancella dal telefono le chiavi salvate e la cronologia dell'assistente. Le voci del diario registrate con l'IA restano, con la loro provenienza.

### Sviluppo
- Lettura delle frasi in `src/services/meal-text` (tabelle di parole, divisione, abbinamento, grammi), correzioni e apprendimento in `src/features/write`, regole nella nuova tabella `food_rules`.
- Banco di prova di 73 frasi: tutte capite per intero, nessun alimento inventato (soglia concordata: almeno il 90%).
- Lo script di build ripunta da sé la giunzione se il progetto è stato spostato e allinea sempre il progetto Android a `app.config.ts`.

## [1.0.1] — 2026-12-04

### App
- Schermata Peso ricostruita da zero. In alto l'ultima pesata con il ritmo settimanale e la differenza dalla pesata precedente. Il grafico mostra solo i periodi che i dati riempiono, così non appare più vuoto o schiacciato in un angolo, e traccia una linea che passa per ogni pesata, interrotta nelle pause lunghe. Toccando o scorrendo col dito si legge ogni pesata sul riquadro in alto. Sotto: variazione nel periodo (dalla prima all'ultima pesata) e storico per settimana. Il pulsante "Registra peso" è fisso in basso e una pesata si può eliminare anche dal foglio di modifica.
- La linea del peso non è una media mobile: una media di 7 giorni resta indietro di qualche giorno dopo ogni cambiamento e corre sopra o sotto i punti invece che attraverso.
- Il ritmo settimanale è la pendenza delle pesate delle ultime 4 settimane e compare dopo una settimana di pesate.
- Progressi mostra l'ultima pesata.

## [1.0.0] — 2026-11-30

Prima versione pubblica.

### App
- Home con il barattolo della giornata (energia dei macro a strati verso la linea dell'obiettivo), kcal rimanenti, macro con "mancano" o "oltre l'obiettivo", nutrienti secondari, azioni rapide e pasti del giorno.
- Scanner con cinque modalità: piatto, alimento e confezione con l'AI (facoltativa); etichetta con OCR sul telefono (Google ML Kit) e lettura deterministica della tabella; barcode con database locale e Open Food Facts.
- Schermata di conferma con la provenienza di ogni valore e la segnalazione dei valori anomali, mai corretti in silenzio.
- Diario, pasti salvati, ricette, preferiti, recenti e frequenti, confronto tra alimenti, analisi degli ingredienti offline.
- Progressi per settimana, 30 e 90 giorni, 6 mesi e 1 anno; peso con media mobile; acqua.
- Assistente AI che risponde solo sui dati registrati.
- Notifiche locali facoltative; esportazione CSV/JSON ed eliminazione dei dati.
- Tema scuro e chiaro, italiano e inglese. Tutti i dati restano sul telefono.

### Novità dell'ultimo giro prima del rilascio
- Grafico del peso rifatto: asse del tempo sul periodo scelto, valori tondi, lettura della pesata al tocco, stato vuoto.
- Barattolo: obiettivo come targhetta sulla linea tratteggiata; oltre l'obiettivo l'eccedenza è tratteggiata e la linea diventa scura.
- "+X g oltre l'obiettivo" dei macro in arancione.
- I promemoria dei pasti arrivano solo se a quell'ora il pasto è ancora vuoto.
- Database alimentare portato a circa 540 voci, con piatti pronti, fast food, merendine, formaggi, salumi, pesce e bevande.

[1.0.1]: https://github.com/Gigi487/CAL/releases/tag/v1.0.1
[1.0.0]: https://github.com/Gigi487/CAL/releases/tag/v1.0.0
