import '@fontsource-variable/rubik/index.css';
import '@fontsource-variable/rubik/wght-italic.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

// Ценники и этикетки рисуются на canvas, поэтому шрифт нужен до первой отрисовки.
const fonts = ['500 20px "Rubik Variable"', '800 20px "Rubik Variable"', 'italic 800 20px "Rubik Variable"'];
const ready = Promise.all(fonts.flatMap((f) => ['Aoʻ', 'Яж', 'Ҷӣҳ'].map((t) => document.fonts.load(f, t)))).catch(() => {});
await Promise.race([ready, new Promise((r) => setTimeout(r, 3000))]);

createRoot(document.getElementById('root')!).render(<App />);
