import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_schedule",
  title: "List schedule",
  description: "List upcoming games and practices for one team, soonest first.",
  inputSchema: {
    team_id: z.string().uuid().describe("Team id from list_teams."),
    limit: z.number().int().min(1).max(50).default(10).describe("How many events to return."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ team_id, limit }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabaseForUser(ctx)
      .from("season_calendar")
      .select("id, event_type, event_date, event_time, home_team, away_team, location, status, is_cancelled")
      .eq("team_id", team_id)
      .gte("event_date", today)
      .order("event_date")
      .limit(limit);
    if (error) throw new ToolError(error.message);
    const events = (data ?? []).map((e) => ({
      id: e.id, type: e.event_type, date: e.event_date, time: e.event_time,
      home_team: e.home_team, away_team: e.away_team, location: e.location,
      status: e.status, cancelled: e.is_cancelled,
    }));
    return { content: [{ type: "text", text: JSON.stringify(events) }], structuredContent: { events } };
  },
});
