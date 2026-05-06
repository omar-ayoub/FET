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
      <p className="text-sm text-content-secondary py-2 ps-4 pe-4">
        {t('autocomplete.no_results')}
      </p>
    );
  }

  return (
    <ul
      role="listbox"
      aria-controls={fieldId}
      className="border border-border-default rounded-lg mt-1 max-h-48 overflow-y-auto shadow-sm bg-surface-elevated"
    >
      {suggestions.map((entry) => (
        <li
          key={entry.id}
          role="option"
          onClick={() => onSelect(entry)}
          className="min-h-11 ps-4 pe-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-ui border-b border-border-default last:border-b-0"
        >
          <div className="font-medium text-content-primary">
            {entry.canonical_value}
          </div>
          {entry.usage_count > 0 && (
            <div className="text-xs text-content-secondary mt-1">
              {t('common.used_times', { count: entry.usage_count })}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
