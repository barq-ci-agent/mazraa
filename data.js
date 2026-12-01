/* ===== بيانات اللعبة: محاصيل، حيوانات، مصانع، أهداف ===== */
export const SEASONS = [
  { n: 'ربيع', i: '🌸', ground: 0x86b86a, tree: 'spring' },
  { n: 'صيف', i: '☀️', ground: 0x9cbf4f, tree: 'summer' },
  { n: 'خريف', i: '🍂', ground: 0xc2a257, tree: 'fall' },
  { n: 'شتاء', i: '❄️', ground: 0xdfe9ee, tree: 'winter' }
];
export const WEATHER = { sun: { n: 'صحو', i: '☀️' }, cloud: { n: 'غيم', i: '⛅' }, rain: { n: 'مطر', i: '🌧️' } };

// grow: ثواني حقيقية، best: الفصل المناسب
export const CROPS = {
  wheat: { n: 'قمح', i: '🌾', lvl: 1, seed: 20, grow: 45, xp: 5, best: 3 },
  carrot: { n: 'جزر', i: '🥕', lvl: 1, seed: 25, grow: 75, xp: 7, best: 3 },
  turnip: { n: 'لفت', i: '🥬', lvl: 2, seed: 35, grow: 120, xp: 9, best: 2 },
  corn: { n: 'ذرة', i: '🌽', lvl: 3, seed: 60, grow: 240, xp: 15, best: 1 },
  tomato: { n: 'طماطم', i: '🍅', lvl: 4, seed: 90, grow: 360, xp: 22, best: 1 },
  strawberry: { n: 'فراولة', i: '🍓', lvl: 5, seed: 130, grow: 540, xp: 32, best: 0 },
  pumpkin: { n: 'قرع', i: '🎃', lvl: 6, seed: 180, grow: 720, xp: 42, best: 2 },
  melon: { n: 'بطيخ', i: '🍉', lvl: 8, seed: 260, grow: 900, xp: 55, best: 1 }
};
export const ITEMS = {
  wheat: { n: 'قمح', i: '🌾', p: 38, e: 3 }, carrot: { n: 'جزر', i: '🥕', p: 50, e: 4 }, turnip: { n: 'لفت', i: '🥬', p: 72, e: 4 },
  corn: { n: 'ذرة', i: '🌽', p: 130, e: 6 }, tomato: { n: 'طماطم', i: '🍅', p: 200, e: 6 }, strawberry: { n: 'فراولة', i: '🍓', p: 310, e: 8 },
  pumpkin: { n: 'قرع', i: '🎃', p: 440, e: 8 }, melon: { n: 'بطيخ', i: '🍉', p: 650, e: 10 },
  egg: { n: 'بيض', i: '🥚', p: 60, e: 5 }, milk: { n: 'لبن بقري', i: '🥛', p: 140, e: 8 }, bmilk: { n: 'لبن جاموسي', i: '🍼', p: 230, e: 10 },
  bread: { n: 'عيش بلدي', i: '🍞', p: 165, e: 12 }, fatir: { n: 'فطير مشلتت', i: '🥞', p: 520, e: 22 },
  cheese: { n: 'جبنة بيضاء', i: '🧀', p: 380, e: 14 }, cream: { n: 'قشطة', i: '🍯', p: 640, e: 16 },
  jcarrot: { n: 'عصير جزر', i: '🧃', p: 220, e: 10 }, jstraw: { n: 'عصير فراولة', i: '🍹', p: 1050, e: 14 }, jmelon: { n: 'عصير بطيخ', i: '🥤', p: 1500, e: 16 },
  sauce: { n: 'صلصة طماطم', i: '🥫', p: 760, e: 12 }, grilled: { n: 'ذرة مشوية', i: '🌽', p: 600, e: 14 }, soup: { n: 'شوربة قرع', i: '🍲', p: 1100, e: 20 }
};
export const ANIMALS = {
  chick: { n: 'دجاجة', i: '🐔', lvl: 1, price: 80, feed: 4, time: 100, out: 'egg', xp: 4, scale: 0.2 },
  cow: { n: 'بقرة', i: '🐄', lvl: 4, price: 500, feed: 12, time: 200, out: 'milk', xp: 10, scale: 0.26 },
  buff: { n: 'جاموسة', i: '🐃', lvl: 8, price: 1300, feed: 25, time: 300, out: 'bmilk', xp: 18, scale: 0.28 }
};
// مصانع الإنتاج
export const BUILDINGS = {
  bakery: { n: 'مخبز', i: '🥖', lvl: 3, price: 800, x: -5.2, z: -5.2, wall: 0xe8c48a, roof: 0xb5532f },
  dairy: { n: 'معمل ألبان', i: '🧀', lvl: 5, price: 1800, x: -1.7, z: -5.2, wall: 0xf1ede0, roof: 0x3f78a8 },
  juice: { n: 'معصرة عصير', i: '🧃', lvl: 6, price: 3000, x: 1.8, z: -5.2, wall: 0xd9e8a6, roof: 0x7a4aa8 },
  kitchen: { n: 'مطبخ', i: '🍲', lvl: 9, price: 5000, x: 5.3, z: -5.2, wall: 0xf0c2b0, roof: 0x9a3030 }
};
export const RECIPES = [
  { id: 'bread', b: 'bakery', lvl: 3, need: { wheat: 3 }, time: 60, xp: 10 },
  { id: 'fatir', b: 'bakery', lvl: 7, need: { wheat: 2, egg: 2, milk: 1 }, time: 180, xp: 30 },
  { id: 'cheese', b: 'dairy', lvl: 5, need: { milk: 2 }, time: 120, xp: 18 },
  { id: 'cream', b: 'dairy', lvl: 8, need: { bmilk: 2 }, time: 180, xp: 32 },
  { id: 'jcarrot', b: 'juice', lvl: 6, need: { carrot: 3 }, time: 90, xp: 14 },
  { id: 'jstraw', b: 'juice', lvl: 9, need: { strawberry: 3 }, time: 240, xp: 40 },
  { id: 'jmelon', b: 'juice', lvl: 12, need: { melon: 2 }, time: 300, xp: 55 },
  { id: 'grilled', b: 'kitchen', lvl: 9, need: { corn: 4 }, time: 150, xp: 28 },
  { id: 'sauce', b: 'kitchen', lvl: 10, need: { tomato: 3 }, time: 200, xp: 34 },
  { id: 'soup', b: 'kitchen', lvl: 11, need: { pumpkin: 2, carrot: 1 }, time: 300, xp: 50 }
];
export const EQUIP = {
  well: { n: 'بئر مياه', i: '🪣', lvl: 2, price: 600, d: 'السقي بيبقى من غير تعب (من غير طاقة).' },
  tractor: { n: 'تراكتور', i: '🚜', lvl: 5, price: 4500, d: 'كل ضغطة بتشتغل على ٤ قطع أرض مع بعض بطاقة واحدة.' },
  sprinkler: { n: 'ري بالتنقيط', i: '💦', lvl: 7, price: 9000, gem: 12, d: 'كل الأرض بتفضل مسقية لوحدها.' }
};
export const MAX_PLOTS = 30, COLS = 6;
export const plotCost = n => Math.round(120 * Math.pow(1.28, n - 9));
export const plotLvl = n => 1 + Math.floor((n - 9) / 2.2);
export const storeCap = u => 60 + u * 40;
export const storeUpCost = u => 500 + u * 700;
export const penCap = u => 4 + u * 2;
export const penUpCost = u => 900 + u * 1200;
export const xpNeed = L => 40 * L + 10 * L * L;
export const maxEnergy = L => 30 + 2 * (L - 1);

