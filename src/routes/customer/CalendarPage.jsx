import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageMeta } from '@/components/ui/PageMeta';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchMyDeliveries } from '@/services/deliveriesService';
import { fetchMySubscriptions } from '@/services/subscriptionsService';
import { DELIVERY_STATUS_META } from '@/utils/constants';
import { formatDisplayDate, getTodayInTimezone } from '@/utils/dates';
import { cn } from '@/lib/cn';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const { user } = useAuth();
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => getTodayInTimezone());

  const { data: deliveries = [] } = useQuery({
    queryKey: ['my-deliveries', user?.id],
    queryFn: () => fetchMyDeliveries(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: subscriptions = [] } = useQuery({
    queryKey: ['my-subscriptions', user?.id],
    queryFn: () => fetchMySubscriptions(user?.id),
    enabled: Boolean(user?.id),
  });

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE' && s.start_date && s.end_date),
    [subscriptions]
  );

  const deliveriesByDate = useMemo(() => {
    const map = new Map();
    deliveries.forEach((d) => {
      const key = String(d.scheduled_date).slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(d);
    });
    return map;
  }, [deliveries]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor));
    const end = endOfWeek(endOfMonth(monthCursor));
    return eachDayOfInterval({ start, end });
  }, [monthCursor]);

  const selectedDeliveries = deliveriesByDate.get(selectedDate) || [];
  const todayStr = getTodayInTimezone();

  const isInActivePeriod = (dateStr) =>
    activeSubs.some((s) => dateStr >= s.start_date && dateStr <= s.end_date);

  return (
    <div className="space-y-6">
      <PageMeta title="Subscription Calendar" />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Subscription calendar</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Displays only your active 26-day period and owner-confirmed delivery dates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonthCursor((m) => subMonths(m, 1))}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-surface-tint cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center font-display text-sm font-bold text-ink">
            {format(monthCursor, 'MMMM yyyy')}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonthCursor((m) => addMonths(m, 1))}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-surface-tint cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {deliveries.length === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-tint p-4 text-xs text-ink-secondary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-accent" aria-hidden="true" />
          <p>
            No confirmed delivery dates are scheduled yet. Healthy Bites never fabricates calendar
            dates — confirmed deliveries appear automatically after payment approval and owner
            configuration of delivery frequency.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card variant="clay" className="p-4 sm:p-6 lg:col-span-8">
          <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-bold tracking-wider text-ink-muted uppercase">
            {WEEKDAYS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const inMonth = isSameMonth(day, monthCursor);
              const inPeriod = isInActivePeriod(dateStr);
              const dayDeliveries = deliveriesByDate.get(dateStr) || [];
              const isSelected = selectedDate === dateStr;
              const isToday = dateStr === todayStr;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  aria-label={`${format(day, 'd MMMM yyyy')}${dayDeliveries.length ? `, ${dayDeliveries.length} confirmed deliveries` : ''}`}
                  className={cn(
                    'flex min-h-[54px] flex-col items-center justify-between rounded-2xl border p-1.5 text-xs transition-colors sm:min-h-[68px] sm:p-2 cursor-pointer',
                    !inMonth && 'opacity-40',
                    inPeriod ? 'bg-surface-tint border-secondary/50' : 'bg-surface border-border',
                    isSelected && 'ring-2 ring-brand border-brand',
                    isToday && 'font-extrabold'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 items-center justify-center rounded-full',
                      isToday && 'bg-accent text-accent-ink'
                    )}
                  >
                    {format(day, 'd')}
                  </span>

                  {dayDeliveries.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-1">
                      {dayDeliveries.map((del) => (
                        <span
                          key={del.id}
                          title={DELIVERY_STATUS_META[del.status]?.label || del.status}
                          className={cn(
                            'h-2 w-2 rounded-full',
                            del.status === 'COMPLETED' && 'bg-forest dark:bg-accent',
                            del.status === 'DELIVERED' && 'bg-forest dark:bg-accent',
                            del.status === 'SCHEDULED' && 'bg-[#2C728A] dark:bg-[#7CC8E0]',
                            ['PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED', 'ACCEPTED', 'PICKED_UP'].includes(del.status) && 'bg-[#00A859]',
                            del.status === 'OUT_FOR_DELIVERY' && 'bg-[#FF551A]',
                            del.status === 'PENDING' && 'bg-[#B87A14] dark:bg-[#F3B99D]',
                            del.status === 'RESCHEDULED' && 'bg-peach',
                            del.status === 'FAILED' && 'bg-[#A13327]'
                          )}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap gap-4 border-t border-border pt-4 text-[11px] text-ink-secondary">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-surface-tint border border-secondary" /> 26-day period</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#2C728A]" /> Scheduled</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-forest dark:bg-accent" /> Delivered</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-peach" /> Rescheduled</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#A13327]" /> Missed/Failed</span>
          </div>
        </Card>

        {/* Daily detail drawer/panel */}
        <Card variant="soft" className="p-6 lg:col-span-4">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-ink-muted uppercase">
            <CalendarDays className="h-4 w-4 text-forest dark:text-accent" />
            Selected date
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-ink">
            {formatDisplayDate(selectedDate, 'EEEE, d MMM yyyy')}
          </h2>

          {selectedDeliveries.length === 0 ? (
            <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
              {isInActivePeriod(selectedDate)
                ? 'Within your active 26-day period, with no confirmed delivery entry recorded for this date.'
                : 'No confirmed delivery scheduled on this date.'}
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {selectedDeliveries.map((del) => (
                <div key={del.id} className="rounded-2xl border border-border bg-surface p-4 space-y-2">
                  <Badge {...(DELIVERY_STATUS_META[del.status] || { label: del.status })} />
                  <p className="font-semibold text-sm text-ink">
                    {del.subscriptions?.subscription_items?.[0]?.product_name || 'Healthy Bites Plan'}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {del.subscriptions?.subscription_items?.[0]?.quantity_label}
                  </p>
                  {del.notes && (
                    <p className="rounded-xl bg-surface-tint p-2.5 text-xs text-ink-secondary">
                      Note: {del.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
