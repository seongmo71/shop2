import { Category, MembershipTier, Product } from '../types';

export const WON_PER_POINT = 10;

export const HERO_IMAGE = '/src/assets/images/hero_dogs_walk_1797577841342.jpg';
export const GUIDE_FEATURED_IMAGE = '/src/assets/images/guide_summer_dog_1797577843438.jpg';

export const categories: Category[] = [
  {
    name: '사료',
    sub: '건식·습식·자연식',
    image: '/src/assets/images/product_salmon_kibble_1797577841653.jpg',
  },
  {
    name: '간식',
    sub: '트릿·덴탈·수제',
    image: '/src/assets/images/product_dental_treats_1797577841339.jpg',
  },
];

export const products: Product[] = [
  {
    id: 1,
    category: '사료',
    name: '데일리 그레인 프리 사료',
    option: '연어·고구마 2kg',
    price: 29000,
    oldPrice: 34000,
    rating: 4.8,
    reviews: 214,
    badge: 'BEST',
    description:
      '연어와 고구마를 균형 있게 배합해 피모와 소화 건강을 함께 돌보는 데일리 그레인 프리 식단입니다.',
    image: '/src/assets/images/product_salmon_kibble_1797577841653.jpg',
  },
  {
    id: 2,
    category: '간식',
    name: '오늘의 부드러운 덴탈 트릿',
    option: '닭가슴살 120g',
    price: 8900,
    oldPrice: 12800,
    rating: 4.9,
    reviews: 328,
    badge: '22% SALE',
    description:
      '순수 닭가슴살을 저온 건조해 소형견과 노령견도 부담 없이 즐길 수 있는 부드러운 덴탈 간식입니다.',
    image: '/src/assets/images/product_dental_treats_1797577841339.jpg',
  },
];

export const careGuides = [
  {
    id: 'summer-walk',
    date: '2026. 06. 18',
    tag: '계절 케어',
    title: '여름철 산책과 영양 급여 가이드',
    summary:
      '기온이 높은 날에는 이른 아침이나 해 진 뒤 산책을 권장하며, 충분한 수분 보충으로 컨디션을 관리하세요.',
    image: GUIDE_FEATURED_IMAGE,
    featured: true,
  },
  {
    id: 'safe-walk',
    date: '2026. 05. 22',
    tag: '산책 습관',
    title: '반려견과 안전하게 산책하는 법',
    summary: '날씨와 노면 온도에 맞춘 산책 준비와 무리하지 않는 보행 페이스를 확인하세요.',
    image: HERO_IMAGE,
    featured: false,
  },
  {
    id: 'indoor-nosework',
    date: '2026. 04. 14',
    tag: '실내 놀이',
    title: '집에서도 즐기는 노즈워크',
    summary: '후각 놀이로 실내 스트레스를 줄이고 집중력을 높이는 10분 루틴을 소개합니다.',
    image: '/src/assets/images/category_dog_care_1797577842992.jpg',
    featured: false,
  },
  {
    id: 'treat-checklist',
    date: '2026. 03. 09',
    tag: '영양 기준',
    title: '간식 급여 전 체크리스트',
    summary: '일일 권장 칼로리에 맞춰 급여량을 조절하고 알레르기 유발 성분을 점검하세요.',
    image: '/src/assets/images/product_dental_treats_1797577841339.jpg',
    featured: false,
  },
  {
    id: 'choose-kibble',
    date: '2026. 02. 28',
    tag: '식단 선택',
    title: '우리 아이에게 맞는 사료 고르기',
    summary: '연령과 활동량에 따라 단백질원 및 알갱이 크기를 고르는 기본 기준을 정리했습니다.',
    image: '/src/assets/images/product_salmon_kibble_1797577841653.jpg',
    featured: false,
  },
];

export const tierMetadata: Record<
  MembershipTier,
  { label: string; badge: string; thresholdWon: number; perk: string }
> = {
  pooch_club: {
    label: '포치 클럽',
    badge: '신규 회원',
    thresholdWon: 0,
    perk: '가입 즉시 3,000P 적립 · 첫 결제 5% 적립',
  },
  gold_dog: {
    label: '골드로그',
    badge: '누적 20만원 이상',
    thresholdWon: 200000,
    perk: '매월 무료배송 쿠폰 2매 · 우선 상담',
  },
  vip: {
    label: 'VIP 멤버',
    badge: '누적 50만원 이상',
    thresholdWon: 500000,
    perk: '상시 우선 배송 · 신제품 사전 체험',
  },
};
