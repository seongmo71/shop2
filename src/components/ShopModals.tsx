import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ChevronDown, ChevronUp, Minus, Plus, Search, X } from 'lucide-react';
import { tierMetadata, WON_PER_POINT } from '../data/catalog';
import { fetchOrderItems } from '../lib/memberService';
import {
  CartItem,
  OrderItemRecord,
  OrderRecord,
  PointsHistoryEntry,
  ShippingForm,
  UserPrivateContact,
  UserProfile,
} from '../types';

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function BenefitModal({
  open,
  onClose,
  onOpenMemberModal,
}: {
  open: boolean;
  onClose: () => void;
  onOpenMemberModal: () => void;
}) {
  const [couponNotice, setCouponNotice] = useState('');

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="benefit-modal-title">
      <button type="button" onClick={onClose} aria-label="혜택 팝업 닫기" className="fixed inset-0 bg-black/45 cursor-pointer" />
      <div className="relative z-10 w-full max-w-lg bg-white border border-[#E5DFD5] p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EAE4DB]">
          <div>
            <h2 id="benefit-modal-title" className="text-lg font-semibold text-[#1C1B19]">
              멍득템 회원 등급 &amp; 혜택
            </h2>
            <p className="text-xs text-[#756F67] mt-1">가입 즉시 3,000P 적립 및 첫 결제 5% 적립</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-[#57524C] hover:text-[#1C1B19] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-5 space-y-5">
          <div className="bg-[#FAF9F6] border border-[#EAE4DB] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#9A4329]">New Member Welcome</p>
              <p className="text-base font-semibold mt-1">첫 결제 구매금액 5% 적립</p>
              <p className="text-xs text-[#57524C] mt-0.5">주문 시 포인트 1P = 10원으로 즉시 사용</p>
              {couponNotice && <p className="text-xs text-[#9A4329] mt-2">{couponNotice}</p>}
            </div>
            <button
              type="button"
              onClick={() => setCouponNotice('회원가입 즉시 3,000P 및 첫 결제 5% 적립이 자동 적용됩니다.')}
              className="px-3.5 py-2 bg-[#1C1B19] text-white text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#33312E] cursor-pointer"
            >
              혜택 확인
            </button>
          </div>

          <div>
            <h3 className="text-xs tracking-[0.1em] uppercase text-[#756F67] mb-3">멤버십 등급 체계</h3>
            <div className="space-y-2.5">
              {(['pooch_club', 'gold_dog', 'vip'] as const).map((key) => {
                const info = tierMetadata[key];
                return (
                  <div key={key} className="border border-[#EAE4DB] p-3.5">
                    <div className="flex items-center justify-between text-sm font-medium">
                      <span>{info.label}</span>
                      <span className="text-xs text-[#756F67]">{info.badge}</span>
                    </div>
                    <p className="text-xs text-[#57524C] mt-1">{info.perk}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EAE4DB] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onOpenMemberModal}
            className="px-4 py-2.5 border border-[#D4CCC0] text-xs font-medium text-[#1C1B19] hover:bg-[#FAF9F6] cursor-pointer"
          >
            내 적립금·주문 확인
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-[#9A4329] text-white text-xs font-medium hover:bg-[#823620] cursor-pointer"
          >
            확인 완료
          </button>
        </div>
      </div>
    </div>
  );
}

export function MemberModal({
  open,
  onClose,
  authUser,
  profile,
  contact,
  pointsHistory,
  orders,
  onUpdateName,
  onCancelOrder,
  onLogout,
  onGoLogin,
}: {
  open: boolean;
  onClose: () => void;
  authUser: User | null;
  profile: UserProfile | null;
  contact: UserPrivateContact | null;
  pointsHistory: PointsHistoryEntry[];
  orders: OrderRecord[];
  onUpdateName: (name: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onGoLogin: () => void;
}) {
  const [tab, setTab] = useState<'points' | 'orders' | 'account'>('points');
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderItemRecord[]>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setNameInput(profile.displayName);
    }
  }, [profile]);

  if (!open) return null;

  const handleToggleOrderItems = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (authUser && !orderItemsMap[orderId]) {
      const items = await fetchOrderItems(authUser.uid, orderId);
      setOrderItemsMap((prev) => ({ ...prev, [orderId]: items }));
    }
  };

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault();
    setSavingName(true);
    setNameMsg('');
    try {
      await onUpdateName(nameInput);
      setNameMsg('회원 이름이 업데이트되었습니다.');
    } catch (error) {
      setNameMsg(error instanceof Error ? error.message : '이름 변경에 실패했습니다.');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="member-modal-title">
      <button type="button" onClick={onClose} aria-label="회원 창 닫기" className="fixed inset-0 bg-black/45 cursor-pointer" />
      <div className="relative z-10 w-full max-w-xl bg-white border border-[#E5DFD5] p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EAE4DB]">
          <div>
            <h2 id="member-modal-title" className="text-lg font-semibold text-[#1C1B19]">
              {profile ? `${profile.displayName}님의 멤버십` : '회원 계정 및 포인트'}
            </h2>
            <p className="text-xs text-[#756F67] mt-1">
              {profile
                ? `${tierMetadata[profile.tier].label} · 1P = ${WON_PER_POINT}원으로 결제 시 사용 가능`
                : '로그인 후 포인트 적립 및 주문 내역을 확인할 수 있습니다.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="p-2 text-[#57524C] hover:text-[#1C1B19] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!authUser || !authUser.emailVerified || !profile ? (
          <div className="py-8 text-center space-y-4">
            <p className="text-sm text-[#57524C]">
              {authUser && !authUser.emailVerified
                ? '이메일 인증 완료 후 포인트와 주문 기능을 이용할 수 있습니다.'
                : '회원가입 시 3,000P가 즉시 적립되며 주문 내역이 안전하게 저장됩니다.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoLogin();
              }}
              className="px-6 py-3 bg-[#1C1B19] text-white text-sm font-medium hover:bg-[#33312E] cursor-pointer"
            >
              로그인 / 회원가입하기
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 border-b border-[#EAE4DB] mt-4">
              {(
                [
                  { id: 'points', label: '적립금 내역' },
                  { id: 'orders', label: `주문 내역 (${orders.length})` },
                  { id: 'account', label: '회원 정보' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'border-[#1C1B19] text-[#1C1B19]'
                      : 'border-transparent text-[#756F67] hover:text-[#1C1B19]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'points' && (
              <div className="py-5 space-y-5">
                <div className="bg-[#FAF9F6] border border-[#EAE4DB] p-5 flex items-baseline justify-between">
                  <div>
                    <p className="text-xs text-[#756F67]">사용 가능 포인트</p>
                    <p className="text-3xl font-semibold tabular-nums mt-1">
                      {profile.points.toLocaleString()}
                      <span className="text-base font-normal text-[#9A4329] ml-1">P</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#756F67]">누적 결제 금액</p>
                    <p className="text-sm font-medium tabular-nums mt-1">
                      {profile.totalSpent.toLocaleString()}원
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs tracking-[0.1em] uppercase text-[#756F67] mb-3">
                    최근 적립 및 사용 내역
                  </h3>
                  {pointsHistory.length === 0 ? (
                    <p className="text-sm text-[#756F67] py-4 border border-[#EAE4DB] text-center">
                      포인트 내역이 없습니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EAE4DB] border border-[#EAE4DB]">
                      {pointsHistory.map((entry) => (
                        <div key={entry.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-[#1C1B19] truncate">{entry.label}</p>
                            <p className="text-xs text-[#756F67] tabular-nums">{formatDate(entry.createdAtMs)}</p>
                          </div>
                          <span
                            className={`font-semibold tabular-nums whitespace-nowrap ${
                              entry.amount > 0 ? 'text-[#2F4B26]' : 'text-[#9A4329]'
                            }`}
                          >
                            {entry.amount > 0 ? '+' : ''}
                            {entry.amount.toLocaleString()}P
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <div className="py-5 space-y-3">
                {orders.length === 0 ? (
                  <p className="text-sm text-[#756F67] py-8 border border-[#EAE4DB] text-center">
                    아직 주문 내역이 없습니다.
                  </p>
                ) : (
                  orders.map((order) => {
                    const isExpanded = expandedOrderId === order.id;
                    const items = orderItemsMap[order.id] || [];
                    return (
                      <div key={order.id} className="border border-[#EAE4DB] p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs text-[#756F67] tabular-nums">
                            <span>{order.orderNumber}</span>
                            <span className="mx-1.5">·</span>
                            <span>{formatDate(order.createdAtMs)}</span>
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              order.status === 'cancelled' ? 'text-[#756F67]' : 'text-[#2F4B26]'
                            }`}
                          >
                            {order.status === 'cancelled' ? '주문 취소됨' : '주문 확정'}
                          </span>
                        </div>

                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-sm font-medium text-[#1C1B19]">{order.itemsSummary}</p>
                            <p className="text-xs text-[#57524C] mt-0.5">
                              {order.recipientName} · {order.address} {order.addressDetail}
                            </p>
                          </div>
                          <p className="text-sm font-semibold tabular-nums whitespace-nowrap">
                            {order.totalAmount.toLocaleString()}원
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE6]">
                          <button
                            type="button"
                            onClick={() => handleToggleOrderItems(order.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#57524C] hover:text-[#1C1B19] cursor-pointer"
                          >
                            상세 품목 {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>

                          {order.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={cancellingId === order.id}
                              onClick={async () => {
                                setCancellingId(order.id);
                                try {
                                  await onCancelOrder(order.id);
                                } finally {
                                  setCancellingId(null);
                                }
                              }}
                              className="text-xs text-[#9A4329] hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              {cancellingId === order.id ? '취소 중...' : '주문 취소'}
                            </button>
                          )}
                        </div>

                        {isExpanded && (
                          <div className="bg-[#FAF9F6] p-3 text-xs space-y-1.5">
                            {items.map((item) => (
                              <div key={item.id} className="flex justify-between tabular-nums">
                                <span>
                                  {item.name} ({item.option}) × {item.quantity}
                                </span>
                                <span>{(item.price * item.quantity).toLocaleString()}원</span>
                              </div>
                            ))}
                            {order.pointsUsed > 0 && (
                              <div className="flex justify-between text-[#9A4329] pt-1 border-t border-[#EAE4DB] tabular-nums">
                                <span>포인트 사용</span>
                                <span>-{order.discountWon.toLocaleString()}원 ({order.pointsUsed.toLocaleString()}P)</span>
                              </div>
                            )}
                            {order.pointsEarned > 0 && (
                              <div className="flex justify-between text-[#2F4B26] tabular-nums">
                                <span>적립 포인트</span>
                                <span>+{order.pointsEarned.toLocaleString()}P</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'account' && (
              <div className="py-5 space-y-5">
                <form onSubmit={handleSaveName} className="space-y-3">
                  <label htmlFor="member-display-name" className="block text-xs font-medium text-[#57524C]">
                    회원 이름
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="member-display-name"
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      maxLength={60}
                      className="flex-1 px-3 py-2 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingName}
                      className="px-4 py-2 bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] disabled:opacity-50 cursor-pointer"
                    >
                      {savingName ? '저장 중' : '저장'}
                    </button>
                  </div>
                  {nameMsg && <p className="text-xs text-[#2F4B26]">{nameMsg}</p>}
                </form>

                <div className="border border-[#EAE4DB] p-4 space-y-2 text-xs">
                  <p className="text-[#756F67] uppercase tracking-[0.1em]">인증 및 저장된 연락처 (비공개)</p>
                  <div className="flex justify-between">
                    <span className="text-[#57524C]">로그인 계정</span>
                    <span className="font-medium">{contact?.email || authUser.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#57524C]">인증 세션</span>
                    <span className="font-medium">Firebase Auth 검증 완료</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#57524C]">연락처</span>
                    <span>{contact?.phone || '미등록 (첫 주문 시 자동 저장)'}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#57524C] shrink-0">기본 배송지</span>
                    <span className="text-right">
                      {contact?.address
                        ? `${contact.postcode ? `[${contact.postcode}] ` : ''}${contact.address} ${contact.addressDetail}`
                        : '미등록'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#EAE4DB] flex justify-end">
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2 border border-[#D4CCC0] text-xs font-medium text-[#57524C] hover:text-[#1C1B19] hover:bg-[#FAF9F6] cursor-pointer"
              >
                로그아웃
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function CartDrawer({
  open,
  cartItems,
  cartCount,
  cartTotal,
  profile,
  isVerifiedMember,
  pointsToUse,
  setPointsToUse,
  onChangeQuantity,
  onRemoveItem,
  onClose,
  onProceedToOrder,
  onNavigate,
}: {
  open: boolean;
  cartItems: CartItem[];
  cartCount: number;
  cartTotal: number;
  profile: UserProfile | null;
  isVerifiedMember: boolean;
  pointsToUse: number;
  setPointsToUse: (value: number) => void;
  onChangeQuantity: (id: number, delta: number) => void;
  onRemoveItem: (id: number) => void;
  onClose: () => void;
  onProceedToOrder: () => void;
  onNavigate: (path: string) => void;
}) {
  if (!open) return null;

  const availablePoints = profile?.points ?? 0;
  const maxUsablePoints = Math.min(availablePoints, Math.floor(cartTotal / WON_PER_POINT));
  const usedPoints = Math.min(Math.max(0, Number(pointsToUse) || 0), maxUsablePoints);
  const discountedTotal = Math.max(0, cartTotal - usedPoints * WON_PER_POINT);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="장바구니">
      <button type="button" onClick={onClose} aria-label="장바구니 닫기" className="fixed inset-0 bg-black/45 cursor-pointer" />
      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5DFD5]">
        <div className="px-6 py-5 border-b border-[#EAE4DB] flex items-center justify-between">
          <h2 className="text-base font-semibold">
            장바구니 <span className="text-[#9A4329] tabular-nums ml-1">{cartCount}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="p-2 text-[#57524C] hover:text-[#1C1B19] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm text-[#756F67] mb-5">장바구니에 담긴 상품이 없습니다.</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('/shop');
              }}
              className="px-5 py-2.5 bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] cursor-pointer"
            >
              상품 둘러보기
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto divide-y divide-[#EAE4DB] px-6">
              {cartItems.map((item) => (
                <div key={item.id} className="py-5 flex gap-4">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 object-cover bg-[#F4F1EA] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-medium text-[#1C1B19]">{item.name}</h3>
                        <p className="text-xs text-[#756F67] mt-0.5">{item.option}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="text-xs text-[#756F67] hover:text-[#1C1B19] cursor-pointer"
                      >
                        삭제
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D9D2C7]">
                        <button
                          type="button"
                          onClick={() => onChangeQuantity(item.id, -1)}
                          aria-label="수량 감소"
                          className="p-1.5 text-[#57524C] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-medium tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onChangeQuantity(item.id, 1)}
                          aria-label="수량 증가"
                          className="p-1.5 text-[#57524C] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <strong className="text-sm font-semibold tabular-nums">
                        {(item.price * item.quantity).toLocaleString()}원
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#EAE4DB] p-6 bg-[#FAF9F6] space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#57524C]">상품 합계</span>
                <strong className="tabular-nums">{cartTotal.toLocaleString()}원</strong>
              </div>

              <div className="border border-[#EAE4DB] bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#57524C]">포인트 사용 (1P = {WON_PER_POINT}원)</span>
                  <span className="font-medium tabular-nums">
                    {isVerifiedMember ? `${availablePoints.toLocaleString()}P 보유` : '로그인 필요'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={maxUsablePoints}
                    value={usedPoints}
                    disabled={!isVerifiedMember || maxUsablePoints === 0}
                    onChange={(e) =>
                      setPointsToUse(Math.min(Math.max(0, Number(e.target.value) || 0), maxUsablePoints))
                    }
                    aria-label="사용 포인트"
                    className="flex-1 px-3 py-1.5 border border-[#D9D2C7] text-sm tabular-nums disabled:bg-[#F5F3EE]"
                  />
                  <span className="text-xs text-[#57524C]">P</span>
                  <button
                    type="button"
                    disabled={!isVerifiedMember || maxUsablePoints === 0}
                    onClick={() => setPointsToUse(maxUsablePoints)}
                    className="px-3 py-1.5 border border-[#D9D2C7] text-xs font-medium hover:bg-[#FAF9F6] disabled:opacity-45 cursor-pointer"
                  >
                    전액 사용
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-[#F0ECE6]">
                  <span className="text-[#9A4329] tabular-nums">
                    -{(usedPoints * WON_PER_POINT).toLocaleString()}원 할인
                  </span>
                  <strong className="text-sm text-[#1C1B19] tabular-nums">
                    결제 예정 {discountedTotal.toLocaleString()}원
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('/shop');
                  }}
                  className="py-3 border border-[#1C1B19] text-xs font-medium text-[#1C1B19] hover:bg-white cursor-pointer"
                >
                  계속 쇼핑하기
                </button>
                <button
                  type="button"
                  onClick={onProceedToOrder}
                  className="py-3 bg-[#9A4329] text-white text-xs font-medium hover:bg-[#823620] cursor-pointer"
                >
                  {isVerifiedMember ? '주문하기' : '로그인 후 주문하기'}
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export function ShippingModal({
  open,
  submitting,
  orderReceipt,
  orderError,
  shippingForm,
  setShippingForm,
  onSubmitOrder,
  onClose,
}: {
  open: boolean;
  submitting: boolean;
  orderReceipt: { orderNumber: string; pointsEarned: number; totalAmount: number } | null;
  orderError: string;
  shippingForm: ShippingForm;
  setShippingForm: (next: ShippingForm) => void;
  onSubmitOrder: () => Promise<void>;
  onClose: () => void;
}) {
  const [addressGuide, setAddressGuide] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="배송정보 입력">
      <button type="button" onClick={onClose} aria-label="닫기" className="fixed inset-0 bg-black/45 cursor-pointer" />
      <div className="relative z-10 w-full max-w-lg bg-white border border-[#E5DFD5] p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[#EAE4DB]">
          <h2 className="text-lg font-semibold">{orderReceipt ? '주문 완료' : '배송 정보 입력'}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="p-2 text-[#57524C] hover:text-[#1C1B19] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {orderReceipt ? (
          <div className="py-8 text-center space-y-5">
            <div>
              <p className="text-xs tracking-[0.12em] uppercase text-[#2F4B26]">Order Confirmed</p>
              <h3 className="text-xl font-semibold mt-1 tabular-nums">주문번호 {orderReceipt.orderNumber}</h3>
              <p className="text-sm text-[#57524C] mt-2">
                결제 금액 {orderReceipt.totalAmount.toLocaleString()}원 주문이 정상 접수되었습니다.
              </p>
              {orderReceipt.pointsEarned > 0 && (
                <p className="text-xs text-[#2F4B26] mt-1 tabular-nums">
                  +{orderReceipt.pointsEarned.toLocaleString()}P 적립 완료
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] cursor-pointer"
            >
              쇼핑 계속하기
            </button>
          </div>
        ) : (
          <form
            className="pt-5 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await onSubmitOrder();
            }}
          >
            <div>
              <label htmlFor="ship-name" className="block text-xs font-medium text-[#57524C] mb-1">
                수령인 이름 <span className="text-[#9A4329]">*</span>
              </label>
              <input
                id="ship-name"
                name="recipientName"
                type="text"
                required
                value={shippingForm.recipientName}
                onChange={(e) => setShippingForm({ ...shippingForm, recipientName: e.target.value })}
                placeholder="받는 분 성함"
                className="w-full px-3 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
              />
            </div>

            <div>
              <label htmlFor="ship-phone" className="block text-xs font-medium text-[#57524C] mb-1">
                연락처 <span className="text-[#9A4329]">*</span>
              </label>
              <input
                id="ship-phone"
                name="phone"
                type="tel"
                required
                value={shippingForm.phone}
                onChange={(e) => setShippingForm({ ...shippingForm, phone: e.target.value })}
                placeholder="010-1234-5678"
                className="w-full px-3 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
              />
            </div>

            <div>
              <label htmlFor="ship-postcode" className="block text-xs font-medium text-[#57524C] mb-1">
                우편번호
              </label>
              <div className="flex gap-2">
                <input
                  id="ship-postcode"
                  name="postcode"
                  type="text"
                  value={shippingForm.postcode}
                  onChange={(e) => setShippingForm({ ...shippingForm, postcode: e.target.value })}
                  placeholder="예: 12345"
                  className="flex-1 px-3 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAddressGuide('도로명 주소와 우편번호를 직접 입력해 주세요.')}
                  className="px-3.5 py-2 border border-[#D9D2C7] text-xs font-medium hover:bg-[#FAF9F6] cursor-pointer"
                >
                  주소찾기
                </button>
              </div>
              {addressGuide && <p className="text-xs text-[#756F67] mt-1">{addressGuide}</p>}
            </div>

            <div className="space-y-2">
              <label htmlFor="ship-address" className="block text-xs font-medium text-[#57524C]">
                주소 <span className="text-[#9A4329]">*</span>
              </label>
              <input
                id="ship-address"
                name="address"
                type="text"
                required
                value={shippingForm.address}
                onChange={(e) => setShippingForm({ ...shippingForm, address: e.target.value })}
                placeholder="도로명 주소"
                className="w-full px-3 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
              />
              <input
                name="addressDetail"
                type="text"
                value={shippingForm.addressDetail}
                onChange={(e) => setShippingForm({ ...shippingForm, addressDetail: e.target.value })}
                placeholder="상세 주소 (동·호수 등)"
                className="w-full px-3 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
              />
            </div>

            <div>
              <label htmlFor="ship-request" className="block text-xs font-medium text-[#57524C] mb-1">
                배송 요청사항
              </label>
              <input
                id="ship-request"
                name="request"
                type="text"
                value={shippingForm.request}
                onChange={(e) => setShippingForm({ ...shippingForm, request: e.target.value })}
                placeholder="예: 문 앞에 놓아주세요"
                className="w-full px-3 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none"
              />
            </div>

            {orderError && (
              <p role="status" className="text-xs text-[#9A4329] bg-[#FDF4F2] border border-[#E7C2B8] p-3">
                {orderError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="py-3 border border-[#D4CCC0] text-xs font-medium text-[#1C1B19] hover:bg-[#FAF9F6] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="py-3 bg-[#9A4329] text-white text-xs font-medium hover:bg-[#823620] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? '주문 처리 중...' : '주문확인'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function SearchOverlay({
  open,
  query,
  setQuery,
  onClose,
  onSubmitSearch,
}: {
  open: boolean;
  query: string;
  setQuery: (q: string) => void;
  onClose: () => void;
  onSubmitSearch: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-[#FAF9F6]/95 backdrop-blur-sm flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label="상품 검색">
      <button
        type="button"
        onClick={onClose}
        aria-label="닫기"
        className="absolute top-6 right-6 p-2 text-[#57524C] hover:text-[#1C1B19] cursor-pointer"
      >
        <X className="w-6 h-6" />
      </button>
      <div className="w-full max-w-xl space-y-6">
        <p className="text-xs tracking-[0.14em] uppercase text-[#756F67]">Product Search</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitSearch();
          }}
          className="space-y-4"
        >
          <div className="flex items-center gap-3 border-b-2 border-[#1C1B19] pb-3">
            <Search className="w-5 h-5 text-[#57524C]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="상품명 또는 카테고리를 검색하세요"
              className="w-full bg-transparent text-xl sm:text-2xl outline-none placeholder:text-[#A39C93]"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] cursor-pointer"
          >
            검색 결과 보기
          </button>
        </form>
      </div>
    </div>
  );
}
