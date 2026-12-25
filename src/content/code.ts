/**
 * Which words of a piece of code get which colour. Not a parser of any language: one regular expression a language,
 * read from left to right, that knows its comments, strings and numbers, and a list of its own words. That is enough
 * for notes, and it weighs almost nothing. A language that isn't here is shown in one colour.
 *
 * To add a language: a line in `languages`, with its name after ``` in the note.
 */
export type Kind = 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'function';
export type Token = { text: string; kind?: Kind };

type Language = { comment?: string; string?: string; keyword?: string; type?: string; function?: string; number?: string; words?: Set<string>; types?: Set<string>; anyCase?: boolean };
const set = (words: string) => new Set(words.split(' '));

const slashes = String.raw`\/\/.*|\/\*[\s\S]*?(?:\*\/|$)`;
const quotes = String.raw`"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?`;
const capital = String.raw`[A-Z]\w*[a-z]\w*`;
const call = String.raw`[A-Za-z_$][\w$]*(?=\()`;

const c: Language = {
  comment: slashes, string: quotes + String.raw`|<[\w./]+\.h>`, keyword: String.raw`#\s*[a-z]+`, function: call,
  words: set('break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while'),
  types: set('void char short int long float double signed unsigned bool size_t ssize_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t FILE'),
};
const cpp: Language = {
  ...c, type: capital, words: new Set([...c.words!, ...set('auto catch class concept constexpr consteval co_await co_return co_yield decltype delete explicit export false final friend import module mutable namespace new noexcept nullptr operator override private protected public requires static_assert static_cast template this throw true try typename using virtual')]),
  types: new Set([...c.types!, ...set('string string_view vector map set unordered_map unordered_set array pair tuple optional unique_ptr shared_ptr span')]),
};
const js: Language = {
  comment: slashes, string: quotes + '|`(?:\\\\[\\s\\S]|[^`\\\\])*`?', type: capital, function: call,
  words: set('as async await break case catch class const continue debugger default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of return satisfies static super switch this throw true try type typeof undefined var void while yield'),
  types: set('any boolean never number object string unknown'),
};
const python: Language = {
  comment: '#.*', string: String.raw`[rbfu]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|` + quotes + ')', type: capital + String.raw`|@[\w.]+`, function: call,
  words: set('and as assert async await break case class continue def del elif else except False finally for from global if import in is lambda match None nonlocal not or pass raise return True try while with yield'),
  types: set('int float str bool list dict set tuple bytes'),
};
const shell: Language = {
  comment: String.raw`(?:^|[ \t])#.*`, string: String.raw`"(?:\\.|[^"\\])*"?|'[^']*'?`, type: String.raw`\$(?:\w+|\{[^}]*\}|[@#?$!*])`,
  words: set('if then elif else fi for while until do done case esac in function return exit export local source set unset cd echo sudo'),
};
const java: Language = {
  comment: slashes, string: quotes, type: capital + String.raw`|@\w+`, function: call,
  words: set('abstract break case catch class continue default do else enum extends false final finally for if implements import instanceof interface new null package private protected public record return static super switch this throw throws true try var while yield'),
  types: set('void boolean byte char short int long float double'),
};
const lua: Language = {
  comment: String.raw`--\[\[[\s\S]*?(?:\]\]|$)|--.*`, string: quotes + String.raw`|\[\[[\s\S]*?(?:\]\]|$)`, function: call,
  words: set('and break do else elseif end false for function goto if in local nil not or repeat return then true until while'),
};
const sql: Language = {
  comment: String.raw`--.*|\/\*[\s\S]*?(?:\*\/|$)`, string: quotes, function: call, anyCase: true,
  words: set('add all alter and as asc between by case create default delete desc distinct drop else end exists foreign from group having if in index inner insert into is join key left like limit not null offset on or order outer primary references right select set table then union unique update values when where with'),
  types: set('integer int text real blob boolean date timestamp varchar'),
};
const asm: Language = {
  comment: String.raw`[#;].*|\/\/.*`, string: quotes, type: String.raw`%\w+|\b(?:[re]?[abcd]x|[re]?[sd]i|[re]?[sb]p|r\d+[dwb]?|x[12]?\d|[ast]\d+|sp|ra)\b`, function: String.raw`^[ \t]*[\w.$]+(?=:)`, keyword: String.raw`^[ \t]*\.?[a-z][\w.]*`,
};
const css: Language = {
  comment: String.raw`\/\*[\s\S]*?(?:\*\/|$)`, string: quotes, keyword: String.raw`@[\w-]+|!important`, number: String.raw`#[\da-fA-F]{3,8}\b|-?\d*\.?\d+(?:%|[a-z]+)?`,
  type: String.raw`[.#][A-Za-z_][\w-]*|--[\w-]+`, function: String.raw`[a-z-]+(?=\s*:\s)|[a-z-]+(?=\()`,
};
const html: Language = { comment: String.raw`<!--[\s\S]*?(?:-->|$)`, string: String.raw`"[^"]*"?`, keyword: String.raw`<\/?[A-Za-z][\w.-]*|\/?>|<!\w+`, type: String.raw`[\w:-]+(?==")` };
const json: Language = { type: String.raw`"(?:\\.|[^"\\\n])*"(?=\s*:)`, string: quotes, words: set('true false null') };

