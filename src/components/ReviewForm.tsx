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

  // Image preview + extraction
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isExtractingImage, setIsExtractingImage] = useState(false);
  const [imageExtractionError, setImageExtractionError] = useState<string | null>(null);
  const [extractedImageData, setExtractedImageData] = useState<ImageExtractionResult | null>(null);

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
      // Prefer AI-detected paid_with_personal_funds; fall back to stored value
      setPaidWithPersonalFunds(
        expense.ai_extraction.paid_with_personal_funds || expense.paid_with_personal_funds || false
      );
    }
  }, [expense]);

  // Load image preview from Dexie
  useEffect(() => {
    if (expense.image_blob) {
      const url = URL.createObjectURL(expense.image_blob);
      setImagePreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [expense.image_blob]);

  const CATEGORY_MAP: Record<string, string> = {
    'Food & Beverage': 'food_beverage',
    'Transport': 'transport',
    'Supplies': 'supplies',
    'Venue': 'venue',
    'Equipment': 'equipment',
    'Printing': 'printing',
    'Staff': 'staff',
    'Other': 'other',
  };

  const handleExtractFromImage = async () => {
    if (!expense.image_blob) return;
    setIsExtractingImage(true);
    setImageExtractionError(null);
    setExtractedImageData(null);
    try {
      const result = await extractFromImage(expense.image_blob);
      setExtractedImageData(result);
      logger.info('review', 'Image extraction complete — awaiting user action', { amount: result.amount, vendor: result.vendor });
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
      // fill_empty — only set fields that are currently blank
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
    showTopWhenEmpty: boolean = false
  ): Promise<void> {
    if (!input && !showTopWhenEmpty) { setSuggestions([]); return; }
    try {
      let allResults;
      if (!input) {
        allResults = await db.entityGlossary
          .where('field_name').equals(fieldName)
          .toArray();
      } else {
        allResults = await db.entityGlossary
          .where('field_name').equals(fieldName)
          .filter(e => e.canonical_value.toLowerCase().startsWith(input.toLowerCase()))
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
      description: description.trim(),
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
      try {
        await captureCorrections(expense.ai_extraction, formValues, expense.device_uuid);
      } catch (err) {
        logger.error('review', 'Failed to save corrections — continuing without them', { error: String(err) });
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

    // Show success animation, then navigate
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

        {/* ── Sync error banner ──────────────────────── */}
        {expense.failure_reason && (expense.status === 'error' || expense.status === 'permanently_failed') && (
          <div className="mb-6 p-3 rounded-lg bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 flex items-start gap-2">
            <svg className="w-4 h-4 flex-shrink-0 mt-0.5 text-orange-600 dark:text-orange-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div>
              <p className="text-xs font-medium text-orange-700 dark:text-orange-300">{t('review.sync_error_label')}</p>
              <p className="text-xs text-orange-600 dark:text-orange-400 mt-0.5">{getSyncErrorMessage(expense.failure_reason, t)}</p>
            </div>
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

          {/* Own money toggle — hidden when disabled via admin config */}
          {clientConfig.own_money_toggle_enabled && <div>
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
          </div>}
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
              onFocus={() => setVendorFocused(true)}
              onBlur={() => setTimeout(() => setVendorFocused(false), 200)}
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

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-content-primary mb-2">
              {t('review.description_label')}
            </label>
            <input
              id="description"
              type="text"
              value={description}
              onChange={(e) => { setUserHasEdited(true); setDescription(e.target.value); }}
              placeholder={t('review.description_placeholder')}
              className="w-full min-h-11 ps-4 pe-4 py-3 border border-gray-300 dark:border-gray-600 bg-surface-elevated text-content-primary rounded-lg focus-ring-input"
            />
          </div>

          {/* Category chips */}
          <div>
            <label className="block text-sm font-medium text-content-primary mb-2">
              {t('review.category_label')}
            </label>
            <div className="flex flex-wrap gap-2">
              {(showAllCategories ? categories : categories.slice(0, 5)).map((cat) => {
                const isSelected = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => { setUserHasEdited(true); setCategory(isSelected ? '' : cat.value); }}
                    className={`min-h-11 ps-4 pe-4 py-2 text-sm rounded-full border transition-ui focus-ring ${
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
              {categories.length > 5 && !showAllCategories && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories(true)}
                  className="min-h-11 ps-4 pe-4 py-2 text-sm rounded-full border border-border-default bg-surface-secondary text-content-secondary hover:text-content-primary transition-ui focus-ring"
                >
                  {t('review.category_more')}
                </button>
              )}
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
              onFocus={() => setProjectFocused(true)}
              onBlur={() => setTimeout(() => setProjectFocused(false), 200)}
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

        {expense.raw_transcription && (
          <details className="mt-6 group">
            <summary className="cursor-pointer list-none flex items-center gap-2 text-sm text-content-secondary hover:text-content-primary transition-ui focus-ring-secondary rounded py-1">
              <svg
                className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-90"
                fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
              <span>{t('review.transcription_show')}</span>
            </summary>
            <div className="mt-2 p-4 bg-surface-secondary rounded-lg border border-border-default">
              <p className="text-sm text-content-secondary whitespace-pre-wrap text-start">
                {expense.raw_transcription}
              </p>
            </div>
          </details>
        )}

        {/* ── Receipt image section ──────────────── */}
        {imagePreviewUrl && (
          <div className="mt-6">
            <details className="group" open>
              <summary className="cursor-pointer list-none flex items-center gap-2 text-sm font-medium text-content-primary hover:text-primary-600 dark:hover:text-primary-400 transition-ui focus-ring-secondary rounded py-1">
                <svg
                  className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-90"
                  fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>{t('review.receipt_image')}</span>
              </summary>
              <div className="mt-3 space-y-3">
                <div className="w-full max-w-xs mx-auto">
                  <img
                    src={imagePreviewUrl}
                    alt={t('review.receipt_image_alt')}
                    className="w-full h-auto rounded-lg border border-border-default"
                  />
                </div>

                {/* Extract from image button */}
                {!isExtractingImage && !extractedImageData && (
                  <button
                    type="button"
                    onClick={handleExtractFromImage}
                    className="w-full min-h-11 flex items-center justify-center gap-2 ps-4 pe-4 py-2 bg-surface-secondary hover:bg-gray-200 dark:hover:bg-gray-700 text-content-primary rounded-lg font-medium text-sm border border-border-default focus-ring-secondary transition-ui"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {t('review.extract_from_image')}
                  </button>
                )}

                {/* Extracting spinner */}
                {isExtractingImage && (
                  <div className="flex items-center justify-center gap-2 py-3">
                    <Spinner size="sm" />
                    <span className="text-sm text-content-secondary">{t('review.extracting_image')}</span>
                  </div>
                )}

                {/* Extraction error */}
                {imageExtractionError && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                    <p className="text-xs text-red-700 dark:text-red-300">{imageExtractionError}</p>
                  </div>
                )}

                {/* ── Extracted receipt data preview ──────── */}
                {extractedImageData && (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-primary-200 dark:border-primary-800 overflow-hidden">
                      <div className="px-3 py-2 bg-primary-50 dark:bg-primary-900/20 border-b border-primary-200 dark:border-primary-800">
                        <p className="text-xs font-semibold text-primary-700 dark:text-primary-300">
                          {t('review.extracted_data_title')}
                        </p>
                      </div>
                      {extractedImageData.receipt_html ? (
                        <div
                          className="p-3 text-sm text-content-primary receipt-html-preview"
                          dangerouslySetInnerHTML={{ __html: sanitizeReceiptHtml(extractedImageData.receipt_html) }}
                        />
                      ) : (
                        <p className="p-3 text-sm text-content-secondary">
                          {t('review.no_receipt_data')}
                        </p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => applyExtractedData('replace')}
                        className="flex-1 min-h-11 py-2 bg-primary-600 text-white rounded-lg font-medium text-sm hover:bg-primary-700 focus-ring transition-ui"
                      >
                        {t('review.apply_replace_all')}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyExtractedData('fill_empty')}
                        className="flex-1 min-h-11 py-2 bg-surface-elevated text-content-primary rounded-lg font-medium text-sm border border-border-default hover:bg-gray-100 dark:hover:bg-gray-700 focus-ring-secondary transition-ui"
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

        {/* ── Actions — sticky footer ───────────────── */}
        <div className="sticky bottom-0 -mx-4 px-4 pt-4 bg-surface-primary/95 backdrop-blur-sm border-t border-border-default mt-8 space-y-3"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          {isQuickConfirm && (
            <div className="flex items-center gap-2 ps-3 pe-3 py-2 mb-2 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <svg className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span className="text-xs text-green-700 dark:text-green-300 font-medium">
                {t('review.ai_prefilled_notice')}
              </span>
            </div>
          )}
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
