/** The parts of an input that decide its message. Real inputs match this shape. */
export interface CheckedField {
  type: string;
  min: string;
  max: string;
  step?: string;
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

type ValidatableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function formatBound(value: string): string {
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString("en-US") : value;
}

export function invalidMessage(label: string, field: CheckedField): string {
  const { validity, min, max, step } = field;
  if (validity.badInput) return `${label} must be a number`;
  // Patterns are only used to refuse blank text.
  if (validity.valueMissing || validity.patternMismatch) return `${label} is required`;
  if (validity.typeMismatch) {
    return field.type === "email" ? "Enter a valid email address" : `${label} is not valid`;
  }
  if (validity.tooShort) return `${label} must be at least ${field.minLength} characters`;
  if (validity.rangeUnderflow || validity.rangeOverflow) {
    if (min && max) {
      return `${label} must be ${formatBound(min)} to ${formatBound(max)}`;
    }
    return min
      ? `${label} must be at least ${formatBound(min)}`
      : `${label} must be at most ${formatBound(max)}`;
  }
  if (validity.stepMismatch) {
    if (!step || step === "1") return `${label} must be a whole number`;
    return `${label} must be a multiple of ${step}`;
  }
  return `${label} is not valid`;
}

function labelOf(field: ValidatableElement): string {
  const label = field.labels?.[0];
  return (
    field.getAttribute("aria-label") ??
    (label?.querySelector("span") ?? label)?.textContent?.trim() ??
    "This field"
  );
}

/**
 * Replaces the browser's validation bubbles on `noValidate` forms. Focuses and
 * marks the first invalid field, and returns the message to show.
 */
export function reportInvalid(form: HTMLFormElement): string | null {
  const elements = [...form.elements].filter(
    (element): element is ValidatableElement =>
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement
  );
  for (const element of elements) {
    if (element.validity.valid && element.getAttribute("aria-invalid") === "true") {
      element.removeAttribute("aria-invalid");
    }
  }
  const invalid = elements.find(
    (element) => element.willValidate && !element.validity.valid
  );
  if (!invalid) return null;
  if (invalid.getAttribute("aria-invalid") !== "true") {
    invalid.setAttribute("aria-invalid", "true");
    const clearEvent = invalid instanceof HTMLSelectElement ? "change" : "input";
    invalid.addEventListener(
      clearEvent,
      () => invalid.removeAttribute("aria-invalid"),
      { once: true }
    );
  }
  invalid.focus();
  return invalidMessage(labelOf(invalid), {
    type: invalid.type,
    min: "min" in invalid ? invalid.min : "",
    max: "max" in invalid ? invalid.max : "",
    step: "step" in invalid ? invalid.step : undefined,
    minLength: "minLength" in invalid ? invalid.minLength : -1,
    validity: invalid.validity,
  });
}
