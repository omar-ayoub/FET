import { useTranslation } from 'react-i18next';
import { statusFor } from '../lib/status';
import type { ExpenseStatus } from '../db/types';

interface StatusPillProps {
  status: ExpenseStatus;
}

export function StatusPill({ status }: StatusPillProps) {
  const { t } = useTranslation();
  const def = statusFor(status);
  return (
    <span
      className={`px-sm py-0.5 rounded-xl text-label-md font-semibold flex items-center gap-1 ${def.chipClass}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${def.dotClass}`} />
      {t(def.labelKey, { defaultValue: status })}
    </span>
  );
}
