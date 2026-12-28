export interface PasswordRule {
  label: string;
  met: boolean;
}

export function getPasswordRules(password: string): PasswordRule[] {
  return [
    { label: "Exactly 8 characters", met: password.length === 8 },
    { label: "Uppercase letter (A-Z)", met: /[A-Z]/.test(password) },
    { label: "Lowercase letter (a-z)", met: /[a-z]/.test(password) },
    { label: "Number (0-9)", met: /[0-9]/.test(password) },
    {
      label: "Special character (!@#$%...)",
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];
}

/**
 * Flexible rule: exactly 8 characters + at least 3 of the 4 character types.
 */
export function isPasswordAcceptable(password: string): boolean {
  if (password.length !== 8) return false;
  const charRulesMet = getPasswordRules(password)
    .slice(1)
    .filter((rule) => rule.met).length;
  return charRulesMet >= 3;
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) {
    return null;
  }

  const rules = getPasswordRules(password);
  const score = rules.filter((r) => r.met).length;
  const charTypesMet = rules.slice(1).filter((r) => r.met).length;
  const acceptable = isPasswordAcceptable(password);
  const percent = (score / rules.length) * 100;

  let label = "Weak";
  let tone = "weak";
  if (score === 3) {
    label = "Fair";
    tone = "fair";
  } else if (score === 4) {
    label = acceptable ? "Good ✓" : "Good";
    tone = "good";
  } else if (score === 5) {
    label = "Strong ✓";
    tone = "strong";
  }

  return (
    <div className="pw-strength-box" aria-live="polite">
      <div className="pw-strength-head">
        <span>8 chars + 3 of 4 types ({charTypesMet}/4)</span>
        <span className={`pw-strength-label ${tone}`}>{label}</span>
      </div>

      <div className="pw-strength-bar">
        <div
          className={`pw-strength-fill ${tone}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="pw-rules">
        {rules.map((rule) => (
          <li key={rule.label} className={`pw-rule ${rule.met ? "met" : ""}`}>
            <span className="pw-rule-icon" aria-hidden="true">
              {rule.met ? "✓" : ""}
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
