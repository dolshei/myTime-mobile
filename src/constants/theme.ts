/** 화면 설계의 색 규칙: 노란색은 고정 시간, 붉은색은 가용 시간과 새는 시간, 회색은 수면. */
export const colors = {
  ink: '#1B1D22',
  sub: '#5B616B',
  line: '#DDE0E5',
  control: '#A9AFB8',
  paper: '#FFFFFF',
  ground: '#F4F5F7',
  fixed: '#FFDD57',
  free: '#FFD0C2',
  freeText: '#9A3412',
  sleep: '#D9DCE1',
  uncategorized: '#ECEEF1',
} as const;

/** 영역에 쓸 수 있는 색. 고정(노란색), 가용(붉은색), 수면(회색)과 헷갈리는 색은 넣지 않는다. */
export const categoryPalette = ['#A6E3D8', '#BBD6FF', '#DACDFF', '#FFC9DE', '#CDE8B0', '#B5E3F5', '#E6D3BE', '#C6CCF2'];

/** 회원 가입 때 만들어지는 기본 영역. 서버의 기본값과 같아야 한다. */
export const defaultCategories = [
  { name: '체력', color: '#A6E3D8' },
  { name: '배움', color: '#BBD6FF' },
  { name: '돈', color: '#DACDFF' },
] as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 20, xl: 28 } as const;
export const radius = { block: 4, control: 10, button: 12 } as const;
