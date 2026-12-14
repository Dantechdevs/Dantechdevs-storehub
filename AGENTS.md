<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- **Backend boundary.** The backend is a separate Laravel REST API. No Lovable Cloud, Supabase, server functions or second auth system for business data. Why: one source of truth.
- **API layer.** All HTTP goes through `apiRequest` in `src/lib/api/client.ts`; one service module per domain in `src/lib/api/services/`, re-exported from `src/lib/api`. Components never call `fetch`. Why: one place to change when the Laravel contract changes.
- **API address.** Read only from `VITE_API_BASE_URL` via `src/lib/api/config.ts`; document new env vars in `.env.example`. Why: no hardcoded hosts.
- **No fake success.** A success state is shown only after the API resolved; with no API configured, surface `ApiNotConfiguredError` to the user. Why: the prototype must not mislead.
- **Sample data.** Mock data lives in `src/data/` and every screen showing it carries `<SampleBadge />`. Why: sample must be distinguishable from live data.
- **Design tokens.** Colours, gradients, shadows and fonts are tokens in `src/styles.css`; no raw colour utilities in components. Why: one brand source.
- **Public pages** wrap content in `SiteLayout` (`src/components/site`); each route sets `head()` with `pageMeta` from `src/lib/seo.ts`. Why: dashboards and storefront need different chrome than the marketing site.
- **Phases.** Work follows `docs/PROJECT_BRIEF.md` section 6, one phase per request.
