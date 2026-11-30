/**
 * Consiva consent logging. The SDK itself is loaded first in <head> by
 * app/layout.tsx and exposes `window.cmp`.
 *
 * Any input tagged with `data-cmp-pii="ColumnName"` inside a form is captured
 * automatically at submit time: adding a new PII field needs only the
 * attribute, no change here.
 */

type FormConsentPayload = {
  formType: string;
  formLabel: string;
  consentText: string;
  consentGiven: boolean;
  /** Column names, shown as chips on the Consiva dashboard. */
  fieldsDisclosed: string[];
  /** Actual values, encrypted into the proof hash only. */
  fieldValues: Record<string, string>;
};

declare global {
  interface Window {
    cmp?: {
      submitFormConsent: (payload: FormConsentPayload) => unknown;
    };
  }
}

/** Collects every non-empty `[data-cmp-pii]` field in the form, keyed by column name. */
export function collectPiiFields(form: HTMLFormElement): Record<string, string> {
  const values: Record<string, string> = {};
  form
    .querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      "[data-cmp-pii]"
    )
    .forEach((el) => {
      const column = el.dataset.cmpPii;
      const value = el.value.trim();
      if (column && value) values[column] = value;
    });
  return values;
}

/**
 * Records the visitor's consent with Consiva. Never throws: if the SDK is
 * blocked or failed to load, the enquiry must still go through, so this only
 * logs and reports whether the record was handed to the SDK.
 */
export function submitFormConsent(
  form: HTMLFormElement,
  options: { formType: string; formLabel: string; consentText: string }
): boolean {
  const cmp = typeof window !== "undefined" ? window.cmp : undefined;
  if (!cmp?.submitFormConsent) {
    console.warn("[consent] Consiva SDK not loaded; consent not recorded.");
    return false;
  }
  const fieldValues = collectPiiFields(form);
  try {
    cmp.submitFormConsent({
      ...options,
      consentGiven: true,
      fieldsDisclosed: Object.keys(fieldValues),
      fieldValues,
    });
    return true;
  } catch (err) {
    console.warn("[consent] Consiva submitFormConsent failed:", err);
    return false;
  }
}
