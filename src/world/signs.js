// Painted walls and shop boards in one sheet: eight wall paintings above, sixteen boards below. All names are made up.
import { canvasTex } from './mesher.js';

const FONT = '"Kohinoor Devanagari","Noto Sans Devanagari","Mukta","Barlow Condensed",sans-serif';
/** [ground, lettering, large line, small line] */
const PAINTED = [
  ['#e3dcc6', '#22458c', 'पाणी वाचवा', 'जीवन वाचवा'],
  ['#d8b23c', '#8e1f1a', 'श्री गणेश सिमेंट', 'मजबूत घर, मजबूत नाते'],
  ['#dfe2d6', '#1d6a3c', 'स्वच्छ शहर', 'सुंदर शहर'],
  ['#2f63a0', '#f3ecd6', 'ज्ञानदीप क्लासेस', '10वी  12वी  प्रवेश सुरू'],
  ['#e9e3d2', '#b32a22', 'रूळ ओलांडू नका', 'पुलाचा वापर करा'],
  ['#a93a2b', '#f4e7bf', 'जय हनुमान व्यायामशाळा', 'सकाळी 6 ते 10'],
  ['#dcd5c0', '#333333', 'येथे कचरा टाकू नये', ''],
  ['#e8c9a0', '#5a2a72', 'महालक्ष्मी साडी सेंटर', 'स्टेशन रोड'],
];
const BOARDS = [
  ['#f2efe6', '#c21d1d', 'न्यू मेडिकल & जनरल'],
  ['#c8261f', '#fff4d0', 'जम्बो वडापाव'],
  ['#1f4f9a', '#ffffff', 'MOBILE REPAIRING'],
  ['#f0c531', '#8a1a14', 'साई किराणा स्टोअर्स'],
  ['#23683d', '#ffffff', 'HOTEL SHIV SAGAR  VEG'],
  ['#efe9da', '#1f3f86', 'गणेश हार्डवेअर & पेंट्स'],
  ['#7a1f3d', '#f6d98a', 'श्री ज्वेलर्स'],
  ['#e8792c', '#ffffff', 'XEROX  लॅमिनेशन  टायपिंग'],
  ['#f4f1e8', '#222222', 'संगम टेलर्स'],
  ['#0f7f86', '#ffffff', 'OPTICAL  चष्माघर'],
  ['#d9d3c3', '#a01f1f', 'जनता सलून'],
  ['#2b2b2e', '#f3c33c', 'BIRYANI HOUSE'],
  ['#f3e7c0', '#1f6a33', 'ताजी भाजी & फळे'],
  ['#b41f5a', '#ffffff', 'FANCY STORES'],
  ['#e9eef0', '#22468a', 'डॉ. क्लिनिक'],
  ['#8f3a1e', '#f7ecd2', 'CHAI NASHTA  चहा'],
];
const hash = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
function line(g, text, x, y, size, room) {
  g.font = `700 ${size}px ${FONT}`;
  g.save();
  g.translate(x, y);
  g.scale(Math.min(1.25, room / Math.max(1, g.measureText(text).width)), 1);
  g.fillText(text, 0, 0);
  g.restore();
}
let sheet = null;
/** drawn once; kept with smaller copies of itself, so that far boards turn to plain colour */
export function signSheet() {
  return (sheet ||= canvasTex(1024, 1024, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    PAINTED.forEach(([ground, ink, large, small], i) => {
      const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 128];
      g.fillStyle = ground;
      g.fillRect(x, y, 512, 128);
      g.fillStyle = ink;
      line(g, large, x + 256, y + (small ? 52 : 66), 58, 450);
      if (small) line(g, small, x + 256, y + 104, 28, 330);
      for (let k = 0; k < 90; k++) {
        g.fillStyle = `rgba(${k % 3 ? '96,84,66' : '226,218,200'},${0.05 + hash(k + i) * 0.16})`; // flaked and washed out
        g.fillRect(x + hash(k * 3 + i) * 505, y + hash(k * 7 + i) * 122, 3 + hash(k) * 22, 2 + hash(k * 5) * 20);
      }
    });
    BOARDS.forEach(([ground, ink, text], i) => {
      const [x, y] = [(i % 2) * 512, 512 + Math.floor(i / 2) * 64];
      g.fillStyle = ground;
      g.fillRect(x, y, 512, 64);
      g.fillStyle = ink;
      line(g, text, x + 256, y + 35, 44, 460);
    });
  }));
}
