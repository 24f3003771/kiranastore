import type { Product, Shape, Shelf, Unit } from '../types';

type Row = [
  id: string, en: string, hi: string, aka: string, unit: Unit, size: number | 0, price: number, cost: number,
  shape: Shape, a: string, b: string, shelf: Shelf, lot: number, min: number, pop: number, life: number,
];
// size is kg/litres in one pack (0 = none). pop drives the sample shop. life is usual shelf life in days (0 = no date).
// Prices are starting values that the owner corrects.
const L = 'l' as const;
const rows: Row[] = [
  ['sugar', 'Sugar', 'चीनी', 'chini,cheeni,shakkar,shakar', 'kg', 0, 46, 41, 'heap', '#fff', '#8a5a2b', 'staple', 5, 5, 9, 0],
  ['atta', 'Wheat flour', 'आटा', 'atta,aata,gehu ka atta,flour', 'kg', 0, 40, 34, 'heap', '#ecd9ae', '#8a5a2b', 'staple', 10, 10, 7, 60],
  ['rice', 'Rice', 'चावल', 'chawal,chaval', 'kg', 0, 52, 44, 'heap', '#f7f3e3', '#5d7a3a', 'staple', 10, 10, 6, 0],
  ['toor', 'Toor dal', 'तूर दाल', 'tur dal,toor,arhar,arhar dal,dal', 'kg', 0, 150, 134, 'heap', '#eeb42e', '#8a5a2b', 'staple', 5, 3, 5, 0],
  ['moong', 'Moong dal', 'मूंग दाल', 'mung dal,moong,mung', 'kg', 0, 120, 106, 'heap', '#e8d15a', '#5d7a3a', 'staple', 5, 3, 3, 0],
  ['chana', 'Chana dal', 'चना दाल', 'chana,chane ki dal', 'kg', 0, 95, 83, 'heap', '#d9932a', '#8a5a2b', 'staple', 5, 3, 3, 0],
  ['besan', 'Besan 500 g', 'बेसन', 'besan,gram flour', 'pc', 0.5, 58, 50, 'pouch', '#f1c232', '#b3261e', 'staple', 6, 4, 3, 90],
  ['poha', 'Poha', 'पोहा', 'poha,chivda', 'kg', 0, 60, 51, 'heap', '#fbf6e6', '#2c5fa8', 'staple', 5, 2, 2, 0],
  ['salt', 'Tata Salt 1 kg', 'टाटा नमक', 'namak,salt,tata namak', 'pc', 1, 30, 27, 'pouch', '#f4f7fb', '#c62828', 'staple', 10, 6, 5, 0],
  ['mustard', 'Mustard oil 1 L', 'सरसों तेल', 'sarson tel,sarso ka tel,sarson ka tel,mustard oil,tel', 'pc', 1, 185, 170, 'bottle', '#e9a820', '#7a4b0a', 'staple', 6, 5, 4, 180],
  ['refined', 'Fortune oil 1 L', 'फॉर्च्यून तेल', 'refined,refined oil,refined tel,fortune,fortune oil,soyabean tel', 'pc', 1, 150, 138, 'pouch', '#f7cf3c', '#1d6b3a', 'staple', 10, 5, 5, 180],
  ['ghee', 'Ghee 500 ml', 'घी', 'ghee,desi ghee,ghi', 'pc', 0.5, 330, 305, 'jar', '#f3c94b', '#0f5d7a', 'staple', 4, 2, 1, 180],
  ['haldi', 'Haldi 100 g', 'हल्दी', 'haldi,turmeric', 'pc', 0.1, 32, 26, 'sachet', '#f0ab13', '#b3261e', 'staple', 10, 4, 2, 240],
  ['mirch', 'Red chilli 100 g', 'लाल मिर्च', 'mirch,mirchi,lal mirch,chilli powder', 'pc', 0.1, 48, 40, 'sachet', '#c62525', '#f2b61b', 'staple', 10, 4, 2, 240],
  ['jeera', 'Jeera 100 g', 'जीरा', 'jeera,zeera,cumin', 'pc', 0.1, 45, 37, 'sachet', '#a5713a', '#1d6b3a', 'staple', 10, 4, 2, 240],
  ['masala', 'Garam masala', 'गरम मसाला', 'garam masala,masala', 'pc', 0, 42, 35, 'box', '#8c1c13', '#f2b61b', 'staple', 10, 3, 2, 240],
  ['tea', 'Tata Tea 250 g', 'टाटा चाय', 'chai,chai patti,chaipatti,tea,tata tea,patti', 'pc', 0.25, 140, 126, 'pouch', '#d3312b', '#f2c230', 'drink', 6, 4, 4, 240],
  ['coffee', 'Coffee sachet', 'कॉफ़ी', 'coffee,nescafe,kofi', 'pc', 0, 5, 4, 'sachet', '#b5261f', '#5a2c12', 'drink', 24, 12, 4, 240],
  ['milk', 'Milk 500 ml', 'दूध', 'doodh,dudh,milk,amul doodh', 'pc', 0.5, 34, 32, 'pouch', '#f5f9ff', '#1f5fae', 'dairy', 10, 10, 14, 2],
  ['curd', 'Curd cup', 'दही', 'dahi,curd', 'pc', 0, 25, 22, 'cup', '#f5f9ff', '#2a8a57', 'dairy', 6, 4, 4, 8],
  ['paneer', 'Paneer 200 g', 'पनीर', 'paneer,panir', 'pc', 0.2, 95, 84, 'box', '#f6f8ee', '#2a8a57', 'dairy', 5, 2, 2, 12],
  ['butter', 'Butter 100 g', 'मक्खन', 'makhan,makkhan,butter,amul butter', 'pc', 0.1, 62, 57, 'bar', '#f8d64a', '#c62828', 'dairy', 6, 3, 2, 120],
  ['eggs', 'Egg', 'अंडा', 'anda,ande,egg,eggs', 'pc', 0, 7, 6, 'egg', '#f3dcc0', '#d8b48c', 'dairy', 30, 30, 12, 15],
  ['bread', 'Bread', 'ब्रेड', 'bread,double roti,dabal roti', 'pc', 0, 45, 40, 'loaf', '#d99a4e', '#c62828', 'dairy', 5, 5, 6, 4],
  ['pav', 'Pav packet', 'पाव', 'pav packet,pao,ladi pav', 'pc', 0, 25, 21, 'loaf', '#c9843a', '#1d6b3a', 'dairy', 5, 4, 3, 3],
  ['parle', 'Parle-G', 'पारले-जी', 'parle g,parle ji,parleg,parle,biscuit', 'pc', 0, 10, 8.8, 'roll', '#f7d23e', '#c62828', 'snack', 24, 12, 13, 150],
  ['goodday', 'Good Day', 'गुड डे', 'good day,gud de,goodday', 'pc', 0, 20, 17.5, 'roll', '#e07b1f', '#7a1f16', 'snack', 12, 8, 6, 150],
  ['rusk', 'Rusk', 'टोस्ट', 'rusk,toast,rask', 'pc', 0, 40, 34, 'pouch', '#dd8a35', '#7a1f16', 'snack', 6, 4, 3, 90],
  ['maggi', 'Maggi', 'मैगी', 'maggi,maggie,megi,noodles', 'pc', 0, 15, 13, 'pouch', '#f8cf1d', '#c21f26', 'snack', 24, 12, 11, 180],
  ['lays', 'Chips', 'चिप्स', 'chips,lays,wafer', 'pc', 0, 20, 17.5, 'pouch', '#2f9e44', '#f2c230', 'snack', 12, 10, 9, 90],
  ['kurkure', 'Kurkure', 'कुरकुरे', 'kurkure,kurkura', 'pc', 0, 10, 8.7, 'pouch', '#ef7d1a', '#2a7d34', 'snack', 12, 10, 8, 90],
  ['namkeen', 'Aloo bhujia', 'आलू भुजिया', 'bhujia,aloo bhujia,namkeen,sev', 'pc', 0, 55, 47, 'pouch', '#d8392b', '#f5c73a', 'snack', 6, 4, 3, 120],
  ['choco', 'Dairy Milk', 'डेयरी मिल्क', 'dairy milk,chocolate,cadbury,choklet', 'pc', 0, 20, 17.6, 'bar', '#5a2a82', '#f0e6d2', 'snack', 12, 8, 7, 180],
  ['toffee', 'Toffee', 'टॉफ़ी', 'toffee,tofi,candy,goli', 'pc', 0, 1, 0.7, 'jar', '#f3a6b8', '#c62828', 'snack', 100, 50, 10, 300],
  ['cola', 'Cold drink 750 ml', 'कोल्ड ड्रिंक', 'cold drink,kold drink,thumsup,thums up,coke,cola,pepsi', 'pc', 0.75, 40, 35, 'bottle', '#3a1410', '#c62828', 'drink', 12, 6, 5, 90],
  ['water', 'Water 1 L', 'पानी बोतल', 'pani,paani,water,bisleri,pani botal', 'pc', 1, 20, 14, 'bottle', '#bfe3f2', '#1b8a7a', 'drink', 12, 8, 7, 150],
  ['juice', 'Mango drink', 'फ्रूटी', 'frooti,fruti,mango drink,maaza,juice', 'pc', 0, 10, 8.6, 'box', '#f39c1f', '#1d6b3a', 'drink', 12, 10, 6, 120],
  ['soap', 'Bath soap', 'नहाने का साबुन', 'sabun,nahane ka sabun,lux,soap,lifebuoy', 'pc', 0, 35, 31, 'bar', '#ec6f8d', '#ffffff', 'wash', 12, 6, 5, 0],
  ['rin', 'Washing bar', 'कपड़े का साबुन', 'rin,kapde ka sabun,washing bar,tikiya', 'pc', 0, 10, 8.7, 'bar', '#2d6fc0', '#ffffff', 'wash', 24, 10, 6, 0],
  ['surf', 'Surf Excel 500 g', 'सर्फ़', 'surf,surf excel,detergent,washing powder', 'pc', 0.5, 75, 67, 'pouch', '#2353a8', '#f0592a', 'wash', 6, 4, 4, 0],
  ['vim', 'Vim bar', 'विम बार', 'vim,vim bar,bartan ka sabun,bartan', 'pc', 0, 10, 8.6, 'bar', '#8bbf2f', '#f2d32a', 'wash', 24, 10, 6, 0],
  ['shampoo', 'Shampoo sachet', 'शैम्पू', 'shampoo,shampu,clinic plus', 'pc', 0, 2, 1.6, 'sachet', '#2b63b5', '#e9f2ff', 'wash', 48, 24, 9, 0],
  ['paste', 'Toothpaste 100 g', 'टूथपेस्ट', 'toothpaste,colgate,manjan,paste', 'pc', 0.1, 68, 60, 'tube', '#d0222b', '#ffffff', 'wash', 6, 4, 3, 0],
  ['hairoil', 'Coconut oil 100 ml', 'नारियल तेल', 'nariyal tel,parachute,coconut oil,nariyal ka tel', 'pc', 0.1, 52, 46, 'bottle', '#1f6fb8', '#e8f3ff', 'wash', 6, 4, 3, 0],
  ['agarbatti', 'Agarbatti', 'अगरबत्ती', 'agarbatti,agarbati,incense,dhoop', 'pc', 0, 15, 12, 'box', '#7b2350', '#f2b61b', 'other', 12, 6, 4, 0],
  ['match', 'Matchbox', 'माचिस', 'machis,maachis,matchbox', 'pc', 0, 2, 1.6, 'match', '#c9302c', '#f2c230', 'other', 50, 20, 7, 0],
  ['candle', 'Candles', 'मोमबत्ती', 'mombatti,mombati,candle', 'pc', 0, 30, 25, 'box', '#f7f7f2', '#c62828', 'other', 6, 3, 1, 0],
  ['pen', 'Pen', 'पेन', 'pen,kalam', 'pc', 0, 10, 7.5, 'pen', '#2447a5', '#ffffff', 'other', 20, 8, 3, 0],
];

