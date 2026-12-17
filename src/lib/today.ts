/** Today's date in Manila (YYYY-MM-DD). `?today=2027-02-22` overrides it for testing. */
export function manilaToday() {
  const override = new URLSearchParams(window.location.search).get('today')
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
}
