/** Plain text only; consumers render this as text, never as HTML. */
export function cleanSingleLineText(value: string, maxLength: number): string {
  const cleaned = value
    .replace(/\s/gu, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, "")
    .normalize("NFC")
    .replace(/ +/g, " ")
    .trim();
  let result = "";
  for (const character of cleaned) {
    if (result.length + character.length > maxLength) break;
    result += character;
  }
  return result.trimEnd();
}
