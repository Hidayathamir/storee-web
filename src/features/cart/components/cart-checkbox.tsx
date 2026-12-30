type CartCheckboxProps = {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

export const CartCheckbox = ({
  label,
  checked,
  disabled,
  onChange,
}: CartCheckboxProps) => (
  <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      className="size-5 accent-primary"
    />
  </label>
);
