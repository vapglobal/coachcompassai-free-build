import { useEffect, useState } from "react";
import { emptyVideoFeed, fetchPublicVideoFeed, type PublicVideoFeed } from "@/lib/publicVideo";

/** A failed or empty publication feed keeps the shipped local demonstrations usable. */
export function usePublicVideoFeed(): PublicVideoFeed {
  const [feed, setFeed] = useState<PublicVideoFeed>(emptyVideoFeed);
  useEffect(() => {
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 8000);
    void fetchPublicVideoFeed(abort.signal).then((value) => {
      if (!abort.signal.aborted) setFeed(value);
    }).catch(() => { /* retain existing demonstrations */ }).finally(() => clearTimeout(timeout));
    return () => { abort.abort(); clearTimeout(timeout); };
  }, []);
  return feed;
}
