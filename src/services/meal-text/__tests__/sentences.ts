/**
 * Benchmark for "Scrivi cosa hai mangiato". Written BEFORE the parser and not tuned on it:
 * each sentence carries what a careful person would log with Cal's local database.
 *
 * - food: the expected food name (several names when more than one answer is right),
 *   null when Cal must say "not found" instead of guessing, WATER for water.
 * - amount: accepted range in the food's base unit (g, or ml for drinks). Explicit
 *   quantities use a single value; estimates use the range a person would accept.
 * - meal / day: what the sentence says ('snack' = spuntino, resolved by the clock);
 *   omitted means the sentence says nothing and Cal must leave it unset.
 */
import type { ParsedMeal } from '../types';

export const WATER = 'ACQUA';

export interface GoldItem {
  food: string | readonly string[] | null;
  amount?: number | readonly [number, number];
}

export interface GoldSentence {
  text: string;
  meal?: ParsedMeal;
  day?: number;
  items: GoldItem[];
}

const LATTE = ['Latte parzialmente scremato', 'Latte intero'] as const;
const YOGURT_GRECO = ['Yogurt greco 0% grassi', 'Yogurt greco 2% grassi', 'Yogurt greco intero'] as const;
const TONNO = ["Tonno sott'olio (sgocciolato)", 'Tonno al naturale (sgocciolato)'] as const;

