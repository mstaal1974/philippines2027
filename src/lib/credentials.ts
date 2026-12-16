/**
 * Ask the browser's password manager to save this login (Chrome / Android / Edge).
 * Safari has no PasswordCredential and relies on the form's autocomplete hints instead.
 */
export async function saveLogin(email: string, password: string) {
  try {
    const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string; name?: string }) => Credential })
      .PasswordCredential
    if (!PC || !navigator.credentials?.store) return
    await navigator.credentials.store(new PC({ id: email, password, name: email }))
  } catch {
    // Ignored: the user may have declined, or the browser doesn't support it.
  }
}
