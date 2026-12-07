export interface SeedProduct {
  sku: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  featured: boolean;
  active: boolean;
}

export const INITIAL_PRODUCTS: SeedProduct[] = [
  {
    sku: 'VSP-LMP-01',
    name: 'Monolith Travertine Table Lamp',
    slug: 'monolith-travertine-table-lamp',
    category: 'Lighting',
    description:
      'Hand-carved Roman travertine base paired with a brushed anodized aluminum loop housing a warm 2700K recessed LED array. Designed for quiet architectural illumination across desks and bedside plinths.',
    materials: 'Honed Roman Travertine, Brushed Aluminum, Braided Linen Cord',
    dimensions: '18 × 12 × 34 cm · 3.4 kg',
    priceCents: 38000,
    stock: 14,
    imageUrl: '/src/assets/images/product_monolith_lamp_1796629708120.jpg',
    featured: true,
    active: true,
  },
  {
    sku: 'VSP-TBL-02',
    name: 'Kuro Stoneware Pour-Over Set',
    slug: 'kuro-stoneware-pour-over-set',
    category: 'Tableware',
    description:
      'Wheel-thrown matte charcoal stoneware dripper and matching carafe paired with two unglazed raw-clay tasting cups. High thermal mass keeps extraction temperature stable from bloom to pour.',
    materials: 'High-Fired Iron Stoneware, Uncoated Mineral Clay',
    dimensions: 'Carafe 600 ml · Cups 140 ml × 2',
    priceCents: 14500,
    stock: 22,
    imageUrl: '/src/assets/images/product_stoneware_carafe_1796629708108.jpg',
    featured: true,
    active: true,
  },
  {
    sku: 'VSP-FRN-03',
    name: 'Sora Smoked Oak Lounge Chair',
    slug: 'sora-smoked-oak-lounge-chair',
    category: 'Furniture',
    description:
      'Low-slung architectural lounge chair crafted from kiln-dried smoked European oak with mortise-and-tenon joinery and upholstered in heavyweight Belgian wool-linen bouclé.',
    materials: 'Solid Smoked European Oak, Charcoal Wool-Linen Upholstery',
    dimensions: '72 × 78 × 74 cm · Seat Height 39 cm',
    priceCents: 129000,
    stock: 6,
    imageUrl: '/src/assets/images/product_oak_chair_1796629707592.jpg',
    featured: true,
    active: true,
  },
  {
    sku: 'VSP-OBJ-04',
    name: 'Datum Milled Brass Desk Clock',
    slug: 'datum-milled-brass-desk-clock',
    category: 'Objects',
    description:
      'Precision CNC-milled matte black anodized aluminum housing framed by a solid brushed brass band and silent sweep movement. Engineered for distraction-free studio desks.',
    materials: 'Anodized 6061 Aluminum, Solid Brushed Brass, Mineral Glass',
    dimensions: '11.5 × 9.2 × 4.8 cm · 680 g',
    priceCents: 21500,
    stock: 19,
    imageUrl: '/src/assets/images/product_anodized_clock_1796629708218.jpg',
    featured: false,
    active: true,
  },
  {
    sku: 'VSP-TXT-05',
    name: 'Valken Belgian Flax Throw',
    slug: 'valken-belgian-flax-throw',
    category: 'Textiles',
    description:
      'Double-faced heavyweight throw woven in Flanders from long-staple unbleached and slate-dyed flax linen. Pre-washed with natural stone tumbling for immediate drape and softness.',
    materials: '100% Belgian Long-Staple Flax Linen (420 GSM)',
    dimensions: '145 × 200 cm · Hand-Knotted Fringe',
    priceCents: 17500,
    stock: 28,
    imageUrl: '/src/assets/images/product_linen_throw_1796629708512.jpg',
    featured: false,
    active: true,
  },
  {
    sku: 'VSP-OBJ-06',
    name: 'Fluted Smoke Architectural Vessel',
    slug: 'fluted-smoke-architectural-vessel',
    category: 'Objects',
    description:
      'Mouth-blown into custom cast-iron fluted molds in Bohemia using mineral-tinted smoked glass. Subtle optical ribbing refracts ambient window light throughout the day.',
    materials: 'Lead-Free Mouth-Blown Smoked Mineral Glass',
    dimensions: '14 × 14 × 29 cm · 1.9 kg',
    priceCents: 19000,
    stock: 11,
    imageUrl: '/src/assets/images/product_glass_vessel_1796629709104.jpg',
    featured: false,
    active: true,
  },
];
