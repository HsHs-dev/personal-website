import { tokens } from '../content/code';

/** Code with its words marked by kind. A room gives each kind its colour (code.css); without that, it is plain. */
export function Code({ text, lang }: { text: string; lang: string }) {
  return <code>{tokens(text, lang).map((token, i) => (token.kind ? <span key={i} className={'code-' + token.kind}>{token.text}</span> : token.text))}</code>;
}
