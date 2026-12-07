# Polly Job Inbox

Forward a hiring newsletter to an email address. Get back the roles that fit your resume, ranked, with a draft email for each.

An [eve](https://eve.dev) agent, built for the eve Builder Challenge.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Ftimekeepur%2Fpolly-job-inbox&project-name=polly-job-inbox&repository-name=polly-job-inbox&env=AGENT_FROM_ADDRESS,INBOX_ALLOWLIST,RESUME_URL,RESEND_API_KEY,RESEND_WEBHOOK_SECRET&envDescription=The%20address%20Polly%20uses%2C%20who%20may%20write%20to%20it%2C%20a%20link%20to%20your%20resume%20and%20your%20Resend%20keys.&envLink=https%3A%2F%2Fgithub.com%2Ftimekeepur%2Fpolly-job-inbox%23environment-variables)

![A forwarded newsletter on the left, and Polly's reply with ranked roles and a draft on the right](docs/preview.png)

## Why this exists

Hey, I'm Uzair. Some people know me as [Timekeepur](https://timekeepur.com), and I am the founder of [PromptHaus](https://prompthausapp.com).

You find a company you want to work for. Its careers page can list more than 100 open roles, and it may let you apply to only five. No one there looks across every role and tells you which one fits you best. You do that work alone, and most applications go unanswered.

What works is a warm introduction. Teams hire the name they think of first, so the goal is to be that name when a team starts to think about who it needs. A short, honest note to a real person about a role that truly fits is how that starts.

So I signed up for the hiring newsletters in my field and gave the sorting to an agent. I forward each one to Polly and move on with my day. A few minutes later I know which roles are worth a note, and the first draft is already written.

Polly is a small scratch at the surface of a much deeper problem, and that deeper problem is what I work on at PromptHaus. I built Polly for myself. I pulled it out as its own project so anyone can run their own.

## How it works

1. You forward a newsletter, such as the a16z Build newsletter, to your agent's address.
2. Polly opens each company's own page and reads the role.
3. Polly scores each role against your resume and keeps the ones that fit.
4. Polly replies on the same thread with a draft for each pick, the apply link and any contact the posting names.

Each draft opens in your own mail app. You attach your resume and send it yourself. Polly never emails a company.

A draft is a start. When Polly finds no honest link between a posting and your resume, the draft keeps a marked blank for your own sentence. You can also reply on the thread with a question, such as who leads the team, and Polly searches the web for the answer.

## Deploy

1. **Host your resume.** Upload a PDF to a public [Vercel Blob](https://vercel.com/docs/vercel-blob) store and copy its URL. A text or Markdown file also works.
2. **Deploy.** Use the button above, or run `npx eve deploy` from the project folder.
3. **Connect the inbox.** In [Resend](https://resend.com), verify a domain and turn on [receiving](https://resend.com/docs/dashboard/receiving/introduction). Add a webhook for the `email.received` event that points at `https://your-project.vercel.app/eve/v1/resend`.
4. **Set the environment variables** below, then redeploy.
5. **Forward a newsletter** from an address on your allowlist.

Model calls go through the Vercel AI Gateway. A project on Vercel signs in to it by itself, so you add no model key.

## Environment variables

Required:

| Name | Value |
| --- | --- |
| `AGENT_FROM_ADDRESS` | The address Polly receives at and replies from. Example: `Polly <polly@yourdomain.com>` |
| `INBOX_ALLOWLIST` | The addresses that may use the inbox, separated by commas. Everyone else is ignored. |
| `RESUME_URL` | A public HTTPS link to your resume. |
| `RESEND_API_KEY` | Your Resend API key. |
| `RESEND_WEBHOOK_SECRET` | The signing secret of your Resend webhook. |

Recommended:

| Name | Value |
| --- | --- |
| `REDIS_URL` | Where the inbox remembers which emails it has answered. Without it, that memory lasts only as long as one server instance. |

Optional:

| Name | Value |
| --- | --- |
| `PROMPTHAUS_USERNAME` | Your PromptHaus username. Adds your verified Skills Wallet to the benchmark. |
| `SENDER_NAME` | The name that signs each draft. Default: the name on your resume. |
| `PORTFOLIO_URL` | The portfolio link in each draft. Default: the one on your resume. |
| `PITCH_LINE` | One sentence in your own voice that goes in every draft. |
| `RESUME_MODEL` | The model that reads your resume. It runs once for each new resume file. |

`.env.example` lists the same names for local work. To change your resume, upload the new file and update `RESUME_URL`. Anyone who has that link can read the file, so share it with care.

## Run it locally

You need Node 24 or later. These commands run on sample data, so you need no accounts and no keys.

```bash
npm install
```

```bash
npm run demo
```

| Command | What it shows |
| --- | --- |
| `npm run demo` | The reply for a sample newsletter and a sample resume. |
| `npm test` | Unit tests for link safety, link extraction, scoring and the draft filters. |
| `npm run eval` | The agent runs its four tools in order and replies with the email they built. A scripted model drives it. |
| `npm run e2e` | The whole email round trip. A signed webhook goes in, a stranger is ignored, and one reply comes out. |

## Project

```text
agent/
  agent.ts                  the model, and which tools are on
  instructions.md           the four steps, and what Polly must never do
  channels/resend.ts        the inbox: who may write, and how the reply is sent
  tools/
    scan_forwarded_email    finds role links and opens each company page
    load_candidate_profile  reads your resume, and your Skills Wallet if you set one
    rank_roles              scores every role against your profile
    compose_outreach_drafts builds the drafts and the reply email
    web_search              looks things up when you reply with a question
  skills/outreach-draft.md  how to write the one sentence that is yours alone
  lib/                      the plain code behind the tools
evals/                      end-to-end checks for `eve eval`
tests/                      unit tests
```

Four choices keep it reliable.

- **Code does the scoring.** The fit score comes from a function you can read in `agent/lib/score-role-fit.ts`. The same email gives the same ranking every time.
- **The model writes one sentence per role.** It ties one need on the posting to one fact from your resume. Code assembles the remainder of each draft. A sentence that uses a stock phrase, or that runs long, is dropped and a blank takes its place.
- **The tools share session state.** Each tool saves its work with eve's `defineState`. The pages and the parsed resume stay out of the model's context, which keeps a run fast and cheap.
- **The reply is the email the tools built.** The channel waits for the end of the turn and sends what `compose_outreach_drafts` returned. Every link and every draft arrives exactly as code wrote it.

## Add a newsletter

Polly reads any email that links to role pages. A known newsletter is also named in each draft: "I saw the Product Designer role at Acme in the a16z Build newsletter."

Add an entry in `agent/lib/newsletters.ts`:

```ts
{
  id: "your-newsletter",
  label: "the Your Newsletter email",
  match: [/your newsletter/i],
},
```

`match` is tested against the subject and the top of the email.

## Add your PromptHaus Skills Wallet

A resume lists what you say you can do. A [PromptHaus](https://prompthausapp.com) Skills Wallet lists what you have shown you can do: the pathways you finished and the goal you are working toward.

Set `PROMPTHAUS_USERNAME` and Polly adds that verified evidence to the benchmark. Your resume still leads. Only a profile you have made public is read.

## Make it yours

- **Change the voice.** Every sentence a person reads is in `agent/lib/copy.ts`.
- **Change the scoring.** The weights are in `agent/lib/score-role-fit.ts`.
- **Add research.** A new file in `agent/tools/` is a new tool. A search of posts on X for the hiring manager would be one. Tell Polly when to use it in `agent/instructions.md`.

## Safety

- **Only you can use your inbox.** A sender who is not on `INBOX_ALLOWLIST` gets no reply, and every webhook must carry a valid Resend signature.
- **A forwarded email is data.** The model is told to read it as text. Links are found by code, and so are contacts.
- **The agent has few tools.** eve's default tools, such as the shell and open web fetching, are turned off in `agent/agent.ts`. Polly has the four tools above and web search.
- **Polly opens public pages only.** Every link must be HTTPS. Private and local network addresses are refused, and each redirect is checked again.
- **Nothing is sent for you.** The reply goes to you. A draft leaves your account only when you send it.

## License

MIT
