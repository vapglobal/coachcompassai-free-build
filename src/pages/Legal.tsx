import { Link } from "react-router-dom";
import { BrandHome } from "@/components/BrandHome";

const UPDATED = "November 15, 2026";

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main className="min-h-screen bg-background text-foreground">
    <div className="mx-auto max-w-3xl px-5 py-10 leading-relaxed">
      <BrandHome className="mb-6 min-h-11 font-black">
        <img src="/brand/icon-128.png" alt="" width={32} height={32} className="h-8 w-8 rounded-md" />
        CoachCompass
      </BrandHome>
      <h1 className="mb-2 text-3xl font-black leading-tight">{title}</h1>
      <p className="mb-6 text-sm text-muted-foreground">Last updated {UPDATED}</p>
      <div className="space-y-4 text-muted-foreground [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground">
        {children}
      </div>
      <p className="mt-10 text-sm text-muted-foreground">CoachCompass, since January 2026. Powered by EngineWare.</p>
    </div>
  </main>
);

const SUPPORT = "support@engineware.ai";
const mail = (
  <a className="text-primary underline" href={`mailto:${SUPPORT}`}>
    {SUPPORT}
  </a>
);

export const Privacy = () => (
  <Shell title="Privacy Policy">
    <p>CoachCompass provides team management software for youth sports. This policy explains, at a high level, how we handle information when you use our website and app (the “Service”).</p>
    <h2>Information We Collect</h2>
    <p>We collect the information needed to run the Service. That includes information you and your team add, such as account, team, and player details, and basic technical information that keeps the Service working and secure.</p>
    <h2>How We Use Information</h2>
    <p>We use information to provide, support, secure, and improve the Service, and to meet our legal obligations. We do not sell your personal information.</p>
    <h2>How Information Is Shared</h2>
    <p>Your team information is shared with the members of your team, according to their roles. Outside your team, we share information only with service providers that help us operate the Service, including its AI features, and only as needed for them to do that work; when the law requires it; or with your permission. AI features send the information needed for the task you ask for to our AI providers. That happens only after you allow it in the app, which explains where the information goes, and you can change your choice in Settings.</p>
    <h2>AI Features</h2>
    <p>CoachCompass offers optional AI features, such as play design, lineup scans, drill suggestions, summaries, photo tagging and photo search. When you use one, the app sends a third-party AI service only the information that task needs: what you type, such as a play idea or a search; player names, jersey numbers, ages, grades, skill ratings and statistics; and photos you choose or upload, which can include players’ faces. We collect this information from what you and your team enter or upload in the app.</p>
    <p>The AI service uses this information only to perform the task you asked for and return the result to you. We do not use it for marketing, we do not sell it, and we require our AI providers to protect it at least as well as this policy does. Nothing is sent until you choose Allow on the in-app permission screen, which names the AI service, and you can turn AI features off at any time in Settings. If you choose Not now, AI features stay off and the rest of the Service keeps working.</p>
    <h2>Security and Retention</h2>
    <p>We protect information with industry-standard safeguards, including encryption. No system is perfectly secure. We keep information only as long as needed to provide the Service and meet our legal obligations.</p>
    <h2>Youth Teams</h2>
    <p>The Service is for adults, such as coaches and parents or guardians. It is not directed to children, and children should not create accounts. Information about young players is added by a responsible adult who has the authority to provide it. A parent or guardian can ask us to review, correct, or remove their child’s information at any time.</p>
    <h2>Children Under 13</h2>
    <p>CoachCompass does not knowingly collect personal information directly from children under 13, and children under 13 may not create an account or use the Service themselves. Accounts are for adults only.</p>
    <p>A coach, parent, or guardian may add information about a player who is under 13 in order to run the team. A coach who adds a player must first have permission from that player’s parent or guardian. Adults can add the player’s name, jersey number, birthday, grade, school, team assignments, availability, skill ratings, statistics, awards, photos, and short video clips.</p>
    <p>Player information is available to the authorized members of that player’s team and to the service providers that process it for us, including AI providers when an adult turns on an AI feature. We use it to provide team management features, such as evaluations and statistics. We do not sell it and we do not use it for marketing.</p>
    <p>We keep player information while the player’s team exists in the Service. It is deleted when the team is deleted, or earlier when a parent, guardian, or the team asks us to remove it.</p>
    <p>A parent or guardian can ask to review the information held about their child, to have it corrected or deleted, and to stop any further collection or use, by emailing {mail} with the team and player name. We confirm the requester’s identity and their relationship to the child before we act. If we learn that a child under 13 has created an account or given us personal information directly, we will delete that account and information.</p>
    <h2>Photos and Video of Players</h2>
    <p>Coaches can add photos and record short video clips of players, for example a timed run. In CoachCompass, these appear only to the coaches and members of that player’s team. We never publish them, we do not use them for marketing or promotion, and we do not share them outside the team, other than with the service providers that store and deliver them for us. Files travel over an encrypted connection (HTTPS) and are stored with our hosting providers.</p>
    <p>We use <a className="text-primary underline" href="https://cloudinary.com/privacy">a media service provider</a> to store, process and deliver photos and videos. CoachCompass team links require sign-in and team access. If you save a copy and send it using another service, the recipient and that service can retain the copy. Share player media only with the appropriate permission.</p>
    <p>Location on a timed result is optional, is off until a coach turns it on, and is approximate (rounded to about one kilometer).</p>
    <h2>Voice Recordings at Games</h2>
    <p>On Game Day a coach can tap Record my voice to record what they say during a game. Recording starts only when the coach taps it, a Recording bar stays on screen while it runs, and it ends when the coach taps Stop, stops the game, or leaves the screen. The microphone can also pick up voices nearby, including players.</p>
    <p>Each clip is saved with the game and the play it belongs to and the time it was made. Clips are stored privately. In CoachCompass they can be opened only by signed-in members of that team, through links that expire. We never publish them, we do not use them for marketing or promotion, we do not send them to AI features, and we do not share them outside the team, other than with the service providers that store them for us.</p>
    <p>The coach who made a clip can delete it on Game Day at any time. When a team is deleted, its clips can no longer be opened by anyone. Guardians can request removal of any clip by emailing {mail} with the team and the date of the game.</p>
    <p>Guardians can request removal of any athlete photo, video, or data by emailing {mail} with the team and athlete name.</p>
    <h2>Your Choices</h2>
    <p>You can review and update your information in the app, delete your account from the account menu, and revoke any <Link className="text-primary underline" to="/assistant-access">connection</Link> or permission you have given. To make a privacy request, contact us at {mail}.</p>
    <h2>Changes</h2>
    <p>We may update this policy from time to time and will post the new version on this page.</p>
    <h2>Contact Us</h2>
    <p>Questions? Contact us at {mail}.</p>
  </Shell>
);

