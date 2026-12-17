import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_teams",
  title: "List teams",
  description: "List the teams the signed-in coach or parent belongs to.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const { data, error } = await supabaseForUser(ctx)
      .from("teams")
      .select("id, name, short_name, sport, grade_level, season, league_name")
      .eq("is_active", true)
      .order("name");
    if (error) throw new ToolError(error.message);
    const teams = (data ?? []).map((t) => ({
      id: t.id, name: t.name, short_name: t.short_name, sport: t.sport,
      grade_level: t.grade_level, season: t.season, league_name: t.league_name,
    }));
    return { content: [{ type: "text", text: JSON.stringify(teams) }], structuredContent: { teams } };
  },
});