// أهداف تمشّيك خطوة خطوة
export const GOALS = [
  { t: 'اِحرث أرضك وازرع ٣ بذور', n: 3, k: 'planted', r: { c: 60, xp: 10 } },
  { t: 'اِسقي ٣ نباتات', n: 3, k: 'watered', r: { c: 50, xp: 10 } },
  { t: 'اِحصد ٣ مرات', n: 3, k: 'harvested', r: { c: 100, xp: 15 } },
  { t: 'بيع حاجة في السوق', n: 1, k: 'sold', r: { c: 100, g: 1 } },
  { t: 'اِشتري دجاجة من المتجر', n: 1, k: 'bought_chick', r: { c: 120, xp: 15 } },
  { t: 'اِطعم الدجاجة وهات أول بيضة', n: 1, k: 'egg', r: { c: 150, g: 1 } },
  { t: 'وصّل مستوى ٣', n: 3, k: 'level', r: { c: 300, g: 2 } },
  { t: 'ابني مخبز', n: 1, k: 'built_bakery', r: { c: 400, xp: 40 } },
  { t: 'اِخبز ٣ عيش بلدي', n: 3, k: 'crafted_bread', r: { c: 500, g: 2 } },
  { t: 'اِشتري بقرة وهات لبن', n: 1, k: 'milk', r: { c: 600, xp: 60 } },
  { t: 'خلّي معاك ١٥ قطعة أرض', n: 15, k: 'plots', r: { c: 900, g: 3 } },
  { t: 'اِشتري تراكتور', n: 1, k: 'bought_tractor', r: { c: 1200, g: 4 } },
  { t: 'نفّذ ٥ طلبات', n: 5, k: 'orders', r: { c: 2000, g: 5 } },
  { t: 'وصّل مستوى ١٠', n: 10, k: 'level', r: { c: 4000, g: 8 } },
  { t: 'اِحصد ١٠٠ محصول', n: 100, k: 'harvested', r: { c: 6000, g: 10 } }
];
export const NEIGHBORS = [
  { id: 'n1', n: 'عم صلاح', i: '👳', lvl: 12 }, { id: 'n2', n: 'سلمى', i: '👩‍🌾', lvl: 7 }, { id: 'n3', n: 'أحمد', i: '🧑‍🌾', lvl: 9 },
  { id: 'n4', n: 'أم محمود', i: '👵', lvl: 15 }, { id: 'n5', n: 'يوسف', i: '👦', lvl: 4 }, { id: 'n6', n: 'حاجة فاطمة', i: '🧕', lvl: 11 }
];
