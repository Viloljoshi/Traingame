// The camera views and the number keys that choose them.
const COACH = [
  ['aisle', 'standing inside'],
  ['seat', 'window seat'],
  ['door', 'hanging at the door'],
];
/** pressing a key again steps through its views; `coach` says which coach the inside views are in */
export const GROUPS = [
  {
    key: '1',
    name: 'Cab',
    views: [
      ['cab', 'motorman'],
      ['lean', 'head out of the window'],
      ['desk', 'controls close up'],
      ['guard', 'guard’s cab, looking back'],
    ],
  },
  {
    key: '2',
    name: 'Train',
    views: [
      ['front', 'front, orbit'],
      ['rear', 'rear, orbit'],
      ['chase', 'chase'],
      ['side', 'running alongside'],
    ],
  },
  { key: '3', name: 'Last coach', coach: 'last', views: COACH },
  {
    key: '4',
    name: 'Close-up',
    views: [
      ['bogie', 'wheels and bogie'],
      ['panto', 'pantograph and roof'],
      ['coupler', 'between the coaches'],
    ],
  },
  { key: '5', name: 'Middle coach', coach: 'middle', views: COACH },
  {
    key: '6',
    name: 'Trackside',
    views: [
      ['track', 'fly-by'],
      ['platform', 'next platform'],
      ['signal', 'at the next signal'],
    ],
  },
  {
    key: '7',
    name: 'Overhead',
    views: [
      ['drone', 'drone'],
      ['top', 'straight down'],
    ],
  },
  { key: '8', name: 'Free', views: [['free', 'free camera']] },
  {
    key: '9',
    name: 'Other trains',
    views: [
      ['other', 'orbit'],
      ['otherfly', 'fly-by'],
    ],
  },
];
export const ORBIT = new Set(['front', 'rear', 'other', 'wreck', 'drone', 'side']);
export const FOV = {
  cab: 60,
  lean: 64,
  desk: 46,
  guard: 62,
  front: 42,
  rear: 42,
  chase: 52,
  side: 44,
  door: 68,
  seat: 62,
  aisle: 66,
  bogie: 50,
  panto: 52,
  coupler: 58,
  drone: 46,
  top: 46,
  free: 55,
  platform: 50,
  signal: 50,
  other: 42,
  wreck: 48,
};
