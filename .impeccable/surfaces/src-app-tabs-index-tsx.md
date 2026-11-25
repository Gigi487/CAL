---
version: 1
slug: "src-app-tabs-index-tsx"
primary_target: "src/app/(tabs)/index.tsx"
related_targets: ["src/app/(tabs)/_layout.tsx"]
---

# Home e shell dell'app (Android)

Scope: shell dell'app (barra di navigazione Material a 5 destinazioni) e Home / dashboard giornaliera; il mondo visivo si estende a Diario, Scanner, Conferma, Progressi, Profilo.
Mode: Operate.

Audience e compito: una persona, uso personale, telefono Android a una mano. Vede subito kcal rimanenti e macro, registra un alimento nel minor numero di tap (Scanner al centro della navigazione), torna alla Home e vede il totale aggiornarsi.
Vincoli: dark mode principale, light opzionale; Material 3 per struttura e controlli; touch target 48 dp; sp; linguaggio neutrale e non giudicante; nessun dato inventato, provenienza visibile.
Momento memorabile: il barattolo della giornata che si riempie a strati quando salvi un alimento.

## Direction contract

THESIS: Ogni giornata è un barattolo. I macro si stratificano nei colori degli alimenti che li portano (bresaola per le proteine, semola per i carboidrati, olio per i grassi) e salgono verso la linea tratteggiata dell'obiettivo. Rifiuta l'anello calorie in stile Activity con tre card macro arcobaleno che ogni tracker spedisce.

OWN-WORLD: Fondo melanzana #141017 con superfici tonali #1C1720 e #26202B, filetti #3A3240; inchiostro mozzarella #F4EFE7, secondario tinto #B9AFBD. Semola #E9B949 (carboidrati, accento primario, Scanner), olio #9DB24C (grassi), bresaola #E0677C (proteine), acqua #6BB8E8. Un solo grotesque, Archivo, rango per peso e cifre tabellari. Righe divise da filetti di un pixel. Una sola lastra invertita (fondo mozzarella, inchiostro melanzana) per schermata. Raise da operate-c-emission-line-rail: la provenienza è forma della linea (letto pieno, database sottile, calcolato doppio, stimato tratteggiato), tutte le barre partono dallo stesso binario. Raise da design-annual-s-plate-section: un solo grotesque. Raise da rw-timetable-slide-rack: una lastra invertita per schermata. Raise da pop-culture-shelf-doujin-event-catalog: storico foto a celle intere. Raise da crouwel-grid-specimen: le azioni rapide si ridispongono per celle intere, i numeri non si rimpiccioliscono. Raise da rw-centre-rail-reference-setting: in Conferma le chiavi di provenienza stanno su una colonna fissa a destra dei valori.

STORY: Apro e leggo le kcal rimanenti sulla lastra e il barattolo di oggi; tocco Scanner al centro o un'azione rapida; fotografo piatto, confezione, tabella o barcode; confermo valori e porzione con la provenienza visibile; torno in Home e vedo i nuovi strati versarsi nel barattolo.

FIRST VIEWPORT: App bar con giorno (Oggi + data), frecce giorno precedente/successivo, calendario e avatar; saluto come titolo; hero alto 206 dp con il barattolo largo 112 dp a sinistra (strati bresaola, semola, olio dal basso, linea obiettivo tratteggiata) e la lastra mozzarella a destra con le kcal rimanenti a 64 sp e "1.850 / 2.400 kcal · 77%"; tre righe macro sullo stesso binario con consumato / obiettivo e "mancano"; striscia a filetti con fibre, zuccheri, saturi, sale; quattro celle di azioni rapide; lista pasti con mini banda a strati e "Aggiungi" sui pasti vuoti; barra di navigazione Material con Scanner come pillola semola piena al centro.

FORM: Dispensa, posizione 4 della mia lista ordinata, seed:2a9d2ffe7369aa16. Interazione firma: al salvataggio di una voce i suoi strati si versano nel barattolo e si assestano con una molla, mentre il numero sulla lastra scorre al nuovo valore. Grammatica del movimento: transizioni di stato 150-250 ms, un solo momento d'autore (il versamento), dissolvenza o taglio netto con "Rimuovi animazioni" attivo.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Decisioni aperte

- Nome del prodotto: nome di lavoro "Cal".
- Icona dell'app: da realizzare come geometria del barattolo a strati.
