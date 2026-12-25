import { CategorySlide, Dish, Language } from '../types/menu';
import { formatPrice } from './format';

const SITE = 'https://la-dolce-vita-mauve.vercel.app/';

function setMeta(selector: string, content: string): void {
  document.head.querySelector(selector)?.setAttribute('content', content);
}

/** Keeps <html lang>, the title and the social description in step with the screen. */
export function applySeo(slide: CategorySlide, dish: Dish | undefined, language: Language): void {
  const ru = language === 'ru';
  const title = dish
    ? `${dish.name[language]} — ${slide.navLabel[language].toLowerCase()} | La Dolce Vita`
    : ru
    ? 'La Dolce Vita — итальянский ресторан в Милане'
    : 'La Dolce Vita — Italian restaurant in Milan';
  const description = dish
    ? `${dish.name[language]}, ${formatPrice(dish.price)}. ${dish.subtitle[language]}.`
    : ru
    ? 'Итальянский ресторан высокой кухни в Милане. 6 курсов и 25 авторских блюд: антипасти, паста, основные блюда, пицца, десерты и винная карта.'
    : 'Italian fine dining in Milan. Six courses and 25 creations: antipasti, handmade pasta, secondi, pizza, dolci and the wine list.';

  document.documentElement.lang = language;
  document.title = title;
  const english = new URLSearchParams(window.location.search).get('lang') === 'en';
  document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', english ? `${SITE}?lang=en` : SITE);
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[property="og:locale"]', ru ? 'ru_RU' : 'en_US');
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);
}
