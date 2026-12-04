---
version: 1
slug: "src-app-weight-tsx"
primary_target: "src/app/weight.tsx"
related_targets: ["src/components/charts/WeightChart.tsx"]
---

# Peso (Android)

Scope: schermata Peso (`cal://weight`, aperta da Progressi, dalla Home e dal promemoria) con il foglio per registrare o modificare una pesata. Mondo visivo ereditato da "La Dispensa"; questa è una ricostruzione della schermata, non un nuovo mondo.
Mode: Operate.

Audience e compito: una persona, telefono Android a una mano, di solito al mattino. Registra la pesata in due tocchi; ogni tanto guarda dove sta andando il peso. Corregge o elimina una pesata sbagliata.
Vincoli: nessun obiettivo di peso né giudizio; le variazioni giornaliere non si enfatizzano; il grafico non deve mai apparire vuoto o schiacciato con pochi dati; kg o lb; sp fino a 1,6x; 48 dp; "Rimuovi animazioni".
Momento memorabile: il dito che scorre sul tracciato riscrive la cifra sulla lastra.
Scelta della direzione: l'utente ha chiesto di non essere interpellato e di scegliere io. Su tre strutture distribuite (colonna verticale a binario, strisce settimanali, tracciato con lastra che segue il dito) ho bloccato il tracciato: le altre due mettono il tempo in verticale o tolgono la panoramica, e il brief vieta grafici incomprensibili.

## Direction contract

THESIS: Il peso è un tracciato, non un numero del giorno. La linea semola passa per ogni pesata, e il grafico si estende solo sul tempo che i dati riempiono. Nessuna media mobile disegnata: resta indietro di giorni e corre accanto ai punti invece che attraverso. Rifiuta il cruscotto con numerone fisso, chip di periodo che escono dallo schermo e un grafico di 90 giorni con due punti schiacciati nell'angolo.

OWN-WORLD: Fondo melanzana #141017, superfici tonali, filetti Faint Rule; una sola lastra mozzarella #F4EFE7 con inchiostro melanzana; semola #E9B949 solo per la linea delle pesate, i suoi punti e il punto finale; selezione in inchiostro pieno con guida verticale. Archivo, cifre tabellari, assi a 12 sp.

STORY: Apro, leggo sulla lastra l'ultima pesata e il ritmo settimanale; scelgo un periodo tra quelli che i miei dati coprono; scorro il dito sul tracciato e leggo ogni pesata sulla lastra; sotto vedo la variazione del periodo e lo storico per settimana; tocco "Registra peso" in basso, salvo, e il tracciato si aggiorna.

FIRST VIEWPORT: App bar "Peso" con indietro. Lastra mozzarella a filo dei margini da 20 dp: didascalia dell'ultima pesata ("Ultima pesata, ieri, 07:30"), cifra a 64 sp con unità, ritmo ("In calo · −0,3 kg a settimana"), passo dalla pesata precedente. Controllo segmentato a pillola con soli i periodi pieni (1 mese, 3 mesi, 1 anno, Tutto) e la riga del periodo ("4 set – 4 dic 2026 · 14 pesate"). Tracciato alto 220 dp con valori a destra, tacche del tempo sotto, "oggi" in inchiostro forte. Pulsante pieno "Registra peso" fisso in basso.

FORM: Tracciato con lastra che segue il dito, posizione 1 della mia lista ordinata, seed:a7bf99bda19787f8. Interazione firma: tocco o trascinamento orizzontale sul tracciato aggancia la pesata più vicina, la lastra mostra giorno, valore e passo dalla pesata precedente, uno scatto aptico a ogni nuova pesata; toccando di nuovo la pesata o la lastra si torna all'ultima pesata. Grammatica del movimento: dissolvenza di 200 ms al cambio di periodo, nient'altro; con "Rimuovi animazioni" taglio netto.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Decisioni aperte

- Obiettivo di peso: non previsto dal prodotto; da valutare solo se l'utente lo chiede.