/** Development set: about sixty sentences of everyday Italian. */
export const DEV_SENTENCES: GoldSentence[] = [
  {
    text: "ieri a pranzo pasta con un po' d'olio, un po' di patate e mezzo cornetto con due bustine di zucchero",
    day: -1,
    meal: 'lunch',
    items: [
      { food: 'Pasta di semola (cotta)', amount: [160, 250] },
      { food: "Olio extravergine d'oliva", amount: [3.5, 7] },
      { food: 'Patate', amount: [75, 130] },
      { food: 'Cornetto semplice', amount: [22, 38] },
      { food: 'Zucchero', amount: [8, 12] },
    ],
  },
  {
    text: 'stamattina un capuccino e un cornetto alla crema',
    day: 0,
    meal: 'breakfast',
    items: [
      { food: 'Cappuccino', amount: [120, 200] },
      { food: 'Cornetto alla crema', amount: [60, 80] },
    ],
  },
  {
    text: "a pranzo 90 grammi di pasta integrale e un'insalata mista",
    meal: 'lunch',
    items: [
      { food: 'Pasta integrale (cruda)', amount: 90 },
      { food: 'Insalata mista condita', amount: [100, 200] },
    ],
  },
  {
    text: 'per cena una pizza margherita e una coca cola',
    meal: 'dinner',
    items: [
      { food: 'Pizza margherita', amount: [300, 360] },
      { food: 'Bevanda tipo cola', amount: 330 },
    ],
  },
  {
    text: '2 uova strapazzate e due fette di pane integrale',
    items: [
      { food: 'Uova strapazzate', amount: [100, 140] },
      { food: 'Pane integrale', amount: [70, 100] },
    ],
  },
  { text: 'un caffè', items: [{ food: 'Caffè espresso', amount: [25, 40] }] },
  { text: 'una mela', items: [{ food: 'Mela', amount: [150, 200] }] },
  {
    text: 'ho mangiato un piatto di spaghetti alla carbonara',
    items: [{ food: 'Spaghetti alla carbonara', amount: [250, 350] }],
  },
  {
    text: 'a colazione latte e biscotti',
    meal: 'breakfast',
    items: [
      { food: LATTE, amount: [150, 250] },
      { food: 'Biscotti frollini', amount: [20, 45] },
    ],
  },
  {
    text: 'a merenda uno yogurt greco e una manciata di noci',
    meal: 'afternoon_snack',
    items: [
      { food: YOGURT_GRECO, amount: [150, 180] },
      { food: 'Noci', amount: [25, 40] },
    ],
  },
  {
    text: 'un toast prosciutto e formaggio e una spremuta',
    items: [
      { food: 'Toast prosciutto e formaggio', amount: [100, 140] },
      { food: "Spremuta d'arancia", amount: [150, 250] },
    ],
  },
  {
    text: 'cena: petto di pollo ai ferri 150 g, zucchine grigliate e un bicchiere di vino rosso',
    meal: 'dinner',
    items: [
      { food: 'Petto di pollo ai ferri', amount: 150 },
      { food: ['Zucchine', 'Verdure grigliate'], amount: [150, 250] },
      { food: 'Vino rosso', amount: [125, 200] },
    ],
  },
  {
    text: 'colazione con fette biscottate e marmellata e un tè',
    meal: 'breakfast',
    items: [
      { food: 'Fette biscottate', amount: [18, 40] },
      { food: 'Confettura di frutta', amount: [15, 30] },
      { food: 'Tè (senza zucchero)', amount: [200, 300] },
    ],
  },
  { text: 'ho bevuto due birre medie', items: [{ food: 'Birra chiara', amount: [700, 900] }] },
  {
    text: '200 ml di latte scremato con un cucchiaino di miele',
    items: [
      { food: 'Latte scremato', amount: 200 },
      { food: 'Miele', amount: [6, 12] },
    ],
  },
  {
    text: 'un piatto di risotto ai funghi e una fetta di torta al cioccolato',
    items: [
      { food: 'Risotto ai funghi', amount: [250, 350] },
      { food: 'Torta al cioccolato', amount: [60, 100] },
    ],
  },
  {
    text: 'pranzo al sacco: panino con la mortadella e una banana',
    meal: 'lunch',
    items: [
      { food: ['Panino (rosetta)', 'Pane comune'], amount: [50, 90] },
      { food: 'Mortadella', amount: [30, 60] },
      { food: 'Banana', amount: [100, 150] },
    ],
  },
  { text: 'un etto e mezzo di prosciutto crudo', items: [{ food: 'Prosciutto crudo', amount: 150 }] },
  { text: 'mezzo chilo di fragole', items: [{ food: 'Fragole', amount: 500 }] },
  {
    text: 'verso le 11 un caffè macchiato e due biscotti',
    meal: 'morning_snack',
    items: [
      { food: 'Caffè macchiato', amount: [30, 50] },
      { food: 'Biscotti frollini', amount: [16, 30] },
    ],
  },
  {
    text: 'a cena minestrone di verdure con un cucchiaio di parmigiano',
    meal: 'dinner',
    items: [
      { food: 'Minestrone di verdure', amount: [250, 350] },
      { food: 'Parmigiano Reggiano', amount: [8, 15] },
    ],
  },
  {
    text: 'una manciata di mandorle a metà mattina',
    meal: 'morning_snack',
    items: [{ food: 'Mandorle', amount: [25, 35] }],
  },
  {
    text: 'ieri sera sushi, circa 12 pezzi',
    day: -1,
    meal: 'dinner',
    items: [{ food: ['Sushi maki al salmone', 'Sushi nigiri al salmone', 'Sushi uramaki California'], amount: [280, 380] }],
  },
  { text: 'spuntino: una barretta proteica', meal: 'snack', items: [{ food: 'Barretta proteica', amount: [40, 65] }] },
  { text: 'pasta e fagioli', items: [{ food: 'Pasta e fagioli', amount: [250, 350] }] },
  {
    text: "un bicchiere d'acqua e una tazza di tè verde",
    items: [
      { food: WATER, amount: [200, 250] },
      { food: 'Tè (senza zucchero)', amount: [200, 300] },
    ],
  },
  { text: 'per pranzo insalata di riso', meal: 'lunch', items: [{ food: 'Insalata di riso', amount: [200, 300] }] },
  {
    text: 'cotoletta alla milanese con patatine fritte',
    items: [
      { food: 'Cotoletta alla milanese', amount: [120, 180] },
      { food: 'Patatine fritte', amount: [100, 150] },
    ],
  },
  {
    text: 'un cornetto vuoto e un cappuccio',
    items: [
      { food: 'Cornetto semplice', amount: [50, 65] },
      { food: 'Cappuccino', amount: [120, 200] },
    ],
  },
  { text: '3 fette di prosiutto cotto', items: [{ food: 'Prosciutto cotto', amount: [30, 75] }] },
  {
    text: 'a pranzo un piatto abbondante di lasagne',
    meal: 'lunch',
    items: [{ food: 'Lasagne alla bolognese', amount: [380, 500] }],
  },
  {
    text: 'una scatoletta di tonno al naturale e due gallette di riso',
    items: [
      { food: 'Tonno al naturale (sgocciolato)', amount: [50, 80] },
      { food: 'Gallette di riso', amount: [14, 20] },
    ],
  },
  { text: "un po' di grana grattugiato", items: [{ food: 'Grana Padano', amount: [3, 10] }] },
  {
    text: 'colazione: yogurt bianco con muesli e mirtilli',
    meal: 'breakfast',
    items: [
      { food: ['Yogurt bianco intero', 'Yogurt magro'], amount: [100, 150] },
      { food: 'Muesli', amount: [30, 60] },
      { food: 'Mirtilli', amount: [50, 100] },
    ],
  },
  {
    text: 'stasera ho mangiato una bistecca con le patate al forno',
    day: 0,
    meal: 'dinner',
    items: [
      { food: 'Bistecca di manzo (cruda)', amount: [180, 250] },
      { food: 'Patate al forno', amount: [150, 250] },
    ],
  },
  {
    text: 'a cena due pizzette e una birra piccola',
    meal: 'dinner',
    items: [
      { food: 'Pizzetta rossa', amount: [80, 120] },
      { food: 'Birra chiara', amount: [180, 250] },
    ],
  },
  {
    text: "qualche oliva e un paio di grissini all'aperitivo",
    meal: 'afternoon_snack',
    items: [
      { food: ['Olive verdi in salamoia', 'Olive nere'], amount: [12, 30] },
      { food: 'Grissini', amount: [8, 12] },
    ],
  },
  { text: 'un gelato al pistacchio', items: [{ food: null }] },
  {
    text: 'mi sono fatto un panino con bresaola rucola e grana',
    items: [
      { food: ['Panino (rosetta)', 'Pane comune'], amount: [50, 90] },
      { food: 'Bresaola', amount: [30, 60] },
      { food: 'Rucola', amount: [10, 50] },
      { food: 'Grana Padano', amount: [5, 30] },
    ],
  },
  {
    text: 'una porzione di patatine e un hamburger',
    items: [
      { food: 'Patatine fritte', amount: [100, 150] },
      { food: ['Hamburger (panino)', 'Hamburger di manzo (cotto)'], amount: [90, 130] },
    ],
  },
  {
    text: 'ho preso un caffè al bar e una brioche',
    items: [
      { food: 'Caffè espresso', amount: [25, 40] },
      { food: 'Cornetto semplice', amount: [50, 65] },
    ],
  },
  {
    text: '4 biscotti oro saiwa e un bicchiere di latte',
    items: [
      { food: 'Biscotti secchi', amount: [20, 30] },
      { food: LATTE, amount: [180, 250] },
    ],
  },
  {
    text: 'nutella su due fette di pane',
    items: [
      { food: 'Crema spalmabile nocciole e cacao', amount: [10, 30] },
      { food: 'Pane comune', amount: [80, 110] },
    ],
  },
  {
    text: 'un etto di bresaola con rucola e scaglie di grana',
    items: [
      { food: 'Bresaola', amount: 100 },
      { food: 'Rucola', amount: [10, 60] },
      { food: 'Grana Padano', amount: [8, 25] },
    ],
  },
  {
    text: 'colazione al bar cappuccino e cornetto al cioccolato',
    meal: 'breakfast',
    items: [
      { food: 'Cappuccino', amount: [120, 200] },
      { food: 'Cornetto al cioccolato', amount: [60, 80] },
    ],
  },
  { text: 'due fette di pizza al taglio', items: [{ food: 'Pizza al taglio margherita', amount: [180, 280] }] },
  {
    text: 'una tazza di caffellatte con due fette biscottate',
    items: [
      { food: 'Latte macchiato', amount: [200, 300] },
      { food: 'Fette biscottate', amount: [16, 20] },
    ],
  },
  {
    text: 'a pranzo riso basmati 70 grammi con pollo e verdure',
    meal: 'lunch',
    items: [
      { food: 'Riso basmati (crudo)', amount: 70 },
      { food: ['Petto di pollo (crudo)', 'Petto di pollo ai ferri'], amount: [100, 160] },
      { food: 'Verdure grigliate', amount: [150, 250] },
    ],
  },
  {
    text: 'un bicchierino di limoncello dopo cena',
    meal: 'evening_snack',
    items: [{ food: 'Limoncello', amount: [25, 45] }],
  },
  {
    text: "ieri l'altro a cena ho mangiato la parmigiana di melanzane",
    day: -2,
    meal: 'dinner',
    items: [{ food: 'Parmigiana di melanzane', amount: [200, 300] }],
  },
  {
    text: 'tre mandarini e un kiwi',
    items: [
      { food: 'Mandarino', amount: [180, 240] },
      { food: 'Kiwi', amount: [60, 90] },
    ],
  },
  {
    text: 'una ciotola di cereali con il latte',
    items: [
      { food: ['Corn flakes', 'Cereali al cioccolato', 'Muesli', 'Granola'], amount: [30, 60] },
      { food: LATTE, amount: [125, 250] },
    ],
  },
  {
    text: 'pollo arrosto e insalata',
    items: [
      { food: 'Pollo arrosto con pelle', amount: [120, 200] },
      { food: 'Insalata (lattuga)', amount: [50, 100] },
    ],
  },
  { text: 'un piatto di tagliatelle al ragù', items: [{ food: 'Pasta al ragù', amount: [250, 350] }] },
  {
    text: 'uno spritz e qualche patatina',
    items: [
      { food: 'Spritz', amount: [150, 250] },
      { food: ['Patatine in busta', 'Patatine fritte'], amount: [10, 60] },
    ],
  },
  { text: '2 cucchiai di olio evo', items: [{ food: "Olio extravergine d'oliva", amount: [18, 30] }] },
  { text: 'un pacchetto di cracker', items: [{ food: 'Cracker salati', amount: [20, 35] }] },
  {
    text: 'una mozarella di bufala e dei pomodorini',
    items: [
      { food: 'Mozzarella di bufala', amount: 125 },
      { food: 'Pomodorini', amount: [100, 200] },
    ],
  },
  {
    text: 'pane e nutela',
    items: [
      { food: 'Pane comune', amount: [40, 70] },
      { food: 'Crema spalmabile nocciole e cacao', amount: [10, 30] },
    ],
  },
  {
    text: 'spaghetti alle vongole e un calice di bianco',
    items: [
      { food: 'Pasta alle vongole', amount: [250, 350] },
      { food: 'Vino bianco', amount: [125, 175] },
    ],
  },
  { text: 'a colazione porridge', meal: 'breakfast', items: [{ food: "Porridge d'avena con latte", amount: [200, 300] }] },
  {
    text: 'ho mangiato troppo: due piatti di pasta al pesto',
    items: [{ food: 'Pasta al pesto', amount: [500, 700] }],
  },
  {
    text: 'mezza piadina con crudo e squacquerone',
    items: [
      { food: 'Piadina', amount: [50, 60] },
      { food: 'Prosciutto crudo', amount: [20, 60] },
      { food: null },
    ],
  },
];

