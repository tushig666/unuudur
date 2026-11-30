export const EDITORIAL_IMAGES = {
  skyline: '/src/assets/images/hero_ulaanbaatar_skyline_1796001828320.jpg',
  parliament: '/src/assets/images/politics_parliament_hall_1796001828665.jpg',
  mining: '/src/assets/images/economy_mining_logistics_1796001830422.jpg',
  datacenter: '/src/assets/images/tech_ai_datacenter_1796001829225.jpg',
  summit: '/src/assets/images/world_diplomacy_summit_1796001830227.jpg',
  culture: '/src/assets/images/culture_urban_society_1796001830497.jpg',
} as const;

export const IMAGE_PRESETS = [
  { label: 'Улаанбаатар хотын дүр зураг', url: EDITORIAL_IMAGES.skyline },
  { label: 'Парламентын хуралдааны танхим', url: EDITORIAL_IMAGES.parliament },
  { label: 'Эдийн засаг, уул уурхайн тээвэр', url: EDITORIAL_IMAGES.mining },
  { label: 'Технологи, дата төвийн дэд бүтэц', url: EDITORIAL_IMAGES.datacenter },
  { label: 'Олон улсын дээд хэмжээний уулзалт', url: EDITORIAL_IMAGES.summit },
  { label: 'Нийгэм, хотын соёлын орчин', url: EDITORIAL_IMAGES.culture },
];
