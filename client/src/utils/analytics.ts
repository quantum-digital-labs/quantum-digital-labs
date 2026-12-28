declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackGenerateLead(
  formType: 'contact' | 'quote',
  referenceNumber: string,
) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'generate_lead', {
    currency: 'INR',
    lead_type: formType,
    reference_number: referenceNumber,
  });
}
