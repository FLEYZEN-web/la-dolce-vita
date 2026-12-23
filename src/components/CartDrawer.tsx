import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, ChefHat, Minus, Plus, Trash2, UtensilsCrossed, Wine, X } from 'lucide-react';
import { CartItem, Dish, Language, OrderRecord } from '../types/menu';
import { getDishById, getSlideById, UI_COPY } from '../data/menuData';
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

const ORDER_STEPS: Array<{ key: OrderRecord['status']; en: string; ru: string }> = [
  { key: 'received', en: 'Received', ru: 'Принят' },
  { key: 'preparing', en: 'Chef Preparing', ru: 'На кухне' },
  { key: 'plating', en: 'Plating', ru: 'Сервировка' },
  { key: 'served', en: 'Served', ru: 'Подан' },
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
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [tab, setTab] = useState<'cart' | 'orders'>('cart');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!activeOrderId) return;
    const t1 = window.setTimeout(() => onAdvanceOrderStatus(activeOrderId, 'preparing'), 3200);
    const t2 = window.setTimeout(() => onAdvanceOrderStatus(activeOrderId, 'plating'), 7500);
    const t3 = window.setTimeout(() => onAdvanceOrderStatus(activeOrderId, 'served'), 12000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [activeOrderId, onAdvanceOrderStatus]);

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
    const record = onPlaceOrder(tableNumber, guestName, includeService);
    setActiveOrderId(record.id);
    setTab('orders');
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={language === 'ru' ? 'Ваш заказ' : 'Your Order'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-[#C8A97E]/20 bg-black text-[#F5F0E8]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#F5F0E8]/10 px-6 py-6 sm:px-8">
              <div>
                <div className="text-[9px] tracking-[0.26em] text-[#C8A97E] uppercase">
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
                className="p-2 text-[#9E9589] transition-colors hover:text-[#F5F0E8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[#F5F0E8]/10 px-6 sm:px-8">
              <button
                type="button"
                onClick={() => setTab('cart')}
                className={`relative py-3.5 pr-6 text-[10px] font-medium tracking-[0.22em] uppercase transition-colors ${
                  tab === 'cart' ? 'text-[#F5F0E8]' : 'text-[#9E9589]/65 hover:text-[#F5F0E8]'
                }`}
              >
                {language === 'ru'
                  ? `Выбрано (${items.reduce((s, i) => s + i.quantity, 0)})`
                  : `Selection (${items.reduce((s, i) => s + i.quantity, 0)})`}
                {tab === 'cart' && <span className="absolute right-6 bottom-0 left-0 h-[1px] bg-[#C8A97E]" />}
              </button>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`relative py-3.5 px-4 text-[10px] font-medium tracking-[0.22em] uppercase transition-colors ${
                  tab === 'orders' ? 'text-[#F5F0E8]' : 'text-[#9E9589]/65 hover:text-[#F5F0E8]'
                }`}
              >
                {language === 'ru' ? `Кухня (${orders.length})` : `Kitchen (${orders.length})`}
                {tab === 'orders' && <span className="absolute right-4 bottom-0 left-4 h-[1px] bg-[#C8A97E]" />}
              </button>
            </div>

            {/* Body */}
            <div className="luxury-scroll flex-1 overflow-y-auto px-6 py-6 sm:px-8">
              {tab === 'cart' ? (
                items.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                    <UtensilsCrossed className="h-8 w-8 text-[#C8A97E]/45" strokeWidth={1.2} />
                    <p className="font-editorial mt-4 text-[24px] text-[#F5F0E8]">
                      {language === 'ru' ? 'Ваш стол ещё пуст' : 'Your table awaits'}
                    </p>
                    <p className="mt-2 max-w-[260px] text-[12px] leading-relaxed text-[#9E9589]">
                      {language === 'ru'
                        ? 'Выберите антипасти, пасту ручной работы или авторские коктейли из коллекции.'
                        : 'Select antipasti, handmade pasta, or cellar vintages to curate your evening.'}
                    </p>
                    <button
                      type="button"
                      onClick={onClose}
                      className="mt-6 border border-[#C8A97E]/50 px-5 py-2.5 text-[10px] tracking-[0.22em] text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-black"
                    >
                      {language === 'ru' ? 'Перейти к меню' : 'Return to Menu'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] tracking-[0.24em] text-[#9E9589] uppercase">
                        {language === 'ru' ? 'Выбранные позиции' : 'Curated Courses'}
                      </span>
                      <button
                        type="button"
                        onClick={onClearCart}
                        className="text-[9.5px] tracking-[0.2em] text-[#9E9589] uppercase transition-colors hover:text-[#C8A97E]"
                      >
                        {language === 'ru' ? 'Очистить' : 'Clear all'}
                      </button>
                    </div>

                    <ul className="divide-y divide-[#F5F0E8]/10">
                      {items.map((item) => {
                        const lineUnit = item.unitPrice + item.optionsTotal;
                        const categoryLabel =
                          getSlideById(item.slideId)?.eyebrow[language] ?? item.slideId.toUpperCase();
                        const itemTitle = item.dishName[language];
                        return (
                          <li key={item.key} className="flex gap-4 py-4">
                            <img
                              src={item.dishImage}
                              width={64}
                              height={64}
                              alt={itemTitle}
                              className="h-16 w-16 shrink-0 object-contain"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-[8.5px] tracking-[0.22em] text-[#C8A97E]/85 uppercase">
                                    {categoryLabel}
                                  </div>
                                  <h3 className="font-editorial text-[20px] leading-tight text-[#F5F0E8]">
                                    {itemTitle}
                                  </h3>
                                </div>
                                <span className="font-editorial text-[19px] text-[#F5F0E8] tabular-nums">
                                  €{(lineUnit * item.quantity).toFixed(2)}
                                </span>
                              </div>

                              {item.selectedOptionLabels.length > 0 && (
                                <p className="mt-1 text-[11px] text-[#9E9589]">
                                  + {item.selectedOptionLabels.map((l) => l[language]).join(', ')}
                                </p>
                              )}

                              {item.note && (
                                <p className="mt-1 text-[11px] italic text-[#C8A97E]/80">
                                  «{item.note}»
                                </p>
                              )}

                              <div className="mt-3 flex items-center justify-between">
                                <div className="inline-flex items-center border border-[#F5F0E8]/20">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playTick();
                                      onUpdateQuantity(item.key, -1);
                                    }}
                                    className="px-2.5 py-1 text-[#9E9589] transition-colors hover:text-[#F5F0E8]"
                                    aria-label={
                                      language === 'ru'
                                        ? `Уменьшить количество: ${itemTitle}`
                                        : `Decrease quantity of ${itemTitle}`
                                    }
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="min-w-[28px] text-center text-[11px] tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playTick();
                                      onUpdateQuantity(item.key, 1);
                                    }}
                                    className="px-2.5 py-1 text-[#9E9589] transition-colors hover:text-[#F5F0E8]"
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
                                  className="text-[#9E9589]/60 transition-colors hover:text-[#F5F0E8]"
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
                      <div className="flex items-center justify-between gap-3 border border-[#C8A97E]/25 px-3.5 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={sommelierSuggestion.image}
                            width={44}
                            height={44}
                            alt={sommelierSuggestion.name[language]}
                            className="h-11 w-11 shrink-0 object-contain"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[8.5px] tracking-[0.22em] text-[#C8A97E] uppercase">
                              <Wine className="h-2.5 w-2.5" />
                              <span>{UI_COPY.sommelierPairing[language]}</span>
                            </div>
                            <div className="font-editorial truncate text-[17px] text-[#F5F0E8]">
                              {sommelierSuggestion.name[language]}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddQuickDish(sommelierSuggestion)}
                          className="shrink-0 border border-[#C8A97E]/50 px-3 py-1.5 text-[9.5px] font-medium tracking-[0.18em] text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-black tabular-nums"
                        >
                          + €{sommelierSuggestion.price}
                        </button>
                      </div>
                    )}

                    {/* Table & Guest Form */}
                    <form id="order-submit-form" onSubmit={handleSubmit} className="space-y-4 border-t border-[#F5F0E8]/10 pt-5">
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label
                            htmlFor="table-num"
                            className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase"
                          >
                            {language === 'ru' ? 'Стол №' : 'Table No.'}
                          </label>
                          <input
                            id="table-num"
                            type="text"
                            value={tableNumber}
                            onChange={(e) => setTableNumber(e.target.value)}
                            maxLength={6}
                            className="mt-1.5 w-full border-b border-[#F5F0E8]/25 bg-transparent pb-1.5 text-[14px] text-[#F5F0E8] tabular-nums focus:border-[#C8A97E] focus:outline-none"
                          />
                        </div>
                        <div className="col-span-2">
                          <label
                            htmlFor="guest-name"
                            className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase"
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
                            className="mt-1.5 w-full border-b border-[#F5F0E8]/25 bg-transparent pb-1.5 text-[14px] text-[#F5F0E8] placeholder:text-[#9E9589]/40 focus:border-[#C8A97E] focus:outline-none"
                          />
                        </div>
                      </div>

                      <label className="flex cursor-pointer items-center justify-between pt-1 text-[12px] text-[#9E9589]">
                        <span>
                          {language === 'ru'
                            ? 'Включить 10% сервисный сбор'
                            : 'Include 10% Sommelier & Service'}
                        </span>
                        <input
                          type="checkbox"
                          checked={includeService}
                          onChange={(e) => setIncludeService(e.target.checked)}
                          className="accent-[#C8A97E]"
                        />
                      </label>
                    </form>
                  </div>
                )
              ) : orders.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <ChefHat className="h-8 w-8 text-[#C8A97E]/45" strokeWidth={1.2} />
                  <p className="font-editorial mt-4 text-[22px] text-[#F5F0E8]">
                    {language === 'ru' ? 'Активных заказов пока нет' : 'No kitchen tickets yet'}
                  </p>
                  <p className="mt-2 text-[12px] text-[#9E9589]">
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
                      <div key={order.id} className="border-b border-[#F5F0E8]/12 pb-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-[#C8A97E]" />
                            <span className="text-[11px] font-medium tracking-[0.2em] text-[#F5F0E8] uppercase tabular-nums">
                              {order.id}
                            </span>
                          </div>
                          <span className="text-[10px] tracking-[0.16em] text-[#C8A97E] uppercase">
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
                                    done ? 'bg-[#C8A97E]' : 'bg-[#F5F0E8]/15'
                                  }`}
                                />
                                <div
                                  className={`mt-1.5 text-[8.5px] tracking-[0.12em] uppercase ${
                                    done ? 'text-[#F5F0E8]' : 'text-[#9E9589]/50'
                                  }`}
                                >
                                  {st[language]}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <ul className="mt-4 space-y-2 text-[12px] text-[#9E9589]">
                          {order.items.map((it) => (
                            <li key={it.key}>
                              <div className="flex justify-between">
                                <span className="text-[#F5F0E8]/90">
                                  {it.quantity}× {it.dishName[language]}
                                </span>
                                <span className="tabular-nums">
                                  €{((it.unitPrice + it.optionsTotal) * it.quantity).toFixed(2)}
                                </span>
                              </div>
                              {it.selectedOptionLabels.length > 0 && (
                                <div className="mt-0.5 text-[10.5px] text-[#C8A97E]/80">
                                  + {it.selectedOptionLabels.map((l) => l[language]).join(', ')}
                                </div>
                              )}
                              {it.note && (
                                <div className="mt-0.5 text-[10.5px] italic text-[#9E9589]/80">
                                  «{it.note}»
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>

                        {order.serviceCharge > 0 && (
                          <div className="mt-2.5 flex justify-between text-[11px] text-[#9E9589]">
                            <span>{language === 'ru' ? 'Сервисный сбор (10%)' : 'Service (10%)'}</span>
                            <span className="tabular-nums">€{order.serviceCharge.toFixed(2)}</span>
                          </div>
                        )}

                        <div className="mt-3 flex justify-between border-t border-[#F5F0E8]/10 pt-2.5 text-[13px] text-[#F5F0E8]">
                          <span>{language === 'ru' ? 'Итого' : 'Total'}</span>
                          <span className="font-editorial text-[18px] tabular-nums">€{order.total.toFixed(2)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Totals & Submit */}
            {tab === 'cart' && items.length > 0 && (
              <div className="border-t border-[#F5F0E8]/15 px-6 py-6 sm:px-8">
                <div className="space-y-1.5 text-[12px] text-[#9E9589]">
                  <div className="flex justify-between">
                    <span>{language === 'ru' ? 'Подытог' : 'Subtotal'}</span>
                    <span className="tabular-nums">€{subtotal.toFixed(2)}</span>
                  </div>
                  {includeService && (
                    <div className="flex justify-between">
                      <span>{language === 'ru' ? 'Сервис (10%)' : 'Service (10%)'}</span>
                      <span className="tabular-nums">€{serviceCharge.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-baseline justify-between border-t border-[#F5F0E8]/10 pt-3">
                  <span className="text-[10px] tracking-[0.24em] text-[#F5F0E8] uppercase">
                    {language === 'ru' ? 'К оплате' : 'Total'}
                  </span>
                  <span className="font-editorial text-[30px] leading-none text-[#F5F0E8] tabular-nums">
                    €{grandTotal.toFixed(2)}
                  </span>
                </div>

                <button
                  type="submit"
                  form="order-submit-form"
                  className="mt-5 w-full bg-[#F5F0E8] py-3.5 text-[10px] font-semibold tracking-[0.24em] text-black uppercase transition-colors hover:bg-[#C8A97E]"
                >
                  {language === 'ru' ? 'Отправить заказ на кухню' : 'Send Order to Kitchen'}
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
