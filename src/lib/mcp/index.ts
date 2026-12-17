import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listTeamsTool from "./tools/list-teams";
import listPlayersTool from "./tools/list-players";
import listScheduleTool from "./tools/list-schedule";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "coachcompass",
  title: "CoachCompass",
  version: "0.1.0",
  instructions:
    "Read-only tools for CoachCompass, a youth sports team coaching app. Call `list_teams` first, then use a team id with `list_players` or `list_schedule`. Results only include teams the signed-in user belongs to.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listTeamsTool, listPlayersTool, listScheduleTool],
});