const languages: Record<string, Language> = {
  c, h: c, cpp, 'c++': cpp, cc: cpp, hpp: cpp, js, jsx: js, javascript: js, ts: js, tsx: js, typescript: js, py: python, python,
  sh: shell, bash: shell, shell, zsh: shell, java, lua, sql, asm, nasm: asm, s: asm, css, html, xml: html, svg: html, json,
};

const digits = String.raw`\b(?:0[xX][\da-fA-F_']+|0[bB][01_']+|\d[\d_']*(?:\.\d+)?(?:[eE][+-]?\d+)?)[a-zA-Z]*\b`;
const order = ['comment', 'string', 'number', 'keyword', 'function', 'type'] as const;
const patterns = new Map<Language, RegExp>();
function patternOf(language: Language) {
  let pattern = patterns.get(language);
  if (!pattern) {
    // JSON's names look like its strings, and CSS's numbers like its names: what is more particular goes first.
    const kinds = language === json ? ['type', 'string', 'number'] as const : order;
    const parts = kinds.flatMap((kind) => { const part = kind === 'number' ? language.number ?? digits : language[kind]; return part ? [`(?<${kind}>${part})`] : []; });
    // Words of a language come before what only looks like a function or a type: `if (`, `return (`.
    if (language.words) parts.splice(parts.findIndex((part) => part.startsWith('(?<number>')) + 1, 0, String.raw`(?<word>\b(?:${[...language.words, ...language.types ?? []].join('|')})\b)`);
    patterns.set(language, pattern = new RegExp(parts.join('|') + String.raw`|(?<plain>[A-Za-z_$][\w$]*)`, 'gm' + (language.anyCase ? 'i' : '')));
  }
  return pattern;
}

/** The code in pieces, each with its kind. Joined together again they are the code, letter for letter. */
export function tokens(text: string, lang: string): Token[] {
  const language = languages[lang.toLowerCase()];
  if (!language) return [{ text }];
  const found: Token[] = [];
  const add = (piece: string, kind?: Kind) => {
    const last = found.at(-1);
    if (!piece) return;
    if (last && last.kind === kind) last.text += piece; else found.push({ text: piece, kind });
  };
  let at = 0;
  for (const match of text.matchAll(patternOf(language))) {
    add(text.slice(at, match.index));
    const name = Object.entries(match.groups!).find(([, value]) => value !== undefined)?.[0];
    add(match[0], name === 'plain' ? undefined : name === 'word' ? (language.types?.has(language.anyCase ? match[0].toLowerCase() : match[0]) ? 'type' : 'keyword') : name as Kind);
    at = match.index + match[0].length;
  }
  add(text.slice(at));
  return found;
}
