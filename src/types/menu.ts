export type Language = 'en' | 'ru';

export interface LocalizedText {
  en: string;
  ru: string;
}

export type SlideId =
  | 'intro'
  | 'antipasti'
  | 'pasta'
  | 'secondi'
  | 'pizza'
  | 'dolci'
  | 'bevande';

export type CulinaryEffectType =
  | 'olive-oil'
  | 'steam'
  | 'sauce-pour'
  | 'cheese-stretch'
  | 'chocolate-flow'
  | 'glass-fill';

export type AllergenCode =
  | 'dairy'
  | 'gluten'
  | 'eggs'
  | 'fish'
  | 'shellfish'
  | 'nuts'
  | 'sulfites'
  | 'celery';

export type DietaryTag = 'signature' | 'vegetarian' | 'gluten-free' | 'spicy';

export interface IngredientHotspot {
  id: string;
  name: LocalizedText;
  origin: LocalizedText;
  note: LocalizedText;
  /** Percentage coordinates relative to the circular dish plate (0-100) */
  x: number;
  y: number;
  align: 'left' | 'right';
}

export interface CustomizationOption {
  id: string;
  label: LocalizedText;
  priceDelta: number;
  group?: 'finish' | 'dietary' | 'doneness';
}

export interface Dish {
  id: string;
  slideId: Exclude<SlideId, 'intro'>;
  number: string;
  name: LocalizedText;
  subtitle: LocalizedText;
  story: LocalizedText;
  price: number;
  image: string;
  effect: CulinaryEffectType;
  effectLabel: LocalizedText;
  prepMinutes: number;
  calories: number;
  pairing: LocalizedText;
  pairingDishId?: string;
  allergens: AllergenCode[];
  tags: DietaryTag[];
  hotspots: IngredientHotspot[];
  customizations: CustomizationOption[];
}

export interface CategorySlide {
  id: SlideId;
  index: number;
  number: string;
  navLabel: LocalizedText;
  backdropWord: LocalizedText;
  backdropSub?: LocalizedText;
  eyebrow: LocalizedText;
  tagline: LocalizedText;
  dishes: Dish[];
}

export interface CartItem {
  key: string;
  dishId: string;
  slideId: Exclude<SlideId, 'intro'>;
  dishName: LocalizedText;
  dishImage: string;
  unitPrice: number;
  selectedOptionIds: string[];
  selectedOptionLabels: LocalizedText[];
  optionsTotal: number;
  quantity: number;
  note?: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  tableNumber: string;
  guestName: string;
  items: CartItem[];
  serviceCharge: number;
  total: number;
  estimatedMinutes: number;
  status: 'received' | 'preparing' | 'plating' | 'served';
}

export interface ReservationRecord {
  id: string;
  code: string;
  date: string;
  time: string;
  guests: number;
  seating: 'salon' | 'chef-counter' | 'terrace';
  name: string;
  phone: string;
  notes?: string;
  createdAt: string;
}
