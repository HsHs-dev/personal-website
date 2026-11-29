import { books, projects as selectedProjects, rooms } from './catalog.ts';
import { projects as portfolio } from './projects.ts';

export { books, rooms };

export const projects = [
  ...selectedProjects,
  ...portfolio.filter(project => !selectedProjects.some(selected => selected.live === project.href))
    .map(project => ({
      slug: project.slug, title: project.title, description: project.tagline,
      live: project.href, source: '', kind: 'Published application', tech: ['Web interface'],
      challenge: '', visual: '',
    })),
];

// Field notes document observable implementation decisions. Personal writing belongs to Hassan.
export const notes = [
  {
    slug: 'four-doors-one-canvas', title: 'Four doors, one canvas', topic: 'Making',
    topicSlug: 'making', summary: 'How four little doors share one scene and still work from a keyboard.',
    sections: [
      ['One entrance', 'The four door models live in the same Three.js scene. One canvas draws their shadows and materials together. A single scene also lets the camera move toward the chosen door without switching renderers.'],
      ['Two ways through', 'Each door has an HTML control. The canvas and the control both select the same destination. When WebGL is unavailable, the controls still open the rooms. The Rooms menu offers ordinary links for anyone who wants to go straight there.'],
      ['A quieter arrival', 'With reduced motion enabled, the entrance skips the camera journey. The destination has its own URL, so a shared link opens the room directly.'],
    ],
  },
  {
    slug: 'colors-that-travel', title: 'Colors that travel between rooms', topic: 'Design',
    topicSlug: 'design', summary: 'Why a reading surface changes from warm paper to pond green at the garden door.',
    sections: [
      ['Giving a color a job', 'A plaster wall and a dark pond need different lettering. Each room assigns a background, reading surface, text color, and focus color together. Components ask for those roles and inherit the room’s palette.'],
      ['The page inside the page', 'A book opens on a tea-colored sheet inside the walnut library. The sheet supplies its own ink and focus colors. Garden readers can choose a paper surface in Preferences for the same reason.'],
    ],
  },
];

const roomEntries = rooms.map(room => ({ path: '/' + room.id, title: room.name, description: room.caption, type: 'Rooms' }));
export const topics = [...new Map(notes.map(n => [n.topicSlug, {slug: n.topicSlug, title: n.topic}])).values()];
export const entries = [
  ...roomEntries,
  ...projects.map(p => ({ path: '/work/' + p.slug, title: p.title, description: p.description, type: 'Work' })),
  ...books.map(b => ({ path: '/library/' + b.slug, title: b.title, description: b.author, type: 'Books' })),
  ...notes.map(n => ({ path: '/garden/' + n.slug, title: n.title, description: n.summary, type: 'Garden' })),
  ...topics.map(t => ({ path: '/garden/topics/' + t.slug, title: t.title, description: 'A topic in the garden.', type: 'Garden' })),
  { path: '/contact', title: 'Contact', description: 'Email Hassan or find him elsewhere.', type: 'Pages' },
  { path: '/accessibility', title: 'Accessibility', description: 'Keyboard navigation, motion and reading preferences.', type: 'Pages' },
  { path: '/colophon', title: 'Colophon', description: 'The artwork, typefaces and sounds in this home.', type: 'Pages' },
];
