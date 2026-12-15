import { HomeDesk } from './HomeDesk';

export function About() {
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>I’m Hassan.</h1>
      <p className="lead">I study medicine, but along the way I found a hidden passion for computer science.</p>
      <figure className="about-desk"><HomeDesk /><figcaption>The desk where much of the learning and making happens.</figcaption></figure>
      <p>See <a href="/work">what I’ve made</a>, <a href="/library">what I’m reading</a>, and <a href="/garden">what I’m thinking about</a>, or <a href="/contact">say hello</a>.</p>
    </article>
  );
}
