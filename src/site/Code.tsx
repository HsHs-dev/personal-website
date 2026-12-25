import { tokens } from '../content/code';

/** Code with its words marked by kind. The colours are the paint of whatever it stands in (paints.css); without any, it is plain. */
export function Code({ text, lang }: { text: string; lang: string }) {
  return <code>{tokens(text, lang).map((token, i) => (token.kind ? <span key={i} className={'code-' + token.kind}>{token.text}</span> : token.text))}</code>;
}
