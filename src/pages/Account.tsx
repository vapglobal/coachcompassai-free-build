import { Navigate } from "react-router-dom";

/**
 * /account is kept so old links, review notes and QA journeys still land somewhere: it is Settings > Account now.
 * Account deletion lives at the bottom of that panel (src/components/account/AccountPanel.tsx).
 */
export default function Account() {
  return <Navigate to="/settings?tab=account" replace />;
}
