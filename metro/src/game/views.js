// The camera views and the number keys that choose them.
export const BOGIE = 0.335; // of a car's length from its middle to a bogie

/** pressing a key again steps through its views */
export const GROUPS = [
  { key: '1', name: 'Cab', views: [['cab', 'driver’s seat'], ['desk', 'controls close up'], ['rear', 'rear cab, looking back']] },
  { key: '2', name: 'Train', views: [['front', 'front, orbit'], ['back', 'rear, orbit'], ['chase', 'chase'], ['side', 'running alongside']] },
  { key: '3', name: 'Saloon', views: [['aisle', 'standing in the crowd'], ['seat', 'window seat'], ['door', 'by the doors']] },
  { key: '4', name: 'Close-up', views: [['bogie', 'wheels and bogie'], ['panto', 'pantograph and roof'], ['coupler', 'between the cars']] },
  { key: '5', name: 'Station', views: [['platform', 'next platform'], ['stop', 'platform from above']] },
  { key: '6', name: 'Lineside', views: [['track', 'fly-by'], ['street', 'from the road below']] },
  { key: '7', name: 'Overhead', views: [['drone', 'drone'], ['top', 'straight down']] },
  { key: '8', name: 'Free', views: [['free', 'free camera']] },
  { key: '9', name: 'Other trains', views: [['other', 'orbit'], ['otherfly', 'fly-by']] },
]; // prettier-ignore
export const ORBIT = new Set(['front', 'back', 'side', 'drone', 'other', 'stop']);
export const FOV = { cab: 62, desk: 44, rear: 62, front: 42, back: 42, chase: 54, side: 44, aisle: 70, seat: 64, door: 68, bogie: 50, panto: 52, coupler: 58, platform: 56, stop: 50, track: 50, street: 58, drone: 46, top: 46, free: 58, other: 42, otherfly: 50 }; // prettier-ignore
/** views from within the train, and which car they are in: 0 first, 1 last, 0.5 middle */
export const INSIDE = { cab: 0, desk: 0, rear: 1, aisle: 0.4, seat: 0.4, door: 0.4 };
