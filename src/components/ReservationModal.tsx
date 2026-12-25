import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { CheckCircle2, X } from 'lucide-react';
import { Language, ReservationRecord } from '../types/menu';
import { UI_COPY } from '../data/menuData';
import { addDays, formatRuGuests, isoDate, isRestDay } from '../utils/security';
import { useDialog } from '../hooks/useDialog';
import { soundEngine } from '../utils/sound';

interface ReservationModalProps {
  open: boolean;
  language: Language;
  reservations: ReservationRecord[];
  onClose: () => void;
  onCreateReservation: (payload: Omit<ReservationRecord, 'id' | 'code' | 'createdAt'>) => ReservationRecord;
}

const TIMES = ['18:30', '19:30', '20:30', '21:30', '22:15'];

/** Tomorrow, or Tuesday when tomorrow is the day off. */
function firstOpenEvening(): string {
  const tomorrow = addDays(new Date(), 1);
  return isoDate(isRestDay(isoDate(tomorrow)) ? addDays(tomorrow, 1) : tomorrow);
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  open,
  language,
  reservations,
  onClose,
  onCreateReservation,
}) => {
  const [date, setDate] = useState(firstOpenEvening);
  const [errors, setErrors] = useState<Partial<Record<'date' | 'name' | 'phone', string>>>({});
  const [time, setTime] = useState('20:30');
  const [guests, setGuests] = useState(2);
  const [seating, setSeating] = useState<ReservationRecord['seating']>('salon');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState<ReservationRecord | null>(null);

  useEffect(() => {
    if (open) {
      setConfirmed(null);
      setErrors({});
    }
  }, [open]);

  const root = useRef<HTMLDivElement | null>(null);
  useDialog(open, root, onClose);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ru = language === 'ru';
    const found: typeof errors = {};
    if (!date || date < isoDate(new Date())) found.date = ru ? 'Выберите будущую дату' : 'Choose an upcoming date';
    else if (isRestDay(date)) found.date = ru ? 'По понедельникам мы закрыты' : 'We are closed on Mondays';
    if (!name.trim()) found.name = ru ? 'Укажите имя' : 'Enter your name';
    if (phone.replace(/\D/g, '').length < 7) found.phone = ru ? 'Укажите номер полностью' : 'Enter the full number';
    setErrors(found);
    const first = (['date', 'name', 'phone'] as const).find((key) => found[key]);
    if (first) {
      document.getElementById(`res-${first}`)?.focus();
      return;
    }
    soundEngine.playAdd();
    const rec = onCreateReservation({
      date,
      time,
      guests,
      seating,
      name: name.trim(),
      phone: phone.trim(),
      notes: notes.trim() || undefined,
    });
    setConfirmed(rec);
  };

  const formatGuests = (n: number) =>
    language === 'ru' ? formatRuGuests(n) : `${n} ${n === 1 ? 'Guest' : 'Guests'}`;

  return (
    <AnimatePresence>
      {open && (
        <m.div
          ref={root}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={language === 'ru' ? 'Бронирование стола' : 'Reserve a Table'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4"
        >
          <m.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3 }}
            className="luxury-scroll relative max-h-[92dvh] w-full max-w-[520px] overflow-y-auto border border-champagne/25 bg-black p-6 text-ivory sm:p-10"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={language === 'ru' ? 'Закрыть окно бронирования' : 'Close reservation modal'}
              className="icon-button absolute top-3 right-3"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-[11px] tracking-[0.14em] text-champagne uppercase">
              {UI_COPY.addressShort[language]}
            </div>
            <h2 className="font-editorial mt-1.5 text-[32px] leading-none font-normal">
              {language === 'ru' ? 'Бронирование стола' : 'Reserve Your Table'}
            </h2>

            {confirmed ? (
              <div className="mt-8 space-y-5 py-4 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-champagne" strokeWidth={1.3} />
                <div>
                  <div className="text-[11px] tracking-[0.14em] text-champagne uppercase">
                    {language === 'ru' ? 'ПОДТВЕРЖДЕНО' : 'CONFIRMED'} · {confirmed.code}
                  </div>
                  <p className="font-editorial mt-2 text-[26px] text-ivory">
                    {confirmed.name}, {formatGuests(confirmed.guests)}
                  </p>
                  <p className="mt-1 text-[14px] text-limestone">
                    {formatDay(confirmed.date, language)}, {confirmed.time} ·{' '}
                    {confirmed.seating === 'salon'
                      ? language === 'ru'
                        ? 'Главный зал'
                        : 'Main Salon'
                      : confirmed.seating === 'chef-counter'
                      ? language === 'ru'
                        ? 'Шеф-стол'
                        : "Chef's Counter"
                      : language === 'ru'
                      ? 'Терраса при свечах'
                      : 'Candlelit Terrace'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="button-solid mt-4"
                >
                  {language === 'ru' ? 'Вернуться в меню' : 'Return to Menu'}
                </button>
              </div>
            ) : (
              <form noValidate onSubmit={handleSubmit} className="mt-7 space-y-6">
                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="res-date" className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                      {language === 'ru' ? 'Дата' : 'Date'}
                    </label>
                    <input
                      id="res-date"
                      type="date"
                      required
                      min={isoDate(new Date())}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="field"
                      aria-invalid={Boolean(errors.date)}
                      aria-describedby={errors.date ? 'res-date-error' : undefined}
                    />
                    <FieldError id="res-date-error" text={errors.date} />
                  </div>
                  <div>
                    <label htmlFor="res-guests" className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                      {language === 'ru' ? 'Гости' : 'Guests'}
                    </label>
                    <select
                      id="res-guests"
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="field"
                    >
                      {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                        <option key={n} value={n}>
                          {formatGuests(n)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                    {language === 'ru' ? 'Время посадки' : 'Evening Seating'}
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {TIMES.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTime(slot)}
                        aria-pressed={time === slot}
                        className={`min-h-[44px] border px-3.5 text-[14px] tabular-nums transition-colors ${
                          time === slot
                            ? 'border-champagne bg-champagne text-black'
                            : 'border-ivory/20 text-limestone hover:border-ivory/50 hover:text-ivory'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                    {language === 'ru' ? 'Атмосфера' : 'Seating Preference'}
                  </span>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'salon', en: 'Main Salon', ru: 'Главный зал' },
                        { id: 'chef-counter', en: "Chef's Table", ru: 'Шеф-стол' },
                        { id: 'terrace', en: 'Terrace', ru: 'Терраса' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSeating(opt.id)}
                        aria-pressed={seating === opt.id}
                        className={`min-h-[44px] border px-1 text-[13px] transition-colors ${
                          seating === opt.id
                            ? 'border-champagne text-champagne'
                            : 'border-ivory/15 text-limestone hover:text-ivory'
                        }`}
                      >
                        {opt[language]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="res-name" className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                      {language === 'ru' ? 'Ваше имя' : 'Full Name'}
                    </label>
                    <input
                      id="res-name"
                      autoComplete="name"
                      type="text"
                      required
                      maxLength={60}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={language === 'ru' ? 'София Росси' : 'Sofia Rossi'}
                      className="field"
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'res-name-error' : undefined}
                    />
                    <FieldError id="res-name-error" text={errors.name} />
                  </div>
                  <div>
                    <label htmlFor="res-phone" className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                      {language === 'ru' ? 'Телефон' : 'Phone'}
                    </label>
                    <input
                      id="res-phone"
                      autoComplete="tel"
                      type="tel"
                      required
                      maxLength={24}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+39 02 1234 5678"
                      className="field"
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? 'res-phone-error' : undefined}
                    />
                    <FieldError id="res-phone-error" text={errors.phone} />
                  </div>
                </div>

                <div>
                  <label htmlFor="res-notes" className="block text-[11px] tracking-[0.14em] text-limestone uppercase">
                    {language === 'ru' ? 'Особые пожелания' : 'Occasion or Dietary Notes'}
                  </label>
                  <input
                    id="res-notes"
                    type="text"
                    maxLength={160}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={language === 'ru' ? 'Годовщина, винное сопровождение...' : 'Anniversary, wine pairing...'}
                    className="field"
                  />
                </div>

                <button
                  type="submit"
                  className="button-solid w-full"
                >
                  {language === 'ru' ? 'Подтвердить бронь' : 'Confirm Reservation'}
                </button>

                {reservations.length > 0 && (
                  <div className="border-t border-ivory/10 pt-4 text-[12.5px] text-limestone">
                    <span className="text-champagne">
                      {language === 'ru' ? 'Последняя бронь:' : 'Latest booking:'}
                    </span>{' '}
                    {reservations[0].code} — {formatDay(reservations[0].date, language)}, {reservations[0].time} (
                    {formatGuests(reservations[0].guests)})
                  </div>
                )}
              </form>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
};

function formatDay(date: string, language: Language): string {
  const locale = language === 'ru' ? 'ru-RU' : 'en-GB';
  return new Date(`${date}T12:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
}

const FieldError: React.FC<{ id: string; text?: string }> = ({ id, text }) =>
  text ? (
    <p id={id} role="alert" className="mt-1.5 text-[13px] text-[#e89a80]">
      {text}
    </p>
  ) : null;
