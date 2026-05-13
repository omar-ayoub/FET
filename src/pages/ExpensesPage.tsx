import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { formatCurrency } from '../utils/formatCurrency';
import { getSyncErrorMessage } from '../utils/syncErrors';
import { categoryFor, CATEGORIES, type CategoryKey } from '../lib/category';
import { Button, Card, Chip } from '../components/ui';
import { StatusPill } from '../components/StatusPill';
import type { LocalExpense } from '../db/types';

const SHOW_LABELS_KEY = 'pillars-show-status-labels';

type TimeRange = 'all' | 'week' | 'month';

const CATEGORY_ORDER: CategoryKey[] = [
  'food',
  'transport',
  'supplies',
  'venue',
  'equipment',
  'printing',
  'staff',
  'other',
];

interface DateGroup {
  label: string;
  total: number;
  items: LocalExpense[];
}

export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { status_labels_default } = useClientConfig();
  const [deleteConfirmUuid, setDeleteConfirmUuid] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(null);

  const stored = localStorage.getItem(SHOW_LABELS_KEY);
  const showLabels = stored !== null ? stored !== 'false' : status_labels_default;

  const allExpenses =
    useLiveQuery(() => db.expenses.orderBy('created_at').reverse().toArray()) || [];

  const expenses = useMemo(() => {
    const now = Date.now();
    const cutoff =
      timeRange === 'week'
        ? now - 7 * 24 * 3600 * 1000
        : timeRange === 'month'
          ? now - 30 * 24 * 3600 * 1000
          : 0;
    return allExpenses.filter((e) => {
      if (cutoff && new Date(e.created_at).getTime() < cutoff) return false;
      if (activeCategory) {
        const cat = categoryFor(e.category || e.ai_extraction?.category || null);
        if (cat.key !== activeCategory) return false;
      }
      return true;
    });
  }, [allExpenses, timeRange, activeCategory]);

  const filteredTotal = useMemo(
    () => expenses.reduce((sum, e) => sum + (e.amount ?? e.ai_extraction?.amount ?? 0), 0),
    [expenses],
  );

  const groups = useMemo(() => groupByDate(expenses, i18n.language, t), [expenses, i18n.language, t]);

  const handleDeleteExpense = async (uuid: string) => {
    await db.expenses.delete(uuid);
    setDeleteConfirmUuid(null);
  };

  const getDisplayVendor = (e: LocalExpense): string | null =>
    e.vendor || e.ai_extraction?.vendor || null;
  const getDisplayAmount = (e: LocalExpense): number | null =>
    e.amount ?? e.ai_extraction?.amount ?? null;
  const getDisplayCategory = (e: LocalExpense): string | null =>
    e.category || e.ai_extraction?.category || null;

  if (allExpenses.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-md">
        <div className="w-20 h-20 rounded-full bg-surface-container border border-outline-variant flex items-center justify-center mb-md text-on-surface-variant">
          <ReceiptIcon />
        </div>
        <h2 className="text-headline-md text-on-surface mb-1">{t('expenses.empty_title')}</h2>
        <p className="text-body-md text-on-surface-variant mb-lg max-w-xs">
          {t('expenses.empty_body')}
        </p>
        <Button as={Link} to="/record" variant="primary">
          {t('expenses.empty_cta')}
        </Button>
      </div>
    );
  }

  const TIME_RANGES: Array<{ key: TimeRange; labelKey: string }> = [
    { key: 'all', labelKey: 'expenses.filter_all_time' },
    { key: 'week', labelKey: 'expenses.filter_week' },
    { key: 'month', labelKey: 'expenses.filter_month' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-md md:px-xl py-lg">
      <header className="mb-lg flex flex-wrap items-baseline justify-between gap-sm">
        <h1 className="text-headline-lg-mobile md:text-headline-lg font-display text-on-surface">
          {t('expenses.title', 'سجل المصاريف')}
        </h1>
        <div className="text-end">
          <div className="text-headline-md text-on-surface tabular-nums-latn">
            {formatCurrency(filteredTotal, i18n.language)}
          </div>
          <div className="text-label-md uppercase tracking-wider text-on-surface-variant">
            {t('expenses.filtered_total')}
          </div>
        </div>
      </header>

      {/* Filter row */}
      <div className="mb-lg flex flex-col gap-sm">
        <div className="flex gap-sm" role="tablist" aria-label={t('expenses.filter_all_time')}>
          {TIME_RANGES.map((range) => (
            <Chip
              key={range.key}
              as="button"
              variant={timeRange === range.key ? 'solid' : 'outline'}
              onClick={() => setTimeRange(range.key)}
              role="tab"
              aria-selected={timeRange === range.key}
            >
              {t(range.labelKey)}
            </Chip>
          ))}
        </div>
        <div className="flex gap-sm overflow-x-auto pb-1 -mx-md px-md">
          <Chip
            as="button"
            variant={activeCategory === null ? 'solid' : 'outline'}
            onClick={() => setActiveCategory(null)}
          >
            {t('expenses.filter_all_categories')}
          </Chip>
          {CATEGORY_ORDER.map((key) => (
            <Chip
              key={key}
              as="button"
              variant="category"
              tone={key}
              pressed={activeCategory === key}
              onClick={() => setActiveCategory(activeCategory === key ? null : key)}
              className="flex-shrink-0"
            >
              {t(CATEGORIES[key].labelKey)}
            </Chip>
          ))}
        </div>
      </div>

      {expenses.length === 0 && (
        <div className="text-center py-2xl text-on-surface-variant">
          <p className="text-body-md">{t('expenses.filter_no_results')}</p>
        </div>
      )}

      <div className="space-y-xl">
        {groups.map((group) => (
          <section key={group.label} className="relative">
            <div className="sticky top-12 z-20 bg-surface text-on-surface px-md py-sm flex justify-between items-center border-y border-outline-variant uppercase text-label-md tracking-wider">
              <span>{group.label}</span>
              <span className="text-on-surface font-bold tabular-nums-latn">
                {formatCurrency(group.total, i18n.language)}
              </span>
            </div>

            <ul className="mt-md flex flex-col gap-md">
              {group.items.map((expense) => {
                const cat = categoryFor(getDisplayCategory(expense));
                const isEditable = expense.status !== 'permanently_failed';
                const vendor = getDisplayVendor(expense) || t('common.unknown');
                const amount = getDisplayAmount(expense);
                const time = new Date(expense.created_at).toLocaleTimeString(
                  i18n.language === 'ar' ? 'ar-u-nu-latn' : 'en',
                  { hour: '2-digit', minute: '2-digit' },
                );

                return (
                  <li key={expense.device_uuid}>
                    <Card
                      accent={cat.key}
                      interactive={isEditable}
                      onClick={
                        isEditable
                          ? () => navigate(`/review?expense=${expense.device_uuid}`)
                          : undefined
                      }
                      {...(isEditable
                        ? {
                            role: 'button',
                            tabIndex: 0,
                            onKeyDown: (e: React.KeyboardEvent) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                navigate(`/review?expense=${expense.device_uuid}`);
                              }
                            },
                          }
                        : {})}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-sm">
                        <div className="flex items-start gap-md min-w-0">
                          <div className="min-w-0">
                            <h3 className="text-label-lg text-on-surface truncate">{vendor}</h3>
                            <div className="flex items-center gap-sm mt-sm text-code text-on-surface-variant">
                              <span>{time}</span>
                              <span className="w-1 h-1 rounded-full bg-outline-variant" />
                              <span>{t(cat.labelKey)}</span>
                            </div>
                            {expense.raw_transcription && (
                              <p className="text-body-md text-on-surface-variant mt-sm line-clamp-1">
                                {expense.raw_transcription}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between md:flex-col md:items-end gap-sm mt-sm md:mt-0">
                          <span className="text-headline-md text-on-surface tabular-nums-latn">
                            {formatCurrency(amount, i18n.language)}
                          </span>
                          {showLabels && <StatusPill status={expense.status} />}
                        </div>
                      </div>

                      {expense.status === 'error' && (
                        <div className="mt-sm flex items-center gap-sm rounded border border-error/30 bg-error/10 text-error text-label-md p-sm">
                          <WarnIcon />
                          {getSyncErrorMessage(expense.failure_reason, t)}
                        </div>
                      )}

                      {expense.status === 'permanently_failed' && (
                        <div className="mt-sm pt-sm border-t border-outline-variant">
                          <p className="text-label-md text-error mb-sm">
                            {t('expenses.permanently_failed_help')}
                          </p>
                          {deleteConfirmUuid === expense.device_uuid ? (
                            <div className="flex items-center gap-sm flex-wrap">
                              <span className="text-label-md text-on-surface-variant">
                                {t('expenses.confirm_delete')}
                              </span>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteExpense(expense.device_uuid);
                                }}
                              >
                                {t('expenses.confirm_delete_yes')}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirmUuid(null);
                                }}
                              >
                                {t('expenses.confirm_delete_no')}
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-error border-error"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirmUuid(expense.device_uuid);
                              }}
                            >
                              {t('expenses.delete_expense')}
                            </Button>
                          )}
                        </div>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function groupByDate(
  expenses: LocalExpense[],
  language: string,
  t: (k: string, opts?: Record<string, unknown>) => string,
): DateGroup[] {
  const today = startOfDay(new Date());
  const yesterday = startOfDay(new Date(today.getTime() - 24 * 3600 * 1000));
  const groups = new Map<string, DateGroup>();

  for (const expense of expenses) {
    const date = startOfDay(new Date(expense.created_at));
    const key = date.toISOString();
    let label: string;
    if (date.getTime() === today.getTime()) {
      label = t('expenses.group_today', 'Today');
    } else if (date.getTime() === yesterday.getTime()) {
      label = t('expenses.group_yesterday', 'Yesterday');
    } else {
      label = date.toLocaleDateString(language === 'ar' ? 'ar-u-nu-latn' : 'en', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
    }
    const amount = expense.amount ?? expense.ai_extraction?.amount ?? 0;
    const existing = groups.get(key);
    if (existing) {
      existing.total += amount;
      existing.items.push(expense);
    } else {
      groups.set(key, { label, total: amount, items: [expense] });
    }
  }

  return Array.from(groups.values());
}

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function ReceiptIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className ?? 'w-10 h-10'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3Z" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2 1 21h22L12 2Zm1 14h-2v2h2v-2Zm0-8h-2v6h2V8Z" />
    </svg>
  );
}
