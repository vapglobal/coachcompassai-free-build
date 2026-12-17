/** What leaves the app and where it goes. Used by the permission screen and the Settings switch, so they cannot differ. */
export function AiDisclosure() {
  return (
    <div className="space-y-2 text-sm text-muted-foreground">
      <p>
        AI features in CoachCompass send information to <strong className="text-foreground">Google</strong>, a third-party
        AI service that runs the <strong className="text-foreground">Gemini</strong> AI models. It travels through our cloud
        host&apos;s AI gateway, which passes it to Google.
      </p>
      <p>Only when you use an AI feature, these can be sent:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>What you type, such as a play idea or a search</li>
        <li>Player names, jersey numbers, ages, grades, skill ratings and stats</li>
        <li>Photos you choose or upload, including faces of players</li>
      </ul>
      <p>They are sent to do the task you asked for. We do not sell them.</p>
    </div>
  );
}
