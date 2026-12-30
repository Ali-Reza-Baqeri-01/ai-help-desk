/** Hides private details before a text is sent to the AI service. */
export function hidePrivateDetails(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email hidden]")
    // "password is Blue42", "password: Blue42", "PIN = 1234"
    .replace(/\b(password|passcode|pin)(\s+is\s+|\s*[:=]\s*)(?!\[)\S+/gi, "$1$2[hidden]")
    // Phone numbers: at least 8 digits, with spaces, dots or dashes between them
    .replace(/\+?\d(?:[\s().-]*\d){7,}/g, "[phone hidden]");
}
