/**
 * Suggested colour schemes for youth teams.
 *
 * Every palette is named by its colours only. The mascot words are generic animal and mascot names
 * (Tigers, Eagles, Broncos...) used by thousands of youth, school and club teams; they only help a coach
 * find colours that teams with that mascot commonly wear. Nothing here is the official colour, name, logo
 * or wordmark of any professional or college team, and no team artwork ships with the app.
 */
export interface TeamPalette {
  id: string;
  /** Colour description, for example "Green and yellow". */
  name: string;
  primary: string;
  secondary: string;
  /** Present on three-colour palettes only. */
  accent?: string;
  /** Generic mascot words that often go with these colours. */
  mascots: string[];
}

const slug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function p(name: string, hexes: string, mascots: string): TeamPalette {
  const [primary, secondary, accent] = hexes.split(' ');
  return { id: slug(name), name, primary, secondary, ...(accent ? { accent } : {}), mascots: mascots.split(' ').filter(Boolean) };
}

const RED = '#d0202e';
const SCARLET = '#dc2626';
const CARDINAL = '#a8172b';
const CRIMSON = '#9f1d35';
const MAROON = '#7a1f2b';
const ORANGE = '#f26a1b';
const BURNT = '#c45a12';
const GOLD = '#f2b632';
const YELLOW = '#ffd21f';
const GREEN = '#1f8a3b';
const FOREST = '#14532d';
const MIDNIGHT_GREEN = '#064e46';
const LIME = '#84cc16';
const TEAL = '#0f8b8d';
const AQUA = '#0f9aa8';
const SKY = '#4aa8e8';
const ROYAL = '#1d4fd8';
const NAVY = '#14284b';
const PURPLE = '#5b2a91';
const PINK = '#ec4899';
const BROWN = '#5a3a22';
const PEWTER = '#5b5551';
const GREY = '#6b7280';
const SILVER = '#a7adb4';
const BLACK = '#111111';
const WHITE = '#ffffff';

