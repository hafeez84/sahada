// DB enum values, index-aligned with tr.auth.positions / levels / genders (which follow the designs).
export const POSITIONS = ['goalkeeper', 'defender', 'midfielder', 'forward'] as const;
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const GENDERS = ['female', 'male', 'undisclosed'] as const;

/** "Tuttuğun takım" choices: Süper Lig and well-supported clubs. Proper names, so not in tr.ts. */
export const CLUBS = [
  'Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Başakşehir', 'Samsunspor', 'Göztepe', 'Kasımpaşa',
  'Eyüpspor', 'Konyaspor', 'Antalyaspor', 'Alanyaspor', 'Gaziantep FK', 'Kayserispor', 'Çaykur Rizespor',
  'Kocaelispor', 'Gençlerbirliği', 'Fatih Karagümrük', 'Yeni Malatyaspor', 'Sivasspor', 'Bursaspor',
  'Ankaragücü', 'Adana Demirspor', 'Diğer',
];

/** Initials on the club's colour shield (ClubCrest). */
export const CLUB_SHORT: Record<string, string> = {
  Galatasaray: 'GS', Fenerbahçe: 'FB', Beşiktaş: 'BJK', Trabzonspor: 'TS', Başakşehir: 'İBFK', Samsunspor: 'SAM', Göztepe: 'GÖZ', Kasımpaşa: 'KAS',
  Eyüpspor: 'EYÜ', Konyaspor: 'KON', Antalyaspor: 'ANT', Alanyaspor: 'ALA', 'Gaziantep FK': 'GFK', Kayserispor: 'KAY', 'Çaykur Rizespor': 'RİZ',
  Kocaelispor: 'KOC', Gençlerbirliği: 'GB', 'Fatih Karagümrük': 'FKG', 'Yeni Malatyaspor': 'YMS', Sivasspor: 'SİV', Bursaspor: 'BUR',
  Ankaragücü: 'MKE', 'Adana Demirspor': 'ADS',
};

/** "Oyunda" (0049): games and the accounts players add them by. Brand names, so not in tr.ts; keys match the DB checks.
 *  Game names are already uppercase: they only show in chips, whose Turkish uppercasing would print "FORTNİTE". */
export const GAMES = {
  eafc: 'EA FC', efootball: 'EFOOTBALL', valorant: 'VALORANT', cs2: 'CS2', lol: 'LOL', pubgm: 'PUBG MOBILE', fortnite: 'FORTNITE', rocketleague: 'ROCKET LEAGUE',
} as const;
export type Game = keyof typeof GAMES;
export const GAMER_ACCOUNTS = {
  psn: 'PSN', xbox: 'Xbox', steam: 'Steam', ea: 'EA ID', riot: 'Riot ID', epic: 'Epic', konami: 'Konami ID',
} as const;
export type GamerAccount = keyof typeof GAMER_ACCOUNTS;
