import { oneLight, twoLights } from './facts';
import shots from './shots.json';

/**
 * A product photo. Most were taken twice, by day and by night, and the page shows the one that goes
 * with the light in the room; the other is never downloaded until the chain is pulled.
 */
export function Photo({ name, alt = '', wide = '100vw', first = false }: { name: string; alt?: string; wide?: string; first?: boolean }) {
  const [width, height] = shots[name as keyof typeof shots].size;
  const picture = (file: string, light?: string) => (
    <img
      key={file} className={'shot' + (light ? ' shot--' + light : '')} src={`/work/${file}.webp`} srcSet={`/work/${file}-small.webp ${width / 2}w, /work/${file}.webp ${width}w`} sizes={wide}
      alt={alt} width={width} height={height} loading="lazy" decoding={first ? 'sync' : 'async'} fetchPriority={first ? 'high' : undefined} draggable={false}
    />
  );
  return Object.values(oneLight).includes(name) ? picture(name) : <>{picture(name + '-day', 'day')}{picture(name + '-night', 'night')}</>;
}

export function ProjectPhoto({ slug, ...rest }: { slug: string; alt?: string; wide?: string; first?: boolean }) {
  return <Photo name={oneLight[slug] ?? twoLights[slug]} {...rest} />;
}
