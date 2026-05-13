import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../db/database';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { useDiffEngine } from '../hooks/useDiffEngine';
import { AutocompleteSuggestions } from './AutocompleteSuggestions';
import { Spinner } from './Spinner';
import { extractFromImage, type ImageExtractionResult } from '../services/aiService';
import { logger } from '../services/logger';
import { captureLocation } from '../services/locationService';
import { sanitizeReceiptHtml } from '../utils/sanitizeHtml';
import { getSyncErrorMessage } from '../utils/syncErrors';
import type { LocalExpense, LocalGlossaryEntry } from '../db/types';

interface ReviewFormProps {
  expense: LocalExpense;
  onConfirmed: (uuid: string) => void;
  onCancel: () => void;
}

const OWN_MONEY_HINT_KEY = 'pillars-own-money-hint-seen';

const CATEGORY_MAP: Record<string, string> = {
  'Food & Beverage': 'food_beverage',
  Transport: 'transport',
  Supplies: 'supplies',
  Venue: 'venue',
  Equipment: 'equipment',
  Printing: 'printing',
  Staff: 'staff',
  Other: 'other',
};

const INPUT_CLASSES =
  'w-full h-12 px-md bg-surface-container-highest text-on-surface text-body-md placeholder:text-on-surface-variant/60 border border-outline-variant rounded focus:outline-none focus:border-ember focus:ring-2 focus:ring-ember/35 transition-colors';

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-label-lg text-on-surface-variant mb-sm">
      {children}
    </label>
  );
}

