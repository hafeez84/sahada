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
