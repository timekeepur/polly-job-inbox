# Polly Job Inbox

Forward a hiring newsletter to an email address. A few minutes later you get a reply with the roles that fit your resume, ranked, and a draft email for each one.

Built with [eve](https://eve.dev) for the eve Builder Challenge.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Ftimekeepur%2Fpolly-job-inbox&project-name=polly-job-inbox&repository-name=polly-job-inbox&env=AGENT_FROM_ADDRESS,INBOX_ALLOWLIST,RESUME_URL,RESEND_API_KEY,RESEND_WEBHOOK_SECRET&envDescription=The%20address%20Polly%20uses%2C%20who%20may%20write%20to%20it%2C%20a%20link%20to%20your%20resume%20and%20your%20Resend%20keys.&envLink=https%3A%2F%2Fgithub.com%2Ftimekeepur%2Fpolly-job-inbox%23settings)

![A forwarded newsletter on the left, and Polly's reply with ranked roles and a draft on the right](docs/preview.png)

## What it does

1. You forward a newsletter, such as the a16z Build newsletter, to your agent's address.
2. Polly opens each company's own page and reads the role.
3. Polly scores each role against your resume and keeps the ones that fit.
4. Polly replies on the same thread with a short draft for each pick, plus the apply link and any contact the posting names.

Every draft opens in your own mail app with one tap. You attach your resume and send it yourself. Polly never emails a company.

## Try it in one minute

You need Node 24 or later. It runs on sample data, so you need no accounts and no keys.

```bash
npm install
```

```bash
npm run demo
```

`npm run demo` prints the reply for a sample newsletter and a sample resume. Three more commands check the work:

| Command | What it proves |
| --- | --- |
| `npm test` | Link safety, link extraction, scoring and the draft filters, as unit tests. |
| `npm run eval` | The agent runs its four tools in order and replies with the email they built. A scripted model drives it, so no key is needed. |
| `npm run e2e` | The whole email round trip. A signed webhook goes in, a stranger is ignored, and one reply email comes out. A stand-in for the Resend API runs on your machine. |

`npm run eval:live` runs the same evals with the real model, once you have an AI Gateway key.

## How it works

The agent is a folder of files. eve compiles and runs it.

```text
agent/
  agent.ts                  the model
  instructions.md           the four steps, and what Polly must never do
  channels/resend.ts        the inbox: who may write, and how the reply is sent
  tools/
    scan_forwarded_email    finds role links, opens each company page
    load_candidate_profile  reads your resume, and your Skills Wallet if you set one
    rank_roles              scores every role against your profile
    compose_outreach_drafts builds the drafts and the reply email
  skills/outreach-draft.md  how to write the one sentence that is yours alone
  lib/                      the plain code behind the tools
evals/                      end-to-end checks that run with `eve eval`
tests/                      unit tests
```

Four choices keep it reliable.

**Code does the counting.** The fit score comes from a function you can read in `agent/lib/score-role-fit.ts`. It compares the posting with your target role, your past titles, your skills and your projects. The same email gives the same ranking every time.

**The model writes one sentence per role.** That sentence ties one need on the posting to one fact from your resume. Everything else in a draft is assembled by code. A sentence that uses a stock phrase, or that is too long, is dropped and the draft still reads well.

**The tools share session state.** Each tool saves what it found with eve's `defineState`. The pages and the parsed resume stay out of the model's context, which keeps a run fast and cheap.

**The reply is the email the tools built.** The channel listens for the end of the turn and sends the email that `compose_outreach_drafts` returned. Every link and every draft arrives exactly as code wrote it.

## Set it up

### 1. Put your resume at a link

Polly reads your resume from a public HTTPS link. A PDF works, and so does a text or Markdown file.

[Vercel Blob](https://vercel.com/docs/vercel-blob) is a simple home for it. Create a public Blob store in your Vercel project and upload the file. Then copy the file's URL. To change your resume later, upload the new file and update `RESUME_URL`.

Anyone who has the link can read the file, so share the link with care.

### 2. Deploy

Use the button above, or run this from the project folder:

```bash
npx eve deploy
```

On Vercel the model calls go through the AI Gateway, and the project signs in to it by itself. You add no model key.

### 3. Connect the inbox

Polly's email runs on [Resend](https://resend.com).

1. Verify a domain in Resend for sending, and turn on [receiving](https://resend.com/docs/dashboard/receiving/introduction) for an address such as `polly@yourdomain.com`.
2. Add a webhook for the `email.received` event. Point it at `https://your-project.vercel.app/eve/v1/resend`.
3. Copy the webhook's signing secret and an API key into the settings below.

### 4. Forward a newsletter

Send or forward the email from an address on your allowlist. The reply arrives on the same thread.

## Settings

Set these as environment variables in your Vercel project. `.env.example` lists them for local work.

| Name | Needed | What it is |
| --- | --- | --- |
| `AGENT_FROM_ADDRESS` | Yes | The address Polly receives at and replies from, such as `Polly <polly@yourdomain.com>`. |
| `INBOX_ALLOWLIST` | Yes | The addresses that may use the inbox, separated by commas. Mail from anyone else is dropped with no reply. When it is empty, nobody gets a reply. |
| `RESUME_URL` | Yes | A public HTTPS link to your resume. |
| `RESEND_API_KEY` | Yes | Your Resend API key. |
| `RESEND_WEBHOOK_SECRET` | Yes | The signing secret of your Resend webhook. |
| `REDIS_URL` | Recommended | Where the inbox remembers which emails it has answered. Without it that memory lasts only as long as one server instance. |
| `PROMPTHAUS_USERNAME` | Optional | Your PromptHaus username. See the next section. |
| `SENDER_NAME` | Optional | The name that signs each draft. The default is the name on your resume. |
| `PORTFOLIO_URL` | Optional | The portfolio link in each draft. The default is the one on your resume. |
| `PITCH_LINE` | Optional | One sentence in your own voice that goes in every draft. |
| `RESUME_MODEL` | Optional | The model that reads your resume. It runs once for each new resume file. |

A change to a setting takes effect on the next deploy.

## Add your PromptHaus Skills Wallet

A resume lists what you say you can do. A [PromptHaus](https://prompthausapp.com) Skills Wallet lists what you have shown you can do: the pathways you finished and the goal you are working toward.

Set `PROMPTHAUS_USERNAME` to your username and Polly adds that verified evidence to the benchmark. Your resume still leads. Only a profile you have made public is read.

## Add a newsletter

Polly reads any email that links to role pages. A known newsletter also gets named in each draft: "I saw the Product Designer role at Acme in the a16z Build newsletter."

To add one, open `agent/lib/newsletters.ts` and add an entry:

```ts
{
  id: "your-newsletter",
  label: "the Your Newsletter email",
  match: [/your newsletter/i],
},
```

`match` is tested against the subject and the top of the email.

## Safety

- **Only you can use your inbox.** A sender who is not on `INBOX_ALLOWLIST` gets no reply, and every webhook must carry a valid Resend signature.
- **A forwarded email is data.** The instructions tell the model to treat the email as text to read. Links are found by code, and so are contacts.
- **Polly opens public pages only.** Every link must be HTTPS. Private and local network addresses are refused, and each redirect is checked again.
- **Nothing is sent for you.** The reply goes to you. A draft leaves your account only when you send it.
- **Drafts use facts you can check.** A draft may only state what is on the posting or on your resume.

## License

MIT
