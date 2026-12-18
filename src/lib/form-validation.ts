/** The parts of an input that decide its message. Real inputs match this shape. */
export interface CheckedField {
  type: string;
  min: string;
  max: string;
  minLength: number;
  validity: Pick<
    ValidityState,
    | "badInput"
    | "patternMismatch"
    | "rangeOverflow"
    | "rangeUnderflow"
    | "stepMismatch"
    | "tooShort"
    | "typeMismatch"
    | "valueMissing"
  >;
}

export function invalidMessage(label: string, field: CheckedField): string {
  const { validity, min, max } = field;
  if (validity.badInput) return `${label} must be a number`;
  // Patterns are only used to refuse blank text.
  if (validity.valueMissing || validity.patternMismatch) return `${label} is required`;
  if (validity.typeMismatch) {
    return field.type === "email" ? "Enter a valid email address" : `${label} is not valid`;
  }
  if (validity.tooShort) return `${label} must be at least ${field.minLength} characters`;
  if (validity.rangeUnderflow || validity.rangeOverflow) {
    if (min && max) {
      return `${label} must be ${min} to ${Number(max).toLocaleString("en-US")}`;
    }
    return min ? `${label} must be at least ${min}` : `${label} must be at most ${max}`;
  }
  if (validity.stepMismatch) return `${label} must be a whole number`;
  return `${label} is not valid`;
}

function labelOf(input: HTMLInputElement): string {
  const label = input.labels?.[0];
  return (
    input.getAttribute("aria-label") ??
    (label?.querySelector("span") ?? label)?.textContent?.trim() ??
    "This field"
  );
}

/**
 * Replaces the browser's validation bubbles on `noValidate` forms. Focuses and
 * marks the first invalid field, and returns the message to show.
 */
export function reportInvalid(form: HTMLFormElement): string | null {
  const invalid = [...form.elements].find(
    (element): element is HTMLInputElement =>
      element instanceof HTMLInputElement && element.willValidate && !element.validity.valid
  );
  if (!invalid) return null;
  invalid.setAttribute("aria-invalid", "true");
  invalid.addEventListener("input", () => invalid.removeAttribute("aria-invalid"), {
    once: true,
  });
  invalid.focus();
  return invalidMessage(labelOf(invalid), invalid);
}