export const Terms = () => (
  <Shell title="Terms of Use">
    <h2>Agreement to These Terms</h2>
    <p>These Terms of Use (the “Terms”) govern your access to and use of CoachCompass (“CoachCompass,” “we,” “us,” or “our”), which provides team management software for youth sports through our website and mobile app (the “Service”). By accessing or using the Service, you agree to these Terms and to our <Link className="text-primary underline" to="/privacy">Privacy Policy</Link>. If you do not agree, do not use the Service.</p>
    <h2>Eligibility and Accounts</h2>
    <p>The Service is for adults. You must be an adult to create an account. You are responsible for the accuracy of the information you provide, for keeping your sign-in details confidential, and for all activity under your account. Tell us promptly if you believe your account has been accessed without permission.</p>
    <h2>Information About Players</h2>
    <p>You may add information about a player only if you are the player’s parent or guardian, or you have the authority to provide it, such as a coach acting with the permission of the player’s parent or guardian. You are responsible for the information you add about players and families.</p>
    <h2>Photos and Video of Players</h2>
    <p>If you take or add photos or video of players, or record your voice at a game where players can be heard, you confirm that you have the right to do so and any permission needed from each player’s parent or guardian, and that you will record only as appropriate for your team’s activities. Photos and video of players appear in CoachCompass only to the coaches and members of that team. We never publish them, never use them for marketing or promotion, and never share them outside the team. Tagging a location on a result is optional and approximate.</p>
    <p>Guardians can request removal of any athlete photo, video, or data by emailing {mail} with the team and athlete name. See our <Link className="text-primary underline" to="/privacy">Privacy Policy</Link> for more.</p>
    <h2>Free Trial</h2>
    <p>Some plans include a free trial. The plan, the length of the trial, and the price that follows it are shown before you start. A payment method is required to start a trial. Your card is not charged during the trial.</p>
    <h2>Automatic Renewal</h2>
    <p>When a trial ends, your paid subscription starts automatically and your payment method is charged the plan price shown when you signed up, plus any tax, then again every month until you cancel. We show the price and the exact date of the first charge next to the button you press to start the trial. By starting the trial, you agree to this and authorize the charges.</p>
    <p>We may send you a reminder before the first charge. If we change a price, we will tell you before the change applies, and you can cancel first.</p>
    <h2>How to Cancel</h2>
    <p>You can cancel at any time. If you cancel before the trial ends, you are not charged. If you cancel after that, you keep every feature until the end of the period you have paid for.</p>
    <ul className="list-disc space-y-1 pl-6">
      <li>On the web: sign in, open <Link className="text-primary underline" to="/billing">Billing</Link>, and choose Manage or cancel subscription.</li>
      <li>In the mobile app: Subscriptions bought through a mobile app store are billed by that store, are subject to its terms, and are managed and cancelled in your account with that store.</li>
      <li>By email: write to {mail} and we will cancel it for you.</li>
    </ul>
    <h2>If a Payment Fails or a Plan Ends</h2>
    <p>If a payment does not go through, you may have a period to update your payment method. After a trial or subscription ends, your account becomes read-only: you can still view and export your teams, players, and media, but you cannot add to them until you subscribe again.</p>
    <h2>Billing Questions</h2>
    <p>Except where the law requires otherwise, payments are not refundable. If you believe you were charged in error, contact us.</p>
    <h2>Your Content</h2>
    <p>You keep ownership of the team, player, and media information you add (“Your Content”). You are responsible for Your Content and for having the right to provide it. You give us a non-exclusive license to host, store, process, and display Your Content as needed to provide and improve the Service.</p>
    <h2>Acceptable Use</h2>
    <p>You agree not to:</p>
    <ul className="list-disc space-y-1 pl-6">
      <li>use the Service for any unlawful purpose or in violation of any applicable law;</li>
      <li>harass, harm, defraud, or impersonate anyone;</li>
      <li>try to gain access you were not given, or probe, disrupt, or bypass the security of the Service;</li>
      <li>scrape, copy, resell, or redistribute the Service, except as the law allows;</li>
      <li>reverse engineer the Service, except as the law allows; or</li>
      <li>interfere with the Service or with anyone else’s use of it.</li>
    </ul>
    <h2>AI-Generated Content</h2>
    <p>The Service may use artificial intelligence to generate content. AI output can be inaccurate, incomplete, or out of date. You are responsible for reviewing it before you rely on it or share it.</p>
    <h2>Intellectual Property</h2>
    <p>The Service and its content, features, and functionality, other than Your Content, belong to CoachCompass and its licensors and are protected by intellectual property laws. These Terms give you a limited, revocable right to use the Service, not ownership of it. You may not use our names or logos without our prior written permission.</p>
    <h2>Third-Party Services and Links</h2>
    <p>The Service may link to or work with third-party websites and services that we do not control. Their terms and policies apply to your use of them, and we are not responsible for them.</p>
    <h2>Suspension and Termination</h2>
    <p>You may stop using the Service at any time. We may suspend or end your access at any time, with or without notice, including if you violate these Terms or to protect the Service. Sections that by their nature should survive will survive the end of your access, including those on ownership, disclaimers, limitation of liability, and indemnification.</p>
    <h2>Disclaimer of Warranties</h2>
    <p>THE SERVICE IS PROVIDED “AS IS” AND “AS AVAILABLE,” WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, ERROR-FREE, OR SECURE, OR THAT ANY CONTENT WILL BE ACCURATE OR RELIABLE.</p>
    <h2>Limitation of Liability</h2>
    <p>TO THE FULLEST EXTENT PERMITTED BY LAW, WE WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR ANY LOSS OF PROFITS, DATA, OR GOODWILL, ARISING OUT OF OR RELATING TO THE SERVICE. OUR TOTAL LIABILITY FOR ANY CLAIM WILL NOT EXCEED THE GREATER OF ONE HUNDRED US DOLLARS OR THE AMOUNT YOU PAID US FOR THE SERVICE IN THE TWELVE MONTHS BEFORE THE CLAIM AROSE. SOME JURISDICTIONS DO NOT ALLOW THESE LIMITS, SO THEY MAY NOT ALL APPLY TO YOU.</p>
    <h2>Indemnification</h2>
    <p>You agree to defend, indemnify, and hold harmless CoachCompass and its licensors and service providers from any claims, losses, and expenses, including reasonable legal fees, that arise from your use of the Service, Your Content, or your violation of these Terms.</p>
    <h2>Governing Law</h2>
    <p>These Terms are governed by the laws of the jurisdiction in which we are established, without regard to its conflict of law rules, except where the law of your place of residence requires otherwise.</p>
    <h2>General</h2>
    <p>If any part of these Terms is found to be unenforceable, the rest will remain in effect. Our failure to enforce a provision is not a waiver of it. These Terms are the entire agreement between you and us about the Service.</p>
    <h2>Changes to These Terms</h2>
    <p>We may update these Terms from time to time. When we do, we will post the updated version on this page and change the “Last updated” date. Your continued use of the Service after an update means you accept the updated Terms.</p>
    <h2>Contact Us</h2>
    <p>If you have questions about these Terms, contact us at {mail}.</p>
  </Shell>
);

export const Support = () => (
  <Shell title="Support">
    <p>Need help with CoachCompass? We're here.</p>
    <h2>Contact</h2>
    <p>Email {mail}.</p>
    <h2>Guides</h2>
    <p>Step-by-step guides for setup, rosters, schedules, stats, invitations, and your free trial and billing are in the <Link className="text-primary underline" to="/docs">Help Center</Link>.</p>
    <h2>Remove a photo or record</h2>
    <p>Guardians can request removal of any athlete photo or data by emailing support with the team and athlete name.</p>
    <p><Link className="text-primary underline" to="/privacy">Privacy Policy</Link> · <Link className="text-primary underline" to="/terms">Terms of Use</Link></p>
  </Shell>
);
