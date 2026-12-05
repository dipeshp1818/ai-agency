# AI Agency – Agent Command Center

A React dashboard for running a digital marketing agency with a team of AI agents.
Your team signs in, manages clients (projects, services, locations), gives tasks to agents,
and approves or rejects every suggestion before anything goes live.

- **Frontend:** React + TypeScript + Vite + Tailwind
- **Sign in / sign out:** Supabase Auth (email + password, password reset)
- **Database:** Supabase Postgres with row level security (only your team's emails can see data)
- **Agents:** Supabase Edge Function `run-agent` (keeps your AI key secret)
- **Hosting (free):** Cloudflare Pages, deployed automatically from this private repo

> **Demo mode:** without Supabase keys the app still runs. Any email/password signs you in,
> and data is stored in your browser only. Great for trying it out.

---

## 1. Run it on your computer

Needs [Node.js 20+](https://nodejs.org).

```bash
npm install
npm run dev
```

Open http://localhost:5173. It starts in demo mode.

## 2. Connect Supabase (real sign-in + shared database)

1. Create a free project at [supabase.com](https://supabase.com).
2. **Create the tables:** Dashboard → **SQL Editor** → New query → paste everything from
   `supabase/migrations/20261205000000_init.sql` → **Run**. Then do the same with
   `supabase/migrations/20261205010000_projects_v2.sql` (project psychology, target locations,
   assigned agents and custom agents).
3. **Add your team's emails** (only these people can see agency data):
   ```sql
   insert into public.team_members (email, full_name, role) values
     ('you@youragency.com', 'Your Name', 'admin'),
     ('colleague@youragency.com', 'Colleague Name', 'member');
   ```
4. **Copy your keys:** Project Settings → **API** → copy *Project URL* and *anon public* key.
5. Create a file named `.env.local` in the project folder (copy `.env.example`):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_ALLOW_SIGNUP=true
   ```
6. Restart `npm run dev`, open the app and **Create an account** with an email from step 3.
7. **Lock it down:** after your team has accounts, go to Authentication → Sign In / Providers
   and turn off **Allow new users to sign up**, and set `VITE_ALLOW_SIGNUP=false`.
8. Authentication → **URL Configuration**: set *Site URL* to your live site address (step 3 below)
   and add `https://YOUR-SITE/**` under *Redirect URLs*, so confirmation and password-reset
   emails link to the right place. Forgot password sends a link to `/reset-password`, where the
   user sets a new password.
9. **Emails to people outside your Supabase team:** Supabase's built-in email sender only
   delivers to members of your Supabase organization and is heavily rate-limited. Before inviting
   other staff, set up custom SMTP (Authentication → Emails → SMTP Settings), e.g. Gmail/Google
   Workspace, Resend, Brevo or SendGrid.

> `.env.local` is in `.gitignore`, so your keys are never pushed to GitHub.
> The anon key is safe in the browser; row level security protects the data.
> **Never** put the `service_role` key or any AI API key in the React app.

## 3. Deploy

**Vercel:** import the repo in Vercel (framework: Vite). If you connect Supabase through the
Vercel integration, the app automatically uses the `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` variables it creates. `vercel.json` makes page refreshes work.
Note: Vercel's free Hobby plan is for non-commercial use.

### Free alternative: Cloudflare Pages

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → Create → **Pages** → Connect to Git.
2. Pick this private repository (`ai-agency`).
3. Build settings:
   - Framework preset: **Vite** (or none)
   - Build command: `npm run build`
   - Output directory: `dist`
4. **Environment variables:** add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ALLOW_SIGNUP`.
5. Deploy. Every push to `main` now redeploys automatically.

`public/_redirects` makes page refreshes work on all routes.

**Optional extra lock:** Cloudflare Zero Trust → Access → add an application for your Pages
domain and allow only your team's emails. People then need to pass Cloudflare's login
*before* they even see the sign-in page (free for up to 50 users).

## 4. Turn on real AI agents

Install the [Supabase CLI](https://supabase.com/docs/guides/cli), then from this folder:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy run-agent
supabase secrets set ANTHROPIC_API_KEY=your-key
# optional: supabase secrets set AI_MODEL=claude-sonnet-5-5
```

Now **Agents → Give an agent a task** calls the real model, and the result appears in **Approvals**.

> Use a **paid** AI API plan for real client data. Free AI tiers may use your data for training.

## 5. What a project holds

Each client can have several projects. Every project stores:

- **Basics:** name, status, start date, monthly budget, goal, main KPI, target audience
- **Services:** Google Ads, AI SEO, Content, Meta Ads, Website
- **Target locations:** any of the client's locations (add new ones right inside the project form)
- **Assigned agents:** pick agents by department, or click *Suggest for selected services*
- **Audience psychology:** pain points, desires, fears, objections, trust signals and buying triggers,
  each with its source (reviews, calls, search queries… or "Assumption")

When you run an agent on a project (*Run agent* on the project card), the agent receives the
project's services, target locations, KPI and psychology points as context.

You can also **add your own agents** on the Agents page (role, nickname, department, who they
report to, autonomy). They are saved in the `custom_agents` table.

## 6. Project structure

```
src/
  config/
    agents.ts        ← agent registry (ids, Avengers nicknames, roles, hierarchy, autonomy)
    connectors.ts    ← data sources (GA4, GSC, Google Ads, Meta, GBP, CRM, website)
    skills.ts        ← index of the skills library
  modules/           ← one folder per page; registry.ts builds the sidebar + routes
    dashboard/ clients/ agents/ approvals/ skills/ connectors/ settings/
  lib/
    auth.tsx         ← sign in, sign up, sign out, password reset
    data.ts          ← all database reads/writes (Supabase or demo storage)
    supabase.ts      ← Supabase client + demo-mode switch
  pages/AuthPage.tsx ← sign-in / sign-up screen
skills/              ← SKILL.md files (your SOPs, Agent Skills open format)
supabase/
  migrations/        ← database schema + security rules
  functions/run-agent← secure server-side agent runner
.github/workflows/   ← CI build + optional daily scheduled agent run
```

## 7. Adding more functionality

| You want to add… | Do this |
|---|---|
| **A new page/feature** | Create `src/modules/<name>/<Name>Page.tsx`, add one entry to `src/modules/registry.ts`. It appears in the sidebar. |
| **A new agent** | Add an entry to `src/config/agents.ts` (unique `id`, `displayName`, `reportsTo`, skills, connectors). |
| **A new skill (SOP)** | Add `skills/<skill-name>/SKILL.md`, list it in `src/config/skills.ts`, attach it to agents. |
| **A new data source** | Add it to `src/config/connectors.ts`; add its server code under `supabase/functions/`. Keep credentials in `supabase secrets`, never in React. |
| **A new table** | Add a new SQL file in `supabase/migrations/` (copy the RLS policy pattern) and run it in the SQL Editor. |
| **Daily scheduled runs** | Set repo secrets `SUPABASE_FUNCTIONS_URL` (`https://xxxx.supabase.co/functions/v1`) and `CRON_SECRET`, run `supabase secrets set CRON_SECRET=same-value`, then set repo variable `ENABLE_DAILY_RUN=true`. |

## 8. Agent names

Agents have a fixed technical `id`, a neutral `roleTitle`, and an internal nickname `displayName`.
Use **Settings → Show agent nicknames** to switch to neutral role names before screen-sharing
with clients. The nicknames are for internal use only; don't use them in client reports,
the client portal or marketing.

## 9. Roadmap

- [ ] GA4 + Search Console connectors (read-only) feeding the Analytics agent
- [ ] Google Ads search terms → Friday's negative keyword suggestions with real data
- [ ] Monthly client reports (Bruce Banner)
- [ ] Learning loop: save human edits, propose skill updates weekly
- [ ] Audience profiles per location (Black Widow)
- [ ] Client portal with neutral agent names
