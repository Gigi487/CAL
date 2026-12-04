# Changelog

Le versioni seguono il [versionamento semantico](https://semver.org/lang/it/). La versione dell'app è in `app.config.ts` (`version` e `android.versionCode`).

## [1.0.1] — 2026-12-04

### App
- Schermata Peso ricostruita da zero. In alto la media degli ultimi 7 giorni con ritmo settimanale e ultima pesata. Il grafico mostra solo i periodi che i dati riempiono, così non appare più vuoto o schiacciato in un angolo. La linea della media è morbida e si interrompe nelle pause lunghe. Toccando o scorrendo col dito si legge ogni pesata sul riquadro in alto. Sotto: variazione nel periodo e storico per settimana. Il pulsante "Registra peso" è fisso in basso e una pesata si può eliminare anche dal foglio di modifica.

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
