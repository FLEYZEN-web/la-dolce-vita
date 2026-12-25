import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { dishImage, dishSrcSet, HERO_SIZES, HERO_SLUG } from './data/dishImages';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

// index.html preloads the hero plate. On a deep link nothing would pick it up, so do it here.
if (window.location.hash.length > 1) {
  const hero = new Image();
  hero.sizes = HERO_SIZES;
  hero.srcset = dishSrcSet(HERO_SLUG);
  hero.src = dishImage(HERO_SLUG, 640);
}
