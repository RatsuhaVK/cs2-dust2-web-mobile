// 7 Playable Tactical Operators (4 CT + 3 T) backed by dedicated rigged PBR .glb assets in /assets/characters/
// Matches the 7-column reference lineup:
//   CT (Спецназ):     GIGN, SAS, SAS 2, 707
//   T  (Террористы):  Carrie, Karachenko, Lincoln

export const OPERATORS = {
  // === CT (Спецназ — первые 4 слева направо) ===
  gign: {
    id: 'gign',
    team: 'CT',
    name: 'GIGN',
    role: 'Баллистический щиток',
    desc: 'Тёмно-синяя форма, шлем с жёлтым броневизором, нашивка G.I.G.N.',
    portrait: '/assets/operators/gign.jpg',
    modelUrl: '/assets/characters/gign.glb'
  },
  sas: {
    id: 'sas',
    team: 'CT',
    name: 'SAS',
    role: 'Противогаз и капюшон',
    desc: 'Тёмный капюшон, противогаз со шлангом и двойным фильтром на спине.',
    portrait: '/assets/operators/sas.jpg',
    modelUrl: '/assets/characters/sas.glb'
  },
  sas2: {
    id: 'sas2',
    team: 'CT',
    name: 'SAS 2',
    role: 'Балаклава и капюшон',
    desc: 'Капюшон, чёрная балаклава с открытыми глазами, лёгкий MOLLE-жилет.',
    portrait: '/assets/operators/sas2.jpg',
    modelUrl: '/assets/characters/sas2.glb'
  },
  '707': {
    id: '707',
    team: 'CT',
    name: '707',
    role: 'Спецотряд 707th SMB',
    desc: 'Шлем FAST с тактическими очками, тяжёлый жилет с номером 707 на спине.',
    portrait: '/assets/operators/707.jpg',
    modelUrl: '/assets/characters/707.glb'
  },

  // === T (Террористы — остальные 3 справа) ===
  carrie: {
    id: 'carrie',
    team: 'T',
    name: 'Carrie',
    role: 'Диверсант-разведчик',
    desc: 'Белый тактический топ, чёрные рукава и брюки, длинные волосы, лаймовые акценты.',
    portrait: '/assets/operators/carrie.jpg',
    modelUrl: '/assets/characters/carrie.glb'
  },
  karachenko: {
    id: 'karachenko',
    team: 'T',
    name: 'Karachenko',
    role: 'Наёмник в дублёнке',
    desc: 'Коричневая дублёнка с меховым воротником, красная жилетка, борода и патронташ.',
    portrait: '/assets/operators/karachenko.jpg',
    modelUrl: '/assets/characters/karachenko.glb'
  },
  lincoln: {
    id: 'lincoln',
    team: 'T',
    name: 'Lincoln',
    role: 'Ветеран-оперативник',
    desc: 'Светлая рубашка с галстуком, оливковый бронежилет с жетоном, седые волосы.',
    portrait: '/assets/operators/lincoln.jpg',
    modelUrl: '/assets/characters/lincoln.glb'
  }
};

export const TEAM_OPERATORS = {
  CT: ['gign', 'sas', 'sas2', '707'],
  T: ['carrie', 'karachenko', 'lincoln']
};

export function resolveOperatorId(team, skinId) {
  const list = TEAM_OPERATORS[team] || TEAM_OPERATORS.CT;
  if (skinId && list.includes(skinId)) return skinId;
  return team === 'T' ? 'karachenko' : 'gign';
}

export function getBotOperatorId(team, index = 0) {
  const list = TEAM_OPERATORS[team] || TEAM_OPERATORS.CT;
  return list[Math.abs(index) % list.length];
}

// All 7 operators use authentic rigged PBR .glb meshes — no procedural geometry overlays allowed.
export function applyOperatorAppearance() {}
