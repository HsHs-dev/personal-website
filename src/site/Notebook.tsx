import { books, projects } from '../content/house';
import { HomeDesk } from './HomeDesk';

export function About() {
  return (
    <article className="reading-column prose">
      <p className="eyebrow">About</p>
      <h1 tabIndex={-1}>A little about me</h1>
      <p className="lead">I’m Hassan. I study medicine and computer science, and I’m interested in the ways those two fields can inform each other.</p>
      <p>This space brings together the things I make, read, and keep thinking about. Some are finished projects; others are notes from the middle of learning.</p>
      <div className="about-desk"><HomeDesk /><p>The desk where much of the learning and making happens.</p></div>
      <section>
        <h2>At my desk</h2>
        <p>My projects range from browser games to a web server written in x86-64 assembly.</p>
        <ul>{projects.slice(0, 3).map((project) => <li key={project.slug}><a href={'/work/' + project.slug}>{project.title}</a> — {project.description}</li>)}</ul>
      </section>
      <section>
        <h2>On my shelf</h2>
        <p>I like reading fiction alongside books about learning, creativity, and focused work.</p>
        <ul>{books.slice(0, 4).map((book) => <li key={book.slug}><a href={'/library/' + book.slug}>{book.title}</a> by {book.author}</li>)}</ul>
      </section>
      <p><a href="/contact">Say hello</a> or <a href="/garden">read what I’m thinking about</a>.</p>
    </article>
  );
}
