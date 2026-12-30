interface Props { label: string; checked: boolean; onChange: (v: boolean) => void }

export const Toggle = ({ label, checked, onChange }: Props) => (
  <button type="button" role="switch" className="toggle" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}>
    <span />
  </button>
);
