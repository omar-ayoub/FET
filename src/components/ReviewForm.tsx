import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../db/database';
import { useDiffEngine } from '../hooks/useDiffEngine';
import { AutocompleteSuggestions } from './AutocompleteSuggestions';
import type { LocalExpense, LocalGlossaryEntry } from '../db/types';

interface ReviewFormProps {
  expense: LocalExpense;
  onConfirmed: (uuid: string) => void;
  onCancel: () => void;
}

const OWN_MONEY_HINT_KEY = 'pillars-own-money-hint-seen';

export function ReviewForm({ expense, onConfirmed, onCancel }: ReviewFormProps) {
  const { t } = useTranslation();
  const { captureCorrections } = useDiffEngine();

  const [amount, setAmount] = useState<string>('');
  const [vendor, setVendor] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [project, setProject] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [paidWithPersonalFunds, setPaidWithPersonalFunds] = useState<boolean>(false);

  const [vendorSuggestions, setVendorSuggestions] = useState<LocalGlossaryEntry[]>([]);
  const [projectSuggestions, setProjectSuggestions] = useState<LocalGlossaryEntry[]>([]);

  // Category usage tracking for smart chip ordering
  const [categoryUsage, setCategoryUsage] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem('pillars-category-usage') || '{}'); } catch { return {}; }
  });

  // Track whether user has manually changed anything from AI-prefilled values
  const [userHasEdited, setUserHasEdited] = useState(false);
  // Success overlay
  const [showSuccess, setShowSuccess] = useState(false);
  // One-time "own money" hint
  const [showOwnMoneyHint, setShowOwnMoneyHint] = useState(
    () => !localStorage.getItem(OWN_MONEY_HINT_KEY)
  );

  const vendorInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const isEditing = expense.status !== 'draft';

  useEffect(() => {
    if (isEditing) {
      setAmount(expense.amount?.toString() || '');
      setVendor(expense.vendor || '');
      setProject(expense.project || '');
      setNotes(expense.notes || '');
      const cat = expense.category || '';
      if (cat.startsWith('other:')) {
        setCategory('other');
        setCustomCategory(cat.slice(6));
      } else {
        setCategory(cat);
      }
    } else if (expense.ai_extraction) {
      setAmount(expense.ai_extraction.amount?.toString() || '');
      setVendor(expense.ai_extraction.vendor || '');
      setCategory(expense.ai_extraction.category || '');
      setProject(expense.ai_extraction.project || '');
      setNotes(expense.ai_extraction.notes || '');
      // Prefer AI-detected paid_with_personal_funds; fall back to stored value
      setPaidWithPersonalFunds(
        expense.ai_extraction.paid_with_personal_funds || expense.paid_with_personal_funds || false
      );
    }
  }, [expense]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      querySuggestions('vendor', vendor, setVendorSuggestions);
    }, 150);
    return () => clearTimeout(timerId);
  }, [vendor]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      querySuggestions('project', project, setProjectSuggestions);
    }, 150);
    return () => clearTimeout(timerId);
  }, [project]);

  async function querySuggestions(
    fieldName: 'vendor' | 'project',
    input: string,
    setSuggestions: (s: LocalGlossaryEntry[]) => void
  ): Promise<void> {
    if (!input) { setSuggestions([]); return; }
    try {
      const allResults = await db.entityGlossary
        .where('field_name').equals(fieldName)
        .filter(e => e.canonical_value.toLowerCase().startsWith(input.toLowerCase()))
        .toArray();
      setSuggestions(allResults.sort((a, b) => b.usage_count - a.usage_count).slice(0, 5));
    } catch {
      setSuggestions([]);
    }
  }

  async function handleVendorSelect(entry: LocalGlossaryEntry): Promise<void> {
    setVendor(entry.canonical_value);
    setVendorSuggestions([]);
    try {
      await db.entityGlossary.update(entry.id!, {
        usage_count: entry.usage_count + 1,
        last_used_at: new Date(),
      });
    } catch { /* non-critical */ }
  }

  async function handleProjectSelect(entry: LocalGlossaryEntry): Promise<void> {
    setProject(entry.canonical_value);
    setProjectSuggestions([]);
    try {
      await db.entityGlossary.update(entry.id!, {
        usage_count: entry.usage_count + 1,
        last_used_at: new Date(),
      });
    } catch { /* non-critical */ }
  }

  const parsedAmount = parseFloat(amount);
  const isConfirmEnabled = amount.trim() !== '' && vendor.trim() !== '' && isFinite(parsedAmount) && parsedAmount >= 0;

  // Quick-confirm: AI prefilled fields and user hasn't touched them
  const isQuickConfirm = !userHasEdited && Boolean(expense.ai_extraction) && isConfirmEnabled && !isEditing;

  const handleAmountChange = (value: string) => {
    setUserHasEdited(true);
    const westernNumerals = value.replace(/[٠-٩]/g, (digit) => {
      const map: Record<string, string> = { '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
      return map[digit] || digit;
    });
    setAmount(westernNumerals);
  };

  const handleConfirm = async () => {
    const categoryValue = category === 'other' && customCategory.trim()
      ? `other:${customCategory.trim()}`
      : category;

    const formValues = {
      amount: amount ? parseFloat(amount) : 0,
      vendor: vendor.trim(),
      category: categoryValue || '',
      customCategory: customCategory.trim(),
      project: project.trim(),
      notes: notes.trim(),
      paidWithPersonalFunds,
    };

    // Track category usage for smart chip ordering
    if (category && category !== 'other') {
      const updated = { ...categoryUsage, [category]: (categoryUsage[category] || 0) + 1 };
      localStorage.setItem('pillars-category-usage', JSON.stringify(updated));
      setCategoryUsage(updated);
    }

    if (expense.ai_extraction) {
      await captureCorrections(expense.ai_extraction, formValues, expense.device_uuid);
    }

    await db.expenses.update(expense.device_uuid, {
      amount: amount ? parseFloat(amount) : null,
      vendor: vendor.trim() || null,
      category: categoryValue || null,
      project: project.trim() || null,
      notes: notes.trim() || null,
      paid_with_personal_funds: paidWithPersonalFunds,
      status: 'pending_sync' as const,
    });

    // Show success animation, then navigate
    setShowSuccess(true);
    setTimeout(() => onConfirmed(expense.device_uuid), 850);
  };

  const categories = [
    { value: 'food_beverage', label: t('review.category.food_beverage') },
    { value: 'transport',     label: t('review.category.transport') },
    { value: 'supplies',      label: t('review.category.supplies') },
    { value: 'venue',         label: t('review.category.venue') },
    { value: 'equipment',     label: t('review.category.equipment') },
    { value: 'printing',      label: t('review.category.printing') },
    { value: 'staff',         label: t('review.category.staff') },
    { value: 'other',         label: t('review.category.other') },
  ].sort((a, b) => (categoryUsage[b.value] || 0) - (categoryUsage[a.value] || 0));

  return (
    <>
      {/* ── Success overlay ───────────────────────── */}
      {showSuccess && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-surface-primary/95">
          <div
            className="w-24 h-24 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center"
            style={{ animation: 'success-ring 0.35s ease-out both' }}
          >
            <svg
              className="w-12 h-12 text-green-600 dark:text-green-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d="M5 13l4 4L19 7"
                strokeDasharray="36"
                style={{ animation: 'check-draw 0.3s ease-out 0.25s both' }}
              />
            </svg>
          </div>
          <p
            className="mt-5 text-xl font-semibold text-content-primary"
            style={{ animation: 'success-ring 0.3s ease-out 0.4s both', opacity: 0 }}
          >
            {t('review.saved')}
          </p>
        </div>
      )}

      <div className="max-w-2xl mx-auto ps-4 pe-4 pt-8 pb-40">
        <h1 className="text-2xl font-bold text-content-primary mb-6">
          {isEditing ? t('review.editing_title') : t('review.title')}
        </h1>

        {expense.raw_transcription && (
          <div className="mb-6 p-4 bg-surface-secondary rounded-lg border border-border-default">
            <label className="block text-sm font-medium text-content-primary mb-2">
              {t('review.raw_transcription_label')}
            </label>
            <p className="text-sm text-content-secondary whitespace-pre-wrap">
              {expense.raw_transcription}
            </p>
          </div>
        )}

        {/* ── Group 1: Monetary ─────────────────────── */}
        <div className="space-y-3">
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-content-primary mb-2">
              {t('review.amount_label')}
            </label>
            <input
              id="amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              placeholder={t('review.amount_placeholder')}
              className="w-full min-h-14 ps-4 pe-4 py-3 border border-gray-300 dark:border-gray-600 bg-surface-elevated text-content-primary text-xl font-semibold rounded-xl focus-ring-input"
            />
          </div>

          {/* Own money toggle */}
          <div>
            <button
              type="button"
              onClick={() => { setUserHasEdited(true); setPaidWithPersonalFunds(!paidWithPersonalFunds); }}
              className={`w-full min-h-12 ps-4 pe-4 py-3 rounded-lg flex items-center justify-between transition-ui border ${
                paidWithPersonalFunds
                  ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 border-primary-200 dark:border-primary-800'
                  : 'bg-surface-secondary text-content-primary border-border-default'
              }`}
              role="switch"
              aria-checked={paidWithPersonalFunds}
              aria-label={t('review.paid_personal_label')}
            >
              <span className="text-sm font-medium">{t('review.paid_personal_label')}</span>
              <div
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  paidWithPersonalFunds
                    ? 'bg-primary-600 dark:bg-primary-500'
                    : 'bg-gray-300 dark:bg-gray-600'
                }`}
              >
                <div
                  className={`absolute top-0.5 w-5 h-5 bg-surface-elevated rounded-full shadow-sm transition-transform duration-[var(--motion-duration)] ${
                    paidWithPersonalFunds ? 'start-6' : 'start-0.5'
                  }`}
                />
              </div>
            </button>

            {/* One-time onboarding hint for "own money" */}
            {showOwnMoneyHint && (
              <div className="mt-2 flex items-start justify-between gap-2 ps-3 pe-3 py-2 bg-primary-50 dark:bg-primary-900/10 rounded-lg border border-primary-100 dark:border-primary-900/30">
                <p className="text-xs text-primary-700 dark:text-primary-300 leading-relaxed">
                  {t('review.paid_personal_hint')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem(OWN_MONEY_HINT_KEY, '1');
                    setShowOwnMoneyHint(false);
                  }}
                  className="flex-shrink-0 text-primary-400 hover:text-primary-600 dark:hover:text-primary-200 focus-ring rounded"
                  aria-label={t('common.dismiss')}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Group 2: Purchase identity ────────────── */}
        <div className="space-y-3 mt-6">
          <div>
            <label htmlFor="vendor" className="block text-sm font-medium text-content-primary mb-2">
              {t('review.vendor_label')}
            </label>
            <input
              id="vendor"
              ref={vendorInputRef}
              type="text"
              value={vendor}
              onChange={(e) => { setUserHasEdited(true); setVendor(e.target.value); }}
              placeholder={t('review.vendor_placeholder')}
              className="w-full min-h-11 ps-4 pe-4 py-3 border border-gray-300 dark:border-gray-600 bg-surface-elevated text-content-primary rounded-lg focus-ring-input"
            />
            {vendorSuggestions.length > 0 && (
              <AutocompleteSuggestions
                suggestions={vendorSuggestions}
                onSelect={handleVendorSelect}
                fieldId="vendor"
              />
            )}
          </div>

          {/* Category chips */}
          <div>
            <label className="block text-sm font-medium text-content-primary mb-2">
              {t('review.category_label')}
            </label>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isSelected = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => { setUserHasEdited(true); setCategory(isSelected ? '' : cat.value); }}
                    className={`min-h-9 ps-3 pe-3 py-1.5 text-sm rounded-full border transition-ui focus-ring ${
                      isSelected
                        ? 'bg-primary-600 dark:bg-primary-500 text-white border-primary-600 dark:border-primary-500'
                        : 'bg-surface-elevated text-content-primary border-border-default hover:border-primary-300 dark:hover:border-primary-700'
                    }`}
                    aria-pressed={isSelected}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {category === 'other' && (
              <div className="mt-3">
                <label htmlFor="customCategory" className="block text-sm font-medium text-content-primary mb-2">
                  {t('review.category_other_label')}
                </label>
                <input
                  id="customCategory"
                  type="text"
                  value={customCategory}
                  onChange={(e) => { setUserHasEdited(true); setCustomCategory(e.target.value); }}
                  placeholder={t('review.category_other_placeholder')}
                  className="w-full min-h-11 ps-4 pe-4 py-3 border border-gray-300 dark:border-gray-600 bg-surface-elevated text-content-primary rounded-lg focus-ring-input"
                />
              </div>
            )}
          </div>
        </div>

        {/* ── Group 3: Optional context ─────────────── */}
        <div className="space-y-3 mt-6">
          <div>
            <label htmlFor="project" className="block text-sm font-medium text-content-primary mb-2">
              {t('review.project_label')}
            </label>
            <input
              id="project"
              ref={projectInputRef}
              type="text"
              value={project}
              onChange={(e) => { setUserHasEdited(true); setProject(e.target.value); }}
              placeholder={t('review.project_placeholder')}
              className="w-full min-h-11 ps-4 pe-4 py-3 border border-gray-300 dark:border-gray-600 bg-surface-elevated text-content-primary rounded-lg focus-ring-input"
            />
            {projectSuggestions.length > 0 && (
              <AutocompleteSuggestions
                suggestions={projectSuggestions}
                onSelect={handleProjectSelect}
                fieldId="project"
              />
            )}
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-content-primary mb-2">
              {t('review.notes_label')}
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => { setUserHasEdited(true); setNotes(e.target.value); }}
              placeholder={t('review.notes_placeholder')}
              rows={3}
              className="w-full min-h-[76px] ps-4 pe-4 py-3 border border-gray-300 dark:border-gray-600 bg-surface-elevated text-content-primary rounded-lg focus-ring-input resize-none"
            />
          </div>
        </div>

        {/* ── Actions — sticky footer ───────────────── */}
        <div className="sticky bottom-0 -mx-4 px-4 pt-4 bg-surface-primary/95 backdrop-blur-sm border-t border-border-default mt-8 space-y-3"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!isConfirmEnabled}
            aria-disabled={!isConfirmEnabled}
            className={`w-full min-h-14 ps-6 pe-6 py-3 rounded-xl font-semibold text-base transition-ui ${
              isConfirmEnabled
                ? 'bg-primary-600 text-white hover:bg-primary-700 focus-ring'
                : 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
            }`}
          >
            {isQuickConfirm ? t('review.confirm_quick') : t('review.confirm_button')}
          </button>

          {!isConfirmEnabled && (
            <p className="text-sm text-content-secondary text-center">
              {t('review.confirm_disabled_hint')}
            </p>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-11 ps-6 pe-6 py-3 text-content-secondary hover:text-content-primary font-medium focus-ring-secondary transition-ui"
          >
            {t('review.cancel_button')}
          </button>
        </div>
      </div>
    </>
  );
}
