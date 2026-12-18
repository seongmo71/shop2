import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { WON_PER_POINT } from '../data/catalog';
import {
  CartItem,
  MembershipTier,
  OrderItemRecord,
  OrderRecord,
  PointsHistoryEntry,
  ShippingForm,
  UserPrivateContact,
  UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  return Date.now();
}

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function computeTier(totalSpent: number): MembershipTier {
  if (totalSpent >= 500000) return 'vip';
  if (totalSpent >= 200000) return 'gold_dog';
  return 'pooch_club';
}

export async function ensureMemberAccount(user: User, fallbackName?: string): Promise<void> {
  if (!user.emailVerified) return;

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) return;

  const rawName = fallbackName || user.displayName || user.email?.split('@')[0] || '멍득템 회원';
  const displayName = clampString(rawName, 60) || '멍득템 회원';
  const email = clampString(user.email || 'member@mung-deuktem.co.kr', 160);

  const batch = writeBatch(db);
  const contactRef = doc(db, 'users', user.uid, 'private', 'contact');
  const bonusRef = doc(collection(db, 'users', user.uid, 'pointsHistory'));

  batch.set(userRef, {
    uid: user.uid,
    displayName,
    tier: 'pooch_club',
    points: 3000,
    totalSpent: 0,
    welcomeBonusClaimed: true,
    role: 'member',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(contactRef, {
    uid: user.uid,
    email,
    phone: '',
    postcode: '',
    address: '',
    addressDetail: '',
    updatedAt: serverTimestamp(),
  });

  batch.set(bonusRef, {
    uid: user.uid,
    label: '신규 회원 가입 포인트 적립',
    amount: 3000,
    type: 'signup_bonus',
    orderId: '',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeMemberState(
  uid: string,
  callbacks: {
    onProfile: (profile: UserProfile | null) => void;
    onContact: (contact: UserPrivateContact | null) => void;
    onPointsHistory: (entries: PointsHistoryEntry[]) => void;
    onOrders: (orders: OrderRecord[]) => void;
    onWishlist: (productIds: number[]) => void;
  },
): Unsubscribe {
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        callbacks.onProfile(null);
        return;
      }
      const data = snapshot.data();
      callbacks.onProfile({
        uid: String(data.uid),
        displayName: String(data.displayName),
        tier: data.tier as MembershipTier,
        points: Number(data.points ?? 0),
        totalSpent: Number(data.totalSpent ?? 0),
        welcomeBonusClaimed: Boolean(data.welcomeBonusClaimed),
        role: 'member',
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`),
  );

  const unsubContact = onSnapshot(
    doc(db, 'users', uid, 'private', 'contact'),
    (snapshot) => {
      if (!snapshot.exists()) {
        callbacks.onContact(null);
        return;
      }
      const data = snapshot.data();
      callbacks.onContact({
        uid: String(data.uid),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        postcode: String(data.postcode ?? ''),
        address: String(data.address ?? ''),
        addressDetail: String(data.addressDetail ?? ''),
        updatedAtMs: toMillis(data.updatedAt),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}/private/contact`),
  );

  const historyPath = `users/${uid}/pointsHistory`;
  const unsubHistory = onSnapshot(
    query(collection(db, 'users', uid, 'pointsHistory'), where('uid', '==', uid), limit(50)),
    (snapshot) => {
      const list: PointsHistoryEntry[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            uid: String(data.uid),
            label: String(data.label),
            amount: Number(data.amount),
            type: data.type as PointsHistoryEntry['type'],
            orderId: String(data.orderId ?? ''),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      callbacks.onPointsHistory(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, historyPath),
  );

  const ordersPath = `users/${uid}/orders`;
  const unsubOrders = onSnapshot(
    query(collection(db, 'users', uid, 'orders'), where('uid', '==', uid), limit(30)),
    (snapshot) => {
      const list: OrderRecord[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            uid: String(data.uid),
            orderNumber: String(data.orderNumber),
            itemsSummary: String(data.itemsSummary),
            itemCount: Number(data.itemCount),
            subtotal: Number(data.subtotal),
            pointsUsed: Number(data.pointsUsed),
            pointsEarned: Number(data.pointsEarned),
            discountWon: Number(data.discountWon),
            totalAmount: Number(data.totalAmount),
            status: data.status as OrderRecord['status'],
            recipientName: String(data.recipientName),
            phone: String(data.phone),
            postcode: String(data.postcode ?? ''),
            address: String(data.address),
            addressDetail: String(data.addressDetail ?? ''),
            deliveryRequest: String(data.deliveryRequest ?? ''),
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      callbacks.onOrders(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, ordersPath),
  );

  const wishlistPath = `users/${uid}/wishlist`;
  const unsubWishlist = onSnapshot(
    query(collection(db, 'users', uid, 'wishlist'), where('uid', '==', uid), limit(50)),
    (snapshot) => {
      const ids = snapshot.docs.map((docSnap) => Number(docSnap.data().productId));
      callbacks.onWishlist(ids);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, wishlistPath),
  );

  return () => {
    unsubProfile();
    unsubContact();
    unsubHistory();
    unsubOrders();
    unsubWishlist();
  };
}

export async function updateMemberDisplayName(uid: string, displayName: string): Promise<void> {
  const safeName = clampString(displayName, 60);
  if (!safeName) throw new Error('이름을 1자 이상 입력해 주세요.');
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMemberWishlist(
  uid: string,
  productId: number,
  currentlyLiked: boolean,
): Promise<void> {
  const docId = String(productId);
  const path = `users/${uid}/wishlist/${docId}`;
  const ref = doc(db, 'users', uid, 'wishlist', docId);
  try {
    if (currentlyLiked) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        uid,
        productId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, currentlyLiked ? OperationType.DELETE : OperationType.CREATE, path);
  }
}

export async function placeOrderAtomic(params: {
  uid: string;
  email: string;
  profile: UserProfile;
  cartItems: CartItem[];
  shippingForm: ShippingForm;
  pointsToUse: number;
}): Promise<{ orderNumber: string; pointsEarned: number; totalAmount: number }> {
  const { uid, email, profile, cartItems, shippingForm, pointsToUse } = params;

  const recipientName = clampString(shippingForm.recipientName, 60);
  const phone = clampString(shippingForm.phone, 30);
  const postcode = clampString(shippingForm.postcode, 20);
  const address = clampString(shippingForm.address, 200);
  const addressDetail = clampString(shippingForm.addressDetail, 120);
  const deliveryRequest = clampString(shippingForm.request, 200);

  if (!recipientName || phone.length < 6 || address.length < 2) {
    throw new Error('수령인 이름, 연락처(6자 이상), 주소를 정확히 입력해 주세요.');
  }
  if (cartItems.length === 0) {
    throw new Error('장바구니에 담긴 상품이 없습니다.');
  }

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = Math.min(
    99,
    cartItems.reduce((sum, item) => sum + item.quantity, 0),
  );
  const maxUsablePoints = Math.min(profile.points, Math.floor(subtotal / WON_PER_POINT));
  const usedPoints = Math.min(Math.max(0, Math.floor(Number(pointsToUse) || 0)), maxUsablePoints);
  const discountWon = usedPoints * WON_PER_POINT;
  const totalAmount = Math.max(0, subtotal - discountWon);

  const earnRate = profile.totalSpent === 0 ? 0.05 : 0.01;
  const pointsEarned = totalAmount > 0 ? Math.floor((totalAmount * earnRate) / WON_PER_POINT) : 0;
  const nextPoints = Math.max(0, profile.points - usedPoints + pointsEarned);
  const nextTotalSpent = profile.totalSpent + totalAmount;
  const nextTier = computeTier(nextTotalSpent);

  const orderRef = doc(collection(db, 'users', uid, 'orders'));
  const orderId = orderRef.id;
  const orderNumber = `MD-${Date.now().toString().slice(-6)}`;
  const itemsSummary = clampString(
    cartItems.map((item) => `${item.name} x${item.quantity}`).join(', '),
    400,
  );

  const batch = writeBatch(db);

  batch.set(orderRef, {
    uid,
    orderNumber,
    itemsSummary,
    itemCount,
    subtotal,
    pointsUsed: usedPoints,
    pointsEarned,
    discountWon,
    totalAmount,
    status: 'confirmed',
    recipientName,
    phone,
    postcode,
    address,
    addressDetail,
    deliveryRequest,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const item of cartItems) {
    const itemRef = doc(collection(db, 'users', uid, 'orders', orderId, 'items'));
    batch.set(itemRef, {
      uid,
      orderId,
      productId: item.id,
      name: clampString(item.name, 120),
      option: clampString(item.option, 80),
      price: item.price,
      quantity: Math.min(99, Math.max(1, item.quantity)),
      createdAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', uid), {
    points: nextPoints,
    totalSpent: nextTotalSpent,
    tier: nextTier,
    updatedAt: serverTimestamp(),
  });

  if (usedPoints > 0) {
    const redeemRef = doc(collection(db, 'users', uid, 'pointsHistory'));
    batch.set(redeemRef, {
      uid,
      label: clampString(`주문 포인트 사용 (${orderNumber})`, 120),
      amount: -usedPoints,
      type: 'order_redeem',
      orderId,
      createdAt: serverTimestamp(),
    });
  }

  if (pointsEarned > 0) {
    const earnRef = doc(collection(db, 'users', uid, 'pointsHistory'));
    batch.set(earnRef, {
      uid,
      label: clampString(
        profile.totalSpent === 0
          ? `첫 결제 5% 포인트 적립 (${orderNumber})`
          : `구매 1% 포인트 적립 (${orderNumber})`,
        120,
      ),
      amount: pointsEarned,
      type: 'order_earn',
      orderId,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(
    doc(db, 'users', uid, 'private', 'contact'),
    {
      uid,
      email: clampString(email, 160),
      phone,
      postcode,
      address,
      addressDetail,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  try {
    await batch.commit();
    return { orderNumber, pointsEarned, totalAmount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/orders/${orderId}`);
  }
}

export async function cancelMemberOrder(uid: string, orderId: string): Promise<void> {
  const path = `users/${uid}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOrderItems(uid: string, orderId: string): Promise<OrderItemRecord[]> {
  const path = `users/${uid}/orders/${orderId}/items`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'orders', orderId, 'items'), where('uid', '==', uid), limit(30)),
    );
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        uid: String(data.uid),
        orderId: String(data.orderId),
        productId: Number(data.productId),
        name: String(data.name),
        option: String(data.option),
        price: Number(data.price),
        quantity: Number(data.quantity),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
