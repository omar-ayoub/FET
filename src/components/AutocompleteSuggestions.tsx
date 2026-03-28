import { useTranslation } from 'react-i18next';
import type { LocalGlossaryEntry } from '../db/types';

interface AutocompleteSuggestionsProps {
  suggestions: LocalGlossaryEntry[];
  onSelect: (entry: LocalGlossaryEntry) => void;
  fieldId: string;
}

export function AutocompleteSuggestions({
  suggestions,
  onSelect,
  fieldId,
}: AutocompleteSuggestionsProps) {
  const { t } = useTranslation();

  if (suggestions.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-2 px-4">
        {t('autocomplete.no_results')}
      </p>
    );
  }

  return (
    <ul
      role="listbox"
      aria-controls={fieldId}
      className="border border-gray-200 rounded-lg mt-1 max-h-48 overflow-y-auto shadow-sm"
    >
      {suggestions.map((entry) => (
        <li
          key={entry.id}
          role="option"
          onClick={() => onSelect(entry)}
          className="px-4 py-3 hover:bg-gray-100 cursor-pointer transition-colors border-b border-gray-100 last:border-b-0"
          style={{ minHeight: '44px' }}
        >
          <div className="font-medium text-gray-900">
            {entry.canonical_value}
          </div>
          {entry.usage_count > 0 && (
            <div className="text-xs text-gray-500 mt-1">
              {t('common.used_times', { count: entry.usage_count })}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
