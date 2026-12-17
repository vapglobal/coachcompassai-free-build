/** The running version and commit, so anyone can say exactly which build they are looking at. */
export function BuildStamp({ className }: { className?: string }) {
  return (
    <p data-testid="build-stamp" className={className ?? "mt-3 text-center text-xs text-muted-foreground"}>
      CoachCompass, since January 2026. Powered by EngineWare. Version {__APP_VERSION__} ({__BUILD_SHA__})
    </p>
  );
}

export default BuildStamp;
