export const rooms = [
  { id: 'about', name: 'About', caption: 'About Hassan, a medical student with a passion for computer science.', number: '01' },
  { id: 'work', name: 'Work', caption: 'Games, web applications, and systems projects by Hassan.', number: '02' },
  { id: 'library', name: 'Library', caption: 'Fiction, design, and nonfiction on Hassan’s bookshelf.', number: '03' },
  { id: 'garden', name: 'Garden', caption: 'Hassan’s notes on software and design.', number: '04' },
];
export const projects = [
  { slug: 'memory-sequence', title: 'Memory Sequence', kind: 'Published application', category: 'Interfaces', tech: ['React', 'State machines', 'Web Audio'], description: 'A small game about paying attention. A sequence grows, one illuminated square at a time.', challenge: 'Coordinating playback, user input, and feedback without losing track of which state the game is in.', source: 'https://github.com/HsHs-dev/react-memory-game', live: 'https://hshs-dev.github.io/react-memory-game/', visual: 'memory' },
  { slug: 'gitlet', title: 'Gitlet', kind: 'Coursework · CS61B', category: 'Systems', tech: ['Java', 'Persistence', 'Data structures'], description: 'A Git-like version-control system. Snapshots, branches, and the decisions that connect them.', challenge: 'Representing persistent history while keeping working files, staging, and branch references consistent.', source: 'https://github.com/HsHs-dev/gitlet', live: '', visual: 'git' },
  { slug: 'assembly-server', title: 'An HTTP server, close to the metal', kind: 'Educational project', category: 'Systems', tech: ['x86-64', 'Linux', 'HTTP'], description: 'A concurrent web server written in assembly, using Linux system calls directly.', challenge: 'Following a request from a socket to file I/O and back, with explicit process and resource management.', source: 'https://github.com/HsHs-dev/x86-64-webserver', live: '', visual: 'server' },
  { slug: 'typescript-applications', title: 'Learning the whole stack', kind: 'Developing coursework', category: 'Applications', tech: ['TypeScript', 'APIs', 'Testing'], description: 'Application studies connecting typed interfaces, backend boundaries, and automated checks.', challenge: 'Making invalid states and failure paths as explicit as the successful ones.', source: 'https://github.com/HsHs-dev/Typescript-Full-Stack-Open', live: '', visual: 'types' },
];
export const books = [
  { slug: 'crime-and-punishment', title: 'Crime and Punishment', author: 'Fyodor Dostoevsky', color: '#884958', ink: '#f4ecdd', ornament: '◇', group: 'Fiction' },
  { slug: 'seven-habits', title: 'The 7 Habits of Highly Effective Teens', author: 'Sean Covey', color: '#c6a15b', ink: '#343b39', ornament: '7', group: 'Personal growth' },
  { slug: 'atomic-habits', title: 'Atomic Habits', author: 'James Clear', color: '#ead5ac', ink: '#49392f', ornament: '•••', group: 'Personal growth' },
  { slug: 'so-good', title: 'So Good They Can’t Ignore You', author: 'Cal Newport', color: '#355e5b', ink: '#f4ecdd', ornament: '✳', group: 'Making & work' },
  { slug: 'deep-work', title: 'Deep Work', author: 'Cal Newport', color: '#486c7b', ink: '#f4ecdd', ornament: '∿', group: 'Making & work' },
  { slug: 'steal-like-an-artist', title: 'Steal Like an Artist', author: 'Austin Kleon', color: '#343b39', ink: '#ead5ac', ornament: '↗', group: 'Making & work' },
];
