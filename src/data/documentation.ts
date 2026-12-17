// CoachCompass Documentation & Version History
// Maintained alongside feature releases; verify instructions against the app.

export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  highlights: string[];
  features: {
    category: string;
    items: string[];
  }[];
  bugFixes?: string[];
  breakingChanges?: string[];
}

export interface DocSection {
  id: string;
  title: string;
  icon?: string;
  content: string;
  subsections?: {
    id: string;
    title: string;
    content: string;
  }[];
}

// =============================================================================
// VERSION HISTORY - Backfilled from project history
// =============================================================================
export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: "2.4.0",
    date: "2026-02-01",
    title: "Season Calendar & Multi-Team Support",
    highlights: [
      "Full Spark League integration with 40 games imported",
      "Multi-team management infrastructure",
      "Smart depth chart with auto-cascade logic"
    ],
    features: [
      {
        category: "Season Calendar",
        items: [
          "League schedule import",
          "40 games with scores, MVPs, and locations",
          "8 opponent teams with win/loss standings",
          "9 league resource links (rules, FAQs, schedules)",
          "Tabbed view for Upcoming, Results, and Resources"
        ]
      },
      {
        category: "Multi-Team Support",
        items: [
          "Teams table with branding (colors, logos)",
          "Team members with role assignments",
          "Team switcher component",
          "Scoped data filtering by team"
        ]
      },
      {
        category: "Smart Depth Chart",
        items: [
          "Auto-cascading player assignments",
          "Rotation modes: Competitive, Balanced, Development",
          "Dynamic availability filtering",
          "Integrated into Game Day editor"
        ]
      }
    ]
  },
  {
    version: "2.3.0",
    date: "2026-01-28",
    title: "Analytics & Play Calling Intelligence",
    highlights: [
      "Advanced team analytics with Pareto charts",
      "AI-powered play calling suggestions",
      "Opponent modeling and scouting"
    ],
    features: [
      {
        category: "Analytics Dashboard",
        items: [
          "Skill distribution radar charts",
          "Player comparison tools",
          "Progression heatmaps over time",
          "Skill regression analysis",
          "Pareto charts for performance insights"
        ]
      },
      {
        category: "Play Calling",
        items: [
          "Situational play suggestions based on down/distance",
          "Success probability calculations",
          "Opponent tendency analysis",
          "Formation recommendations"
        ]
      },
      {
        category: "Opponent Scouting",
        items: [
          "Opponent team profiles with ratings",
          "Defensive scheme modeling",
          "Best-against recommendations"
        ]
      }
    ]
  },
  {
    version: "2.2.0",
    date: "2026-01-21",
    title: "Whiteboard & Play Design",
    highlights: [
      "Interactive football field whiteboard",
      "Route library with animations",
      "Play saving and sharing"
    ],
    features: [
      {
        category: "Whiteboard",
        items: [
          "Drag-and-drop player positioning",
          "Drawing tools for routes and annotations",
          "Position palette with offense/defense",
          "Play animation with speed controls",
          "Mobile-optimized touch interface"
        ]
      },
      {
        category: "Playbook Management",
        items: [
          "Save plays to database",
          "Formation presets",
          "Route library with common patterns",
          "Export plays as images"
        ]
      }
    ]
  },
  {
    version: "2.1.0",
    date: "2026-01-14",
    title: "Game Day Operations",
    highlights: [
      "Multi-game lineup management",
      "Quick stat tracking during games",
      "Printable lineup sheets"
    ],
    features: [
      {
        category: "Lineup Management",
        items: [
          "Weekend lineup builder (2 games × 2 halves)",
          "Offense and defense position grids",
          "Captain selection per half",
          "Save/load lineup configurations",
          "Export lineups as CSV/PDF"
        ]
      },
      {
        category: "Game Stats",
        items: [
          "Tap-to-record stat cells",
          "Touchdowns, catches, flag pulls",
          "Interceptions and big plays",
          "Real-time stat aggregation"
        ]
      },
      {
        category: "Availability Tracking",
        items: [
          "Player game status (healthy, limited, out)",
          "Discount factors for lineup generation",
          "Depth chart adjustments"
        ]
      }
    ]
  },
  {
    version: "2.0.0",
    date: "2026-01-07",
    title: "Skills & Player Development",
    highlights: [
      "8-attribute player rating system",
      "Weekly check-in workflow",
      "Skill progression tracking"
    ],
    features: [
      {
        category: "Player Attributes",
        items: [
          "Speed, Catching, Listening ratings (1-10)",
          "Leadership, Defense, Athleticism, Attitude",
          "Composite score calculation",
          "CCIndex Score® for skill assessment"
        ]
      },
      {
        category: "Weekly Check-Ins",
        items: [
          "Batch rating interface for all players",
          "Slider-based skill entry",
          "Historical attribute tracking",
          "Export weekly reports"
        ]
      },
      {
        category: "Skill Progression",
        items: [
          "Time-series charts per player",
          "Team average comparisons",
          "KPI targets and goals",
          "Player profile drawer"
        ]
      }
    ]
  },
  {
    version: "1.5.0",
    date: "2025-12-28",
    title: "Role-Based Access Control",
    highlights: [
      "Multi-role user system",
      "Permission management",
      "Team helper accounts"
    ],
    features: [
      {
        category: "User Roles",
        items: [
          "Head Coach with full access",
          "Assistant Coach with edit permissions",
          "Team Helper with limited view",
          "Stat Keeper for game-day stats",
          "Parent view (player-specific)"
        ]
      },
      {
        category: "Permissions",
        items: [
          "Module-level view/edit controls",
          "Role permission configuration panel",
          "Direct user invitation system"
        ]
      }
    ]
  },
  {
    version: "1.0.0",
    date: "2025-12-14",
    title: "Initial Release",
    highlights: [
      "Core roster management",
      "Basic stat tracking",
      "Authentication system"
    ],
    features: [
      {
        category: "Roster Management",
        items: [
          "Player database with jersey numbers",
          "Grade and school tracking",
          "Birthday and age calculation",
          "String assignment (1st, 2nd)",
          "Availability toggles"
        ]
      },
      {
        category: "Authentication",
        items: [
          "Email/password sign up",
          "Session persistence",
          "Secure token refresh"
        ]
      },
      {
        category: "Data Export",
        items: [
          "CSV roster export",
          "PDF roster printing",
          "Stats export functionality"
        ]
      }
    ]
  }
];

