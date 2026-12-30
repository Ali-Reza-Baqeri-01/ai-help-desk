# AI Help Desk

Un help desk in cui l'AI collega i reclami dei clienti all'unico guasto che li causa.

> **Stato: in sviluppo.** Progettazione e piano tecnico sono completi, il codice è il prossimo passo. Questo README descrive la prima versione dell'app e le immagini mostrano il design. L'avanzamento è nella [roadmap](#roadmap).

![Design: la nota dell'AI segnala che due clienti usano lo stesso server](images/suggestion.png)

## Indice

- [Il problema](#il-problema)
- [Funzionalità](#funzionalità)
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
- **Trova una soluzione:** causa probabile, motivo, passi da seguire e livello di certezza
- **Bozze di risposta:** l'AI scrive, una persona controlla e invia
- **Stato dei sistemi:** quali sistemi hanno un problema e quali clienti sono coinvolti
- **Panoramica:** le cose da fare, con le più urgenti in alto

![Design: il disco guasto è stato trovato, con i passi per risolvere](images/cause-found.png)

## Come funziona l'AI

1. **Il codice raccoglie i fatti:** messaggi, sistemi del cliente e altri ticket aperti sullo stesso sistema.
2. **I dati privati vengono nascosti,** come numeri di telefono e indirizzi email.
3. **L'LLM spiega la causa probabile** usando solo quei fatti e indica quali ha usato.
4. **Il codice controlla la risposta.** Se cita un fatto che non ha ricevuto, la risposta viene scartata.
5. **Decide una persona.** L'AI non invia mai messaggi da sola.

L'AI può dire "confermato" solo dopo che un controllo ha trovato la causa. Se i fatti non bastano, la risposta giusta è "non lo so", con una domanda da fare al cliente.

## Architettura

```
Interfaccia web (React)
        |
API (FastAPI)  ->  regole e raccolta dei fatti  ->  PostgreSQL
        |
Servizio LLM (chiamato solo dal backend)
```

Le priorità della panoramica sono calcolate da codice normale, non dall'AI: l'ordine è sempre prevedibile e facile da testare. L'app resta utilizzabile anche se il servizio AI non risponde.

## Tecnologie

| Parte | Tecnologie |
|---|---|
| Backend | Python, FastAPI, SQLAlchemy, Pydantic |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Database | PostgreSQL |
| AI | API di un LLM, con risposte in formato strutturato |
| Strumenti | Docker Compose, pytest |

## Avvio

Il codice non è ancora disponibile. Con la prima versione, un solo comando di Docker Compose avvierà database, backend e interfaccia. Le istruzioni saranno aggiunte qui.

## Test e valutazione

- **Test automatici** sulle regole, con un'AI simulata, per non dipendere dal servizio esterno
- **Valutazione dell'AI** su almeno 30 casi inventati, compresi casi simili ma senza una causa comune, casi con poche informazioni e messaggi che cercano di ingannare l'AI

I risultati saranno pubblicati qui, con la data e il modello usato.

## Privacy e sicurezza

- I messaggi dei clienti sono trattati come testo non affidabile: le istruzioni al loro interno non vengono eseguite.
- La chiave del servizio AI resta nel backend e non viene mai pubblicata.
- Ogni messaggio richiede l'approvazione di una persona.

## Roadmap

- [x] Design e piano tecnico
- [ ] Configurazione del progetto con Docker
- [ ] Elenco dei clienti e chat
- [ ] Bozze di risposta con l'AI
- [ ] Sistemi e incidenti
- [ ] "Trova una soluzione", che collega i reclami alla causa
- [ ] Panoramica delle priorità
- [ ] Valutazione con risultati pubblicati
- [ ] Demo online

Il piano di lavoro, in inglese, è in [PLAN.md](PLAN.md).

## Limiti

Clienti e sistemi sono inventati e i controlli sui sistemi sono simulati. La prima versione prevede una sola persona di supporto e non ha login.

## Autore

**Ali Reza Baqeri** · [GitHub](https://github.com/Ali-Reza-Baqeri-01) · [LinkedIn](https://www.linkedin.com/in/ali-reza-baqeri-977342368/)
