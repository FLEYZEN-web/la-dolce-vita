import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, X } from 'lucide-react';
import { Language, ReservationRecord } from '../types/menu';
import { UI_COPY } from '../data/menuData';
import { formatRuGuests } from '../utils/security';
import { soundEngine } from '../utils/sound';

interface ReservationModalProps {
  open: boolean;
  language: Language;
  reservations: ReservationRecord[];
  onClose: () => void;
  onCreateReservation: (payload: Omit<ReservationRecord, 'id' | 'code' | 'createdAt'>) => ReservationRecord;
}

const TIMES = ['18:30', '19:30', '20:30', '21:30', '22:15'];

export const ReservationModal: React.FC<ReservationModalProps> = ({
  open,
  language,
  reservations,
  onClose,
  onCreateReservation,
}) => {
  const defaultDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [date, setDate] = useState(defaultDate);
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
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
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
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={language === 'ru' ? 'Бронирование стола' : 'Reserve a Table'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 px-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3 }}
            className="luxury-scroll relative max-h-[90vh] w-full max-w-[520px] overflow-y-auto border border-[#C8A97E]/25 bg-black p-7 text-[#F5F0E8] sm:p-10"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={language === 'ru' ? 'Закрыть окно бронирования' : 'Close reservation modal'}
              className="absolute top-6 right-6 text-[#9E9589] transition-colors hover:text-[#F5F0E8]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-[9px] tracking-[0.28em] text-[#C8A97E] uppercase">
              {UI_COPY.addressShort[language]}
            </div>
            <h2 className="font-editorial mt-1.5 text-[32px] leading-none font-normal">
              {language === 'ru' ? 'Бронирование стола' : 'Reserve Your Table'}
            </h2>

            {confirmed ? (
              <div className="mt-8 space-y-5 py-4 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#C8A97E]" strokeWidth={1.3} />
                <div>
                  <div className="text-[10px] tracking-[0.28em] text-[#C8A97E] uppercase">
                    {language === 'ru' ? 'ПОДТВЕРЖДЕНО' : 'CONFIRMED'} · {confirmed.code}
                  </div>
                  <p className="font-editorial mt-2 text-[26px] text-[#F5F0E8]">
                    {confirmed.name}, {formatGuests(confirmed.guests)}
                  </p>
                  <p className="mt-1 text-[13px] text-[#9E9589]">
                    {confirmed.date} · {confirmed.time} ·{' '}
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
                  className="mt-4 bg-[#F5F0E8] px-7 py-3 text-[10px] font-semibold tracking-[0.22em] text-black uppercase transition-colors hover:bg-[#C8A97E]"
                >
                  {language === 'ru' ? 'Вернуться в меню' : 'Return to Menu'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-7 space-y-6">
                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="res-date" className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                      {language === 'ru' ? 'Дата' : 'Date'}
                    </label>
                    <input
                      id="res-date"
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="mt-2 w-full border-b border-[#F5F0E8]/25 bg-transparent pb-2 text-[13px] text-[#F5F0E8] focus:border-[#C8A97E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-guests" className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                      {language === 'ru' ? 'Гости' : 'Guests'}
                    </label>
                    <select
                      id="res-guests"
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="mt-2 w-full border-b border-[#F5F0E8]/25 bg-black pb-2 text-[13px] text-[#F5F0E8] focus:border-[#C8A97E] focus:outline-none"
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
                  <span className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                    {language === 'ru' ? 'Время посадки' : 'Evening Seating'}
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {TIMES.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTime(slot)}
                        className={`border px-3.5 py-1.5 text-[11px] tabular-nums transition-colors ${
                          time === slot
                            ? 'border-[#C8A97E] bg-[#C8A97E] text-black'
                            : 'border-[#F5F0E8]/20 text-[#9E9589] hover:border-[#F5F0E8]/50 hover:text-[#F5F0E8]'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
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
                        className={`border py-2 text-[10px] tracking-[0.14em] uppercase transition-colors ${
                          seating === opt.id
                            ? 'border-[#C8A97E] text-[#C8A97E]'
                            : 'border-[#F5F0E8]/15 text-[#9E9589] hover:text-[#F5F0E8]'
                        }`}
                      >
                        {opt[language]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="res-name" className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                      {language === 'ru' ? 'Ваше имя' : 'Full Name'}
                    </label>
                    <input
                      id="res-name"
                      type="text"
                      required
                      maxLength={60}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={language === 'ru' ? 'София Росси' : 'Sofia Rossi'}
                      className="mt-1.5 w-full border-b border-[#F5F0E8]/25 bg-transparent pb-2 text-[13px] text-[#F5F0E8] placeholder:text-[#9E9589]/40 focus:border-[#C8A97E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-phone" className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                      {language === 'ru' ? 'Телефон' : 'Phone'}
                    </label>
                    <input
                      id="res-phone"
                      type="tel"
                      required
                      maxLength={24}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+39 02 1234 5678"
                      className="mt-1.5 w-full border-b border-[#F5F0E8]/25 bg-transparent pb-2 text-[13px] text-[#F5F0E8] placeholder:text-[#9E9589]/40 focus:border-[#C8A97E] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="res-notes" className="block text-[9px] tracking-[0.24em] text-[#9E9589] uppercase">
                    {language === 'ru' ? 'Особые пожелания' : 'Occasion or Dietary Notes'}
                  </label>
                  <input
                    id="res-notes"
                    type="text"
                    maxLength={160}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={language === 'ru' ? 'Годовщина, винное сопровождение...' : 'Anniversary, wine pairing...'}
                    className="mt-1.5 w-full border-b border-[#F5F0E8]/25 bg-transparent pb-2 text-[13px] text-[#F5F0E8] placeholder:text-[#9E9589]/40 focus:border-[#C8A97E] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#F5F0E8] py-3.5 text-[10px] font-semibold tracking-[0.24em] text-black uppercase transition-colors hover:bg-[#C8A97E]"
                >
                  {language === 'ru' ? 'Подтвердить бронь' : 'Confirm Reservation'}
                </button>

                {reservations.length > 0 && (
                  <div className="border-t border-[#F5F0E8]/10 pt-4 text-[11px] text-[#9E9589]">
                    <span className="text-[#C8A97E]">
                      {language === 'ru' ? 'Последняя бронь:' : 'Latest booking:'}
                    </span>{' '}
                    {reservations[0].code} — {reservations[0].date} {reservations[0].time} (
                    {formatGuests(reservations[0].guests)})
                  </div>
                )}
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
