// How each piece of the living room is presented. Prices, makers, sizes and stock come from ../house/stock.js.
// `list` repeats what the showroom's stock list says; `seen` is what the photograph shows. The two are never mixed.
// Places are in metres in the piece's own space: x to its left hand, -y to its front, z up.
export const STATIONS = [
  { p: [7.05, 2.15, 1.42], l: [12.6, 4.35, 0.98], f: 23, ru: "Гостиная", en: "Living room" },
  { p: [9.7, 1.25, 1.4], l: [11.3, 5.7, 1.12], f: 23, ru: "Диван и пейзаж", en: "Sofa and landscape" },
  { p: [12.35, 1.1, 1.42], l: [10.0, 5.5, 0.98], f: 23, ru: "Ковёр", en: "Carpet" },
  { p: [14.5, 1.35, 1.46], l: [9.3, 4.35, 1.02], f: 24, ru: "К окнам", en: "Towards the windows" },
];
export const DOOR = { p: [2.55, 1.75, 1.52], l: [12, 1.75, 1.6], arch: 6.25 }; // in the hall, on the axis of the two arches

export const PIECES = {
  "F3-006": {
    kind: "chair", mark: [0, -0.1, 0.52], art: "9750G",
    size: { x: "70", y: "100", z: "90" }, photo: { turn: 64, pitch: 7 },
    parts: [
      { at: [0.02, 0.08, 0.62], turn: -14, pitch: 13, dist: 0.62, ru: "Ткань Ellade Ecru", en: "Ellade Ecru fabric",
        list: { ru: "В списке: Fabric Ellade Ecru, номер 2044102.", en: "In the list: Fabric Ellade Ecru, number 2044102." }, seen: { ru: "На фото: светлая ткань с заметным плетением, чехол свободно лежит на каркасе, край обведён кантом.", en: "In the photo: a pale cloth with a visible weave. The cover lies loosely over the frame and its edge is piped." } },
      { at: [0.3, -0.1, 0.5], turn: -58, pitch: 16, dist: 0.55, ru: "Кант и линия плеча", en: "Piping and shoulder line", list: { ru: "В списке о канте не сказано.", en: "The list does not mention the piping." }, seen: { ru: "На фото: кант идёт по краю спинки и спускается к полу одной линией.", en: "In the photo: the piping follows the edge of the back and runs down to the floor in one line." } },
      { at: [0, -0.4, 0.12], turn: 8, pitch: 8, dist: 0.8, ru: "Металл, серая краска", en: "Metal, grey painted", list: { ru: "В списке: Metal grey painted.", en: "In the list: Metal grey painted." }, seen: { ru: "На фото металла не видно, поэтому в модели его нет. Покажем в салоне.", en: "The photo does not show the metal, so the model leaves it out. See it in the showroom." } },
    ],
  },
  "F3-007": {
    kind: "pouf", mark: [0, 0, 0.32], art: "9765AF",
    size: { x: "70", y: "35", z: "30" },
    parts: [
      { at: [0.05, -0.12, 0.27], turn: 20, pitch: 30, dist: 0.48, ru: "Ткань Ellade Ecru", en: "Ellade Ecru fabric", list: { ru: "В списке: Ellade Ecru, номер 2044102. Та же ткань, что на кресле.", en: "In the list: Ellade Ecru, number 2044102. The same cloth as on the armchair." }, seen: { ru: "На фото: светлая ткань с заметным плетением, по краю боковой стороны тёмный шов.", en: "In the photo: a pale cloth with a visible weave and a dark seam along the edge of the side." } },
      { at: [0.28, -0.12, 0.06], turn: 34, pitch: 8, dist: 0.5, ru: "Морёный дуб", en: "Smoked oak", list: { ru: "В списке: Smoked oak.", en: "In the list: Smoked oak." }, seen: { ru: "На фото: тёмные низкие опоры.", en: "In the photo: dark, low feet." } },
    ],
  },
  "F3-005": {
    kind: "sofa", mark: [0, -0.1, 0.5], art: null, size: null, photo: { turn: 30, pitch: 17 },
    parts: [
      { at: [0.7, -0.5, 0.36], turn: -26, pitch: 16, dist: 0.95, ru: "Чехол сиденья", en: "Seat cover", list: { ru: "Состав ткани в списке не указан.", en: "The list does not say what the cloth is." }, seen: { ru: "На фото: светлая ткань, по переднему краю мягкие сборки.", en: "In the photo: a pale cloth, softly gathered along the front edge." } },
      { at: [-0.62, 0.05, 0.6], turn: 14, pitch: 14, dist: 1.05, ru: "Подушки", en: "Cushions", list: { ru: "В списке: пять подушек в комплекте.", en: "In the list: five cushions included." }, seen: { ru: "На фото видно шесть: четыре у спинки и две малые. Количество уточним в салоне.", en: "The photo shows six: four along the back and two small ones. The showroom will confirm the number." } },
    ],
  },
  "F3-014": {
    kind: "table", mark: [0, 0, 0.36], art: "TN9",
    size: { d: "⌀ 90", z: "34" },
    parts: [
      { at: [0.06, -0.3, 0.32], turn: 30, pitch: 19, dist: 0.74, ru: "Окрашенная поверхность", en: "Painted surface", list: { ru: "В списке: White painted, белая краска.", en: "In the list: White painted." }, seen: { ru: "На фото: тёмный блестящий стол с одной белой опорой.", en: "In the photo: a dark, glossy table with one white upright." } },
      { at: [-0.32, -0.28, 0.17], turn: 38, pitch: 9, dist: 0.62, ru: "Белая опора", en: "White upright", list: { ru: "В списке о ней отдельно не сказано.", en: "The list does not mention it separately." }, seen: { ru: "На фото: пластина, согнутая под углом, держит обе столешницы.", en: "In the photo: a plate folded at an angle carries both tops." } },
    ],
    finish: { seen: { ru: "Как на фото", en: "As in the photo" }, list: { ru: "Как в списке", en: "As in the list" }, ru: "Какой из двух цветов в наличии, уточним в салоне.", en: "The showroom will confirm which of the two colours is in stock.", swap: { "nix lacquer": [0.8, 0.79, 0.765] } },
  },
  "F3-002": {
    kind: "side", mark: [0, 0, 0.28], art: "MTR39B_CN",
    size: { d: "⌀ 39", z: "26" },
    parts: [
      { at: [0.03, -0.06, 0.255], turn: 24, pitch: 27, dist: 0.44, ru: "Мрамор Statuarietto", en: "Statuarietto marble", list: { ru: "В списке: Marble top Statuarietto.", en: "In the list: Marble top Statuarietto." }, seen: { ru: "На фото: белая плита с тонкими серыми прожилками. Рисунок в модели условный.", en: "In the photo: a white top with fine grey veins. The veining in the model is not the real one." } },
      { at: [0.12, -0.12, 0.12], turn: 40, pitch: 10, dist: 0.4, ru: "Чёрный хром", en: "Black chrome", list: { ru: "В списке: Chrome black.", en: "In the list: Chrome black." }, seen: { ru: "На фото: тёмное блестящее основание с кольцом у пола.", en: "In the photo: a dark, shiny base with a ring at the floor." } },
    ],
  },
  "F3-010": {
    kind: "lamp", mark: [0, 0, 1.12], art: "CL2C h175",
    size: { z: "175", at: 1.75 }, sizeNote: { ru: "В списке: H.175 и 50 × 30. По чертежу Maxalto (Leukon CL2) 50 × 30 см занимает основание, а высота там 166 см. Точную высоту уточним в салоне.", en: "In the list: H.175 and 50 × 30. In Maxalto's drawing (Leukon CL2) 50 × 30 cm is the foot, and the height there is 166 cm. The showroom will confirm the exact height." },
    parts: [
      { at: [0, -0.1, 1.68], turn: 16, pitch: 4, dist: 0.95, ru: "Абажур", en: "Shade", list: { ru: "В списке: «абажур новый». Материал не указан.", en: "In the list: “new shade”. The material is not given." }, seen: { ru: "На фото: светлый прямоугольный абажур.", en: "In the photo: a pale, rectangular shade." } },
      { at: [0, 0, 0.06], turn: 16, pitch: 20, dist: 0.7, ru: "Хром", en: "Chrome", list: { ru: "В списке: Chrom.", en: "In the list: Chrom." }, seen: { ru: "На фото: плоская полированная стойка и плоское зеркальное основание.", en: "In the photo: a flat polished column and a flat, mirror-like foot." } },
    ],
  },
  L1295: {
    kind: "carpet", mark: [0.95, -0.42, 0.02], art: "HC294/ HC003064/3780",
    size: { x: "4,00", y: "2,92" },
    parts: [
      { at: [0, 0, 0.01], turn: 8, pitch: 52, dist: 1.05, ru: "Медальон", en: "Medallion", list: { ru: "В списке: шерсть и шёлк.", en: "In the list: wool and silk." }, seen: { ru: "Поверхность ковра в комнате взята с фотографии этого самого ковра.", en: "The surface of the carpet in the room is a photograph of this very carpet." } },
      { at: [1.55, -1.1, 0.01], turn: 16, pitch: 46, dist: 0.9, ru: "Кайма", en: "Border", list: { ru: "Год и мастерская в списке не указаны.", en: "The list gives neither year nor workshop." }, seen: { ru: "На фото: широкая кайма с цветами между двумя узкими.", en: "In the photo: a wide floral border between two narrow ones." } },
    ],
  },
  L1332: {
    kind: "picture", mark: [0, -0.05, -0.72], art: "195",
    size: {}, sizeNote: { ru: "В списке: 195 × 129 и ещё 15 см. Похоже, что 15 см это ширина рамы, но так там не написано. Точный размер с рамой измерим в салоне.", en: "In the list: 195 × 129 and a further 15 cm. The 15 cm look like the width of the frame, but the list does not say so. The showroom will measure the size with the frame." },
    parts: [
      { at: [-0.22, -0.05, -0.12], turn: -8, pitch: 0, dist: 0.95, ru: "Олени у опушки", en: "Deer at the edge of the wood", list: { ru: "В списке: «Пейзаж». Техника и год не указаны.", en: "In the list: “Landscape”. Technique and year are not given." }, seen: { ru: "Полотно в комнате показано фотографией самой картины.", en: "The canvas in the room is a photograph of the painting itself." } },
      { at: [0.62, -0.05, 0.78], turn: 14, pitch: 0, dist: 0.8, ru: "Рама", en: "Frame", list: { ru: "О раме в списке не сказано, есть только «15 см» после размера.", en: "The list does not mention the frame, it only adds “15 cm” after the size." }, seen: { ru: "На фото: широкая рама с рельефом, под золото.", en: "In the photo: a wide, carved frame in a gold tone." } },
    ],
  },
  L1313: {
    kind: "picture", mark: [0, -0.03, -0.4], art: "QR.656",
    size: { x: "78", z: "100" },
    parts: [{ at: [0, -0.03, 0.08], turn: -8, pitch: 0, dist: 0.62, ru: "Портрет", en: "Portrait", list: { ru: "В списке: Modern painting oval.", en: "In the list: Modern painting oval." }, seen: { ru: "Полотно в комнате показано фотографией самой картины.", en: "The canvas in the room is a photograph of the painting itself." } }],
  },
};
export const ORDER = ["F3-006", "F3-005", "F3-014", "F3-010", "F3-007", "F3-002", "L1295", "L1332", "L1313"];

