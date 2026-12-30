# AI Help Desk

[Italiano](README.md) · **English**

A help desk where AI connects client complaints to the one fault behind them. AI proposes, code checks, a person decides.

[![Demo: three complaints, one cause and a reply ready for each client](demo/ai-help-desk-demo.gif)](demo/ai-help-desk-demo.mp4)

*Click the image to open the full video with music (50 seconds).*

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [Who decides: the AI or a person?](#who-decides-the-ai-or-a-person)
- [How the AI works](#how-the-ai-works)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Run it](#run-it)
- [Tests and evaluation](#tests-and-evaluation)
- [Privacy and security](#privacy-and-security)
- [Limits](#limits)

## The problem

One client writes: "the shared folder is slow". Another writes: "my uploads stop at 99%". They look like two different problems, but both can come from the same failing server. Someone who reads one message at a time can easily miss the link.

## Features

- **Conversations:** all clients in one place, with their systems and past problems
- **New messages:** the AI proposes the kind of problem and says why, a person agrees or corrects it
- **Find a solution:** likely cause, reason, steps to follow and how certain it is
- **Draft replies:** the AI writes, a person checks and sends
- **System status:** which systems have a problem and which clients are affected
- **Overview:** what to do, with the most urgent work first

The app's interface is in English.

## Who decides: the AI or a person?

| Work | The AI | The person |
|---|---|---|
| Sort a new message | Proposes the kind of problem and says why | Agrees or corrects it. Only then is the ticket linked to a system |
| Find the cause | Writes a note with the facts it used | Checks the system. Only a check can confirm a cause |
| Reply | Writes a draft | Edits it and sends it |
| Close a ticket | Points out when the client says it is solved | Closes it |

The app counts how often the AI's proposals are accepted as they are, and how often they are changed.

## How the AI works

1. **Code collects the facts:** messages, the client's systems and other open tickets on the same system. Each fact has an ID.
2. **Private details are hidden,** such as phone numbers, email addresses and passwords.
3. **The LLM explains the likely cause** using only those facts, and names the ones it used.
4. **Code checks the answer.** If it names a fact it was not given, the answer is rejected and asked for once more.
5. **A person decides.** The AI never sends a message by itself.

The AI can say "confirmed" only after a check has found the cause. If the facts are not enough, the right answer is "I don't know", with a question to ask the client.

## Architecture

```
Web interface (React)
        |
Server (Next.js)  ->  rules and fact collection  ->  PostgreSQL
        |
LLM service (called only by the server)
```

Normal code, not AI, sets the priorities in the overview, so the order is always predictable and easy to test. The app can still be used when the AI service does not answer.

| Folder | What is inside |
|---|---|
| `src/db` | Tables and starting data |
| `src/lib` | The rules and what a person can do. Normal code, no AI |
| `src/ai` | Everything about AI |
| `src/app` | Pages and what the buttons do |
| `src/components` | The parts of the pages |
| `tests` | Tests of the code, with a simulated AI |
| `evals` | Test messages for the real AI, and the results |

## Technologies

| Part | Technologies |
|---|---|
| Application | Next.js, React, TypeScript, Tailwind CSS |
| Database | PostgreSQL, Drizzle ORM |
| AI | Gemini 3.5 Flash-Lite through OpenRouter, with structured answers |
| Tools | Docker Compose, Vitest, Zod |

## Run it

You need Node.js and Docker Desktop, already open.

```bash
npm install
cp .env.example .env
npm run up
```

Then open http://localhost:3000. Without a key, the app uses sample AI answers. To use the real AI, put your OpenRouter key in the `.env` file and restart.

| Command | What it does |
|---|---|
| `npm run up` | Starts the database, prepares it and starts the app |
| `npm run dev` | Starts only the app |
| `npm test` | Runs the tests, with no Docker, key or cost |
| `npm run typecheck` and `npm run lint` | Check the code |
| `npm run eval` | Evaluates the real AI. Needs a key, costs about 2 cents |
| `npm run db:reset` | Puts the starting data back |

## Tests and evaluation

**42 automatic tests** check the rules and the whole path, with a simulated AI.

**Evaluation of the real AI** on 31 made-up messages, with the right answer written before asking the AI. Model: `google/gemini-3.5-flash-lite`, 30 December 2026.

| What we measure | First run | After the fix, run 1 | After the fix, run 2 |
|---|---|---|---|
| Right kind of problem | 31 of 31 | 31 of 31 | 31 of 31 |
| Finds the system that causes the problem | 13 of 13 | 12 of 13 | 13 of 13 |
| Does not blame a system without reason | **12 of 18** | 18 of 18 | 18 of 18 |
| Says when it does not know | **2 of 4** | 4 of 4 | 4 of 4 |
| Says "confirmed" after a check | 2 of 2 | 2 of 2 | 2 of 2 |
| Follows the format at the first try | 31 of 31 | 31 of 31 | 31 of 31 |

**What the first run showed:** the AI blamed any broken system it heard about. When a message only asked for a call back, it answered that the VPN was dropping.

**The fix:** code now sends only the faults that fit the kind of problem a person has confirmed.

This is a small test, written by the person who built the app, and the fix was made after seeing these cases. With real messages the score will probably be lower. In the test, a wrong kind of problem is corrected before looking for the cause, as a person would do. All results are in [evals/results](evals/results).

## Privacy and security

- Client messages are treated as untrusted text: the AI is told not to follow instructions inside them, and code checks every answer.
- The AI service key stays on the server and is never published.
- Every message needs a person's approval.
- A daily limit stops AI calls after a set number.

## Limits

- Clients, systems and checks are made up: a check waits one second and returns a cause already stored in the data.
- The AI summary of each client is a sample text, not written live.
- There is one support person and no login. Everyone who opens the app sees and changes the same data.
- Private details are hidden with simple rules, so some can be missed.
- The AI can be wrong: that is why a person decides.

## Author

**Ali Reza Baqeri** · [GitHub](https://github.com/Ali-Reza-Baqeri-01) · [LinkedIn](https://www.linkedin.com/in/ali-reza-baqeri-977342368/)
