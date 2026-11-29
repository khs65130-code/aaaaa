import { Audiobook, PointPackage } from '../types/library';

export const INITIAL_POINT_PACKAGES: PointPackage[] = [
  { id: 'pkg-basic', name: '베이직', amountKrw: 1000, points: 1000, subtitle: '유료 오디오북 1권 바로 구매' },
  { id: 'pkg-standard', name: '스탠다드', amountKrw: 5000, points: 5000, subtitle: '가장 많이 선택하는 실속 충전' },
  { id: 'pkg-premium', name: '프리미엄', amountKrw: 10000, points: 10000, subtitle: '인기 유료 오디오북 여러 권 소장' },
  { id: 'pkg-vip', name: 'VIP', amountKrw: 30000, points: 30000, subtitle: '도서관 전체 소장용 대용량 충전' },
];

export const INITIAL_AUDIOBOOKS: Audiobook[] = [
  // ==========================================
  // 무료 오디오북 5선 (청취 1분당 10P 적립)
  // ==========================================
  {
    audiobookId: '7000832',
    title: '어린왕자',
    author: '생텍쥐페리',
    narrator: '오디언 성우진',
    description:
      '사막에 불시착한 비행사와 작은 별 B-612에서 온 어린왕자의 만남을 그린 세계인의 고전입니다. 여우가 건네는 "길들인다"는 말의 진짜 의미와 눈에 보이지 않는 소중한 가치를 따스한 낭독으로 만나보세요.',
    coverImage: '/assets/aistudio/7000832______ecba9868.jpg',
    audioFile: '/assets/aistudio/7000832______e22b5ee3.mp3',
    duration: 860, // 14분 20초
    category: '소설',
    isFree: true,
    pointPrice: 0,
    isActive: true,
    featuredTag: '무료 인기 1위 · 1분당 10P',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 사막에서 만난 작은 왕자', startSec: 0, endSec: 280 },
      { index: 2, title: '2장. 장미꽃과 소행성 B-612', startSec: 280, endSec: 570 },
      { index: 3, title: '3장. 여우와의 대화, 길들임의 의미', startSec: 570, endSec: 860 },
    ],
  },
  {
    audiobookId: '7001209',
    title: '바보가 바보들에게',
    author: '김수환',
    narrator: '오디언 성우진',
    description:
      '우리 시대의 큰 어른 김수환 추기경이 남긴 지혜와 사랑의 잠언집입니다. 삶이 힘겨워도 용기와 희망을 잃지 않도록 다독이는 깊은 울림의 문장들을 고요한 음성으로 전합니다.',
    coverImage: '/assets/aistudio/7001209___________06547df2.jpg',
    audioFile: '/assets/aistudio/7001209___________4d7ddbe4.mp3',
    duration: 202, // 3분 22초
    category: '인문/철학',
    isFree: true,
    pointPrice: 0,
    isActive: true,
    featuredTag: '무료 추천 · 1분당 10P',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 스스로를 바보라 부른 마음', startSec: 0, endSec: 100 },
      { index: 2, title: '2장. 서로를 비추는 사랑의 잠언', startSec: 100, endSec: 202 },
    ],
  },
  {
    audiobookId: '7003606',
    title: '노인과 바다',
    author: '어니스트 헤밍웨이',
    narrator: '배우 이보영',
    description:
      '84일 동안 고기를 잡지 못한 노인 산티아고의 위대한 항해와 인간 승리의 서사. 배우 이보영의 깊고 섬세한 목소리로 만나는 퓰리처상 수상 고전 명작 오디오북입니다.',
    coverImage: '/assets/aistudio/7003606______________3da7d3fe.jpg',
    audioFile: '/assets/aistudio/7003606______________1a9470e7.mp3',
    duration: 899, // 14분 59초
    category: '소설',
    isFree: true,
    pointPrice: 0,
    isActive: true,
    featuredTag: '셀럽 낭독 무료 · 1분당 10P',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 여든다섯 번째 출항', startSec: 0, endSec: 300 },
      { index: 2, title: '2장. 망망대해의 사투', startSec: 300, endSec: 600 },
      { index: 3, title: '3장. 인간은 패배하지 않는다', startSec: 600, endSec: 899 },
    ],
  },
  {
    audiobookId: '7033270',
    title: '우울해서 빵을 샀어',
    author: '안드레아 카스프르작',
    narrator: '오디언 성우진',
    description:
      '평범한 일상이 로맨틱 영화의 한 장면처럼 빛나도록 돕는 52가지 감성 레시피. 마음이 지치고 가라앉는 날, 다정한 위로와 소소한 행복을 건네는 감성 에세이입니다.',
    coverImage: '/assets/aistudio/7033270____________cfdc9c60.jpg',
    audioFile: '/assets/aistudio/7033270____________73c94e19.mp3',
    duration: 682, // 11분 22초
    category: '에세이',
    isFree: true,
    pointPrice: 0,
    isActive: true,
    featuredTag: '힐링 에세이 · 1분당 10P',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 작은 사치가 주는 다정한 온기', startSec: 0, endSec: 230 },
      { index: 2, title: '2장. 나를 돌보는 오후의 레시피', startSec: 230, endSec: 460 },
      { index: 3, title: '3장. 내일을 기다리는 가벼운 발걸음', startSec: 460, endSec: 682 },
    ],
  },
  {
    audiobookId: '7035860',
    title: '마흔에 읽는 다산',
    author: '정성희',
    narrator: '오디언 성우진',
    description:
      '품격 있는 어른을 위한 다산 정약용의 인생 수업. 인생의 반환점을 지나며 흔들리는 마음의 중심을 잡고, 지혜롭게 삶의 태도를 가다듬도록 돕는 실용 인문서입니다.',
    coverImage: '/assets/aistudio/7035860___________a755a4d6.jpg',
    audioFile: '/assets/aistudio/7035860___________c7f1514c.mp3',
    duration: 569, // 9분 29초
    category: '인문/철학',
    isFree: true,
    pointPrice: 0,
    isActive: true,
    featuredTag: '인문 추천 · 1분당 10P',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 흔들리지 않는 삶의 기준', startSec: 0, endSec: 190 },
      { index: 2, title: '2장. 다산이 들려주는 절제와 성찰', startSec: 190, endSec: 380 },
      { index: 3, title: '3장. 품격 있는 어른의 태도', startSec: 380, endSec: 569 },
    ],
  },

  // ==========================================
  // 유료(포인트 구매) 오디오북 5선 (재생시간 비례 최소 1,000P ~ 2,000P)
  // ==========================================
  {
    audiobookId: '7033728',
    title: '데일 카네기 인간관계론',
    author: '데일 카네기',
    narrator: '오디언 성우진',
    description:
      '전 세계 6천만 부 이상 판매된 인간관계의 바이블. 사람의 마음을 얻고 신뢰를 쌓으며 갈등을 지혜롭게 풀어가는 핵심 원리를 명쾌한 낭독으로 정리했습니다.',
    coverImage: '/assets/aistudio/7033728______________1c8556ec.jpg',
    audioFile: '/assets/aistudio/7033728______________53d34e77.mp3',
    duration: 156, // 2분 36초
    category: '자기계발',
    isFree: false,
    pointPrice: 1000,
    isActive: true,
    featuredTag: '베스트셀러 소장작',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 사람의 마음을 움직이는 기본 원칙', startSec: 0, endSec: 78 },
      { index: 2, title: '2장. 호감과 신뢰를 얻는 대화법', startSec: 78, endSec: 156 },
    ],
  },
  {
    audiobookId: '7033083',
    title: '위버멘쉬',
    author: '프리드리히 니체',
    narrator: '오디언 성우진',
    description:
      '누구의 시선도 아닌 내 의지대로 살아가겠다는 선언. 타인의 기준에서 벗어나 스스로 가치를 창조하는 니체 철학의 핵심 "위버멘쉬(Übermensch)"를 깊이 있게 들려줍니다.',
    coverImage: '/assets/aistudio/7033083______63472319.jpg',
    audioFile: '/assets/aistudio/7033083______b82c9b81.mp3',
    duration: 419, // 6분 59초
    category: '인문/철학',
    isFree: false,
    pointPrice: 1200,
    isActive: true,
    featuredTag: '철학 스테디셀러',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 기존의 껍질을 깨는 사유', startSec: 0, endSec: 210 },
      { index: 2, title: '2장. 자기 극복과 운명애의 선언', startSec: 210, endSec: 419 },
    ],
  },
  {
    audiobookId: '7012500',
    title: '모순',
    author: '양귀자',
    narrator: '오디언 성우진',
    description:
      '사랑과 결혼, 삶의 모순을 정면으로 마주한 스물다섯 안진진의 치열한 기록. 오랜 시간 독서계를 울린 한국 현대소설의 명작을 몰입감 높은 낭독으로 소장하세요.',
    coverImage: '/assets/aistudio/7012500____fb5a356c.jpg',
    audioFile: '/assets/aistudio/7012500____88f6fcb7.mp3',
    duration: 852, // 14분 12초
    category: '소설',
    isFree: false,
    pointPrice: 1500,
    isActive: true,
    featuredTag: '한국 소설 명작',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 쌍둥이 이모와 두 어머니', startSec: 0, endSec: 285 },
      { index: 2, title: '2장. 나영규와 김장우 사이에서', startSec: 285, endSec: 570 },
      { index: 3, title: '3장. 삶이라는 모순을 끌어안다', startSec: 570, endSec: 852 },
    ],
  },
  {
    audiobookId: '7016465',
    title: '말의 품격',
    author: '이기주',
    narrator: '오디언 성우진',
    description:
      '말과 사람과 품격에 대한 사려 깊은 생각들. 말 한마디에 담긴 사람의 온도와 깊이를 성찰하며, 관계의 격을 높이는 경청과 화법의 지혜를 전합니다.',
    coverImage: '/assets/aistudio/7016465_______c467d975.jpg',
    audioFile: '/assets/aistudio/7016465_______e83cc260.mp3',
    duration: 992, // 16분 32초
    category: '에세이',
    isFree: false,
    pointPrice: 1800,
    isActive: true,
    featuredTag: '프리미엄 에세이',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 이청득심, 들음으로써 마음을 얻다', startSec: 0, endSec: 330 },
      { index: 2, title: '2장. 말의 무게와 침묵의 여백', startSec: 330, endSec: 660 },
      { index: 3, title: '3장. 품격을 지키는 언어의 온도', startSec: 660, endSec: 992 },
    ],
  },
  {
    audiobookId: '7016360',
    title: '내 다리가 부러진 날',
    author: '오디언 편집부',
    narrator: '오디언 성우진',
    description:
      '다리가 부러져 깁스를 하게 된 형민이의 비밀스러운 일기장! 좌충우돌 유쾌한 에피소드와 가족·친구들의 따뜻한 마음이 생생한 음향과 연기로 펼쳐집니다.',
    coverImage: '/assets/aistudio/7016360_____________9e3fe185.jpg',
    audioFile: '/assets/aistudio/7016360_____________7680c6ef.mp3',
    duration: 1146, // 19분 06초
    category: '소설',
    isFree: false,
    pointPrice: 2000,
    isActive: true,
    featuredTag: '온 가족 오디오 드라마',
    audioStatus: 'attached',
    chapters: [
      { index: 1, title: '1장. 함부로 읽지 마시오! 형민이의 일기', startSec: 0, endSec: 380 },
      { index: 2, title: '2장. 목발 짚고 등교하는 날', startSec: 380, endSec: 760 },
      { index: 3, title: '3장. 깁스 위에 적힌 응원의 메시지', startSec: 760, endSec: 1146 },
    ],
  },
];