/** What can be dressed in a fabric from the stock: the surfaces of each thing, and where the curtains hang. */
export const DRESS = {
  curtains: { ru: "Шторы", en: "Curtains", own: { ru: "Шторы комнаты", en: "The room's curtains" }, mats: ["drape cloth (0.62, 0.55, 0.44)"], at: [10.9, 6.8, 1.9], far: 9.5,
    windows: [[7.93, 6.82], [13.87, 6.82], [7.9, 0.18], [10.9, 0.18], [13.9, 0.18]].map(([x, y]) => ({ at: [x - 0.94, y, 1.75], lo: [x - 1.28, y - 0.16, 0], hi: [x + 1.28, y + 0.16, 3.7] })) },
  sofa: { ru: "Диван", en: "Sofa", piece: "F3-005", mats: ["sofa body", "sofa welt", "sofa end cushion"], far: 2.6 },
  cushions: { ru: "Подушки", en: "Cushions", piece: "F3-005", mats: ["sofa plum", "sofa throw", "sofa throw piping"], far: 2.6 },
  chair: { ru: "Кресло", en: "Armchair", piece: "F3-006", mats: ["kalos linen", "kalos welt"], far: 1.5 },
  pouf: { ru: "Пуф", en: "Footrest", piece: "F3-007", mats: ["kalos pouf top", "kalos pouf side", "kalos welt"], far: 1.1 },
};
