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

export function ReviewForm({ expense, onConfirmed, onCancel }: ReviewFormProps) {
  const { t } = useTranslation();
  const { captureCorrections } = useDiffEngine();
  
  const [amount, setAmount] = useState<string>('');
  const [vendor, setVendor] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [project, setProject] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [vendorSuggestions, setVendorSuggestions] = useState<LocalGlossaryEntry[]>([]);
  const [projectSuggestions, setProjectSuggestions] = useState<LocalGlossaryEntry[]>([]);

  const vendorInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const isEditing = expense.status !== 'draft';

  useEffect(() => {
    if (isEditing) {
      // Editing an existing expense — use current field values
      setAmount(expense.amount?.toString() || '');
      setVendor(expense.vendor || '');
      setProject(expense.project || '');
      setNotes(expense.notes || '');
      // Handle "other:custom" category format
      const cat = expense.category || '';
      if (cat.startsWith('other:')) {
        setCategory('other');
        setCustomCategory(cat.slice(6));
      } else {
        setCategory(cat);
      }
    } else if (expense.ai_extraction) {
      // New draft with AI data — use AI extraction
      setAmount(expense.ai_extraction.amount?.toString() || '');
      setVendor(expense.ai_extraction.vendor || '');
      setCategory(expense.ai_extraction.category || '');
      setProject(expense.ai_extraction.project || '');
      setNotes(expense.ai_extraction.notes || '');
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
    setSuggestions: (suggestions: LocalGlossaryEntry[]) => void
  ): Promise<void> {
    if (!input) {
      setSuggestions([]);
      return;
    }

    try {
      const allResults = await db.entityGlossary
        .where('field_name')
        .equals(fieldName)
        .filter(e => e.canonical_value.toLowerCase().startsWith(input.toLowerCase()))
        .toArray();

      const results = allResults
        .sort((a, b) => b.usage_count - a.usage_count)
        .slice(0, 5);

      setSuggestions(results);
    } catch (error) {
      console.error('Error querying glossary:', error);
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
    } catch (error) {
      console.error('Error updating glossary usage:', error);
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
    } catch (error) {
      console.error('Error updating glossary usage:', error);
    }
  }

  const isConfirmEnabled = amount.trim() !== '' && vendor.trim() !== '';

  const handleAmountChange = (value: string) => {
    const westernNumerals = value.replace(/[٠-٩]/g, (digit) => {
      const arabicToLatin: Record<string, string> = {
        '٠': '0',
        '١': '1',
        '٢': '2',
        '٣': '3',
        '٤': '4',
        '٥': '5',
        '٦': '6',
        '٧': '7',
        '٨': '8',
        '٩': '9',
      };
      return arabicToLatin[digit] || digit;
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
    };

    if (expense.ai_extraction) {
      await captureCorrections(expense.ai_extraction, formValues, expense.device_uuid);
    }

    const updates = {
      amount: amount ? parseFloat(amount) : null,
      vendor: vendor.trim() || null,
      category: categoryValue || null,
      project: project.trim() || null,
      notes: notes.trim() || null,
      status: 'pending_sync' as const,
    };

    await db.expenses.update(expense.device_uuid, updates);
    onConfirmed(expense.device_uuid);
  };

  const categories = [
    { value: 'food_beverage', label: t('review.category.food_beverage') },
    { value: 'transport', label: t('review.category.transport') },
    { value: 'supplies', label: t('review.category.supplies') },
    { value: 'venue', label: t('review.category.venue') },
    { value: 'equipment', label: t('review.category.equipment') },
    { value: 'printing', label: t('review.category.printing') },
    { value: 'staff', label: t('review.category.staff') },
    { value: 'other', label: t('review.category.other') },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEditing ? t('review.editing_title') : t('review.title')}
      </h1>

      {expense.raw_transcription && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('review.raw_transcription_label')}
          </label>
          <p className="text-sm text-gray-600 whitespace-pre-wrap">
            {expense.raw_transcription}
          </p>
        </div>
      )}

      <div className="space-y-6">
        <div>
          <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-2">
            {t('review.amount_label')}
          </label>
          <input
            id="amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder={t('review.amount_placeholder')}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            style={{ minHeight: '44px' }}
          />
        </div>

        <div>
          <label htmlFor="vendor" className="block text-sm font-medium text-gray-700 mb-2">
            {t('review.vendor_label')}
          </label>
          <input
            id="vendor"
            ref={vendorInputRef}
            type="text"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            placeholder={t('review.vendor_placeholder')}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            style={{ minHeight: '44px' }}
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
          <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
            {t('review.category_label')}
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
            style={{ minHeight: '44px' }}
          >
            <option value="">{t('review.category_placeholder')}</option>
            {categories.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>

          {category === 'other' && (
            <div className="mt-3">
              <label htmlFor="customCategory" className="block text-sm font-medium text-gray-700 mb-2">
                {t('review.category_other_label')}
              </label>
              <input
                id="customCategory"
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder={t('review.category_other_placeholder')}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                style={{ minHeight: '44px' }}
              />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="project" className="block text-sm font-medium text-gray-700 mb-2">
            {t('review.project_label')}
          </label>
          <input
            id="project"
            ref={projectInputRef}
            type="text"
            value={project}
            onChange={(e) => setProject(e.target.value)}
            placeholder={t('review.project_placeholder')}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            style={{ minHeight: '44px' }}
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
          <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-2">
            {t('review.notes_label')}
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('review.notes_placeholder')}
            rows={3}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            style={{ minHeight: '76px' }}
          />
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!isConfirmEnabled}
            aria-disabled={!isConfirmEnabled}
            className={`flex-1 px-6 py-3 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors ${
              isConfirmEnabled
                ? 'bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500'
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
            style={{ minHeight: '44px' }}
          >
            {t('review.confirm_button')}
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 transition-colors"
            style={{ minHeight: '44px', minWidth: '120px' }}
          >
            {t('review.cancel_button')}
          </button>
        </div>

        {!isConfirmEnabled && (
          <p className="text-sm text-orange-600 text-center">
            {t('review.confirm_disabled_hint')}
          </p>
        )}
      </div>
    </div>
  );
}
