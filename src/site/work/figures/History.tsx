import { useState } from 'react';
import { colours } from './colours';

type Commit = { lane: 0 | 1; parents: number[] };
const start: Commit[] = [{ lane: 0, parents: [] }, { lane: 0, parents: [0] }, { lane: 1, parents: [1] }, { lane: 0, parents: [1] }];
const most = 11;

/** A small Gitlet: a dot is a commit, and it remembers only what it came from. */
export function History() {
  const [commits, setCommits] = useState(start);
  const [lane, setLane] = useState<0 | 1>(1);
  const tip = (l: 0 | 1) => commits.findLastIndex((c) => c.lane === l);
  const main = tip(0), branch = tip(1);
  // The branch is open until a merge has taken its last commit in.
  const open = branch >= 0 && !commits.some((c) => c.lane === 0 && c.parents.includes(branch));
  const full = commits.length >= most;
  const x = (i: number) => 30 + i * 60, y = (l: number) => (l ? 44 : 116);
  const path = (from: number, to: number) => {
    const [a, b] = [commits[from], commits[to]];
    if (a.lane === b.lane) return `M${x(from)} ${y(a.lane)}H${x(to)}`;
    // Off one line and onto the other, over the width of one commit.
    const bend = b.lane ? [x(from), x(from) + 60, x(to)] : [x(to) - 60, x(to), x(to)];
    return `M${x(from)} ${y(a.lane)}H${bend[0]}C${bend[0] + 34} ${y(a.lane)} ${bend[1] - 34} ${y(b.lane)} ${bend[1]} ${y(b.lane)}H${bend[2]}`;
  };
  const head = lane && open ? 1 : 0;
  return (
    <div className="figure-box history">
      <svg viewBox={`0 0 ${Math.max(360, commits.length * 60 + 10)} 160`} preserveAspectRatio="xMinYMid meet" role="img" aria-label={`${commits.length} commits. ${open ? 'Two branches; you are on ' + (head ? 'feature' : 'main') : 'One branch, main'}.`}>
        {commits.flatMap((c, i) => c.parents.map((p) => <path key={p + '-' + i} d={path(p, i)} stroke={c.lane || commits[p].lane ? colours[1] : colours[5]} />))}
        {commits.map((c, i) => <circle key={i} cx={x(i)} cy={y(c.lane)} r={i === (head ? branch : main) ? 15 : 11} fill={c.lane ? colours[1] : colours[5]} data-head={i === (head ? branch : main) || undefined} />)}
      </svg>
      <div className="figure-row">
        <div className="chips">
          <button type="button" data-press="hi75-soft" disabled={full} onClick={() => setCommits([...commits, { lane: head, parents: [head ? branch : main] }])}>commit</button>
          {open
            ? <button type="button" data-press="hi75-soft" onClick={() => setLane(head ? 0 : 1)}>checkout {head ? 'main' : 'feature'}</button>
            : <button type="button" data-press="hi75-soft" disabled={full} onClick={() => { setCommits([...commits, { lane: 1, parents: [main] }]); setLane(1); }}>branch feature</button>}
          <button type="button" data-press="hi75-soft" disabled={!open || full} onClick={() => { setCommits([...commits, { lane: 0, parents: [main, branch] }]); setLane(0); }}>merge feature</button>
        </div>
        {full ? <div className="chips"><button type="button" data-press="hi75-soft" onClick={() => { setCommits(start); setLane(1); }}>Start over</button></div> : <p>You are on {head ? 'feature' : 'main'}.</p>}
      </div>
    </div>
  );
}
