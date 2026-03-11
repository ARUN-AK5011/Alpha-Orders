import { collection, getDocs, setDoc, doc } from 'firebase/firestore';
import { db } from './firebase/config';
import { Product } from '../types';
import { v4 as uuidv4 } from 'uuid';

const SEED_PRODUCTS: Omit<Product, 'id'>[] = [
  // ── Coffee ──────────────────────────────────────────────
  {
    name: 'Classic Cappuccino',
    description: 'Rich espresso with velvety steamed milk and a deep layer of micro-foam.',
    price: 180,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [
      { id: uuidv4(), name: 'Regular', price: 180 },
      { id: uuidv4(), name: 'Large', price: 220 },
    ],
    updatedAt: Date.now(),
  },
  {
    name: 'Iced Latte',
    description: 'Double-shot espresso poured over ice with chilled milk. Bold and refreshing.',
    price: 200,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [
      { id: uuidv4(), name: 'Regular', price: 200 },
      { id: uuidv4(), name: 'Large', price: 240 },
    ],
    updatedAt: Date.now(),
  },
  {
    name: 'Cold Brew Coffee',
    description: 'Slow-steeped for 18 hours for a smooth, naturally sweet concentrate over ice.',
    price: 220,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Flat White',
    description: 'Ristretto shots with silky microfoam milk — stronger than a latte, smoother than a cappuccino.',
    price: 190,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1577968897966-3d4325b36b61?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Espresso Shot',
    description: 'Pure, concentrated espresso pulled fresh from premium Arabica beans.',
    price: 80,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [
      { id: uuidv4(), name: 'Single', price: 80 },
      { id: uuidv4(), name: 'Double', price: 120 },
    ],
    updatedAt: Date.now(),
  },

  // ── Tea ─────────────────────────────────────────────────
  {
    name: 'Masala Chai',
    description: 'Traditional Indian spiced tea brewed with ginger, cardamom, cinnamon, and fresh milk.',
    price: 80,
    category: 'Tea',
    imageUrl: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [
      { id: uuidv4(), name: 'Regular', price: 80 },
      { id: uuidv4(), name: 'Large', price: 110 },
    ],
    updatedAt: Date.now(),
  },
  {
    name: 'Matcha Latte',
    description: 'Ceremonial-grade Japanese matcha whisked into steamed oat milk. Earthy and calming.',
    price: 210,
    category: 'Tea',
    imageUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [
      { id: uuidv4(), name: 'Hot', price: 210 },
      { id: uuidv4(), name: 'Iced', price: 230 },
    ],
    updatedAt: Date.now(),
  },
  {
    name: 'Lemon Honey Tea',
    description: 'Fresh lemon juice with wildflower honey and green tea. Warm, soothing, and bright.',
    price: 100,
    category: 'Tea',
    imageUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },

  // ── Bakery ───────────────────────────────────────────────
  {
    name: 'Butter Croissant',
    description: 'Flaky, golden, and buttery — baked fresh every morning. Best enjoyed warm.',
    price: 120,
    category: 'Bakery',
    imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Chocolate Muffin',
    description: 'Double-chocolate muffin with a molten fudge centre and a crisp golden top.',
    price: 110,
    category: 'Bakery',
    imageUrl: 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Cinnamon Roll',
    description: 'Soft brioche dough swirled with cinnamon sugar, finished with cream cheese glaze.',
    price: 150,
    category: 'Bakery',
    imageUrl: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Banana Bread',
    description: 'Moist, dense banana bread with walnuts and a hint of vanilla. Sliced thick.',
    price: 130,
    category: 'Bakery',
    imageUrl: 'https://images.unsplash.com/photo-1605286978633-2dec93ff88a2?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },

  // ── Snacks ───────────────────────────────────────────────
  {
    name: 'Veggie Sandwich',
    description: 'Toasted multigrain bread with roasted veggies, fresh greens, and garlic aioli.',
    price: 180,
    category: 'Snacks',
    imageUrl: 'https://images.unsplash.com/photo-1540914124281-342587941389?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Samosa (2 pcs)',
    description: 'Crispy fried pastry filled with spiced potatoes and peas. Served with mint chutney.',
    price: 60,
    category: 'Snacks',
    imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Avocado Toast',
    description: 'Sourdough toast with smashed avocado, cherry tomatoes, feta, and chilli flakes.',
    price: 220,
    category: 'Snacks',
    imageUrl: 'https://images.unsplash.com/photo-1541519227354-08fa5d50c820?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },

  // ── Cold Drinks ───────────────────────────────────────────
  {
    name: 'Mango Smoothie',
    description: 'Alphonso mango blended with yogurt and a pinch of cardamom. Thick and indulgent.',
    price: 160,
    category: 'Cold Drinks',
    imageUrl: 'https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    name: 'Fresh Lime Soda',
    description: 'Freshly squeezed lime with sparkling water, black salt, and sugar syrup.',
    price: 80,
    category: 'Cold Drinks',
    imageUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=70',
    available: true,
    variants: [
      { id: uuidv4(), name: 'Sweet', price: 80 },
      { id: uuidv4(), name: 'Salted', price: 80 },
      { id: uuidv4(), name: 'Mixed', price: 80 },
    ],
    updatedAt: Date.now(),
  },
];

/**
 * Seeds the Firebase Firestore `products` collection with default cafe items.
 * Only runs if the collection is empty, so it is safe to call on every app start.
 */
export const seedProductsIfEmpty = async (): Promise<void> => {
  try {
    const snap = await getDocs(collection(db, 'products'));
    if (!snap.empty) return; // Already has data — skip

    console.log('No products found. Seeding default product list into Firebase...');
    const promises = SEED_PRODUCTS.map((product) => {
      const id = uuidv4();
      return setDoc(doc(db, 'products', id), { ...product, id });
    });
    await Promise.all(promises);
    console.log(`✅ Seeded ${SEED_PRODUCTS.length} products successfully.`);
  } catch (e) {
    console.error('Failed to seed products:', e);
  }
};
