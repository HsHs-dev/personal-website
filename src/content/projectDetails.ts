interface Detail {
  heading: string;
  explanation: string;
  screenshot?: string;
}

export const details: Record<string, Detail> = {
  'memory-sequence': {
    heading: 'Whose turn is it?',
    explanation: 'The game hook tracks four phases. After a round starts, the board shows the pattern and then accepts guesses. Repeating the sequence hands the turn back to playback. A mistake opens the scorecard.',
    screenshot: 'Memory Sequence during a game, from its project repository.',
  },
  gitlet: {
    heading: 'From a staged file to a branch',
    explanation: 'Add captures a file for the next commit. Commit saves a snapshot, and checkout can restore a file from an earlier one. Branch and merge exercise the same history from two lines of development. The repository includes a command reference for trying each step.',
  },
  'assembly-server': {
    heading: 'Follow one connection',
    explanation: 'Networking, request handling, and file operations live in separate assembly files. The accept loop passes a connection to a child process. From there, a reader can follow a GET from the request handler to the file read and back to the response.',
    screenshot: 'The welcome page served by the assembly HTTP server, from its repository.',
  },
  'typescript-applications': {
    heading: 'Applications beside their tests',
    explanation: 'The coursework repository contains Flight Diaries, Health App, and Patientor. Separate directories hold tests for the health application, Patientor, and its API.',
  },
  'brutal-tomato': {
    heading: 'One timer, three sessions',
    explanation: 'Choose a focus session, a short break, or a long break and press Start. Settings lets you adjust the durations. The large countdown keeps the remaining time visible at a glance.',
    screenshot: 'Brutal Tomato with its session controls and focus timer.',
  },
  'frontend-mentor-gallery': {
    heading: 'From components to layouts',
    explanation: 'The gallery collects responsive exercises in one place. A QR card and a product card focus on single components. The testimonials grid and landing pages explore how several components fit together as the viewport changes.',
    screenshot: 'The gallery showing previews of the responsive exercises.',
  },
};
