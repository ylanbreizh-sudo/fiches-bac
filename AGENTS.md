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
- Admins are designated rows in user_roles; the first signed-up account becomes admin by trigger, and additional admins keep the same content permissions. Fiche files live in private bucket 'fiches' served via signed URLs (public buckets blocked).
- Subject-level files use subject_sheets and the shared SheetList, preserving existing chapter file references and storage access rules.
- Chapters sort by position, creation time and ID; reorder_chapters saves a complete subject-scoped order atomically under admin validation and RLS.
- Course practice uses server-only AI calls and a unique sheet/version/mode record, so visitors reuse saved questions and concurrent requests cannot duplicate generation.
- Practice solutions and anonymous attempts have service-role-only access; server functions verify a publicly readable current sheet and expose solutions only through the submitted attempt's correction.
