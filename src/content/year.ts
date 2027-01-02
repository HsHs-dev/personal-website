/**
 * The year's bed in the Garden (site/garden/Year.tsx): a plot for every day of the last twelve months, a column for every
 * week, and what came up there. How much was done on a day comes from GitHub (server/year.ts).
 */
export const WEEKS = 53;
export type YearOfWork = { /** What GitHub counted on each day, the oldest first. It begins on a Sunday and ends today. */ from: string; days: number[]; /** The public projects, as owner/name, */ repos?: string[]; /** and the commits on each: the day, the project, how many. */ work?: [number, number, number][] };

/** The plants in paint/year-plants.webp, from the left, by how much it takes for them. */
const PLANTS: [number, number[]][] = [[15, [8, 9, 10, 11]], [7, [4, 5, 6, 7]], [3, [2, 3]], [1, [0, 1]]];
export const LABEL = 12, FRAMES = 13;
/** What comes up on a day. Which of its size it is has no reason, but it is always the same one. */
export function plantOf(count: number, at: number): number | undefined {
  const some = PLANTS.find(([from]) => count >= from)?.[1];
  return some?.[((at * 2654435761) >>> 7) % some.length];
}
/** The day that is so many after another. */
export const dayAfter = (from: string, days: number) => new Date(Date.parse(from + 'T00:00:00Z') + days * 86_400_000).toISOString().slice(0, 10);
/** The months, each over the first week that begins in it. (One that would stand on the last one's toes is left out.) */
export function monthsOf({ from, days }: YearOfWork): { week: number; name: string }[] {
  const all: { week: number; name: string }[] = [];
  for (let week = 0, last = ''; week * 7 < days.length; week++) {
    const day = dayAfter(from, week * 7), month = day.slice(0, 7);
    if (month === last) continue;
    last = month;
    if (all.length && week - all.at(-1)!.week < 3) all.pop();
    if (week < WEEKS - 2) all.push({ week, name: new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }).slice(0, 3) });
  }
  return all;
}
/** One day, looked at closely: each public project there was work on, and its commits, in the order they came, with the time it was for me. */
export type DayOfWork = { name: string; url: string; commits: number; pushed: { at: string; words: string }[] }[];

type Answer = { data?: { user?: { contributionsCollection?: {
  contributionCalendar?: { weeks?: { contributionDays?: { date: string; contributionCount: number }[] }[] };
  commitContributionsByRepository?: { repository?: { nameWithOwner?: string; isPrivate?: boolean }; contributions?: { nodes?: { occurredAt: string; commitCount: number }[] } }[];
} } } } | null;
/** What GitHub answers, as the bed needs it; nothing, if it is anything else. Only what it says is public gets a name. */
export function readYear(answer: unknown): YearOfWork | null {
  const all = (answer as Answer)?.data?.user?.contributionsCollection, weeks = all?.contributionCalendar?.weeks;
  const days = Array.isArray(weeks) ? weeks.flatMap(({ contributionDays }) => contributionDays ?? []).slice(-WEEKS * 7) : [];
  const from = days[0]?.date;
  if (days.length < 300 || !days.every(({ date, contributionCount }, i) => date === dayAfter(from, i) && Number.isInteger(contributionCount) && contributionCount >= 0) || new Date(from + 'T00:00:00Z').getUTCDay() !== 0) return null;
  const repos: string[] = [], work: [number, number, number][] = [];
  for (const { repository, contributions } of all?.commitContributionsByRepository ?? []) {
    if (repository?.isPrivate !== false || !/^[\w.-]+\/[\w.-]+$/.test(repository.nameWithOwner ?? '')) continue;
    const repo = repos.push(repository.nameWithOwner!) - 1;
    for (const { occurredAt, commitCount } of contributions?.nodes ?? []) {
      const day = (Date.parse(occurredAt.slice(0, 10) + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86_400_000;
      if (days[day]?.contributionCount >= commitCount && commitCount > 0) work.push([day, repo, commitCount]);
    }
  }
  return { from, days: days.map(({ contributionCount }) => contributionCount), repos, work };
}
/** The public projects of a day, the busiest first. */
export const workOn = ({ repos = [], work = [] }: YearOfWork, day: number) => work.filter(([at]) => at === day).sort((a, b) => b[2] - a[2]).map(([, repo, commits]) => ({ repo: repos[repo], name: repos[repo].split('/')[1], commits }));