/** Held-out set: the user's own ten sentences, never used to tune the rules. */
export const USER_SENTENCES: GoldSentence[] = [
  {
    text: "una scatoletta di tonno con un pò d'olio",
    items: [
      { food: TONNO, amount: [45, 80] },
      { food: "Olio extravergine d'oliva", amount: [3, 8] },
    ],
  },
  { text: 'un piatto medio di risotto ai frutti di mare', items: [{ food: 'Risotto ai frutti di mare', amount: [250, 350] }] },
  { text: 'una manciata di olive verdi in salamoia', items: [{ food: 'Olive verdi in salamoia', amount: [30, 50] }] },
  { text: 'un vasetto di fiocchi di latte', items: [{ food: 'Fiocchi di latte', amount: [125, 200] }] },
  { text: 'circa mezzo pacco di spinaci', items: [{ food: 'Spinaci', amount: [110, 280] }] },
  { text: 'un cucchiaio di miele', items: [{ food: 'Miele', amount: [15, 25] }] },
  { text: 'una spalmata di philadelphia', items: [{ food: 'Formaggio fresco spalmabile', amount: [15, 30] }] },
  { text: 'qualche mandorla', items: [{ food: 'Mandorle', amount: [5, 15] }] },
  { text: 'una manciata di korn flakes', items: [{ food: 'Corn flakes', amount: [15, 30] }] },
  { text: 'qualche cioccolatino', items: [{ food: 'Praline al cioccolato', amount: [24, 48] }] },
];
