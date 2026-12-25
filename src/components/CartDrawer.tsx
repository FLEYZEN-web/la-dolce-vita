import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { CheckCircle2, ChefHat, Minus, Plus, Trash2, UtensilsCrossed, Wine, X } from 'lucide-react';
import { CartItem, Dish, Language, OrderRecord } from '../types/menu';
import { getDishById, getSlideById, UI_COPY } from '../data/menuData';
import { dishImage } from '../data/dishImages';
import { formatPrice } from '../lib/format';
import { useDialog } from '../hooks/useDialog';
import { soundEngine } from '../utils/sound';

interface CartDrawerProps {
  open: boolean;
  language: Language;
  items: CartItem[];
  orders: OrderRecord[];
  subtotal: number;
  onClose: () => void;
  onAddQuickDish: (dish: Dish) => void;
  onUpdateQuantity: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onPlaceOrder: (tableNumber: string, guestName: string, includeService?: boolean) => OrderRecord;
  onAdvanceOrderStatus: (orderId: string, status: OrderRecord['status']) => void;
}

const ORDER_STEPS: Array<{ key: OrderRecord['status']; en: string; ru: string; after: number }> = [
  { key: 'received', en: 'Received', ru: 'Принят', after: 0 },
  { key: 'preparing', en: 'Kitchen', ru: 'На кухне', after: 3200 },
  { key: 'plating', en: 'Plating', ru: 'Сервировка', after: 7500 },
  { key: 'served', en: 'Served', ru: 'Подан', after: 12000 },
];

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  language,
  items,
  orders,
  subtotal,
  onClose,
  onAddQuickDish,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onPlaceOrder,
  onAdvanceOrderStatus,
}) => {
  const [tableNumber, setTableNumber] = useState('07');
  const [guestName, setGuestName] = useState('');
  const [includeService, setIncludeService] = useState(true);
  const [tab, setTab] = useState<'cart' | 'orders'>('cart');

  const root = useRef<HTMLDivElement | null>(null);
  useDialog(open, root, onClose);

  // The kitchen follows the clock, so an order keeps moving after a reload as well.
  useEffect(() => {
    const timers = orders.flatMap((order) => {
      const age = Date.now() - Date.parse(order.createdAt);
      const at = ORDER_STEPS.findIndex((s) => s.key === order.status);
      return ORDER_STEPS.slice(at + 1).map((step) =>
        window.setTimeout(() => onAdvanceOrderStatus(order.id, step.key), Math.max(0, step.after - age))
      );
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [orders, onAdvanceOrderStatus]);

  const serviceCharge = includeService ? subtotal * 0.1 : 0;
  const grandTotal = subtotal + serviceCharge;

  const sommelierSuggestion = useMemo(() => {
    if (items.length === 0) return null;
    const hasDrink = items.some((it) => it.dishId.startsWith('bevande-'));
    if (hasDrink) return null;
    const firstFood = getDishById(items[0].dishId);
    const suggestedId = firstFood?.pairingDishId ?? 'bevande-barolo';
    return getDishById(suggestedId) ?? null;
  }, [items]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    soundEngine.playAdd();
    onPlaceOrder(tableNumber, guestName, includeService);
    setTab('orders');
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/80"
          />

          <m.div
            ref={root}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={language === 'ru' ? 'Ваш заказ' : 'Your Order'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="sheet fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-champagne/20 bg-black text-ivory"
          >
            {/* Header */}
            <div className="sheet-head flex items-center justify-between border-b border-ivory/10 px-6 py-6 sm:px-8">
              <div>
                <div className="text-[11px] tracking-[0.14em] text-champagne uppercase">
                  LA DOLCE VITA · {language === 'ru' ? 'МИЛАН' : 'MILANO'}
                </div>
                <h2 className="font-editorial mt-1 text-[28px] leading-none font-normal">
                  {language === 'ru' ? 'Ваш заказ' : 'Your Order'}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={language === 'ru' ? 'Закрыть корзину' : 'Close order drawer'}
                className="icon-button -mr-3"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-ivory/10 px-6 sm:px-8">
              <button
                type="button"
                onClick={() => setTab('cart')}
                className={`relative py-3.5 pr-6 text-[11px] font-medium tracking-[0.14em] uppercase transition-colors ${
                  tab === 'cart' ? 'text-ivory' : 'text-limestone hover:text-ivory'
                }`}
              >
                {language === 'ru'
                  ? `Выбрано (${items.reduce((s, i) => s + i.quantity, 0)})`
                  : `Selection (${items.reduce((s, i) => s + i.quantity, 0)})`}
                {tab === 'cart' && <span className="absolute right-6 bottom-0 left-0 h-[1px] bg-champagne" />}
              </button>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`relative py-3.5 px-4 text-[11px] font-medium tracking-[0.14em] uppercase transition-colors ${
                  tab === 'orders' ? 'text-ivory' : 'text-limestone hover:text-ivory'
                }`}
              >
                {language === 'ru' ? `Кухня (${orders.length})` : `Kitchen (${orders.length})`}
                {tab === 'orders' && <span className="absolute right-4 bottom-0 left-4 h-[1px] bg-champagne" />}
              </button>
            </div>

            {/* Body */}
            <div className="sheet-body luxury-scroll flex-1 overflow-y-auto px-6 py-6 sm:px-8">
              {tab === 'cart' ? (
                items.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                    <UtensilsCrossed className="h-8 w-8 text-champagne/45" strokeWidth={1.2} />
                    <p className="font-editorial mt-4 text-[24px] text-ivory">
                      {language === 'ru' ? 'Ваш стол ещё пуст' : 'Your table awaits'}
                    </p>
                    <p className="mt-2 max-w-[260px] text-[13px] leading-relaxed text-limestone">
                      {language === 'ru'
                        ? 'Выберите антипасти, пасту ручной работы или авторские коктейли из коллекции.'
                        : 'Select antipasti, handmade pasta, or cellar vintages to curate your evening.'}
                    </p>
                    <button
                      type="button"
                      onClick={onClose}
                      className="button-line mt-6"
                    >
                      {language === 'ru' ? 'Перейти к меню' : 'Return to Menu'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] tracking-[0.14em] text-limestone uppercase">
                        {language === 'ru' ? 'Выбранные позиции' : 'Curated Courses'}
                      </span>
                      <button
                        type="button"
                        onClick={onClearCart}
                        className="text-[11px] tracking-[0.2em] text-limestone uppercase transition-colors hover:text-champagne"
                      >
                        {language === 'ru' ? 'Очистить' : 'Clear all'}
                      </button>
                    </div>

                    <ul className="divide-y divide-ivory/10">
                      {items.map((item) => {
                        const lineUnit = item.unitPrice + item.optionsTotal;
                        const categoryLabel =
                          getSlideById(item.slideId)?.eyebrow[language] ?? item.slideId.toUpperCase();
                        const itemTitle = item.dishName[language];
                        return (
                          <li key={item.key} className="flex gap-4 py-4">
                            <img
                              src={dishImage(item.dishId, 160)}
                              width={64}
                              height={64}
                              alt=""
                              className="h-16 w-16 shrink-0 object-contain"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-[11px] tracking-[0.14em] text-champagne uppercase">
                                    {categoryLabel}
                                  </div>
                                  <h3 className="font-editorial text-[20px] leading-tight text-ivory">
                                    {itemTitle}
                                  </h3>
                                </div>
                                <span className="price text-[20px]">
                                  {formatPrice(lineUnit * item.quantity)}
                                </span>
                              </div>

                              {item.selectedOptionLabels.length > 0 && (
                                <p className="mt-1 text-[12.5px] text-limestone">
                                  + {item.selectedOptionLabels.map((l) => l[language]).join(', ')}
                                </p>
                              )}

                              {item.note && (
                                <p className="mt-1 text-[12.5px] italic text-champagne">
                                  «{item.note}»
                                </p>
                              )}

                              <div className="mt-3 flex items-center justify-between">
                                <div className="inline-flex items-center border border-ivory/20">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playTick();
                                      onUpdateQuantity(item.key, -1);
                                    }}
                                    className="flex h-11 w-11 items-center justify-center text-limestone transition-colors hover:text-ivory"
                                    aria-label={
                                      language === 'ru'
                                        ? `Уменьшить количество: ${itemTitle}`
                                        : `Decrease quantity of ${itemTitle}`
                                    }
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="min-w-[28px] text-center text-[12.5px] tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playTick();
                                      onUpdateQuantity(item.key, 1);
                                    }}
                                    className="flex h-11 w-11 items-center justify-center text-limestone transition-colors hover:text-ivory"
                                    aria-label={
                                      language === 'ru'
                                        ? `Увеличить количество: ${itemTitle}`
                                        : `Increase quantity of ${itemTitle}`
                                    }
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onRemoveItem(item.key)}
                                  className="icon-button -mr-3"
                                  aria-label={
                                    language === 'ru' ? `Удалить ${itemTitle}` : `Remove ${itemTitle}`
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {/* Smart Sommelier Pairing Suggestion */}
                    {sommelierSuggestion && (
                      <div className="flex items-center justify-between gap-3 border-t border-ivory/10 pt-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={dishImage(sommelierSuggestion.id, 160)}
                            width={44}
                            height={44}
                            alt=""
                            className="h-11 w-11 shrink-0 object-contain"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] tracking-[0.14em] text-champagne uppercase">
                              <Wine aria-hidden="true" className="h-3 w-3 shrink-0" />
                              <span>{UI_COPY.sommelierPairing[language]}</span>
                            </div>
                            <div className="font-editorial mt-0.5 text-[17px] leading-[1.15] text-ivory">
                              {sommelierSuggestion.name[language]}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddQuickDish(sommelierSuggestion)}
                          className="button-line shrink-0 !px-4 tabular-nums"
                        >
                          + {formatPrice(sommelierSuggestion.price)}
                        </button>
                      </div>
                    )}

                    {/* Table & Guest Form */}
                    <form id="order-submit-form" onSubmit={handleSubmit} className="space-y-4 border-t border-ivory/10 pt-5">
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label
                            htmlFor="table-num"
                            className="block text-[11px] tracking-[0.14em] text-limestone uppercase"
                          >
                            {language === 'ru' ? 'Стол №' : 'Table No.'}
                          </label>
                          <input
                            id="table-num"
                            type="text"
                            value={tableNumber}
                            onChange={(e) => setTableNumber(e.target.value)}
                            maxLength={6}
                            className="field"
                          />
                        </div>
                        <div className="col-span-2">
                          <label
                            htmlFor="guest-name"
                            className="block text-[11px] tracking-[0.14em] text-limestone uppercase"
                          >
                            {language === 'ru' ? 'Имя гостя' : 'Guest Name'}
                          </label>
                          <input
                            id="guest-name"
                            type="text"
                            maxLength={60}
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder={language === 'ru' ? 'Александр' : 'Alessandro'}
                            className="field"
                          />
                        </div>
                      </div>

                      <label className="flex cursor-pointer items-center justify-between pt-1 text-[13px] text-limestone">
                        <span>
                          {language === 'ru'
                            ? 'Включить 10% сервисный сбор'
                            : 'Include 10% service'}
                        </span>
                        <input
                          type="checkbox"
                          checked={includeService}
                          onChange={(e) => setIncludeService(e.target.checked)}
                          className="h-5 w-5 accent-champagne"
                        />
                      </label>
                    </form>
                  </div>
                )
              ) : orders.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <ChefHat className="h-8 w-8 text-champagne/45" strokeWidth={1.2} />
                  <p className="font-editorial mt-4 text-[22px] text-ivory">
                    {language === 'ru' ? 'Активных заказов пока нет' : 'No kitchen tickets yet'}
                  </p>
                  <p className="mt-2 text-[13px] text-limestone">
                    {language === 'ru'
                      ? 'После отправки заказа здесь появится статус приготовления в реальном времени.'
                      : 'Once submitted, track your courses live from preparation to plating.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {orders.map((order) => {
                    const stepIdx = ORDER_STEPS.findIndex((s) => s.key === order.status);
                    return (
                      <div key={order.id} className="border-b border-ivory/12 pb-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-champagne" />
                            <span className="text-[12.5px] font-medium tracking-[0.2em] text-ivory uppercase tabular-nums">
                              {order.id}
                            </span>
                          </div>
                          <span className="text-[11px] tracking-[0.14em] text-champagne uppercase">
                            {language === 'ru'
                              ? `Стол ${order.tableNumber} · ~${order.estimatedMinutes} мин`
                              : `Table ${order.tableNumber} · ~${order.estimatedMinutes} min`}
                          </span>
                        </div>

                        {/* Live Status Stepper */}
                        <div className="mt-4 grid grid-cols-4 gap-1.5">
                          {ORDER_STEPS.map((st, idx) => {
                            const done = idx <= stepIdx;
                            return (
                              <div key={st.key}>
                                <div
                                  className={`h-[2px] w-full transition-colors duration-500 ${
                                    done ? 'bg-champagne' : 'bg-ivory/15'
                                  }`}
                                />
                                <div
                                  className={`mt-1.5 text-[12px] ${
                                    done ? 'text-ivory' : 'text-limestone'
                                  }`}
                                >
                                  {st[language]}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <ul className="mt-4 space-y-2 text-[13px] text-limestone">
                          {order.items.map((it) => (
                            <li key={it.key}>
                              <div className="flex justify-between">
                                <span className="text-ivory/90">
                                  {it.quantity}× {it.dishName[language]}
                                </span>
                                <span className="tabular-nums">
                                  {formatPrice((it.unitPrice + it.optionsTotal) * it.quantity)}
                                </span>
                              </div>
                              {it.selectedOptionLabels.length > 0 && (
                                <div className="mt-0.5 text-[12px] text-champagne">
                                  + {it.selectedOptionLabels.map((l) => l[language]).join(', ')}
                                </div>
                              )}
                              {it.note && (
                                <div className="mt-0.5 text-[12px] italic text-limestone">
                                  «{it.note}»
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>

                        {order.serviceCharge > 0 && (
                          <div className="mt-2.5 flex justify-between text-[12.5px] text-limestone">
                            <span>{language === 'ru' ? 'Сервисный сбор (10%)' : 'Service (10%)'}</span>
                            <span className="tabular-nums">{formatPrice(order.serviceCharge)}</span>
                          </div>
                        )}

                        <div className="mt-3 flex justify-between border-t border-ivory/10 pt-2.5 text-[14px] text-ivory">
                          <span>{language === 'ru' ? 'Итого' : 'Total'}</span>
                          <span className="price text-[20px]">{formatPrice(order.total)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Totals & Submit */}
            {tab === 'cart' && items.length > 0 && (
              <div className="border-t border-ivory/15 px-6 py-6 sm:px-8">
                <div className="space-y-1.5 text-[13px] text-limestone">
                  <div className="flex justify-between">
                    <span>{language === 'ru' ? 'Подытог' : 'Subtotal'}</span>
                    <span className="tabular-nums">{formatPrice(subtotal)}</span>
                  </div>
                  {includeService && (
                    <div className="flex justify-between">
                      <span>{language === 'ru' ? 'Сервис (10%)' : 'Service (10%)'}</span>
                      <span className="tabular-nums">{formatPrice(serviceCharge)}</span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-baseline justify-between border-t border-ivory/10 pt-3">
                  <span className="text-[11px] tracking-[0.14em] text-ivory uppercase">
                    {language === 'ru' ? 'К оплате' : 'Total'}
                  </span>
                  <span className="price text-[32px] leading-none">
                    {formatPrice(grandTotal)}
                  </span>
                </div>

                <button
                  type="submit"
                  form="order-submit-form"
                  className="button-solid mt-5 w-full"
                >
                  {language === 'ru' ? 'Отправить заказ на кухню' : 'Send Order to Kitchen'}
                </button>
              </div>
            )}
          </m.div>
        </>
      )}
    </AnimatePresence>
  );
};
