import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_players",
  title: "List players",
  description: "List the roster for one team: names, jersey numbers, grade and availability.",
  inputSchema: { team_id: z.string().uuid().describe("Team id from list_teams.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ team_id }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const { data, error } = await supabaseForUser(ctx)
      .from("players")
      .select("id, name, last_name, jersey_number, grade, availability")
      .eq("team_id", team_id)
      .order("name");
    if (error) throw new ToolError(error.message);
    const players = (data ?? []).map((p) => ({
      id: p.id, first_name: p.name, last_name: p.last_name, jersey_number: p.jersey_number,
      grade: p.grade, available: p.availability,
    }));
    return { content: [{ type: "text", text: JSON.stringify(players) }], structuredContent: { players } };
  },
});
