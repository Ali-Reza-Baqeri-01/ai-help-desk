# AI Help Desk

Un help desk in cui l'AI collega i reclami dei clienti all'unico guasto che li causa. L'AI propone, il codice controlla, una persona decide.

[![Demo: tre reclami, una sola causa e una risposta pronta per ogni cliente](demo/ai-help-desk-demo.gif)](demo/ai-help-desk-demo.mp4)

*Clicca sull'immagine per aprire il video completo, con musica (50 secondi).*

> **Stato:** la prima versione funziona in locale. La demo online è il prossimo passo.

## Indice

- [Il problema](#il-problema)
- [Funzionalità](#funzionalità)
- [Chi decide: l'AI o una persona?](#chi-decide-lai-o-una-persona)
- [Come funziona l'AI](#come-funziona-lai)
- [Architettura](#architettura)
- [Tecnologie](#tecnologie)
- [Avvio](#avvio)
- [Test e valutazione](#test-e-valutazione)
- [Privacy e sicurezza](#privacy-e-sicurezza)
- [Roadmap](#roadmap)
- [Limiti](#limiti)

## Il problema

Un cliente scrive: "la cartella condivisa è lenta". Un altro: "i caricamenti si fermano al 99%". Sembrano due problemi diversi, ma possono dipendere dallo stesso server guasto. Chi legge un messaggio alla volta rischia di non vedere il collegamento.

## Funzionalità

- **Conversazioni:** tutti i clienti in un unico posto, con i loro sistemi e i problemi passati
- **Nuovi messaggi:** l'AI propone il tipo di problema e spiega perché, una persona conferma o corregge
- **Trova una soluzione:** causa probabile, motivo, passi da seguire e livello di certezza
- **Bozze di risposta:** l'AI scrive, una persona controlla e invia
- **Stato dei sistemi:** quali sistemi hanno un problema e quali clienti sono coinvolti
- **Panoramica:** le cose da fare, con le più urgenti in alto

L'interfaccia dell'app è in inglese.

## Chi decide: l'AI o una persona?

| Attività | L'AI | La persona |
|---|---|---|
| Classificare un nuovo messaggio | Propone il tipo di problema e dice perché | Conferma o corregge. Solo dopo il ticket viene collegato a un sistema |
| Trovare la causa | Scrive una nota con i fatti che ha usato | Controlla il sistema. Solo un controllo può confermare una causa |
| Rispondere | Scrive una bozza | La modifica e la invia |
| Chiudere un ticket | Segnala quando il cliente dice che è risolto | Lo chiude |

L'app conta quante volte le proposte dell'AI vengono accettate così come sono e quante volte vengono modificate.

## Come funziona l'AI

1. **Il codice raccoglie i fatti:** messaggi, sistemi del cliente e altri ticket aperti sullo stesso sistema. Ogni fatto ha un ID.
2. **I dati privati vengono nascosti,** come numeri di telefono, indirizzi email e password.
3. **L'LLM spiega la causa probabile** usando solo quei fatti e indica quali ha usato.
4. **Il codice controlla la risposta.** Se cita un fatto che non ha ricevuto, la risposta viene scartata e richiesta una sola volta.
5. **Decide una persona.** L'AI non invia mai messaggi da sola.

L'AI può dire "confermato" solo dopo che un controllo ha trovato la causa. Se i fatti non bastano, la risposta giusta è "non lo so", con una domanda da fare al cliente.

## Architettura

```
Interfaccia web (React)
        |
Server (Next.js)  ->  regole e raccolta dei fatti  ->  PostgreSQL
        |
Servizio LLM (chiamato solo dal server)
```

Le priorità della panoramica sono calcolate da codice normale, non dall'AI: l'ordine è sempre prevedibile e facile da testare. L'app resta utilizzabile anche se il servizio AI non risponde.

| Cartella | Contenuto |
|---|---|
| `src/db` | Tabelle e dati iniziali |
| `src/lib` | Regole e azioni della persona. Codice normale, senza AI |
| `src/ai` | Tutto ciò che riguarda l'AI |
| `src/app` | Pagine e azioni dei pulsanti |
| `src/components` | Le parti delle pagine |
| `tests` | Test del codice, con un'AI simulata |
| `evals` | Messaggi di prova per l'AI reale e risultati |

## Tecnologie

| Parte | Tecnologie |
|---|---|
| Applicazione | Next.js, React, TypeScript, Tailwind CSS |
| Database | PostgreSQL, Drizzle ORM |
| AI | Gemini 3.5 Flash-Lite tramite OpenRouter, con risposte in formato strutturato |
| Strumenti | Docker Compose, Vitest, Zod |

## Avvio

Servono Node.js e Docker Desktop, già aperto.

```bash
npm install
cp .env.example .env
npm run up
```

Poi apri http://localhost:3000. Senza chiave, l'app usa risposte AI di esempio. Per usare l'AI reale, inserisci la tua chiave OpenRouter nel file `.env` e riavvia.

| Comando | Cosa fa |
|---|---|
| `npm run up` | Avvia il database, lo prepara e avvia l'app |
| `npm run dev` | Avvia solo l'app |
| `npm test` | Esegue i test, senza Docker, chiave o costi |
| `npm run typecheck` e `npm run lint` | Controllano il codice |
| `npm run eval` | Valuta l'AI reale. Serve una chiave, costa circa 2 centesimi |
| `npm run db:reset` | Ripristina i dati iniziali |

## Test e valutazione

**42 test automatici** controllano le regole e l'intero percorso, con un'AI simulata.

**Valutazione dell'AI reale** su 31 messaggi inventati, con la risposta giusta scritta prima di interrogare l'AI. Modello: `google/gemini-3.5-flash-lite`, 30 dicembre 2026.

| Cosa misuriamo | Prima prova | Dopo la correzione, prova 1 | Dopo la correzione, prova 2 |
|---|---|---|---|
| Tipo di problema corretto | 31 su 31 | 31 su 31 | 31 su 31 |
| Trova il sistema che causa il problema | 13 su 13 | 12 su 13 | 13 su 13 |
| Non incolpa un sistema senza motivo | **12 su 18** | 18 su 18 | 18 su 18 |
| Dice quando non lo sa | **2 su 4** | 4 su 4 | 4 su 4 |
| Dice "confermato" dopo un controllo | 2 su 2 | 2 su 2 | 2 su 2 |
| Rispetta il formato al primo tentativo | 31 su 31 | 31 su 31 | 31 su 31 |

**Cosa ha mostrato la prima prova:** l'AI incolpava qualsiasi sistema guasto di cui veniva a conoscenza. A un messaggio che chiedeva solo di essere richiamati rispondeva che la VPN si disconnetteva.

**La correzione:** ora il codice invia solo i guasti compatibili con il tipo di problema confermato da una persona.

È una prova piccola, scritta da chi ha costruito l'app, e la correzione è stata fatta dopo aver visto questi casi. Con messaggi reali il risultato sarà probabilmente più basso. Nella prova, un tipo di problema sbagliato viene corretto prima di cercare la causa, come farebbe una persona. Tutti i risultati sono in [evals/results](evals/results).

## Privacy e sicurezza

- I messaggi dei clienti sono trattati come testo non affidabile: all'AI viene detto di non seguire le istruzioni al loro interno, e il codice controlla ogni risposta.
- La chiave del servizio AI resta sul server e non viene mai pubblicata.
- Ogni messaggio richiede l'approvazione di una persona.
- Un limite giornaliero blocca le chiamate all'AI oltre una certa soglia.

## Roadmap

- [x] Design e piano tecnico
- [x] Configurazione del progetto con Docker
- [x] Elenco dei clienti e chat
- [x] Bozze di risposta con l'AI
- [x] Sistemi e incidenti
- [x] "Trova una soluzione", che collega i reclami alla causa
- [x] Panoramica delle priorità
- [x] Valutazione con risultati pubblicati
- [ ] Demo online

Il piano iniziale, in inglese, è in [PLAN.md](PLAN.md). È stato scritto prima del codice, quindi alcune tecnologie sono cambiate.

## Limiti

- Clienti, sistemi e controlli sono inventati: un controllo attende un secondo e restituisce una causa già salvata nei dati.
- Il riassunto AI di ogni cliente è un testo di esempio, non generato al momento.
- C'è una sola persona di supporto e non c'è login. Chi apre l'app vede e modifica gli stessi dati.
- I dati privati vengono nascosti con regole semplici, quindi qualcosa può sfuggire.
- L'AI può sbagliare: per questo decide una persona.

## Autore

**Ali Reza Baqeri** · [GitHub](https://github.com/Ali-Reza-Baqeri-01) · [LinkedIn](https://www.linkedin.com/in/ali-reza-baqeri-977342368/)
