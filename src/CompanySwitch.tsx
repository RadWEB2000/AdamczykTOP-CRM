import { useId, useState, type KeyboardEvent } from "react";
import { Building2, Check, ChevronDown } from "lucide-react";
import { CompanyLogo } from "./Brand";

export function CompanySwitch({
  companies,
  company,
  allCompanies,
  label,
  onChange,
}: {
  companies: string[];
  company: string;
  allCompanies: string;
  label: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const options = ["", ...companies];
  const [active, setActive] = useState<number | null>(null);
  const expanded = active !== null && active < options.length;

  function caption(value: string) {
    return (
      <>
        {value ? (
          <CompanyLogo compact company={value} />
        ) : (
          <Building2 size={17} />
        )}
        <span className="company-name">{value || allCompanies}</span>
      </>
    );
  }

  if (companies.length < 2)
    return <span className="select company-switch">{caption(company)}</span>;

  function choose(value: string) {
    setActive(null);
    onChange(value);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const index = expanded ? active : options.indexOf(company);
    switch (event.key) {
      case "ArrowDown":
        setActive(Math.min(index + 1, options.length - 1));
        break;
      case "ArrowUp":
        setActive(Math.max(index - 1, 0));
        break;
      case "Home":
        setActive(0);
        break;
      case "End":
        setActive(options.length - 1);
        break;
      case "Enter":
      case " ":
        if (expanded) choose(options[index]);
        else setActive(index);
        break;
      case "Escape":
        setActive(null);
        break;
      default: {
        if (event.key.length !== 1) return;
        const match = options.findIndex((value) =>
          (value || allCompanies)
            .toLowerCase()
            .startsWith(event.key.toLowerCase()),
        );
        if (match < 0) return;
        setActive(match);
      }
    }
    event.preventDefault();
  }

  return (
    <div className="company-picker">
      <button
        type="button"
        role="combobox"
        className="select company-switch"
        aria-label={label + " · " + (company || allCompanies)}
        aria-expanded={expanded}
        aria-controls={id}
        aria-activedescendant={expanded ? id + "-" + active : undefined}
        onBlur={() => setActive(null)}
        onKeyDown={handleKey}
        onClick={(event) => {
          event.currentTarget.focus();
          setActive(expanded ? null : options.indexOf(company));
        }}
      >
        {caption(company)}
        <ChevronDown size={16} />
      </button>
      <div
        id={id}
        className="company-options"
        role="listbox"
        aria-label={label}
        hidden={!expanded}
        onMouseDown={(event) => event.preventDefault()}
      >
        {options.map((value, index) => (
          <div
            key={value}
            id={id + "-" + index}
            role="option"
            aria-selected={value === company}
            className={index === active ? "highlight" : undefined}
            onMouseMove={() => setActive(index)}
            onClick={() => choose(value)}
          >
            {caption(value)}
            {value === company && <Check size={16} />}
          </div>
        ))}
      </div>
    </div>
  );
}

export type CompanyTabsProps = {
  company: string;
  companies: string[];
  switchCompany: (value: string) => void;
  allCompanies: string;
};

export function CompanyTabs({
  companies,
  company,
  switchCompany,
  allCompanies,
}: CompanyTabsProps) {
  if (companies.length < 2) return null;
  return (
    <div className="firm-tabs" role="group" aria-label={allCompanies}>
      {["", ...companies].map((c) => (
        <button
          key={c}
          aria-pressed={company === c}
          onClick={() => switchCompany(c)}
        >
          {c && <CompanyLogo company={c} compact />}
          {c || allCompanies}
        </button>
      ))}
    </div>
  );
}