const liquid = new Set(['mustard', 'refined', 'ghee', 'milk', 'cola', 'water', 'hairoil']);
export const starter: Product[] = rows.map((r) => ({
  id: r[0], en: r[1], hi: r[2], aka: r[3].split(','), unit: r[4],
  size: r[5] ? { n: r[5], u: liquid.has(r[0]) ? L : 'kg' } : undefined,
  price: r[6], cost: r[7], art: { shape: r[8], a: r[9], b: r[10] }, shelf: r[11],
  lot: r[12], min: r[13], keep: r[15] && r[15] <= 15 ? r[15] : undefined, batches: [],
}));
export const popularity: Record<string, number> = Object.fromEntries(rows.map((r) => [r[0], r[14]]));
export const shelfLife: Record<string, number> = Object.fromEntries(rows.map((r) => [r[0], r[15]]));

export const shelves: { id: Shelf; en: string; hi: string }[] = [
  { id: 'snack', en: 'Biscuits and snacks', hi: 'बिस्कुट और नमकीन' },
  { id: 'staple', en: 'Ration', hi: 'राशन' },
  { id: 'dairy', en: 'Milk, bread, eggs', hi: 'दूध, ब्रेड, अंडे' },
  { id: 'drink', en: 'Tea and cold drinks', hi: 'चाय और ठंडा' },
  { id: 'wash', en: 'Soap and washing', hi: 'साबुन और सफ़ाई' },
  { id: 'other', en: 'Everything else', hi: 'बाकी सामान' },
];

