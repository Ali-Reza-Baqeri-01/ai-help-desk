# AI Help Desk: plan

A help desk where AI connects client complaints to the one fault behind them.

> **Status: in development.** The design and the technical plan are finished, and the code is next. The images below show the design, not a running app.

## The problem

One client writes "the shared folder is slow". Another writes "my uploads stop at 99%". They look like two problems, but both can come from the same failing server. A support person who reads one message at a time can easily miss the link.

![Design: the AI note says that two clients use the same storage server](images/suggestion.png)

## What it will do

- Show every client conversation in one place
- Suggest the likely cause, the reason, and how certain it is
- Draft replies that a person checks before sending
- Show which systems have a problem and which clients are affected
- Put the most urgent work first

![Design: the failing disk is found, with the steps to fix it](images/cause-found.png)

## How the AI part works

1. **Code collects the facts:** the messages, the client's systems, and other open tickets on the same system.
2. **Private details are hidden,** such as phone numbers and email addresses.
3. **The LLM explains the likely cause** using only those facts, and names the ones it used.
4. **Code checks the answer.** If it names a fact that was not sent, it is rejected.
5. **A person decides.** The AI never sends a message by itself.

The AI can say "confirmed" only after a system check has found the cause. If the facts are not enough, the right answer is "unknown".

## Planned stack

Python, FastAPI, PostgreSQL, React, TypeScript, Docker and an LLM API

## Roadmap

- [x] Design and technical plan
- [ ] Project setup with Docker
- [ ] Client list and chat
- [ ] AI reply drafts
- [ ] Systems and incidents
- [ ] "Find a solution", which links complaints to a cause
- [ ] Overview of what to do first
- [ ] Evaluation on at least 30 test cases, with the score published here
- [ ] Online demo

## Limits

All clients and systems are made up, and the system checks will be simulated. The first version has one support person and no login.

## Author

Ali Reza Baqeri · [GitHub](https://github.com/Ali-Reza-Baqeri-01) · [LinkedIn](https://www.linkedin.com/in/ali-reza-baqeri-977342368/)
