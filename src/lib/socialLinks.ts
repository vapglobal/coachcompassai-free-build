/**
 * The one list of CoachCompass social accounts, used by the phone menu and the website footer.
 *
 * An entry with an empty url does not render anywhere, so the app never links to a page that does not exist.
 * Fill in a url only after the profile page loads for a signed-out visitor.
 *
 * 2026-11-11: YouTube is live (the channel page loaded today). Instagram, Facebook and X are planned
 * under the handle "coachcompassai" but no live profile exists yet, so they stay empty.
 */
export type SocialId = "youtube" | "instagram" | "facebook" | "x";

export interface SocialLink {
  id: SocialId;
  label: string;
  /** Full https address of the profile, or '' when the account is not live yet. */
  url: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  { id: "youtube", label: "YouTube", url: "https://www.youtube.com/@coachcompassai" },
  { id: "instagram", label: "Instagram", url: "" },
  { id: "facebook", label: "Facebook", url: "" },
  { id: "x", label: "X", url: "" },
];

const HOSTS: Record<SocialId, RegExp> = {
  youtube: /^https:\/\/(www\.)?youtube\.com\/.+/,
  instagram: /^https:\/\/(www\.)?instagram\.com\/.+/,
  facebook: /^https:\/\/(www\.)?facebook\.com\/.+/,
  x: /^https:\/\/(www\.)?x\.com\/.+/,
};

/** Entries that are filled in and point at the right site. */
export function activeSocialLinks(links: SocialLink[] = SOCIAL_LINKS): SocialLink[] {
  return links.filter((l) => HOSTS[l.id].test(l.url.trim()));
}
