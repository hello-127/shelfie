// Qatar fresh food shelf-life matrix (Team Sigma research, "Qatar_Fresh_Food_Shelf_Life_Matrix-v2.xlsx").
// Qualitative: which factors shorten the life of each food category, and its ideal storage temperature.
// Values are the team's research as given; sources are still being added (to check against USDA Handbook 66).
import type { Localized } from '../types';

export type Factor = 'temperature' | 'vibration' | 'humidity' | 'ethylene';
export const FACTORS: Factor[] = ['temperature', 'vibration', 'humidity', 'ethylene'];

/** What the prototype measures today vs. what needs a Round 2 sensor. */
export const FACTOR_STATUS: Record<Factor, 'live' | 'round2'> = {
  temperature: 'live',
  humidity: 'live',
  vibration: 'round2',
  ethylene: 'round2',
};

export interface FoodCategory {
  id: string;
  name: Localized;
  examples: Localized;
  /** Ideal storage temperature, one line per sub-group. */
  idealTemp: Localized[];
  factors: Factor[];
  note: Localized;
  /** Shelfie demo products in this category (product ids). */
  productIds: string[];
}

export const foodMatrix: FoodCategory[] = [
  {
    id: 'berries',
    name: { en: 'Fresh berries', ar: 'التوت الطازج' },
    examples: { en: 'Strawberries, blueberries, raspberries', ar: 'الفراولة، التوت الأزرق، توت العليق' },
    idealTemp: [{ en: '0 °C to 2 °C', ar: 'من 0 إلى 2 °م' }],
    factors: ['temperature', 'vibration', 'humidity'],
    note: {
      en: 'Extremely fragile to road vibration. High humidity causes mould; low humidity causes shrivelling. Not sensitive to ethylene.',
      ar: 'هشّ جدًا أمام اهتزازات الطريق. الرطوبة العالية تسبب العفن، والرطوبة المنخفضة تسبب الذبول. لا يتأثر بالإيثيلين.',
    },
    productIds: [],
  },
  {
    id: 'climacteric',
    name: { en: 'Climacteric fruits', ar: 'الفواكه الكلايمكتيرية (تواصل النضج بعد القطف)' },
    examples: { en: 'Bananas, avocados, tomatoes, apples, mangoes', ar: 'الموز، الأفوكادو، الطماطم، التفاح، المانجو' },
    idealTemp: [
      { en: '7 °C to 13 °C (tropical)', ar: 'من 7 إلى 13 °م (الاستوائية)' },
      { en: '0 °C to 4 °C (apples, stone fruit)', ar: 'من 0 إلى 4 °م (التفاح والفواكه ذات النواة)' },
    ],
    factors: ['temperature', 'vibration', 'humidity', 'ethylene'],
    note: {
      en: 'All 4 apply. Bruising from vibration triggers spikes in internal ethylene, causing rapid self-ripening.',
      ar: 'تنطبق العوامل الأربعة. الكدمات الناتجة عن الاهتزاز ترفع إنتاج الإيثيلين داخل الثمرة، فتنضج بسرعة من تلقاء نفسها.',
    },
    productIds: ['tomato'],
  },
  {
    id: 'non_climacteric',
    name: { en: 'Non-climacteric fruits', ar: 'الفواكه غير الكلايمكتيرية (لا تنضج بعد القطف)' },
    examples: { en: 'Grapes, citrus, watermelon, pineapple', ar: 'العنب، الحمضيات، البطيخ، الأناناس' },
    idealTemp: [
      { en: '0 °C to 2 °C (grapes)', ar: 'من 0 إلى 2 °م (العنب)' },
      { en: '7 °C to 10 °C (citrus, melons)', ar: 'من 7 إلى 10 °م (الحمضيات والبطيخ)' },
    ],
    factors: ['temperature', 'vibration', 'humidity'],
    note: {
      en: 'They do not keep ripening after harvest, so ethylene has little effect unless the concentration is extreme.',
      ar: 'لا تواصل النضج بعد الحصاد، لذا تأثير الإيثيلين عليها ضعيف إلا عند تركيز مرتفع جدًا.',
    },
    productIds: [],
  },
  {
    id: 'leafy',
    name: { en: 'Leafy greens and fresh herbs', ar: 'الخضروات الورقية والأعشاب الطازجة' },
    examples: { en: 'Lettuce, spinach, mint, parsley, coriander', ar: 'الخس، السبانخ، النعناع، البقدونس، الكزبرة' },
    idealTemp: [{ en: '0 °C to 2 °C', ar: 'من 0 إلى 2 °م' }],
    factors: ['temperature', 'vibration', 'humidity', 'ethylene'],
    note: {
      en: 'All 4 apply. Very sensitive to outside ethylene (yellowing) and to low humidity (fast wilting).',
      ar: 'تنطبق العوامل الأربعة. حساسة جدًا للإيثيلين من مصادر خارجية (الاصفرار) وللرطوبة المنخفضة (الذبول السريع).',
    },
    productIds: ['lettuce'],
  },
  {
    id: 'fruiting_veg',
    name: { en: 'Fruiting and flower vegetables', ar: 'الخضروات الثمرية والزهرية' },
    examples: { en: 'Cucumbers, peppers, broccoli, cauliflower', ar: 'الخيار، الفلفل، البروكلي، القرنبيط' },
    idealTemp: [
      { en: '0 °C to 2 °C (broccoli)', ar: 'من 0 إلى 2 °م (البروكلي)' },
      { en: '7 °C to 10 °C (cucumbers, peppers)', ar: 'من 7 إلى 10 °م (الخيار والفلفل)' },
    ],
    factors: ['temperature', 'vibration', 'humidity', 'ethylene'],
    note: {
      en: 'All 4 apply. Outside ethylene makes broccoli yellow and flower, and makes cucumbers pit and soften.',
      ar: 'تنطبق العوامل الأربعة. الإيثيلين من مصادر خارجية يجعل البروكلي يصفرّ ويزهر، ويسبب تنقّر الخيار وليونته.',
    },
    productIds: [],
  },
  {
    id: 'root_bulb',
    name: { en: 'Root and bulb vegetables', ar: 'الخضروات الجذرية والبصلية' },
    examples: { en: 'Carrots, potatoes, onions, garlic', ar: 'الجزر، البطاطس، البصل، الثوم' },
    idealTemp: [
      { en: '0 °C to 2 °C (carrots)', ar: 'من 0 إلى 2 °م (الجزر)' },
      { en: '7 °C to 10 °C (potatoes, onions)', ar: 'من 7 إلى 10 °م (البطاطس والبصل)' },
    ],
    factors: ['temperature', 'humidity', 'ethylene'],
    note: {
      en: 'Robust against normal road vibration, but ethylene makes carrots bitter and potatoes sprout early.',
      ar: 'تتحمل اهتزازات الطريق العادية، لكن الإيثيلين يجعل الجزر مُرًّا ويسبب تبرعم البطاطس مبكرًا.',
    },
    productIds: [],
  },
  {
    id: 'meat',
    name: { en: 'Fresh meat and poultry', ar: 'اللحوم والدواجن الطازجة' },
    examples: { en: 'Chilled beef, lamb, mutton, chicken', ar: 'لحم البقر والضأن والغنم والدجاج المبرّد' },
    idealTemp: [{ en: '−1 °C to 2 °C', ar: 'من −1 إلى 2 °م' }],
    factors: ['temperature', 'humidity'],
    note: {
      en: 'Ethylene has no effect on animal tissue. Low humidity dries the surface; temperature spikes cause fast bacterial growth.',
      ar: 'لا يؤثر الإيثيلين في الأنسجة الحيوانية. الرطوبة المنخفضة تجفف السطح، وارتفاع الحرارة يسرّع نمو البكتيريا.',
    },
    productIds: ['chicken'],
  },
  {
    id: 'seafood',
    name: { en: 'Fresh fish and seafood', ar: 'الأسماك والمأكولات البحرية الطازجة' },
    examples: { en: 'Chilled fish, shrimp, squid, shellfish', ar: 'السمك المبرّد، الروبيان، الحبار، المحار' },
    idealTemp: [{ en: '−1 °C to 1 °C (on melting ice)', ar: 'من −1 إلى 1 °م (على ثلج ذائب)' }],
    factors: ['temperature', 'vibration', 'humidity'],
    note: {
      en: 'Heavy vibration bruises delicate flesh and speeds up enzyme breakdown. Needs near-freezing temperature and high moisture.',
      ar: 'الاهتزاز القوي يكدم اللحم الطري ويسرّع التحلل الإنزيمي. يحتاج إلى حرارة قريبة من التجمد ورطوبة عالية.',
    },
    productIds: [],
  },
  {
    id: 'dairy',
    name: { en: 'Fresh dairy products', ar: 'منتجات الألبان الطازجة' },
    examples: { en: 'Fresh milk, labneh, yogurt, cream, soft cheese', ar: 'الحليب الطازج، اللبنة، الزبادي، القشطة، الجبن الطري' },
    idealTemp: [{ en: '1 °C to 4 °C', ar: 'من 1 إلى 4 °م' }],
    factors: ['temperature'],
    note: {
      en: 'Sealed packaging protects against humidity, vibration and ethylene, so temperature is the only critical factor.',
      ar: 'العبوة المحكمة تحمي من الرطوبة والاهتزاز والإيثيلين، لذا الحرارة هي العامل الحاسم الوحيد.',
    },
    productIds: ['yogurt'],
  },
  {
    id: 'eggs',
    name: { en: 'Table eggs', ar: 'بيض المائدة' },
    examples: { en: 'Fresh shell eggs', ar: 'البيض الطازج بقشره' },
    idealTemp: [{ en: '1 °C to 4 °C (or below 15 °C at retail)', ar: 'من 1 إلى 4 °م (أو أقل من 15 °م في المتجر)' }],
    factors: ['temperature', 'vibration', 'humidity'],
    note: {
      en: 'Vibration causes hairline shell cracks that let bacteria in; low humidity draws moisture out through the shell pores.',
      ar: 'الاهتزاز يسبب شقوقًا دقيقة في القشرة تسمح بدخول البكتيريا، والرطوبة المنخفضة تسحب الماء من داخل البيضة عبر مسام القشرة.',
    },
    productIds: [],
  },
];

export const categoryForProduct = (productId: string) => foodMatrix.find((c) => c.productIds.includes(productId));