export const TEAM_PALETTES: TeamPalette[] = [
  // greens
  p('Green and yellow', `${GREEN} ${YELLOW}`, 'ducks frogs gators hornets oaks'),
  p('Forest green and gold', `${FOREST} ${GOLD}`, 'ducks bears rams eagles spartans'),
  p('Green and gold', `#17853f ${GOLD}`, 'bears rams gators bison'),
  p('Green and white', `${GREEN} ${WHITE}`, 'jets spartans shamrocks gators dragons'),
  p('Green and black', `${GREEN} ${BLACK}`, 'vipers cobras gators dragons'),
  p('Midnight green and silver', `${MIDNIGHT_GREEN} ${SILVER} ${BLACK}`, 'eagles falcons hawks'),
  p('Lime green and black', `${LIME} ${BLACK}`, 'vipers lightning gators'),
  p('Navy and lime green', `${NAVY} ${LIME} ${SILVER}`, 'hawks ospreys storm'),
  // oranges
  p('Orange and navy', `${ORANGE} ${NAVY}`, 'broncos bears tigers mustangs'),
  p('Navy, orange and white', `${NAVY} ${ORANGE} ${WHITE}`, 'broncos bears mustangs stallions'),
  p('Royal blue and orange', `${ROYAL} ${ORANGE}`, 'broncos gators knights mustangs'),
  p('Orange and black', `${ORANGE} ${BLACK}`, 'tigers bengals beavers giants orioles'),
  p('Orange and white', `${ORANGE} ${WHITE}`, 'tigers cowboys flames'),
  p('Burnt orange and white', `${BURNT} ${WHITE}`, 'mustangs bulls'),
  p('Orange and brown', `${ORANGE} ${BROWN}`, 'bulldogs bears grizzlies'),
  p('Orange and purple', `${ORANGE} ${PURPLE}`, 'tigers suns phoenix'),
  p('Aqua and orange', `${AQUA} ${ORANGE}`, 'dolphins marlins sharks'),
  // reds
  p('Red and white', `${RED} ${WHITE}`, 'cardinals badgers bulldogs wolfpack cougars'),
  p('Red and black', `${RED} ${BLACK}`, 'falcons bulldogs dragons cardinals devils'),
  p('Red and gold', `${RED} ${GOLD}`, 'chiefs cyclones redhawks flames firebirds'),
  p('Scarlet and gold', `${SCARLET} ${GOLD}`, 'chiefs trojans cardinals warriors'),
  p('Red and yellow', `${RED} ${YELLOW}`, 'chiefs flames heat redhawks'),
  p('Red and silver', `${RED} ${SILVER}`, 'wolves lobos bucks knights'),
  p('Red and pewter', `${RED} ${PEWTER} ${ORANGE}`, 'buccaneers pirates'),
  p('Red, white and navy', `${RED} ${WHITE} ${NAVY}`, 'patriots eagles stars rangers'),
  p('Red, black and gold', `${RED} ${BLACK} ${GOLD}`, 'dragons phoenix firebirds chiefs'),
  p('Cardinal red and gold', `${CARDINAL} ${GOLD}`, 'trojans cardinals cyclones'),
  p('Cardinal red and navy', `${CARDINAL} ${NAVY}`, 'wildcats cardinals patriots'),
  p('Crimson and white', `${CRIMSON} ${WHITE}`, 'cougars elephants bulldogs'),
  p('Crimson and grey', `${CRIMSON} ${GREY}`, 'cougars wolves'),
  p('Maroon and gold', `${MAROON} ${GOLD}`, 'eagles gophers warriors rams'),
  p('Maroon and white', `${MAROON} ${WHITE}`, 'bulldogs cougars'),
  // blues
  p('Navy and gold', `${NAVY} ${GOLD}`, 'eagles rams mountaineers bears'),
  p('Navy and yellow', `${NAVY} ${YELLOW}`, 'wolverines bears bees'),
  p('Navy and silver', `${NAVY} ${SILVER}`, 'cowboys stars knights wolves'),
  p('Navy and white', `${NAVY} ${WHITE}`, 'lions bulldogs sailors'),
  p('Navy and red', `${NAVY} ${RED}`, 'patriots wildcats'),
  p('Royal blue and white', `${ROYAL} ${WHITE}`, 'colts wildcats bluejays devils'),
  p('Royal blue and gold', `${ROYAL} ${GOLD}`, 'rams bruins warriors chargers'),
  p('Royal blue and yellow', `${ROYAL} ${YELLOW}`, 'rams comets lightning bolts warriors'),
  p('Royal blue and silver', `${ROYAL} ${SILVER}`, 'lions mavericks cowboys'),
  p('Royal blue and red', `${ROYAL} ${RED}`, 'giants cubs patriots rangers'),
  p('Sky blue and gold', `${SKY} ${GOLD}`, 'chargers bruins bolts'),
  p('Sky blue and white', `${SKY} ${WHITE}`, 'bluejays comets dolphins'),
  p('Sky blue and navy', `${SKY} ${NAVY}`, 'titans thunder storm'),
  p('Sky blue and red', `${SKY} ${RED}`, 'rockets thunder oilers'),
  // teals
  p('Teal and black', `${TEAL} ${BLACK} #d4a017`, 'jaguars sharks'),
  p('Teal and purple', `${TEAL} ${PURPLE}`, 'hornets'),
  p('Teal and white', `${TEAL} ${WHITE}`, 'sharks dolphins stingrays'),
  // purples
  p('Purple and gold', `${PURPLE} ${GOLD}`, 'vikings tigers huskies knights'),
  p('Purple and black', `${PURPLE} ${BLACK}`, 'ravens wildcats panthers'),
  p('Purple and white', `${PURPLE} ${WHITE}`, 'wildcats frogs panthers'),
  p('Purple, black and gold', `${PURPLE} ${BLACK} ${GOLD}`, 'ravens crows knights'),
  // blacks
  p('Black and gold', `${BLACK} ${GOLD}`, 'saints panthers tigers knights pirates'),
  p('Black and yellow', `${BLACK} ${YELLOW}`, 'hornets bees yellowjackets stingers'),
  p('Black and silver', `${BLACK} ${SILVER}`, 'raiders knights panthers wolves'),
  p('Black and red', `${BLACK} ${RED}`, 'ravens hawks falcons dragons'),
  p('Black and white', `${BLACK} ${WHITE}`, 'panthers penguins orcas zebras'),
  p('Black and sky blue', `${BLACK} ${SKY} ${SILVER}`, 'panthers'),
  // others
  p('Brown and gold', `${BROWN} ${GOLD}`, 'bears bison cowboys'),
  p('Pink and black', `${PINK} ${BLACK}`, 'panthers flamingos'),
  p('Pink and white', `${PINK} ${WHITE}`, 'flamingos stars'),
];

/** Colour words a coach might type or say, with a representative colour for each. Longer phrases win. */
export const COLOR_WORDS: Record<string, string> = {
  'forest green': FOREST, 'dark green': FOREST, 'hunter green': FOREST, 'kelly green': '#17a34a',
  'midnight green': MIDNIGHT_GREEN, 'lime green': LIME, 'bright green': LIME, 'neon green': LIME,
  'royal blue': ROYAL, 'navy blue': NAVY, 'dark blue': NAVY, 'sky blue': SKY, 'light blue': SKY,
  'baby blue': SKY, 'powder blue': SKY, 'burnt orange': BURNT, 'dark orange': BURNT, 'old gold': '#c9a227',
  'hot pink': PINK, 'cardinal red': CARDINAL, 'dark red': CARDINAL,
  red: RED, scarlet: SCARLET, cardinal: CARDINAL, crimson: CRIMSON, maroon: MAROON, burgundy: MAROON,
  orange: ORANGE, gold: GOLD, golden: GOLD, yellow: YELLOW, maize: YELLOW,
  green: GREEN, lime: LIME, teal: TEAL, aqua: AQUA, turquoise: AQUA,
  blue: ROYAL, royal: ROYAL, navy: NAVY, purple: PURPLE, violet: PURPLE,
  pink: PINK, brown: BROWN, pewter: PEWTER, grey: GREY, gray: GREY, silver: SILVER,
  black: BLACK, white: WHITE,
};
