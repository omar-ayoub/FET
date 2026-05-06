interface AdminCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
}

export function AdminCard({ label, value, sublabel, icon }: AdminCardProps) {
  return (
    <div className="rounded-xl bg-surface-elevated border border-border-default p-5 transition-ui">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-content-secondary">{label}</span>
        {icon && <span className="text-content-secondary">{icon}</span>}
      </div>
      <p className="text-2xl font-semibold text-content-primary">{value}</p>
      {sublabel && (
        <p className="mt-1 text-xs text-content-secondary">{sublabel}</p>
      )}
    </div>
  );
}
