import type { FoodCategory } from '@/types/domain';

/**
 * Local reference database: common foods with average values per 100 g (or 100 ml
 * for drinks). Figures are rounded averages consistent with public composition
 * tables (CREA "Tabelle di composizione degli alimenti", USDA FoodData Central SR
 * Legacy) and typical EU labels. Carbohydrates are *available* carbohydrates (EU
 * convention, fibre excluded). They are reference values, not product-specific: a
 * scanned label or an Open Food Facts product always takes precedence.
 *
 * Tuple: [name it, name en, category, kcal, protein, carbs, sugars, fat, saturates,
 *         fibre, salt, extras?]
 */
type Extras = {
  piece?: number;
  serving?: number;
  servingLabel?: string;
  density?: number;
  ml?: boolean;
  cholesterol?: number;
};

export type GenericFoodTuple = [
  string,
  string,
  FoodCategory,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  Extras?,
];

export const GENERIC_FOODS_VERSION = 1;

export const GENERIC_FOODS: GenericFoodTuple[] = [
  // ---------------------------------------------------------------- pasta, cereali, pane
  ['Pasta di semola (cruda)', 'Durum wheat pasta (dry)', 'pasta', 359, 12.5, 71.2, 3.5, 2.0, 0.5, 3.0, 0.01, { serving: 80, servingLabel: 'porzione' }],
  ['Pasta di semola (cotta)', 'Durum wheat pasta (cooked)', 'pasta', 158, 5.8, 29.1, 0.6, 0.9, 0.2, 1.8, 0, { serving: 180, servingLabel: 'piatto' }],
  ['Pasta integrale (cruda)', 'Wholewheat pasta (dry)', 'pasta', 340, 13.5, 64, 3.0, 2.5, 0.5, 8.0, 0.01, { serving: 80, servingLabel: 'porzione' }],
  ['Gnocchi di patate', 'Potato gnocchi', 'pasta', 150, 3.5, 32, 0.5, 0.4, 0.1, 1.8, 0.8, { serving: 150, servingLabel: 'porzione' }],
  ['Riso bianco (crudo)', 'White rice (raw)', 'cereals', 355, 7.0, 79, 0.2, 0.6, 0.2, 1.2, 0, { serving: 80, servingLabel: 'porzione' }],
  ['Riso bianco (cotto)', 'White rice (cooked)', 'cereals', 130, 2.7, 27.8, 0.1, 0.3, 0.1, 0.4, 0, { serving: 180, servingLabel: 'piatto' }],
  ['Riso integrale (crudo)', 'Brown rice (raw)', 'cereals', 362, 7.9, 73.7, 0.9, 2.9, 0.6, 3.5, 0, { serving: 80, servingLabel: 'porzione' }],
  ['Couscous (crudo)', 'Couscous (dry)', 'cereals', 358, 12.8, 72.4, 0.5, 0.6, 0.1, 5.0, 0.03, { serving: 70, servingLabel: 'porzione' }],
  ['Farina di mais per polenta', 'Cornmeal (polenta)', 'cereals', 355, 7.1, 75.6, 0.6, 1.8, 0.3, 3.9, 0.01, { serving: 70, servingLabel: 'porzione' }],
  ['Farina di grano tenero 00', 'Wheat flour type 00', 'cereals', 343, 11, 71, 1.5, 1.2, 0.2, 2.2, 0],
  ['Fiocchi d\'avena', 'Rolled oats', 'cereals', 372, 13.5, 58.7, 1.0, 7.0, 1.3, 10, 0.01, { serving: 40, servingLabel: 'porzione' }],
  ['Corn flakes', 'Corn flakes', 'cereals', 378, 7.0, 84, 8.0, 0.9, 0.2, 3.0, 1.1, { serving: 30, servingLabel: 'porzione' }],
  ['Muesli', 'Muesli', 'cereals', 365, 10, 60, 18, 7.5, 1.5, 8.0, 0.1, { serving: 45, servingLabel: 'porzione' }],
  ['Pane comune', 'White bread (Italian)', 'bread', 275, 9.0, 56, 1.5, 1.0, 0.2, 2.7, 1.3, { piece: 50, serving: 50, servingLabel: 'fetta' }],
  ['Pane integrale', 'Wholemeal bread', 'bread', 250, 9.5, 45, 2.5, 2.5, 0.4, 6.5, 1.2, { piece: 40, serving: 40, servingLabel: 'fetta' }],
  ['Pane in cassetta', 'Sandwich bread', 'bread', 265, 8.5, 48, 4.5, 3.5, 0.6, 3.0, 1.2, { piece: 25, serving: 25, servingLabel: 'fetta' }],
  ['Fette biscottate', 'Rusks', 'bread', 410, 11.5, 74, 6.0, 6.5, 1.0, 4.0, 1.3, { piece: 9 }],
  ['Grissini', 'Breadsticks', 'bread', 411, 12, 70, 3.0, 8.5, 1.5, 3.5, 2.0, { piece: 5 }],
  ['Cracker salati', 'Salted crackers', 'bread', 426, 10, 70, 2.5, 11, 1.5, 3.5, 2.2, { serving: 25, servingLabel: 'pacchetto' }],
  ['Piadina', 'Piadina flatbread', 'bread', 330, 8.0, 51, 1.5, 10, 4.0, 2.0, 1.5, { piece: 110 }],
  ['Taralli', 'Taralli', 'snacks', 473, 9.5, 62, 2.0, 20, 3.0, 3.5, 2.0, { serving: 30, servingLabel: 'porzione' }],

  // ---------------------------------------------------------------- carne e salumi
  ['Petto di pollo (crudo)', 'Chicken breast (raw)', 'meat', 110, 23, 0, 0, 1.9, 0.5, 0, 0.15, { serving: 120, servingLabel: 'porzione', cholesterol: 60 }],
  ['Petto di pollo ai ferri', 'Grilled chicken breast', 'meat', 165, 31, 0, 0, 3.6, 1.0, 0, 0.18, { serving: 120, servingLabel: 'porzione', cholesterol: 85 }],
  ['Petto di tacchino (crudo)', 'Turkey breast (raw)', 'meat', 107, 24, 0, 0, 1.2, 0.3, 0, 0.15, { serving: 120, servingLabel: 'porzione' }],
  ['Manzo magro (crudo)', 'Lean beef (raw)', 'meat', 131, 21.5, 0, 0, 5.0, 2.0, 0, 0.15, { serving: 120, servingLabel: 'porzione', cholesterol: 60 }],
  ['Macinato di manzo 15% grassi (crudo)', 'Ground beef 15% fat (raw)', 'meat', 212, 18.6, 0, 0, 15, 5.9, 0, 0.17, { serving: 100, servingLabel: 'porzione', cholesterol: 68 }],
  ['Hamburger di manzo (cotto)', 'Beef patty (cooked)', 'meat', 253, 25, 0, 0, 17, 6.7, 0, 0.2, { piece: 100 }],
  ['Lonza di maiale (cruda)', 'Pork loin (raw)', 'meat', 145, 21, 0, 0, 6.8, 2.4, 0, 0.13, { serving: 120, servingLabel: 'porzione' }],
  ['Salsiccia di maiale (cruda)', 'Pork sausage (raw)', 'meat', 289, 15.5, 0.5, 0.5, 25, 9.0, 0, 2.0, { piece: 100 }],
  ['Wurstel', 'Frankfurter', 'meat', 270, 13, 2.0, 1.0, 23, 8.5, 0, 2.3, { piece: 50 }],
  ['Prosciutto crudo', 'Cured ham (prosciutto crudo)', 'meat', 248, 26, 0, 0, 16, 5.5, 0, 5.0, { serving: 50, servingLabel: 'porzione' }],
  ['Prosciutto cotto', 'Cooked ham', 'meat', 145, 19.5, 1.0, 0.8, 7.0, 2.4, 0, 2.0, { serving: 50, servingLabel: 'porzione' }],
  ['Bresaola', 'Bresaola', 'meat', 151, 32, 0, 0, 2.6, 1.0, 0, 4.4, { serving: 50, servingLabel: 'porzione' }],
  ['Salame', 'Salami', 'meat', 405, 26, 1.0, 0.5, 33, 12, 0, 4.5, { serving: 30, servingLabel: 'porzione' }],
  ['Mortadella', 'Mortadella', 'meat', 300, 15, 1.5, 0.5, 26, 9.5, 0, 2.3, { serving: 50, servingLabel: 'porzione' }],

  // ---------------------------------------------------------------- pesce
  ['Salmone (crudo)', 'Salmon (raw)', 'fish', 205, 20.4, 0, 0, 13.4, 3.1, 0, 0.15, { serving: 150, servingLabel: 'filetto', cholesterol: 55 }],
  ['Tonno sott\'olio (sgocciolato)', 'Tuna in oil (drained)', 'fish', 192, 29, 0, 0, 8.2, 1.5, 0, 0.9, { serving: 52, servingLabel: 'scatoletta' }],
  ['Tonno al naturale (sgocciolato)', 'Tuna in water (drained)', 'fish', 112, 26, 0, 0, 0.8, 0.2, 0, 0.9, { serving: 52, servingLabel: 'scatoletta' }],
  ['Merluzzo (crudo)', 'Cod (raw)', 'fish', 80, 18, 0, 0, 0.7, 0.1, 0, 0.15, { serving: 150, servingLabel: 'filetto' }],
  ['Orata o branzino (crudo)', 'Sea bream or sea bass (raw)', 'fish', 114, 19.5, 0, 0, 4.0, 1.0, 0, 0.2, { serving: 150, servingLabel: 'filetto' }],
  ['Sgombro (crudo)', 'Mackerel (raw)', 'fish', 200, 18.6, 0, 0, 13.9, 3.3, 0, 0.23, { serving: 150, servingLabel: 'filetto' }],
  ['Gamberi (crudi)', 'Shrimp (raw)', 'fish', 85, 20, 0.9, 0, 0.5, 0.1, 0, 0.3, { serving: 100, servingLabel: 'porzione', cholesterol: 150 }],
  ['Sushi nigiri al salmone', 'Salmon nigiri sushi', 'fish', 150, 7.0, 24, 4.0, 3.0, 0.6, 0.4, 0.8, { piece: 30 }],

  // ---------------------------------------------------------------- uova, latte, latticini
  ['Uovo intero', 'Whole egg', 'dairy', 143, 12.6, 0.7, 0.4, 9.5, 3.1, 0, 0.36, { piece: 55, cholesterol: 372 }],
  ['Albume d\'uovo', 'Egg white', 'dairy', 50, 10.9, 0.7, 0.7, 0.2, 0, 0, 0.42, { piece: 33 }],
  ['Latte intero', 'Whole milk', 'dairy', 64, 3.3, 4.9, 4.9, 3.6, 2.5, 0, 0.1, { ml: true, density: 1.03, serving: 250, servingLabel: 'tazza' }],
  ['Latte parzialmente scremato', 'Semi-skimmed milk', 'dairy', 46, 3.4, 5.0, 5.0, 1.6, 1.0, 0, 0.1, { ml: true, density: 1.03, serving: 250, servingLabel: 'tazza' }],
  ['Latte scremato', 'Skimmed milk', 'dairy', 34, 3.4, 5.0, 5.0, 0.1, 0.1, 0, 0.1, { ml: true, density: 1.03, serving: 250, servingLabel: 'tazza' }],
  ['Yogurt bianco intero', 'Plain whole yogurt', 'dairy', 66, 3.8, 4.7, 4.7, 3.5, 2.3, 0, 0.12, { serving: 125, servingLabel: 'vasetto' }],
  ['Yogurt greco 0% grassi', 'Greek yogurt 0% fat', 'dairy', 56, 10, 3.5, 3.5, 0.2, 0.1, 0, 0.1, { serving: 170, servingLabel: 'vasetto' }],
  ['Yogurt greco intero', 'Greek yogurt full fat', 'dairy', 93, 9.0, 3.0, 3.0, 5.0, 3.4, 0, 0.1, { serving: 170, servingLabel: 'vasetto' }],
  ['Burro', 'Butter', 'dairy', 743, 0.7, 0.6, 0.6, 82, 54, 0, 0.02, { density: 0.91, serving: 10, servingLabel: 'noce' }],
  ['Panna da cucina', 'Cooking cream', 'dairy', 204, 2.5, 3.5, 3.5, 20, 13, 0, 0.1, { density: 1.0, serving: 50, servingLabel: 'porzione' }],
  ['Mozzarella vaccina', 'Cow\'s milk mozzarella', 'cheese', 242, 18, 1.0, 1.0, 18.5, 12, 0, 0.5, { serving: 125, servingLabel: 'mozzarella' }],
  ['Mozzarella di bufala', 'Buffalo mozzarella', 'cheese', 288, 16.7, 0.4, 0.4, 24.4, 16, 0, 0.5, { serving: 125, servingLabel: 'mozzarella' }],
  ['Parmigiano Reggiano', 'Parmigiano Reggiano', 'cheese', 390, 33, 0, 0, 28.4, 19, 0, 1.6, { serving: 10, servingLabel: 'cucchiaio grattugiato' }],
  ['Grana Padano', 'Grana Padano', 'cheese', 393, 33, 0, 0, 29, 18, 0, 1.5, { serving: 10, servingLabel: 'cucchiaio grattugiato' }],
  ['Pecorino Romano', 'Pecorino Romano', 'cheese', 390, 26, 0, 0, 32, 21, 0, 4.8, { serving: 10, servingLabel: 'cucchiaio grattugiato' }],
  ['Ricotta vaccina', 'Cow\'s milk ricotta', 'cheese', 138, 8.5, 3.5, 3.5, 10, 6.8, 0, 0.25, { serving: 100, servingLabel: 'porzione' }],
  ['Stracchino', 'Stracchino', 'cheese', 280, 17, 0, 0, 23.5, 16, 0, 1.1, { serving: 100, servingLabel: 'porzione' }],
  ['Gorgonzola', 'Gorgonzola', 'cheese', 328, 19, 0, 0, 28, 19, 0, 1.9, { serving: 50, servingLabel: 'porzione' }],
  ['Emmental', 'Emmental', 'cheese', 382, 28, 0, 0, 30, 19, 0, 0.4, { serving: 30, servingLabel: 'fetta' }],
  ['Feta', 'Feta', 'cheese', 265, 14.2, 4.1, 4.1, 21.3, 15, 0, 2.8, { serving: 50, servingLabel: 'porzione' }],
  ['Formaggio fresco spalmabile', 'Cream cheese', 'cheese', 228, 5.4, 4.3, 4.3, 21, 14, 0, 0.75, { serving: 30, servingLabel: 'porzione' }],

  // ---------------------------------------------------------------- frutta
  ['Mela', 'Apple', 'fruit', 53, 0.3, 11.4, 10.4, 0.2, 0, 2.4, 0, { piece: 170 }],
  ['Banana', 'Banana', 'fruit', 89, 1.1, 20.2, 12.2, 0.3, 0.1, 2.6, 0, { piece: 120 }],
  ['Arancia', 'Orange', 'fruit', 47, 0.9, 9.4, 9.4, 0.1, 0, 2.4, 0, { piece: 150 }],
  ['Mandarino', 'Mandarin', 'fruit', 53, 0.8, 11.5, 10.6, 0.3, 0, 1.8, 0, { piece: 70 }],
  ['Pera', 'Pear', 'fruit', 57, 0.4, 12.1, 9.8, 0.1, 0, 3.1, 0, { piece: 170 }],
  ['Pesca', 'Peach', 'fruit', 39, 0.9, 8.0, 8.0, 0.3, 0, 1.5, 0, { piece: 150 }],
  ['Albicocca', 'Apricot', 'fruit', 48, 1.4, 9.1, 9.0, 0.4, 0, 2.0, 0, { piece: 35 }],
  ['Fragole', 'Strawberries', 'fruit', 32, 0.7, 5.7, 4.9, 0.3, 0, 2.0, 0, { serving: 150, servingLabel: 'coppetta' }],
  ['Mirtilli', 'Blueberries', 'fruit', 57, 0.7, 12.1, 10, 0.3, 0, 2.4, 0, { serving: 80, servingLabel: 'manciata' }],
  ['Ciliegie', 'Cherries', 'fruit', 63, 1.1, 13.9, 12.8, 0.2, 0, 2.1, 0, { serving: 150, servingLabel: 'coppetta' }],
  ['Uva', 'Grapes', 'fruit', 69, 0.7, 17.2, 15.5, 0.2, 0.1, 0.9, 0, { serving: 150, servingLabel: 'grappolo' }],
  ['Kiwi', 'Kiwi', 'fruit', 61, 1.1, 11.7, 9.0, 0.5, 0, 3.0, 0, { piece: 75 }],
  ['Ananas', 'Pineapple', 'fruit', 50, 0.5, 11.7, 9.9, 0.1, 0, 1.4, 0, { serving: 150, servingLabel: 'fetta' }],
  ['Anguria', 'Watermelon', 'fruit', 30, 0.6, 7.2, 6.2, 0.2, 0, 0.4, 0, { serving: 300, servingLabel: 'fetta' }],
  ['Melone', 'Melon', 'fruit', 34, 0.8, 7.3, 7.3, 0.2, 0, 0.9, 0, { serving: 200, servingLabel: 'fetta' }],
  ['Avocado', 'Avocado', 'fruit', 161, 2.0, 1.8, 0.7, 14.7, 2.1, 6.7, 0, { piece: 150 }],
  ['Datteri secchi', 'Dried dates', 'fruit', 297, 2.5, 67, 63, 0.4, 0, 8.0, 0, { piece: 8 }],
  ['Mandorle', 'Almonds', 'snacks', 579, 21, 9.1, 4.4, 49.9, 3.8, 12.5, 0, { serving: 30, servingLabel: 'manciata' }],
  ['Noci', 'Walnuts', 'snacks', 654, 15.2, 7.0, 2.6, 65.2, 6.1, 6.7, 0, { serving: 30, servingLabel: 'manciata' }],
  ['Nocciole', 'Hazelnuts', 'snacks', 628, 15, 7.0, 4.3, 60.8, 4.5, 9.7, 0, { serving: 30, servingLabel: 'manciata' }],
  ['Arachidi tostate', 'Roasted peanuts', 'snacks', 585, 24, 13, 4.9, 49.7, 6.9, 8.0, 0.02, { serving: 30, servingLabel: 'manciata' }],
  ['Pistacchi', 'Pistachios', 'snacks', 560, 20, 16.6, 7.7, 45, 5.9, 10.6, 0, { serving: 30, servingLabel: 'manciata' }],
  ['Burro di arachidi', 'Peanut butter', 'condiments', 600, 25, 14, 9.0, 50, 10, 6.0, 1.1, { serving: 15, servingLabel: 'cucchiaio' }],

  // ---------------------------------------------------------------- verdura
  ['Pomodori', 'Tomatoes', 'vegetables', 18, 0.9, 2.7, 2.6, 0.2, 0, 1.2, 0.01, { piece: 120 }],
  ['Insalata (lattuga)', 'Lettuce', 'vegetables', 15, 1.4, 1.6, 0.8, 0.2, 0, 1.3, 0.07, { serving: 80, servingLabel: 'porzione' }],
  ['Rucola', 'Rocket', 'vegetables', 25, 2.6, 2.1, 2.0, 0.7, 0.1, 1.6, 0.07, { serving: 50, servingLabel: 'porzione' }],
  ['Spinaci', 'Spinach', 'vegetables', 23, 2.9, 1.4, 0.4, 0.4, 0.1, 2.2, 0.2, { serving: 200, servingLabel: 'porzione' }],
  ['Zucchine', 'Courgettes', 'vegetables', 17, 1.2, 2.1, 1.7, 0.3, 0.1, 1.0, 0.02, { piece: 200 }],
  ['Carote', 'Carrots', 'vegetables', 41, 0.9, 6.8, 4.7, 0.2, 0, 2.8, 0.17, { piece: 80 }],
  ['Peperoni', 'Bell peppers', 'vegetables', 26, 1.0, 3.9, 3.9, 0.3, 0, 2.1, 0.01, { piece: 160 }],
  ['Melanzane', 'Aubergine', 'vegetables', 25, 1.0, 2.9, 2.9, 0.2, 0, 3.0, 0.01, { piece: 300 }],
  ['Broccoli', 'Broccoli', 'vegetables', 34, 2.8, 4.0, 1.7, 0.4, 0.1, 2.6, 0.08, { serving: 200, servingLabel: 'porzione' }],
  ['Cavolfiore', 'Cauliflower', 'vegetables', 25, 1.9, 3.0, 1.9, 0.3, 0.1, 2.0, 0.08, { serving: 200, servingLabel: 'porzione' }],
  ['Fagiolini', 'Green beans', 'vegetables', 31, 1.8, 4.3, 3.3, 0.2, 0, 2.7, 0.02, { serving: 200, servingLabel: 'porzione' }],
  ['Cipolla', 'Onion', 'vegetables', 40, 1.1, 7.6, 4.2, 0.1, 0, 1.7, 0.01, { piece: 110 }],
  ['Funghi champignon', 'Button mushrooms', 'vegetables', 22, 3.1, 2.3, 2.0, 0.3, 0.1, 1.0, 0.01, { serving: 150, servingLabel: 'porzione' }],
  ['Cetrioli', 'Cucumber', 'vegetables', 15, 0.7, 3.1, 1.7, 0.1, 0, 0.5, 0.01, { piece: 200 }],
  ['Finocchio', 'Fennel', 'vegetables', 31, 1.2, 4.2, 3.9, 0.2, 0.1, 3.1, 0.13, { piece: 250 }],
  ['Zucca', 'Pumpkin', 'vegetables', 26, 1.0, 6.0, 2.8, 0.1, 0.1, 0.5, 0, { serving: 200, servingLabel: 'porzione' }],
  ['Piselli', 'Peas', 'vegetables', 81, 5.4, 9.4, 5.7, 0.4, 0.1, 5.1, 0.01, { serving: 150, servingLabel: 'porzione' }],
  ['Patate', 'Potatoes', 'vegetables', 77, 2.0, 15.3, 0.8, 0.1, 0, 2.2, 0.01, { piece: 170 }],
  ['Minestrone di verdure', 'Vegetable minestrone', 'ready_meals', 44, 1.8, 6.0, 2.0, 1.0, 0.2, 2.0, 0.6, { serving: 300, servingLabel: 'piatto' }],

  // ---------------------------------------------------------------- legumi
  ['Ceci secchi', 'Dried chickpeas', 'legumes', 363, 20.5, 50.8, 10.7, 6.0, 0.6, 12.2, 0.06, { serving: 50, servingLabel: 'porzione' }],
  ['Ceci lessati', 'Cooked chickpeas', 'legumes', 155, 8.9, 19.8, 4.8, 2.6, 0.3, 7.6, 0.02, { serving: 150, servingLabel: 'porzione' }],
  ['Lenticchie secche', 'Dried lentils', 'legumes', 340, 24.6, 52.7, 2.0, 1.1, 0.2, 10.7, 0.01, { serving: 50, servingLabel: 'porzione' }],
  ['Lenticchie lessate', 'Cooked lentils', 'legumes', 116, 9.0, 12.2, 1.8, 0.4, 0.1, 7.9, 0.01, { serving: 150, servingLabel: 'porzione' }],
  ['Fagioli borlotti lessati', 'Cooked borlotti beans', 'legumes', 125, 9.3, 15.9, 0.5, 0.5, 0.1, 8.6, 0.01, { serving: 150, servingLabel: 'porzione' }],
  ['Fagioli cannellini lessati', 'Cooked cannellini beans', 'legumes', 115, 8.0, 16, 0.5, 0.6, 0.1, 7.0, 0.3, { serving: 150, servingLabel: 'porzione' }],
  ['Tofu', 'Tofu', 'legumes', 82, 8.1, 1.6, 0.6, 4.8, 0.7, 0.3, 0.02, { serving: 100, servingLabel: 'porzione' }],
  ['Hummus di ceci', 'Hummus', 'legumes', 163, 7.9, 8.3, 0.3, 9.6, 1.4, 6.0, 0.95, { serving: 30, servingLabel: 'cucchiaio abbondante' }],

  // ---------------------------------------------------------------- condimenti
  ['Olio extravergine d\'oliva', 'Extra virgin olive oil', 'condiments', 899, 0, 0, 0, 99.9, 14, 0, 0, { density: 0.916, serving: 10, servingLabel: 'cucchiaio' }],
  ['Olio di semi di girasole', 'Sunflower oil', 'condiments', 899, 0, 0, 0, 99.9, 10.3, 0, 0, { density: 0.92, serving: 10, servingLabel: 'cucchiaio' }],
  ['Zucchero', 'Sugar', 'condiments', 400, 0, 100, 100, 0, 0, 0, 0, { density: 0.85, serving: 5, servingLabel: 'cucchiaino' }],
  ['Miele', 'Honey', 'condiments', 326, 0.4, 81, 81, 0, 0, 0.2, 0.01, { density: 1.42, serving: 10, servingLabel: 'cucchiaino' }],
  ['Confettura di frutta', 'Fruit jam', 'condiments', 245, 0.4, 60, 58, 0.1, 0, 1.0, 0.02, { serving: 20, servingLabel: 'cucchiaio' }],
  ['Crema spalmabile nocciole e cacao', 'Hazelnut cocoa spread', 'sweets', 539, 6.3, 57.5, 56.3, 30.9, 10.6, 0, 0.11, { serving: 15, servingLabel: 'cucchiaio' }],
  ['Maionese', 'Mayonnaise', 'condiments', 685, 1.1, 1.5, 1.3, 75, 6.0, 0, 1.4, { serving: 15, servingLabel: 'cucchiaio' }],
  ['Ketchup', 'Ketchup', 'condiments', 102, 1.2, 23.2, 22.8, 0.1, 0, 0.3, 1.8, { serving: 15, servingLabel: 'cucchiaio' }],
  ['Passata di pomodoro', 'Tomato passata', 'condiments', 33, 1.4, 5.0, 4.5, 0.2, 0, 1.5, 0.03, { serving: 100, servingLabel: 'porzione' }],
  ['Pesto alla genovese', 'Genoese pesto', 'condiments', 451, 5.5, 5.0, 2.0, 45, 6.5, 2.0, 2.8, { serving: 30, servingLabel: 'porzione' }],
  ['Aceto balsamico', 'Balsamic vinegar', 'condiments', 88, 0.5, 17, 15, 0, 0, 0, 0.06, { ml: true, density: 1.2, serving: 10, servingLabel: 'cucchiaio' }],
  ['Salsa di soia', 'Soy sauce', 'condiments', 57, 8.0, 4.9, 0.4, 0.6, 0.1, 0.8, 14.5, { ml: true, density: 1.1, serving: 15, servingLabel: 'cucchiaio' }],
  ['Sale da cucina', 'Table salt', 'condiments', 0, 0, 0, 0, 0, 0, 0, 100, { serving: 1, servingLabel: 'pizzico' }],

  // ---------------------------------------------------------------- dolci e snack
  ['Biscotti frollini', 'Shortbread biscuits', 'sweets', 467, 6.6, 69, 24, 17, 8.1, 3.5, 0.58, { piece: 10 }],
  ['Cornetto semplice', 'Plain croissant', 'sweets', 406, 8.2, 43.2, 11.3, 21, 11.7, 2.6, 1.2, { piece: 55 }],
  ['Cioccolato fondente 70%', 'Dark chocolate 70%', 'sweets', 566, 9.5, 34, 29, 41, 24, 11, 0.02, { serving: 20, servingLabel: 'quadretti' }],
  ['Cioccolato al latte', 'Milk chocolate', 'sweets', 535, 7.6, 56, 51.5, 29.7, 18.5, 3.4, 0.2, { serving: 20, servingLabel: 'quadretti' }],
  ['Gelato alla crema', 'Vanilla ice cream', 'sweets', 207, 3.5, 22.9, 21.2, 11, 6.8, 0.7, 0.2, { serving: 80, servingLabel: 'coppetta' }],
  ['Barretta ai cereali', 'Cereal bar', 'snacks', 402, 6.0, 65, 28, 12, 4.0, 5.0, 0.4, { piece: 25 }],
  ['Patatine in busta', 'Potato crisps', 'snacks', 536, 6.6, 49, 0.3, 34.6, 3.1, 4.4, 1.3, { serving: 25, servingLabel: 'pacchetto' }],

  // ---------------------------------------------------------------- fast food e piatti pronti
  ['Pizza margherita', 'Margherita pizza', 'fast_food', 252, 11, 33, 3.0, 8.0, 3.5, 2.0, 1.4, { serving: 330, servingLabel: 'pizza intera' }],
  ['Patatine fritte', 'French fries', 'fast_food', 312, 3.4, 37.2, 0.3, 15, 2.3, 3.8, 0.53, { serving: 120, servingLabel: 'porzione media' }],
  ['Hamburger (panino)', 'Hamburger sandwich', 'fast_food', 254, 12.5, 30, 6.0, 9.0, 3.5, 1.5, 1.2, { piece: 100 }],
  ['Lasagne alla bolognese', 'Lasagne bolognese', 'ready_meals', 149, 8.0, 14, 3.0, 6.5, 3.0, 1.0, 0.8, { serving: 300, servingLabel: 'porzione' }],

  // ---------------------------------------------------------------- bevande
  ['Caffè espresso', 'Espresso', 'beverages', 9, 0.1, 1.7, 0, 0.2, 0.1, 0, 0.04, { ml: true, density: 1.0, serving: 30, servingLabel: 'tazzina' }],
  ['Cappuccino', 'Cappuccino', 'beverages', 40, 2.2, 3.3, 3.3, 2.0, 1.3, 0, 0.07, { ml: true, density: 1.0, serving: 150, servingLabel: 'tazza' }],
  ['Tè (senza zucchero)', 'Tea (unsweetened)', 'beverages', 1, 0, 0.3, 0, 0, 0, 0, 0, { ml: true, density: 1.0, serving: 250, servingLabel: 'tazza' }],
  ['Succo d\'arancia 100%', 'Orange juice 100%', 'beverages', 45, 0.7, 10.2, 8.4, 0.2, 0, 0.2, 0, { ml: true, density: 1.04, serving: 200, servingLabel: 'bicchiere' }],
  ['Bevanda tipo cola', 'Cola drink', 'beverages', 42, 0, 10.6, 10.6, 0, 0, 0, 0, { ml: true, density: 1.04, serving: 330, servingLabel: 'lattina' }],
  ['Bevanda tipo cola senza zucchero', 'Cola drink, sugar free', 'beverages', 0.3, 0, 0, 0, 0, 0, 0, 0.02, { ml: true, density: 1.0, serving: 330, servingLabel: 'lattina' }],
  ['Birra chiara', 'Lager beer', 'beverages', 43, 0.5, 3.6, 0.3, 0, 0, 0, 0.01, { ml: true, density: 1.01, serving: 330, servingLabel: 'bottiglia' }],
  ['Vino rosso', 'Red wine', 'beverages', 85, 0.1, 2.6, 0.6, 0, 0, 0, 0.01, { ml: true, density: 0.99, serving: 150, servingLabel: 'bicchiere' }],
  ['Vino bianco', 'White wine', 'beverages', 82, 0.1, 2.6, 1.0, 0, 0, 0, 0.01, { ml: true, density: 0.99, serving: 150, servingLabel: 'bicchiere' }],
  ['Bevanda di soia non zuccherata', 'Soy drink, unsweetened', 'beverages', 33, 3.3, 0.2, 0.2, 1.8, 0.3, 0.6, 0.1, { ml: true, density: 1.03, serving: 250, servingLabel: 'tazza' }],
  ['Bevanda d\'avena', 'Oat drink', 'beverages', 46, 1.0, 6.7, 4.0, 1.5, 0.2, 0.8, 0.1, { ml: true, density: 1.03, serving: 250, servingLabel: 'tazza' }],
  ['Proteine del siero in polvere', 'Whey protein powder', 'other', 389, 78, 8.0, 5.0, 5.0, 3.0, 0, 0.5, { serving: 30, servingLabel: 'misurino' }],
];
