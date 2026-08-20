// Kataloget over ædelsten. Farver angives som:
//   { h, s, l }                      – én grundfarve (HSL)
//   { gradient: [{h,s,l},{h,s,l}] }  – tofarvet (fx alexandrit)
//   { opal: true } / { opal: 'dark' } – flerfarvet opal-effekt
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const GEMS = [
    // ----- Almindelig -----
    { id: 'kvarts',      name: 'Kvarts',       rarity: 'common', price: 150,  cut: 'brilliant', color: { h: 220, s: 15, l: 82 },
      fact: 'Kvarts er et af de mest almindelige mineraler på Jorden.' },
    { id: 'rosakvarts',  name: 'Rosakvarts',   rarity: 'common', price: 200,  cut: 'cushion',   color: { h: 340, s: 55, l: 76 },
      fact: 'Rosakvarts kaldes også kærlighedens sten.' },
    { id: 'ametyst',     name: 'Ametyst',      rarity: 'common', price: 250,  cut: 'oval',      color: { h: 275, s: 60, l: 58 },
      fact: 'Ametyst er lilla kvarts – jern og lys giver farven.' },
    { id: 'citrin',      name: 'Citrin',       rarity: 'common', price: 300,  cut: 'pear',      color: { h: 42, s: 85, l: 58 },
      fact: 'Citrin har navn efter citronens gule farve.' },
    { id: 'tigeroje',    name: 'Tigerøje',     rarity: 'common', price: 350,  cut: 'cushion',   color: { gradient: [{ h: 35, s: 75, l: 45 }, { h: 25, s: 60, l: 28 }] },
      fact: 'Tigerøje skinner i striber som et kattedyrs øje.' },
    { id: 'agat',        name: 'Agat',         rarity: 'common', price: 400,  cut: 'oval',      color: { gradient: [{ h: 200, s: 45, l: 62 }, { h: 230, s: 35, l: 40 }] },
      fact: 'Agat vokser i lag og kan have flotte båndmønstre.' },

    // ----- Ualmindelig -----
    { id: 'granat',      name: 'Granat',       rarity: 'uncommon', price: 550,  cut: 'brilliant', color: { h: 355, s: 70, l: 38 },
      fact: 'Granat har været brugt som smykkesten i over 5000 år.' },
    { id: 'peridot',     name: 'Peridot',      rarity: 'uncommon', price: 700, cut: 'oval',      color: { h: 80, s: 70, l: 52 },
      fact: 'Peridot er fundet i meteoritter fra rummet!' },
    { id: 'topas',       name: 'Topas',        rarity: 'uncommon', price: 800, cut: 'emerald',   color: { h: 200, s: 80, l: 62 },
      fact: 'Topas kan blive større end en mursten i naturen.' },
    { id: 'turmalin',    name: 'Turmalin',     rarity: 'uncommon', price: 900, cut: 'emerald',   color: { gradient: [{ h: 330, s: 70, l: 60 }, { h: 140, s: 60, l: 45 }] },
      fact: 'Vandmelon-turmalin er pink indeni og grøn udenpå.' },
    { id: 'maanesten',   name: 'Månesten',     rarity: 'uncommon', price: 1000, cut: 'cushion',   color: { h: 215, s: 30, l: 84 },
      fact: 'Månesten gløder blåligt som måneskin.' },

    // ----- Sjælden -----
    { id: 'akvamarin',   name: 'Akvamarin',    rarity: 'rare', price: 1400, cut: 'emerald',   color: { h: 190, s: 65, l: 68 },
      fact: 'Akvamarin betyder havvand på latin.' },
    { id: 'morganit',    name: 'Morganit',     rarity: 'rare', price: 1700, cut: 'cushion',   color: { h: 15, s: 65, l: 74 },
      fact: 'Morganit er en sjælden fersken-lyserød beryl.' },
    { id: 'lapis',       name: 'Lapis Lazuli', rarity: 'rare', price: 2000, cut: 'oval',      color: { h: 230, s: 75, l: 35 },
      fact: 'Faraoernes guldmasker var pyntet med lapis lazuli.' },
    { id: 'tanzanit',    name: 'Tanzanit',     rarity: 'rare', price: 2400, cut: 'pear',      color: { gradient: [{ h: 225, s: 75, l: 55 }, { h: 270, s: 70, l: 48 }] },
      fact: 'Tanzanit findes kun ét sted i verden: Tanzania.' },
    { id: 'opal',        name: 'Opal',         rarity: 'rare', price: 2800, cut: 'oval',      color: { opal: true },
      fact: 'Opal spiller i alle regnbuens farver.' },

    // ----- Episk -----
    { id: 'smaragd',     name: 'Smaragd',      rarity: 'epic', price: 3800,  cut: 'emerald',   color: { h: 145, s: 70, l: 40 },
      fact: 'Smaragd-slibningen blev opfundet netop til denne sten.' },
    { id: 'rubin',       name: 'Rubin',        rarity: 'epic', price: 4600,  cut: 'cushion',   color: { h: 350, s: 85, l: 45 },
      fact: 'Store rubiner er sjældnere end diamanter.' },
    { id: 'safir',       name: 'Safir',        rarity: 'epic', price: 5200,  cut: 'brilliant', color: { h: 222, s: 85, l: 45 },
      fact: 'Rubin og safir er faktisk samme mineral: korund.' },
    { id: 'sortopal',    name: 'Sort Opal',    rarity: 'epic', price: 6000, cut: 'oval',      color: { opal: 'dark' },
      fact: 'Sort opal fra Australien er en af verdens sjældneste sten.' },

    // ----- Legendarisk -----
    { id: 'diamant',     name: 'Diamant',      rarity: 'legendary', price: 8000, cut: 'brilliant', color: { h: 210, s: 12, l: 90 },
      fact: 'Diamant er det hårdeste naturlige materiale, vi kender.' },
    { id: 'alexandrit',  name: 'Alexandrit',   rarity: 'legendary', price: 10000, cut: 'oval',      color: { gradient: [{ h: 150, s: 65, l: 45 }, { h: 345, s: 70, l: 45 }] },
      fact: 'Alexandrit skifter farve: grøn i dagslys, rød i lampelys!' },
    { id: 'padparadscha', name: 'Padparadscha-safir', rarity: 'legendary', price: 12000, cut: 'cushion', color: { gradient: [{ h: 20, s: 85, l: 62 }, { h: 340, s: 70, l: 60 }] },
      fact: 'Padparadscha betyder lotusblomst på singalesisk.' },
    { id: 'roedberyl',   name: 'Rød Beryl',    rarity: 'legendary', price: 15000, cut: 'emerald',   color: { h: 345, s: 88, l: 42 },
      fact: 'Rød beryl er tusind gange sjældnere end diamant.' },
];

export function gemById(id) {
    return GEMS.find(g => g.id === id);
}
