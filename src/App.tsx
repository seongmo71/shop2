import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { ArrowRight, Heart, Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { AuthView } from './components/AuthView';
import {
  BenefitModal,
  CartDrawer,
  MemberModal,
  SearchOverlay,
  ShippingModal,
} from './components/ShopModals';
import {
  careGuides,
  categories,
  HERO_IMAGE,
  products,
  tierMetadata,
} from './data/catalog';
import { auth } from './lib/firebase';
import {
  cancelMemberOrder,
  ensureMemberAccount,
  placeOrderAtomic,
  subscribeMemberState,
  toggleMemberWishlist,
  updateMemberDisplayName,
} from './lib/memberService';
import {
  CartItem,
  OrderRecord,
  PointsHistoryEntry,
  Product,
  ShippingForm,
  UserPrivateContact,
  UserProfile,
} from './types';

function readInitialCart(): CartItem[] {
  try {
    const raw = sessionStorage.getItem('mung-shop-cart');
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function ProductImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE5] text-[#756F67] p-6 text-center ${className}`}
      >
        <ShoppingBag className="w-7 h-7 mb-2 opacity-60" />
        <span className="text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function ProductCard({
  product,
  isLiked,
  onToggleLike,
  onAddToCart,
  onOpenProduct,
}: {
  product: Product;
  isLiked: boolean;
  onToggleLike: (id: number) => void;
  onAddToCart: (product: Product) => void;
  onOpenProduct: (id: number) => void;
}) {
  return (
    <article
      role="link"
      tabIndex={0}
      onClick={() => onOpenProduct(product.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpenProduct(product.id);
        }
      }}
      className="group cursor-pointer flex flex-col border border-[#EAE4DB] bg-white transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] bg-[#F4F1EA] overflow-hidden">
        <ProductImage
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleLike(product.id);
          }}
          aria-label={isLiked ? '찜 해제' : '찜하기'}
          className="absolute top-3 right-3 w-10 h-10 bg-white/90 flex items-center justify-center text-[#1C1B19] hover:bg-white transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#9A4329] text-[#9A4329]' : ''}`} />
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#756F67] mb-1.5">
            <span>
              {product.category} · {product.option}
            </span>
            <span className="font-medium text-[#9A4329]">{product.badge}</span>
          </div>
          <h3 className="text-base font-semibold text-[#1C1B19] leading-snug">{product.name}</h3>
          <p className="text-xs text-[#756F67] mt-1 tabular-nums">
            ★ {product.rating} · 리뷰 {product.reviews}
          </p>
        </div>

        <div className="pt-3 border-t border-[#F0ECE6] flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <strong className="text-[15px] font-semibold text-[#1C1B19]">
              {product.price.toLocaleString()}원
            </strong>
            {product.oldPrice && (
              <del className="text-xs text-[#9B948B]">{product.oldPrice.toLocaleString()}원</del>
            )}
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onAddToCart(product);
            }}
            className="px-3.5 py-2 bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            장바구니 담기
          </button>
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [route, setRoute] = useState(() => `${window.location.pathname}${window.location.search}`);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [contact, setContact] = useState<UserPrivateContact | null>(null);
  const [pointsHistory, setPointsHistory] = useState<PointsHistoryEntry[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [guestLikes, setGuestLikes] = useState<number[]>([]);
  const [memberLikes, setMemberLikes] = useState<number[]>([]);

  const [cartItems, setCartItems] = useState<CartItem[]>(readInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [filter, setFilter] = useState<'전체' | '사료' | '간식'>('전체');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [benefitOpen, setBenefitOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [shippingOpen, setShippingOpen] = useState(false);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState<{
    orderNumber: string;
    pointsEarned: number;
    totalAmount: number;
  } | null>(null);
  const [orderError, setOrderError] = useState('');
  const [pointsToUse, setPointsToUse] = useState(0);
  const [promoVisible, setPromoVisible] = useState(true);
  const [toastMessage, setToastMessage] = useState('');

  const [shippingForm, setShippingForm] = useState<ShippingForm>({
    recipientName: '',
    phone: '',
    postcode: '',
    address: '',
    addressDetail: '',
    request: '',
  });

  useEffect(() => {
    const onPopState = () => {
      setRoute(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        try {
          await ensureMemberAccount(user);
        } catch (error) {
          console.error(error);
        }
      }
    });
    return unsubAuth;
  }, []);

  const uid = authUser?.emailVerified ? authUser.uid : null;

  useEffect(() => {
    if (!authReady || !uid) {
      setProfile(null);
      setContact(null);
      setPointsHistory([]);
      setOrders([]);
      setMemberLikes([]);
      return;
    }
    return subscribeMemberState(uid, {
      onProfile: setProfile,
      onContact: setContact,
      onPointsHistory: setPointsHistory,
      onOrders: setOrders,
      onWishlist: setMemberLikes,
    });
  }, [authReady, uid]);

  useEffect(() => {
    if (profile || contact) {
      setShippingForm((prev) => ({
        recipientName: prev.recipientName || profile?.displayName || '',
        phone: prev.phone || contact?.phone || '',
        postcode: prev.postcode || contact?.postcode || '',
        address: prev.address || contact?.address || '',
        addressDetail: prev.addressDetail || contact?.addressDetail || '',
        request: prev.request,
      }));
    }
  }, [profile, contact]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? '' : current));
    }, 2400);
  };

  const navigate = (path: string) => {
    setMenuOpen(false);
    const [targetPath, targetHash] = path.split('#');
    const cleanPath = targetPath || '/';
    if (`${window.location.pathname}${window.location.search}` !== cleanPath) {
      window.history.pushState({}, '', cleanPath);
      setRoute(cleanPath);
    }
    if (targetHash) {
      window.setTimeout(() => {
        document.getElementById(targetHash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const urlObj = useMemo(() => new URL(route, 'https://mung-deuktem.local'), [route]);
  const pathname = urlObj.pathname;
  const searchParams = urlObj.searchParams;

  const isVerifiedMember = Boolean(authUser && authUser.emailVerified && profile);
  const likedIds = isVerifiedMember ? memberLikes : guestLikes;

  const persistCart = (next: CartItem[]) => {
    setCartItems(next);
    sessionStorage.setItem('mung-shop-cart', JSON.stringify(next));
  };

  const addToCart = (product: Product) => {
    const existing = cartItems.find((item) => item.id === product.id);
    const next = existing
      ? cartItems.map((item) =>
          item.id === product.id ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item,
        )
      : [...cartItems, { ...product, quantity: 1 }];
    persistCart(next);
    showToast(`${product.name}을(를) 장바구니에 담았습니다.`);
  };

  const changeCartQuantity = (id: number, delta: number) => {
    const next = cartItems.map((item) =>
      item.id === id ? { ...item, quantity: Math.min(99, Math.max(1, item.quantity + delta)) } : item,
    );
    persistCart(next);
  };

  const removeFromCart = (id: number) => {
    persistCart(cartItems.filter((item) => item.id !== id));
  };

  const toggleLike = async (productId: number) => {
    const currentlyLiked = likedIds.includes(productId);
    if (isVerifiedMember && authUser) {
      await toggleMemberWishlist(authUser.uid, productId, currentlyLiked);
    } else {
      setGuestLikes((prev) =>
        currentlyLiked ? prev.filter((id) => id !== productId) : [...prev, productId],
      );
    }
  };

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const visibleProducts = useMemo(() => {
    return products.filter((product) => {
      const categoryMatch = filter === '전체' || product.category === filter;
      const searchMatch =
        !query || `${product.name} ${product.category}`.toLowerCase().includes(query.toLowerCase());
      return categoryMatch && searchMatch;
    });
  }, [filter, query]);

  const handleProceedToOrder = () => {
    setCartOpen(false);
    if (!isVerifiedMember) {
      navigate('/login');
      return;
    }
    setOrderReceipt(null);
    setOrderError('');
    setShippingOpen(true);
  };

  const handleSubmitOrder = async () => {
    if (!authUser || !profile) {
      setOrderError('로그인 후 주문을 진행해 주세요.');
      return;
    }
    setOrderSubmitting(true);
    setOrderError('');
    try {
      const receipt = await placeOrderAtomic({
        uid: authUser.uid,
        email: contact?.email || authUser.email || 'member@mung-deuktem.co.kr',
        profile,
        cartItems,
        shippingForm,
        pointsToUse,
      });
      setOrderReceipt(receipt);
      setPointsToUse(0);
      persistCart([]);
    } catch (error) {
      setOrderError(error instanceof Error ? error.message : '주문 처리 중 오류가 발생했습니다.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setMemberModalOpen(false);
    setCartOpen(false);
    setPointsToUse(0);
    navigate('/');
  };

  if (pathname === '/login' || pathname === '/signup') {
    return (
      <AuthView
        mode={pathname === '/signup' ? 'signup' : 'login'}
        currentUser={authUser}
        onNavigate={navigate}
      />
    );
  }

  const productMatch = pathname.match(/^\/product\/(\d+)$/);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1B19]" id="top">
      {promoVisible && (
        <div className="h-9 bg-[#1C1B19] text-[#FAF9F6] px-4 flex items-center justify-center gap-3 text-xs">
          <span className="truncate">가입 즉시 3,000P 지급 · 첫 결제 5% 포인트 적립</span>
          <button
            type="button"
            onClick={() => setBenefitOpen(true)}
            className="underline underline-offset-4 text-[#E8C5B0] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            혜택 보기
          </button>
          <button
            type="button"
            onClick={() => setPromoVisible(false)}
            aria-label="안내 닫기"
            className="ml-1 text-[#A39C93] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5DFD5]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xl font-semibold tracking-tight text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            멍득템
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57524C]">
            <button
              type="button"
              onClick={() => navigate('/')}
              className={`hover:text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer ${
                pathname === '/' ? 'text-[#1C1B19] underline underline-offset-8' : ''
              }`}
            >
              홈
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className={`hover:text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer ${
                pathname === '/shop' ? 'text-[#1C1B19] underline underline-offset-8' : ''
              }`}
            >
              스토어
            </button>
            <button
              type="button"
              onClick={() => navigate('/benefit')}
              className={`hover:text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer ${
                pathname === '/benefit' ? 'text-[#1C1B19] underline underline-offset-8' : ''
              }`}
            >
              멤버십 혜택
            </button>
            <button
              type="button"
              onClick={() => navigate('/guide')}
              className={`hover:text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer ${
                pathname === '/guide' ? 'text-[#1C1B19] underline underline-offset-8' : ''
              }`}
            >
              케어 가이드
            </button>
            <button
              type="button"
              onClick={() => navigate('/#customer-center')}
              className="hover:text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer"
            >
              고객센터
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="검색 열기"
              className="w-10 h-10 flex items-center justify-center text-[#1C1B19] hover:bg-[#EFECE5] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {isVerifiedMember && profile ? (
              <button
                type="button"
                onClick={() => setMemberModalOpen(true)}
                className="px-3 h-10 flex items-center gap-2 text-xs font-medium text-[#1C1B19] hover:bg-[#EFECE5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span className="max-w-[96px] truncate">{profile.displayName}</span>
                <span className="text-[#9A4329] tabular-nums">{profile.points.toLocaleString()}P</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-3.5 h-10 text-xs font-medium text-[#1C1B19] border border-[#D4CCC0] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                로그인
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`장바구니 ${cartCount}개`}
              className="px-3 h-10 bg-[#1C1B19] text-white text-xs font-medium flex items-center gap-1.5 hover:bg-[#33312E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="모바일 메뉴 열기"
              className="md:hidden w-10 h-10 flex items-center justify-center text-[#1C1B19] cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-[#EAE4DB] bg-white px-4 py-3 flex flex-col gap-1">
            {[
              { label: '홈', path: '/' },
              { label: '스토어', path: '/shop' },
              { label: '멤버십 혜택', path: '/benefit' },
              { label: '케어 가이드', path: '/guide' },
              { label: '고객센터', path: '/#customer-center' },
            ].map((navItem) => (
              <button
                key={navItem.path}
                type="button"
                onClick={() => navigate(navItem.path)}
                className="text-left py-2.5 px-2 text-sm font-medium text-[#1C1B19] hover:bg-[#FAF9F6] cursor-pointer"
              >
                {navItem.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {productMatch ? (
          (() => {
            const product = products.find((item) => item.id === Number(productMatch[1]));
            if (!product) {
              return (
                <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
                  <p className="text-sm text-[#57524C]">요청하신 상품을 찾을 수 없습니다.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/shop')}
                    className="px-5 py-2.5 bg-[#1C1B19] text-white text-xs font-medium cursor-pointer"
                  >
                    스토어로 돌아가기
                  </button>
                </section>
              );
            }

            return (
              <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="text-xs text-[#57524C] hover:text-[#1C1B19] mb-8 inline-block cursor-pointer"
                >
                  ← 스토어 전체 보기
                </button>
                <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                  <div className="lg:col-span-7 aspect-[4/3] bg-[#F4F1EA] border border-[#EAE4DB] overflow-hidden">
                    <ProductImage
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="lg:col-span-5 bg-white border border-[#EAE4DB] p-6 sm:p-8 space-y-5">
                    <div>
                      <p className="text-xs text-[#756F67]">
                        {product.category} · {product.option} · {product.badge}
                      </p>
                      <h1 className="text-2xl sm:text-3xl font-semibold mt-2 leading-tight">{product.name}</h1>
                      <p className="text-xs text-[#756F67] mt-2 tabular-nums">
                        ★ {product.rating} · 리뷰 {product.reviews}개
                      </p>
                    </div>

                    <div className="flex items-baseline gap-2.5 pt-2 border-t border-[#F0ECE6] tabular-nums">
                      <strong className="text-2xl font-semibold">{product.price.toLocaleString()}원</strong>
                      {product.oldPrice && (
                        <del className="text-sm text-[#9B948B]">{product.oldPrice.toLocaleString()}원</del>
                      )}
                    </div>

                    <p className="text-sm text-[#57524C] leading-relaxed">{product.description}</p>

                    <div className="pt-2 flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleLike(product.id)}
                        aria-label="찜하기"
                        className="w-12 h-12 border border-[#D4CCC0] flex items-center justify-center hover:bg-[#FAF9F6] cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            likedIds.includes(product.id) ? 'fill-[#9A4329] text-[#9A4329]' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(product);
                          setCartOpen(true);
                        }}
                        className="flex-1 h-12 bg-[#9A4329] text-white text-sm font-medium hover:bg-[#823620] transition-colors cursor-pointer"
                      >
                        장바구니 담기
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            );
          })()
        ) : pathname === '/shop' ? (
          (() => {
            const catParam = searchParams.get('category');
            const qParam = searchParams.get('q') || '';
            const shopList = products.filter((product) => {
              const catOk = !catParam || product.category === catParam;
              const qOk =
                !qParam || `${product.name} ${product.category}`.toLowerCase().includes(qParam.toLowerCase());
              return catOk && qOk;
            });

            return (
              <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAE4DB] pb-6">
                  <div>
                    <p className="text-xs tracking-[0.12em] uppercase text-[#756F67]">Store Catalog</p>
                    <h1
                      className="text-3xl font-medium mt-1"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {catParam ? `${catParam} 컬렉션` : qParam ? `"${qParam}" 검색 결과` : '전체 상품'}
                    </h1>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-[#EFECE5]">
                    {(['전체', '사료', '간식'] as const).map((tabName) => {
                      const active =
                        (!catParam && tabName === '전체') || catParam === tabName;
                      return (
                        <button
                          key={tabName}
                          type="button"
                          onClick={() =>
                            navigate(tabName === '전체' ? '/shop' : `/shop?category=${encodeURIComponent(tabName)}`)
                          }
                          className={`px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active ? 'bg-white text-[#1C1B19]' : 'text-[#57524C] hover:text-[#1C1B19]'
                          }`}
                        >
                          {tabName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {shopList.length === 0 ? (
                  <p className="text-sm text-[#756F67] py-16 text-center border border-[#EAE4DB] bg-white">
                    조건에 맞는 상품이 없습니다.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {shopList.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isLiked={likedIds.includes(product.id)}
                        onToggleLike={toggleLike}
                        onAddToCart={addToCart}
                        onOpenProduct={(id) => navigate(`/product/${id}`)}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })()
        ) : pathname === '/benefit' ? (
          <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-12">
            <div className="border-b border-[#EAE4DB] pb-6">
              <p className="text-xs tracking-[0.12em] uppercase text-[#756F67]">Member Benefits</p>
              <h1 className="text-3xl font-medium mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                멍득템 멤버십 혜택
              </h1>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {(['pooch_club', 'gold_dog', 'vip'] as const).map((tierKey, index) => {
                const info = tierMetadata[tierKey];
                return (
                  <article key={tierKey} className="bg-white border border-[#EAE4DB] p-6 space-y-2">
                    <p className="text-xs text-[#756F67] tabular-nums">
                      0{index + 1} · {info.badge}
                    </p>
                    <h2 className="text-lg font-semibold">{info.label}</h2>
                    <p className="text-sm text-[#57524C] leading-relaxed">{info.perk}</p>
                  </article>
                );
              })}
            </div>

            <div className="space-y-6">
              <h2 className="text-xl font-semibold">추천 특가 상품</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isLiked={likedIds.includes(product.id)}
                    onToggleLike={toggleLike}
                    onAddToCart={addToCart}
                    onOpenProduct={(id) => navigate(`/product/${id}`)}
                  />
                ))}
              </div>
            </div>
          </section>
        ) : pathname === '/guide' ? (
          <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="border-b border-[#EAE4DB] pb-6">
              <p className="text-xs tracking-[0.12em] uppercase text-[#756F67]">Care Journal</p>
              <h1 className="text-3xl font-medium mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                반려견 케어 가이드
              </h1>
              <p className="text-sm text-[#57524C] mt-2">
                건강한 영양 급여부터 계절별 산책 팁까지, 매일 실천할 수 있는 반려 생활 가이드입니다.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {careGuides
                .filter((g) => g.featured)
                .map((guide) => (
                  <article key={guide.id} className="lg:col-span-6 bg-white border border-[#EAE4DB]">
                    <div className="aspect-[16/9] bg-[#F4F1EA] overflow-hidden">
                      <ProductImage src={guide.image} alt={guide.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-6 space-y-2.5">
                      <p className="text-xs text-[#756F67] tabular-nums">
                        {guide.tag} · {guide.date}
                      </p>
                      <h2 className="text-xl font-semibold">{guide.title}</h2>
                      <p className="text-sm text-[#57524C] leading-relaxed">{guide.summary}</p>
                    </div>
                  </article>
                ))}

              <div className="lg:col-span-6 divide-y divide-[#EAE4DB] border border-[#EAE4DB] bg-white">
                {careGuides
                  .filter((g) => !g.featured)
                  .map((guide) => (
                    <article key={guide.id} className="p-5 flex gap-4 items-center">
                      <div className="w-24 h-20 bg-[#F4F1EA] shrink-0 overflow-hidden">
                        <ProductImage src={guide.image} alt={guide.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-[#756F67] tabular-nums">
                          {guide.tag} · {guide.date}
                        </p>
                        <h3 className="text-base font-semibold mt-0.5">{guide.title}</h3>
                        <p className="text-xs text-[#57524C] mt-1 leading-relaxed">{guide.summary}</p>
                      </div>
                    </article>
                  ))}
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* 1. Storefront Hero */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
              <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                  <div className="space-y-4">
                    <p className="text-xs tracking-[0.14em] uppercase text-[#756F67]">
                      Daily Pet Wellness
                    </p>
                    <h1
                      className="text-4xl sm:text-5xl font-medium leading-[1.15] tracking-tight text-[#1C1B19]"
                      style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                    >
                      반려인의 일상을
                      <br />
                      <em className="italic font-normal text-[#9A4329]">더 따뜻하게.</em>
                    </h1>
                    <p className="text-sm sm:text-base text-[#57524C] leading-relaxed max-w-md">
                      매일 함께하는 시간에 어울리는 그레인 프리 사료와 부드러운 데일리 트릿을 엄선했습니다.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => navigate('/shop')}
                      className="px-6 py-3 bg-[#1C1B19] text-white text-xs font-medium inline-flex items-center gap-2 hover:bg-[#33312E] transition-colors cursor-pointer"
                    >
                      스토어 둘러보기 <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/guide')}
                      className="text-xs font-medium text-[#1C1B19] underline underline-offset-4 hover:text-[#9A4329] cursor-pointer"
                    >
                      케어 가이드 보기
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[420px] bg-[#EFECE5] border border-[#EAE4DB] overflow-hidden">
                  <ProductImage
                    src={HERO_IMAGE}
                    alt="아침 산책길을 걷는 웰시코기와 푸들"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* 2. Curated Products + Category Filter */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 border-t border-[#EAE4DB]" id="products">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs tracking-[0.12em] uppercase text-[#756F67]">Curated Collection</p>
                  <h2 className="text-2xl sm:text-3xl font-medium mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                    멍득템 추천 제품
                  </h2>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#EFECE5]">
                  {(['전체', '사료', '간식'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setFilter(item)}
                      className={`px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        filter === item ? 'bg-white text-[#1C1B19]' : 'text-[#57524C] hover:text-[#1C1B19]'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isLiked={likedIds.includes(product.id)}
                    onToggleLike={toggleLike}
                    onAddToCart={addToCart}
                    onOpenProduct={(id) => navigate(`/product/${id}`)}
                  />
                ))}

                {categories.length > 0 && filter === '전체' && !query && (
                  <article
                    onClick={() => navigate('/guide')}
                    role="link"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate('/guide');
                      }
                    }}
                    className="group cursor-pointer flex flex-col border border-[#EAE4DB] bg-white transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="aspect-[4/3] bg-[#F4F1EA] overflow-hidden">
                      <ProductImage
                        src={careGuides[0].image}
                        alt={careGuides[0].title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <p className="text-xs text-[#756F67] mb-1.5 tabular-nums">
                          케어 가이드 · {careGuides[0].date}
                        </p>
                        <h3 className="text-base font-semibold text-[#1C1B19]">{careGuides[0].title}</h3>
                        <p className="text-xs text-[#57524C] mt-1.5 leading-relaxed">
                          {careGuides[0].summary}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A4329]">
                        가이드 읽기 <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </article>
                )}
              </div>
            </section>

            {/* 3. Member Benefits Strip */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 border-t border-[#EAE4DB]">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs tracking-[0.12em] uppercase text-[#756F67]">Membership</p>
                  <h2 className="text-2xl font-medium mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                    회원 전용 적립과 혜택
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(isVerifiedMember ? '/benefit' : '/signup')}
                  className="text-xs font-medium text-[#1C1B19] underline underline-offset-4 hover:text-[#9A4329] cursor-pointer"
                >
                  {isVerifiedMember ? '멤버십 상세 보기' : '가입하고 3,000P 받기'}
                </button>
              </div>
              <div className="grid md:grid-cols-3 gap-6">
                <article className="bg-white border border-[#EAE4DB] p-6 space-y-1.5">
                  <p className="text-xs text-[#756F67] tabular-nums">01 · 가입 즉시 적립</p>
                  <h3 className="text-base font-semibold">웰컴 3,000 포인트</h3>
                  <p className="text-xs text-[#57524C] leading-relaxed">
                    Google 또는 이메일 인증 가입 시 30,000원 상당의 3,000P가 즉시 지급됩니다.
                  </p>
                </article>
                <article className="bg-white border border-[#EAE4DB] p-6 space-y-1.5">
                  <p className="text-xs text-[#756F67] tabular-nums">02 · 첫 주문 리워드</p>
                  <h3 className="text-base font-semibold">결제 금액 5% 적립</h3>
                  <p className="text-xs text-[#57524C] leading-relaxed">
                    첫 결제 시 실결제 금액의 5%가 포인트로 자동 적립됩니다.
                  </p>
                </article>
                <article className="bg-white border border-[#EAE4DB] p-6 space-y-1.5">
                  <p className="text-xs text-[#756F67] tabular-nums">03 · 누적 등급 우대</p>
                  <h3 className="text-base font-semibold">골드로그 · VIP 승급</h3>
                  <p className="text-xs text-[#57524C] leading-relaxed">
                    누적 주문 금액에 따라 회원 등급이 자동 산정되어 추가 혜택이 제공됩니다.
                  </p>
                </article>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-[#E5DFD5] bg-white mt-12" id="customer-center">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-3">
            <span className="text-lg font-semibold" style={{ fontFamily: 'var(--font-display)' }}>
              멍득템
            </span>
            <p className="text-xs text-[#756F67] mt-2">반려견의 건강한 하루를 위한 큐레이션 스토어</p>
          </div>
          <div className="md:col-span-6 text-xs text-[#57524C] space-y-1.5 leading-relaxed">
            <p>상호: 멍 득템 | 대표자명: 정동일</p>
            <p>사업자등록번호: 123-45-67890 | 통신판매업신고번호: 제 1234-경기-5678 호</p>
            <p>경기도 남양주시 다산순환로 20 다산현대프리미어캠퍼스몰 6층 AA-06-019</p>
            <p>고객센터: support@mung-deuktem.co.kr | 070-4833-6890</p>
          </div>
          <div className="md:col-span-3 flex md:justify-end gap-4 text-xs text-[#57524C]">
            <button type="button" onClick={() => navigate('/benefit')} className="hover:text-[#1C1B19] cursor-pointer">
              혜택 안내
            </button>
            <button type="button" onClick={() => navigate('/guide')} className="hover:text-[#1C1B19] cursor-pointer">
              케어 가이드
            </button>
          </div>
        </div>
        <div className="border-t border-[#F0ECE6] py-4 px-4 text-center text-xs text-[#756F67]">
          Copyright © 2026 mung-deuktem.shop All rights reserved.
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1C1B19] text-white text-xs px-4 py-2.5 shadow-md"
        >
          {toastMessage}
        </div>
      )}

      <SearchOverlay
        open={searchOpen}
        query={query}
        setQuery={setQuery}
        onClose={() => setSearchOpen(false)}
        onSubmitSearch={() => {
          setSearchOpen(false);
          navigate(query.trim() ? `/shop?q=${encodeURIComponent(query.trim())}` : '/shop');
        }}
      />

      <CartDrawer
        open={cartOpen}
        cartItems={cartItems}
        cartCount={cartCount}
        cartTotal={cartTotal}
        profile={profile}
        isVerifiedMember={isVerifiedMember}
        pointsToUse={pointsToUse}
        setPointsToUse={setPointsToUse}
        onChangeQuantity={changeCartQuantity}
        onRemoveItem={removeFromCart}
        onClose={() => setCartOpen(false)}
        onProceedToOrder={handleProceedToOrder}
        onNavigate={navigate}
      />

      <BenefitModal
        open={benefitOpen}
        onClose={() => setBenefitOpen(false)}
        onOpenMemberModal={() => {
          setBenefitOpen(false);
          setMemberModalOpen(true);
        }}
      />

      <MemberModal
        open={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        authUser={authUser}
        profile={profile}
        contact={contact}
        pointsHistory={pointsHistory}
        orders={orders}
        onUpdateName={async (newName) => {
          if (authUser) {
            await updateMemberDisplayName(authUser.uid, newName);
          }
        }}
        onCancelOrder={async (orderId) => {
          if (authUser) {
            await cancelMemberOrder(authUser.uid, orderId);
          }
        }}
        onLogout={handleLogout}
        onGoLogin={() => navigate('/login')}
      />

      <ShippingModal
        open={shippingOpen}
        submitting={orderSubmitting}
        orderReceipt={orderReceipt}
        orderError={orderError}
        shippingForm={shippingForm}
        setShippingForm={setShippingForm}
        onSubmitOrder={handleSubmitOrder}
        onClose={() => {
          setShippingOpen(false);
          setOrderReceipt(null);
          setOrderError('');
        }}
      />
    </div>
  );
}
