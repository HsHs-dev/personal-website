import { useState } from 'react';

/** The real thing, running inside the page. It loads only when asked for; until then, a picture of it. */
export function LiveFrame({ slug, title, url }: { slug: string; title: string; url: string }) {
  const [running, setRunning] = useState(false);
  return (
    <figure className="live">
      <div className="live-screen">
        {running
          ? <iframe src={url} title={title + ', running'} allow="autoplay; clipboard-write" />
          : (
            <>
              <img src={`/project-images/${slug}.webp`} alt="" loading="lazy" width={1280} height={800} />
              <button type="button" className="pill pill--big" data-press="hi75-soft" onClick={() => setRunning(true)}>Run it here</button>
            </>
          )}
      </div>
      <figcaption><a href={url}>{url.replace(/^https:\/\/|\/$/g, '')}</a></figcaption>
    </figure>
  );
}
