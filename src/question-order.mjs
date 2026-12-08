const OPTION_LETTERS = "ABCDEF";
const OPTION_LABELS = "ＡＢＣＤＥＦ";
const OPTION_TAG = /^[（(]([A-FＡ-Ｆ])[）)]/;
const OPTION_REFERENCE = /([（(])([A-FＡ-Ｆ])([）)])|((?:答案(?:\s*[是為])?|選項)[\s：:]*)([A-FＡ-Ｆ])(?![A-Za-zＡ-Ｚａ-ｚ])/g;

const optionIndex = letter => OPTION_LETTERS.indexOf(letter.normalize("NFKC"));
const hasOptionReferences = text => text.search(OPTION_REFERENCE) >= 0;
const optionText = text => text.replace(OPTION_TAG, "");
const labeledOption = (text, index) => `（${OPTION_LABELS[index]}）${optionText(text)}`;

// Imported options store the correct answer first. The position or explicit tags can recover the source order.
function originalOptionOrder(options, answerIndex) {
  if(Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < options.length) {
    const [answer, ...rest] = options;
    rest.splice(answerIndex, 0, answer);
    return rest;
  }
  const ordered = Array(options.length).fill(null);
  for(const option of options) {
    const tag = option.match(OPTION_TAG);
    const index = tag ? optionIndex(tag[1]) : -1;
    if(index < 0 || index >= options.length || ordered[index] !== null) return null;
    ordered[index] = option;
  }
  return ordered;
}

function reorderedExplanation(text, original, shown) {
  if(!hasOptionReferences(text)) return text;
  const positions = new Map(shown.map((option, index) => [option, index]));
  if(!original || original.length !== shown.length || positions.size !== shown.length ||
    new Set(original).size !== original.length || !original.every(option => positions.has(option))) {
    return "這筆題目沒有原始選項順序，下方解析的代號沿用原題。\n"+text;
  }
  return text.replace(OPTION_REFERENCE, (match, open, parenthesized, close, prefix, standalone) => {
    const letter = parenthesized || standalone;
    const index = positions.get(original[optionIndex(letter)]);
    if(index === undefined) return match;
    const remapped = letter === letter.normalize("NFKC") ? OPTION_LETTERS[index] : OPTION_LABELS[index];
    return parenthesized ? open + remapped + close : prefix + remapped;
  });
}

export { OPTION_LABELS, originalOptionOrder, optionText, labeledOption, reorderedExplanation };
