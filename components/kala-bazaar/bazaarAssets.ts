import kalaBazaarHeroImg from '../../src/assets/images/kala_bazaar_hero_1795238739976.jpg';
import terracottaImg from '../../src/assets/images/craft_terracotta_pottery_1795238739896.jpg';
import handloomImg from '../../src/assets/images/craft_handloom_shawl_1795238740330.jpg';
import bambooImg from '../../src/assets/images/craft_bamboo_basket_1795238740163.jpg';
import brassImg from '../../src/assets/images/craft_brass_diya_1795238740132.jpg';
import madhubaniImg from '../../src/assets/images/craft_madhubani_painting_1795238740282.jpg';

export const KALA_BAZAAR_HERO_IMAGE = kalaBazaarHeroImg;

const ASSET_MAP: Record<string, string> = {
  'kala_bazaar_hero_1795238739976.jpg': kalaBazaarHeroImg,
  'craft_terracotta_pottery_1795238739896.jpg': terracottaImg,
  'craft_handloom_shawl_1795238740330.jpg': handloomImg,
  'craft_bamboo_basket_1795238740163.jpg': bambooImg,
  'craft_brass_diya_1795238740132.jpg': brassImg,
  'craft_madhubani_painting_1795238740282.jpg': madhubaniImg
};

export function resolveCraftImage(rawUrl?: string, category?: string): string {
  if (rawUrl) {
    if (rawUrl.startsWith('data:image/')) return rawUrl;
    if (rawUrl.startsWith('/assets/')) return rawUrl;
    const fileName = rawUrl.split('/').pop() || '';
    if (ASSET_MAP[fileName]) return ASSET_MAP[fileName];
    if (rawUrl.startsWith('https://')) return rawUrl;
  }

  const cat = (category || '').toLowerCase();
  if (cat.includes('handloom') || cat.includes('textile') || cat.includes('embroidery')) return handloomImg;
  if (cat.includes('bamboo') || cat.includes('wood') || cat.includes('upcycl')) return bambooImg;
  if (cat.includes('brass') || cat.includes('metal') || cat.includes('lamp')) return brassImg;
  if (cat.includes('paint') || cat.includes('folk')) return madhubaniImg;
  return terracottaImg;
}