/** Each aisle has its own colour, used behind its goods everywhere */
export const aisle: Record<Shelf, string> = { snack: '#FFDFA6', staple: '#EFDDB8', dairy: '#C9E3F6', drink: '#F9CDBB', wash: '#D3D7F7', other: '#D5E6BA' };

/** Barcodes printed on the starter goods */
export const starterCodes: Record<string, string> = {'8901725125349':'haldi', '8904209304087':'mirch', '8901786100507':'masala', '8901058007169':'coffee', '8901262260121':'milk', '8901262180016':'paneer', '8906007280037':'refined', '8904043901015':'salt', '8901052005086':'tea', '8906017290033':'water', '7622202334009':'choco', '8901491000789':'lays', '8909106026346':'surf', '8908014814151':'pav', '8901719119286':'toffee', '0892786132521':'toor', '8904083505549':'moong', '8901063325753':'rusk', '8906039390100':'besan', '8901491001168':'kurkure', '8901030535697':'vim', '9909404862027':'mustard', '8901088150729':'hairoil', '8909106072534':'shampoo', '8904043926629':'chana', '8941102314447':'rin', '8901262010016':'butter', '8901262202220':'curd', '8904004400694':'namkeen', '6001087361316':'soap', '8901314765352':'paste', '0690225101103':'rice', '8901262030151':'ghee', '8901063338838':'bread', '8901719125478':'parle', '8901063092853':'goodday', '8901058000290':'maggi', '8902579103170':'juice', '8901764042805':'cola'};