export function ReviewForm({ expense, onConfirmed, onCancel }: ReviewFormProps) {
  const { t } = useTranslation();
  const clientConfig = useClientConfig();
  const { captureCorrections } = useDiffEngine();

  const [amount, setAmount] = useState<string>('');
  const [vendor, setVendor] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [project, setProject] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [paidWithPersonalFunds, setPaidWithPersonalFunds] = useState<boolean>(false);

  const [vendorSuggestions, setVendorSuggestions] = useState<LocalGlossaryEntry[]>([]);
  const [projectSuggestions, setProjectSuggestions] = useState<LocalGlossaryEntry[]>([]);

  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isExtractingImage, setIsExtractingImage] = useState(false);
  const [imageExtractionError, setImageExtractionError] = useState<string | null>(null);
  const [extractedImageData, setExtractedImageData] = useState<ImageExtractionResult | null>(null);

  const [categoryUsage, setCategoryUsage] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('pillars-category-usage') || '{}');
    } catch {
      return {};
    }
  });

  const [userHasEdited, setUserHasEdited] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showOwnMoneyHint, setShowOwnMoneyHint] = useState(
    () => !localStorage.getItem(OWN_MONEY_HINT_KEY),
  );

  const [vendorFocused, setVendorFocused] = useState(false);
  const [projectFocused, setProjectFocused] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const vendorInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const isEditing = expense.status !== 'draft';

  useEffect(() => {
    if (isEditing) {
      setAmount(expense.amount?.toString() || '');
      setVendor(expense.vendor || '');
      setDescription(expense.description || '');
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
      setDescription(expense.ai_extraction.description || '');
      setCategory(expense.ai_extraction.category || '');
      setProject(expense.ai_extraction.project || '');
      setNotes(expense.ai_extraction.notes || '');
      setPaidWithPersonalFunds(
        expense.ai_extraction.paid_with_personal_funds || expense.paid_with_personal_funds || false,
      );
    }
  }, [expense, isEditing]);

  useEffect(() => {
    if (expense.image_blob) {
      const url = URL.createObjectURL(expense.image_blob);
      setImagePreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [expense.image_blob]);

  const handleExtractFromImage = async () => {
    if (!expense.image_blob) return;
    setIsExtractingImage(true);
    setImageExtractionError(null);
    setExtractedImageData(null);
    try {
      const result = await extractFromImage(expense.image_blob);
      setExtractedImageData(result);
      logger.info('review', 'Image extraction complete — awaiting user action', {
        amount: result.amount,
        vendor: result.vendor,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setImageExtractionError(message);
      logger.error('review', 'Image extraction failed', { error: message });
    } finally {
      setIsExtractingImage(false);
    }
  };

  const applyExtractedData = (mode: 'replace' | 'fill_empty') => {
    if (!extractedImageData) return;
    const r = extractedImageData;
    const mappedCat = r.category
      ? CATEGORY_MAP[r.category] || r.category.toLowerCase().replace(/\s+/g, '_')
      : '';

    if (mode === 'replace') {
      if (r.amount) setAmount(r.amount.toString());
      if (r.vendor) setVendor(r.vendor);
      if (r.description) setDescription(r.description);
      if (mappedCat) setCategory(mappedCat);
      if (r.notes) setNotes(r.notes);
    } else {
      if (!amount.trim() && r.amount) setAmount(r.amount.toString());
      if (!vendor.trim() && r.vendor) setVendor(r.vendor);
      if (!description.trim() && r.description) setDescription(r.description);
      if (!category && mappedCat) setCategory(mappedCat);
      if (!notes.trim() && r.notes) setNotes(r.notes);
    }
    setUserHasEdited(true);
    logger.info('review', `Image data applied (${mode})`, { amount: r.amount, vendor: r.vendor });
  };

  useEffect(() => {
    const timerId = setTimeout(() => {
      querySuggestions('vendor', vendor, setVendorSuggestions, vendorFocused);
    }, 150);
    return () => clearTimeout(timerId);
  }, [vendor, vendorFocused]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      querySuggestions('project', project, setProjectSuggestions, projectFocused);
    }, 150);
    return () => clearTimeout(timerId);
  }, [project, projectFocused]);

  async function querySuggestions(
    fieldName: 'vendor' | 'project',
    input: string,
    setSuggestions: (s: LocalGlossaryEntry[]) => void,
    showTopWhenEmpty: boolean = false,
  ): Promise<void> {
    if (!input && !showTopWhenEmpty) {
      setSuggestions([]);
      return;
    }
    try {
      let allResults;
      if (!input) {
        allResults = await db.entityGlossary.where('field_name').equals(fieldName).toArray();
      } else {
        allResults = await db.entityGlossary
          .where('field_name')
          .equals(fieldName)
          .filter((e) => e.canonical_value.toLowerCase().startsWith(input.toLowerCase()))
          .toArray();
      }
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
    } catch {
      /* non-critical */
    }
  }

  async function handleProjectSelect(entry: LocalGlossaryEntry): Promise<void> {
    setProject(entry.canonical_value);
    setProjectSuggestions([]);
    try {
      await db.entityGlossary.update(entry.id!, {
        usage_count: entry.usage_count + 1,
        last_used_at: new Date(),
      });
    } catch {
      /* non-critical */
    }
  }

  const parsedAmount = parseFloat(amount);
  const isConfirmEnabled =
    amount.trim() !== '' && vendor.trim() !== '' && isFinite(parsedAmount) && parsedAmount >= 0;

  const isQuickConfirm =
    !userHasEdited && Boolean(expense.ai_extraction) && isConfirmEnabled && !isEditing;

  const handleAmountChange = (value: string) => {
    setUserHasEdited(true);
    const westernNumerals = value.replace(/[٠-٩]/g, (digit) => {
      const map: Record<string, string> = {
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
        '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
      };
      return map[digit] || digit;
    });
    setAmount(westernNumerals);
  };

  const handleConfirm = async () => {
    const categoryValue =
      category === 'other' && customCategory.trim() ? `other:${customCategory.trim()}` : category;

    const formValues = {
      amount: amount ? parseFloat(amount) : 0,
      vendor: vendor.trim(),
      description: description.trim(),
      category: categoryValue || '',
      customCategory: customCategory.trim(),
      project: project.trim(),
      notes: notes.trim(),
      paidWithPersonalFunds,
    };

    if (category && category !== 'other') {
      const updated = { ...categoryUsage, [category]: (categoryUsage[category] || 0) + 1 };
      localStorage.setItem('pillars-category-usage', JSON.stringify(updated));
      setCategoryUsage(updated);
    }

    if (expense.ai_extraction) {
      try {
        await captureCorrections(expense.ai_extraction, formValues, expense.device_uuid);
      } catch (err) {
        logger.error('review', 'Failed to save corrections — continuing without them', {
          error: String(err),
        });
      }
    }

    const location = await captureLocation();

    await db.expenses.update(expense.device_uuid, {
      amount: amount ? parseFloat(amount) : null,
      vendor: vendor.trim() || null,
      description: description.trim() || null,
      category: categoryValue || null,
      project: project.trim() || null,
      notes: notes.trim() || null,
      paid_with_personal_funds: paidWithPersonalFunds,
      status: 'pending_sync' as const,
      failure_reason: null,
      retry_count: 0,
      backoff_until: null,
      ...(location
        ? {
            latitude: location.latitude,
            longitude: location.longitude,
            location_accuracy: location.accuracy,
            location_captured_at: location.captured_at,
          }
        : {}),
    });

    setShowSuccess(true);
    if ('vibrate' in navigator && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigator.vibrate([30, 60, 30]);
    }
    setTimeout(() => onConfirmed(expense.device_uuid), 850);
  };

  const categories = clientConfig.allowed_categories
    .map((value) => ({ value, label: t(`review.category.${value}`, value) }))
    .sort((a, b) => (categoryUsage[b.value] || 0) - (categoryUsage[a.value] || 0));

  return (
    <>
      {/* Success overlay */}
      {showSuccess && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-surface/95">
          <div
            className="w-24 h-24 rounded-full bg-tertiary/15 border-2 border-tertiary flex items-center justify-center"
            style={{ animation: 'success-ring 0.35s ease-out both' }}
          >
            <svg
              className="w-12 h-12 text-tertiary"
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
            className="mt-5 text-headline-md font-display text-on-surface"
            style={{ animation: 'success-ring 0.3s ease-out 0.4s both', opacity: 0 }}
          >
            {t('review.saved')}
          </p>
        </div>
      )}

      {/* Sticky top header (back arrow + title) */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-2xl mx-auto flex items-center gap-md h-12 px-md">
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('common.back', 'Back')}
            className="min-w-10 min-h-10 -ms-1 rounded inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
          >
            <svg
              className="w-5 h-5 rtl:rotate-180"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-headline-md font-display text-on-surface truncate">
            {isEditing ? t('review.editing_title') : t('review.title')}
          </h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-md pt-lg pb-40">
        {/* Sync error banner */}
        {expense.failure_reason &&
          (expense.status === 'error' || expense.status === 'permanently_failed') && (
            <div className="mb-lg p-md rounded border border-error/30 bg-error/10 text-error flex items-start gap-sm">
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm-1-8a1 1 0 0 0-1 1v3a1 1 0 0 0 2 0V6a1 1 0 0 0-1-1Z"
                  clipRule="evenodd"
                />
              </svg>
              <div>
                <p className="text-label-md font-semibold">{t('review.sync_error_label')}</p>
                <p className="text-label-md mt-0.5">
                  {getSyncErrorMessage(expense.failure_reason, t)}
                </p>
              </div>
            </div>
          )}

        {/* Amount — hero field with ember accent */}
        <section className="mb-md">
          <div className="relative bg-surface-container border border-outline-variant rounded p-lg overflow-hidden">
            <span aria-hidden="true" className="absolute inset-y-0 start-0 w-1 bg-ember" />
            <FieldLabel htmlFor="amount">{t('review.amount_label')}</FieldLabel>
            <input
              id="amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              placeholder={t('review.amount_placeholder')}
              dir="ltr"
              className="w-full bg-transparent border-0 border-b-2 border-outline-variant focus:border-ember focus:outline-none focus:ring-0 text-on-surface font-display text-headline-lg tabular-nums-latn px-0 py-1 text-start"
            />
          </div>

          {/* Own money toggle */}
          {clientConfig.own_money_toggle_enabled && (
            <div className="mt-sm">
              <button
                type="button"
                onClick={() => {
                  setUserHasEdited(true);
                  setPaidWithPersonalFunds(!paidWithPersonalFunds);
                }}
                className={`w-full min-h-12 px-md py-sm rounded flex items-center justify-between transition-colors border ${
                  paidWithPersonalFunds
                    ? 'bg-ember/10 text-ember border-ember/40'
                    : 'bg-surface-container text-on-surface border-outline-variant'
                }`}
                role="switch"
                aria-checked={paidWithPersonalFunds}
                aria-label={t('review.paid_personal_label')}
              >
                <span className="text-label-lg">{t('review.paid_personal_label')}</span>
                <div
                  className={`relative w-12 h-6 rounded-xl transition-colors ${
                    paidWithPersonalFunds ? 'bg-ember' : 'bg-outline-variant'
                  }`}
                >
                  <div
                    className={`absolute top-0.5 w-5 h-5 bg-on-surface rounded-full shadow-sm transition-transform ${
                      paidWithPersonalFunds ? 'start-6' : 'start-0.5'
                    }`}
                  />
                </div>
              </button>

              {showOwnMoneyHint && (
                <div className="mt-2 flex items-start justify-between gap-sm px-md py-sm bg-ember/5 rounded border border-ember/30">
                  <p className="text-label-md text-ember leading-relaxed">
                    {t('review.paid_personal_hint')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem(OWN_MONEY_HINT_KEY, '1');
                      setShowOwnMoneyHint(false);
                    }}
                    className="flex-shrink-0 text-ember/70 hover:text-ember rounded"
                    aria-label={t('common.dismiss')}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Vendor + description */}
        <section className="space-y-lg mt-lg">
          <div>
            <FieldLabel htmlFor="vendor">{t('review.vendor_label')}</FieldLabel>
            <input
              id="vendor"
              ref={vendorInputRef}
              type="text"
              value={vendor}
              onChange={(e) => {
                setUserHasEdited(true);
                setVendor(e.target.value);
              }}
              onFocus={() => setVendorFocused(true)}
              onBlur={() => setTimeout(() => setVendorFocused(false), 200)}
              placeholder={t('review.vendor_placeholder')}
              className={INPUT_CLASSES}
            />
            {vendorSuggestions.length > 0 && (
              <AutocompleteSuggestions
                suggestions={vendorSuggestions}
                onSelect={handleVendorSelect}
                fieldId="vendor"
              />
            )}
          </div>

          <div>
            <FieldLabel htmlFor="description">{t('review.description_label')}</FieldLabel>
            <input
              id="description"
              type="text"
              value={description}
              onChange={(e) => {
                setUserHasEdited(true);
                setDescription(e.target.value);
              }}
              placeholder={t('review.description_placeholder')}
              className={INPUT_CLASSES}
            />
          </div>

          {/* Category chips */}
          <div>
            <FieldLabel>{t('review.category_label')}</FieldLabel>
            <div className="flex flex-wrap gap-sm">
              {(showAllCategories ? categories : categories.slice(0, 5)).map((cat) => {
                const isSelected = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => {
                      setUserHasEdited(true);
                      setCategory(isSelected ? '' : cat.value);
                    }}
                    className={`min-h-11 px-md py-sm text-label-lg rounded border transition-colors ${
                      isSelected
                        ? 'bg-ember text-obsidian border-ember'
                        : 'bg-surface-container text-on-surface border-outline-variant hover:border-ember/60'
                    }`}
                    aria-pressed={isSelected}
                  >
                    {cat.label}
                  </button>
                );
              })}
              {categories.length > 5 && !showAllCategories && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories(true)}
                  className="min-h-11 px-md py-sm text-label-lg rounded border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  {t('review.category_more')}
                </button>
              )}
            </div>

            {category === 'other' && (
              <div className="mt-sm">
                <FieldLabel htmlFor="customCategory">{t('review.category_other_label')}</FieldLabel>
                <input
                  id="customCategory"
                  type="text"
                  value={customCategory}
                  onChange={(e) => {
                    setUserHasEdited(true);
                    setCustomCategory(e.target.value);
                  }}
                  placeholder={t('review.category_other_placeholder')}
                  className={INPUT_CLASSES}
                />
              </div>
            )}
          </div>
        </section>

        {/* Optional context */}
        <section className="space-y-lg mt-xl">
          <div>
            <FieldLabel htmlFor="project">{t('review.project_label')}</FieldLabel>
            <input
              id="project"
              ref={projectInputRef}
              type="text"
              value={project}
              onChange={(e) => {
                setUserHasEdited(true);
                setProject(e.target.value);
              }}
              onFocus={() => setProjectFocused(true)}
              onBlur={() => setTimeout(() => setProjectFocused(false), 200)}
              placeholder={t('review.project_placeholder')}
              className={INPUT_CLASSES}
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
            <FieldLabel htmlFor="notes">{t('review.notes_label')}</FieldLabel>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => {
                setUserHasEdited(true);
                setNotes(e.target.value);
              }}
              placeholder={t('review.notes_placeholder')}
              rows={3}
              className="w-full min-h-[100px] px-md py-md bg-surface-container-highest text-on-surface text-body-md placeholder:text-on-surface-variant/60 border border-outline-variant rounded focus:outline-none focus:border-ember focus:ring-2 focus:ring-ember/35 resize-none transition-colors leading-relaxed"
            />
          </div>
        </section>

        {expense.raw_transcription && (
          <details className="mt-lg group">
            <summary className="cursor-pointer list-none flex items-center gap-sm text-label-md text-on-surface-variant hover:text-on-surface transition-colors rounded py-1">
              <svg
                className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-90 rtl:-rotate-180 rtl:group-open:-rotate-90"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
              <span>{t('review.transcription_show')}</span>
            </summary>
            <div className="mt-sm p-md bg-surface-container-low rounded border border-outline-variant">
              <p className="text-body-md text-on-surface-variant whitespace-pre-wrap text-start">
                {expense.raw_transcription}
              </p>
            </div>
          </details>
        )}

        {/* Receipt image section */}
        {imagePreviewUrl && (
          <div className="mt-lg">
            <details className="group" open>
              <summary className="cursor-pointer list-none flex items-center gap-sm text-label-lg text-on-surface hover:text-ember transition-colors rounded py-1">
                <svg
                  className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-90 rtl:-rotate-180 rtl:group-open:-rotate-90"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 0 1 2-2h.93a2 2 0 0 0 1.664-.89l.812-1.22A2 2 0 0 1 10.07 4h3.86a2 2 0 0 1 1.664.89l.812 1.22A2 2 0 0 0 18.07 7H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                </svg>
                <span>{t('review.receipt_image')}</span>
              </summary>
              <div className="mt-sm space-y-sm">
                <div className="w-full max-w-xs mx-auto">
                  <img
                    src={imagePreviewUrl}
                    alt={t('review.receipt_image_alt')}
                    className="w-full h-auto rounded border border-outline-variant"
                  />
                </div>

                {!isExtractingImage && !extractedImageData && (
                  <button
                    type="button"
                    onClick={handleExtractFromImage}
                    className="w-full min-h-11 flex items-center justify-center gap-sm px-md py-sm bg-surface-container hover:bg-surface-container-high text-on-surface rounded border border-outline-variant transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2Z" />
                    </svg>
                    {t('review.extract_from_image')}
                  </button>
                )}

                {isExtractingImage && (
                  <div className="flex items-center justify-center gap-sm py-sm">
                    <Spinner size="sm" />
                    <span className="text-body-md text-on-surface-variant">
                      {t('review.extracting_image')}
                    </span>
                  </div>
                )}

                {imageExtractionError && (
                  <div className="p-sm rounded border border-error/30 bg-error/10 text-error">
                    <p className="text-label-md">{imageExtractionError}</p>
                  </div>
                )}

                {extractedImageData && (
                  <div className="space-y-sm">
                    <div className="rounded border border-ember/30 overflow-hidden">
                      <div className="px-md py-sm bg-ember/10 border-b border-ember/30">
                        <p className="text-label-md font-semibold text-ember">
                          {t('review.extracted_data_title')}
                        </p>
                      </div>
                      {extractedImageData.receipt_html ? (
                        <div
                          className="p-md text-body-md text-on-surface receipt-html-preview"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeReceiptHtml(extractedImageData.receipt_html),
                          }}
                        />
                      ) : (
                        <p className="p-md text-body-md text-on-surface-variant">
                          {t('review.no_receipt_data')}
                        </p>
                      )}
                    </div>

                    <div className="flex gap-sm">
                      <button
                        type="button"
                        onClick={() => applyExtractedData('replace')}
                        className="flex-1 min-h-11 py-sm bg-ember text-obsidian rounded text-label-lg font-bold hover:opacity-90 transition-opacity"
                      >
                        {t('review.apply_replace_all')}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyExtractedData('fill_empty')}
                        className="flex-1 min-h-11 py-sm bg-surface-container text-on-surface rounded text-label-lg border border-outline-variant hover:bg-surface-container-high transition-colors"
                      >
                        {t('review.apply_fill_empty')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </details>
          </div>
        )}

        {/* Sticky footer actions */}
        <div
          className="sticky bottom-0 -mx-md px-md pt-md bg-surface/95 backdrop-blur-sm border-t border-outline-variant mt-xl space-y-sm"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          {isQuickConfirm && (
            <div className="flex items-center gap-sm px-md py-sm mb-1 bg-tertiary/10 rounded border border-tertiary/30">
              <svg className="w-4 h-4 text-tertiary flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 0 1 0 1.414l-8 8a1 1 0 0 1-1.414 0l-4-4a1 1 0 1 1 1.414-1.414L8 12.586l7.293-7.293a1 1 0 0 1 1.414 0Z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="text-label-md text-tertiary font-semibold">
                {t('review.ai_prefilled_notice')}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!isConfirmEnabled}
            aria-disabled={!isConfirmEnabled}
            className={`w-full min-h-14 px-lg py-sm rounded text-label-lg font-bold flex items-center justify-center gap-sm transition-colors ${
              isConfirmEnabled
                ? 'bg-ember text-obsidian hover:opacity-90'
                : 'bg-surface-container-high text-on-surface-variant cursor-not-allowed'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z" />
            </svg>
            {isQuickConfirm ? t('review.confirm_quick') : t('review.confirm_button')}
          </button>

          {!isConfirmEnabled && (
            <p className="text-body-md text-on-surface-variant text-center">
              {t('review.confirm_disabled_hint')}
            </p>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-11 px-lg py-sm text-on-surface-variant hover:text-on-surface text-label-lg transition-colors"
          >
            {t('review.cancel_button')}
          </button>
        </div>
      </div>
    </>
  );
}
