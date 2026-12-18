export type MembershipTier = 'pooch_club' | 'gold_dog' | 'vip';

export interface UserProfile {
  uid: string;
  displayName: string;
  tier: MembershipTier;
  points: number;
  totalSpent: number;
  welcomeBonusClaimed: boolean;
  role: 'member';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserPrivateContact {
  uid: string;
  email: string;
  phone: string;
  postcode: string;
  address: string;
  addressDetail: string;
  updatedAtMs: number;
}

export type PointsHistoryType = 'signup_bonus' | 'order_redeem' | 'order_earn';

export interface PointsHistoryEntry {
  id: string;
  uid: string;
  label: string;
  amount: number;
  type: PointsHistoryType;
  orderId: string;
  createdAtMs: number;
}

export type OrderStatus = 'confirmed' | 'cancelled';

export interface OrderRecord {
  id: string;
  uid: string;
  orderNumber: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  pointsUsed: number;
  pointsEarned: number;
  discountWon: number;
  totalAmount: number;
  status: OrderStatus;
  recipientName: string;
  phone: string;
  postcode: string;
  address: string;
  addressDetail: string;
  deliveryRequest: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OrderItemRecord {
  id: string;
  uid: string;
  orderId: string;
  productId: number;
  name: string;
  option: string;
  price: number;
  quantity: number;
}

export interface Product {
  id: number;
  category: '사료' | '간식';
  name: string;
  option: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  badge: string;
  description: string;
  image: string;
}

export interface Category {
  name: '사료' | '간식';
  sub: string;
  image: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface ShippingForm {
  recipientName: string;
  phone: string;
  postcode: string;
  address: string;
  addressDetail: string;
  request: string;
}