// =============================================================================
// USER MANUAL SECTIONS
// =============================================================================
export const USER_MANUAL: DocSection[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    content: `
## Welcome to CoachCompass

CoachCompass is a comprehensive coaching platform designed for youth flag football teams. It helps coaches manage rosters, track player development, plan lineups, and run efficient game days.

### Quick Start Checklist

1. **Sign Up** - Create your coach account at the login page, then start your free trial from the Upgrade screen (14 days, every feature, cancel any time)
2. **Add Players** - Go to Roster Management and add your team roster
3. **Rate Skills** - Use Weekly Check-In to rate each player's attributes
4. **Build Lineups** - Create game day lineups with the Lineup Builder
5. **Track Stats** - Record stats during games with tap-to-count interface

### System Requirements

- Modern web browser (Chrome, Safari, Firefox, Edge)
- Internet connection for real-time sync
- Tablet or laptop recommended for game day use
    `,
    subsections: [
      {
        id: "navigation",
        title: "Navigation",
        content: `
### Main Navigation

The CoachCompass dashboard provides quick access to all modules:

- **Dashboard** - Home screen with quick navigation cards
- **Roster** - Manage player information and contacts
- **Skills** - Rate and track player attributes
- **Game Day** - Build lineups and track game stats
- **Whiteboard** - Design and animate plays
- **Analytics** - View team performance insights
- **Calendar** - Season schedule and results
- **Settings** - Configure team and user preferences

### Mobile Navigation

On mobile devices, use the hamburger menu (☰) in the header to access all modules. The bottom navigation bar provides quick access to frequently used features.
        `
      },
      {
        id: "account-setup",
        title: "Account Setup",
        content: `
### Creating Your Account

1. Navigate to the login page
2. Click "Sign Up" tab
3. Enter your email and create a password
4. Verify your email address
5. Complete your profile

### User Roles

CoachCompass supports multiple user roles:

| Role | Access Level |
|------|--------------|
| Head Coach | Full access to all features |
| Assistant Coach | Edit access, no admin functions |
| Team Helper | Limited view access |
| Stat Keeper | Game day stats only |
| Parent | View linked player only |

Contact your Head Coach to request access or role changes.
        `
      }
    ]
  },
  {
    id: "roster-management",
    title: "Roster Management",
    content: `
## Managing Your Roster

The Roster module is the foundation of CoachCompass. All other features rely on accurate player data.

### Adding Players

1. Go to **Roster** from the dashboard
2. Click **Add Player** button
3. Fill in required fields:
   - Jersey Number (must be unique)
   - First Name
   - Last Name (optional)
4. Optional fields:
   - Grade level
   - School
   - Birthday (for age calculation)
   - String assignment (1st, 2nd, 3rd)

### Editing Players

Click any player row to open the **Player Profile Drawer**. Here you can:
- Update basic information
- View skill ratings
- See award history
- Add parent/guardian contacts
- Set availability status

### Importing from CSV

For bulk imports:
1. Click **Import CSV** button
2. Download the template file
3. Fill in your player data
4. Upload the completed CSV
5. Review and confirm the import
    `,
    subsections: [
      {
        id: "player-contacts",
        title: "Parent Contacts",
        content: `
### Managing Parent Contacts

Each player can have multiple contacts (parents, guardians, emergency).

**To add a contact:**
1. Open the player profile
2. Scroll to Contacts section
3. Click "Add Contact"
4. Enter name, relationship, phone, and email

**Contact Order:**
Contacts are prioritized by order. The first contact is the primary parent/guardian.
        `
      }
    ]
  },
  {
    id: "skills-tracking",
    title: "Skills & Development",
    content: `
## Player Skill Tracking

CoachCompass uses an 8-attribute rating system to track player development over time.

### The 8 Attributes

| Attribute | Code | What It Measures |
|-----------|------|------------------|
| Speed | SPD | Raw running speed and quickness |
| Catching | CTH | Hands, route running, receiving |
| Throwing | THR | Arm accuracy and distance |
| Listening | LSN | Follows instructions, coachable |
| Leadership | LDR | Team influence, communication |
| Defense | DEF | Flag pulling, coverage skills |
| Athleticism | ATH | Overall physical ability |
| Attitude | ATT | Effort, sportsmanship, hustle |

### Rating Scale

Each attribute is rated 1-10:
- **1-3**: Developing - Needs significant work
- **4-6**: Average - Competent at grade level
- **7-8**: Above Average - Stands out on the team
- **9-10**: Elite - Top performer in the league

### Weekly Check-Ins

Use the Weekly Check-In feature to rate all players each week:
1. Go to **Skills** from dashboard
2. Click **Weekly Check-In**
3. Rate each player's 8 attributes
4. Add optional notes
5. Submit ratings

Ratings are saved with timestamps for historical tracking.
    `
  },
  {
    id: "game-day",
    title: "Game Day Operations",
    content: `
## Running Game Day

The Game Day module helps you manage lineups, track stats, and stay organized during games.

### Weekend Lineup Builder

Most leagues play 2 games per day with 2 halves each. The lineup builder helps you:
- Assign starters for each half
- Rotate players fairly
- Track who played where
- Manage substitutions

### Building Lineups

1. Go to **Game Day** from dashboard
2. Select the game date
3. Choose your strategy:
   - **Competitive**: Best players start
   - **Balanced**: Mix of skill and playing time
   - **Development**: Equal opportunity focus
4. Drag players to positions or use auto-generate
5. Save your lineup

### Position Guide

**Offense (5 players):**
- QB: Quarterback
- C: Center (snaps and blocks)
- WR1, WR2: Wide Receivers
- RB: Running Back

**Defense (5 players):**
- Rusher: Designated pass rusher
- LB: Linebacker
- S: Safety
- CB1, CB2: Cornerbacks

### Quick Stats

During games, track stats with the tap-to-count interface:
- Touchdowns
- Catches
- Flag Pulls
- Interceptions
- Big Plays
    `
  },
  {
    id: "whiteboard",
    title: "Whiteboard & Plays",
    content: `
## Play Design

The Whiteboard is an interactive tool for designing, animating, and sharing plays.

### Basic Controls

- **Drag**: Move players on the field
- **Tap Player**: Select for route drawing
- **Draw**: Trace routes and annotations
- **Undo/Redo**: Correct mistakes

### Creating a Play

1. Go to **Whiteboard**
2. Select formation (Spread, Stack, etc.)
3. Position players on the field
4. Draw routes for each receiver
5. Add annotations if needed
6. Save the play with a name

### Route Library

Common routes are pre-built for quick use:
- **Go/Fly**: Straight vertical route
- **Slant**: Quick diagonal cut
- **Out**: Horizontal break to sideline
- **Curl/Hook**: Stop and turn back
- **Post**: Deep diagonal to center
- **Corner**: Deep diagonal to sideline

### Animation

Preview how plays will develop:
1. Click **Animate** button
2. Adjust speed with slider
3. Watch routes execute
4. Use pause/play controls
    `
  },
  {
    id: "analytics",
    title: "Analytics & Insights",
    content: `
## Understanding Analytics

The Analytics module provides visual insights into team and player performance.

### Available Charts

1. **Skill Distribution**: Radar chart comparing team averages
2. **Player Comparison**: Side-by-side player analysis
3. **Progression Heatmap**: Skill changes over time
4. **Pareto Chart**: Identify top contributors
5. **Skill Leaderboards**: Rankings by attribute

### Using Analytics

**Team Overview:**
View aggregate team statistics and identify areas for practice focus.

**Player Development:**
Track individual progress over weeks and seasons.

**Lineup Optimization:**
Use skill data to inform lineup decisions.
    `
  },
  {
    id: "calendar",
    title: "Season Calendar",
    content: `
## Season Schedule

The Calendar module displays your team's complete season schedule with scores and standings.

### Views

- **Upcoming**: Future games with dates, times, and locations
- **Results**: Past games with scores and MVPs
- **Resources**: Quick links to league information

### Game Details

Each game entry includes:
- Date and time
- Location with map link
- Home vs Away teams
- Scores (for completed games)
- MVP awards

### League Resources

Access important links:
- Official rulebook
- League FAQ
- Schedule on league website
- Team standings
- Field locations
    `
  },
  {
    id: "exports",
    title: "Exporting Data",
    content: `
## Export Options

CoachCompass supports multiple export formats for sharing and printing.

### CSV Exports

Download spreadsheet-compatible files:
- **Roster**: Full player list with all fields
- **Skills**: Current ratings for all players
- **Stats**: Game statistics by player
- **Lineups**: Position assignments

### PDF Exports

Print-ready documents:
- **Roster Sheet**: Player list for clipboard
- **Lineup Cards**: Game day position cards
- **Weekly Report**: Skill ratings summary
- **Play Diagrams**: Whiteboard screenshots

### Sharing

Use the **Share** button to:
- Copy lineup as text (paste in messages)
- Generate shareable links
- Export for team communication
    `
  },
  {
    id: "settings",
    title: "Settings & Configuration",
    content: `
## App Settings

Customize CoachCompass for your team's needs.

### Team Settings

- **Team Name**: Display name across the app
- **Team Colors**: Primary, secondary, accent
- **Logo**: Upload your team logo
- **League**: Associate with a league

### Module Settings

Enable/disable features:
- Quick Stats tracking
- Play animations
- Advanced analytics
- Development mode (for testing)

### User Management

Head Coaches can:
- Invite new users
- Assign roles
- Manage permissions
- Remove access

### Data Management

- **Export All**: Download complete backup
- **Import**: Restore from backup
- **Reset**: Clear season data (careful!)
    `
  },
  {
    id: "team-members",
    title: "Team Owner, Roles & Invites",
    content: `
## Who is on your team

Every team has an **owner**, usually the head coach or co-head coach. The owner and the head coaches decide who joins. Open **Members** in the menu (or go to /team/members) to see everyone on the team and the role each person holds.

### Roles

- **Head Coach** and **Co-Head Coach**: full access, and they can approve people and send invites
- **Assistant Coach** and **Temp Coach**: coaching tools such as lineups and the whiteboard
- **Stat Keeper**, **Parent Helper** and **Volunteer / Team Parent**: help on game day
- **Parent** and **Athlete**: see the roster, schedule and plays

One person can hold **any role on any number of teams**. A coach on one team can be a parent on another, and one person can hold two roles on the same team. Use **My teams** at the top of the page to switch.
    `,
    subsections: [
      {
        id: "invite-families",
        title: "Invite Your Roster's Families",
        content: `
### Share the team link

1. Open **Members and invites**
2. Under **Invite people**, tap **Copy link** (or **Copy code**) and send it in your team chat
3. Each person opens the link, signs in, picks how they are joining and sends a request
4. Under **Join requests**, check the role and tap **Approve** (or **Decline**)

Nobody gets in until you approve. Turn off **Accept new join requests** to stop new requests, or tap **New code** to replace the link.

### Invite one person by email

Type the email, pick the role (for example Assistant Coach) and tap **Save invite**. Send them the sign-up link that appears. When they sign up with that email they join with that role already set.
        `
      },
      {
        id: "join-another-team",
        title: "Join Another Team",
        content: `
Ask the team owner for the team link or code. Paste it into **Join another team** at the bottom of Members and invites, choose your role and send the request. You will see the team in **My teams** once the owner approves.
        `
      }
    ]
  },
  {
    id: "billing",
    title: "Free Trial & Billing",
    content: `
## Your free trial

New subscribers get **14 days free with every feature** of the plan they choose. A payment method is required to start, and **your card is not charged during the trial**. The Upgrade screen shows the price you will pay after the trial and the exact date of the first charge before you start.

### What happens when the trial ends

- If you do nothing, your subscription starts automatically and your card is charged on the date shown.
- Two days before that date we remind you by notification and email.
- If you cancel before the trial ends, you pay nothing and keep every feature until the trial's last day.

### Trial journey

You will see a short tip each day or two during the trial (build your roster, put the season on the calendar, design a play, track a game). Tips appear as a card on the dashboard and as notifications on iPhone. You can hide a tip, and you can turn off notifications in your phone settings at any time.
    `,
    subsections: [
      {
        id: "cancel-subscription",
        title: "Cancel or Change Your Plan",
        content: `
### On the web

1. Sign in and open **Billing** (Settings > Billing, or the banner on your dashboard)
2. Choose **Manage or cancel subscription**
3. Follow the steps. You will get a confirmation.

### On iPhone

1. Open the iPhone **Settings** app and tap your name
2. Tap **Subscriptions** and choose **CoachCompass**
3. Tap **Cancel**. Do this at least 24 hours before the trial or period ends.

### Need help?

Email support@engineware.ai. If you were charged by mistake, we will put it right.
        `
      },
      {
        id: "after-trial",
        title: "If a Payment Fails or a Plan Ends",
        content: `
If a payment does not go through, every feature stays on for a few days while you update your payment method on the Billing page.

When a trial or subscription ends, your account becomes **read-only**: you can still view and export your teams, players and media, but you cannot add to them until you subscribe again. Nothing is deleted.
        `
      }
    ]
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    content: `
## Common Issues

### Login Problems

**Can't sign in?**
1. Check email spelling
2. Reset password if forgotten
3. Clear browser cache
4. Try incognito/private mode

### Data Not Saving

**Changes not persisting?**
1. Check internet connection
2. Refresh the page
3. Check for error messages
4. Contact support if ongoing

### Missing Players

**Player not showing in lineup?**
1. Verify player is marked "Available"
2. Check if player has skills rated
3. Refresh the player list

### Slow Performance

**App running slowly?**
1. Close other browser tabs
2. Clear browser cache
3. Use Chrome or Safari
4. Check internet speed

### Contact Support

For issues not covered here:
- Email: support@[your-domain].com
- Include: Screenshot, steps to reproduce, browser info
    `
  }
];

// Helper to get current version
export const getCurrentVersion = (): ReleaseNote => RELEASE_NOTES[0];

// Helper to get version by number
export const getVersion = (version: string): ReleaseNote | undefined => 
  RELEASE_NOTES.find(r => r.version === version);

// Generate table of contents
export const getTableOfContents = () => USER_MANUAL.map(section => ({
  id: section.id,
  title: section.title,
  subsections: section.subsections?.map(sub => ({
    id: sub.id,
    title: sub.title
  }))
}));
