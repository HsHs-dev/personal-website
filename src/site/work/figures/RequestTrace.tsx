import { useEffect, useRef, useState } from 'react';

/** One request through the assembly server, in the order it happens. The code is the repository's own. */
const steps: { name: string; file: string; says: string; code: string }[] = [
  { name: 'socket', file: 'network.s', says: 'Ask Linux for a socket. Its number comes back in rax, like every answer from the kernel.',
    code: 'socket:\n  mov rdi, AF_INET\n  mov rsi, SOCK_STREAM\n  mov rdx, ANY\n  mov rax, SYS_SOCKET\n  syscall\n  ret' },
  { name: 'bind', file: 'network.s', says: 'Give it an address. The 16 bytes that describe one are laid out by hand on the stack.',
    code: '  # uint16_t sin_family\n  mov word ptr [rsp], AF_INET\n  # uint16_t sin_port big endian\n  mov word ptr [rsp + 2], PORT_8080\n  # uint32_t sin_addr\n  mov dword ptr [rsp + 4], ANY' },
  { name: 'listen', file: 'network.s', says: 'Open for visitors.',
    code: 'listen:\n  # rdi contains the socketfd from the caller\n  mov rsi, ANY\n  mov rax, SYS_LISTEN\n  syscall\n  ret' },
  { name: 'accept', file: 'main.s', says: 'Wait here. When somebody arrives, they get a number of their own.',
    code: 'accept_loop:\n\n  mov rdi, rbx\n  call accept\n\n  # save the acceptfd\n  mov r12, rax' },
  { name: 'fork', file: 'main.s', says: 'Split in two. The copy looks after this visitor, and the original goes back to wait for the next.',
    code: '  # fork to serve requests concurrently\n  mov rax, SYS_FORK\n  syscall\n\n  # save the process id\n  mov r13, rax\n\n  # childID = 0, pid != 0\n  cmp rax, 0x0\n  jnz parent' },
  { name: 'read', file: 'main.s', says: 'Make room on the stack and read what they asked for.',
    code: '  # allocate a buffer to read the request into\n  sub rsp, BUF_SIZE\n  mov rdi, r12\n  mov rsi, rsp\n  mov rdx, BUF_SIZE\n  call read' },
  { name: 'parse', file: 'req_handler.s', says: 'GET or POST? Four letters fit in one register, so the whole word is compared as a single number.',
    code: '  # load the first 4 bytes (either "GET " or "POST")\n  mov eax, [rdi]\n\n  cmp eax, GET_VAL\n  je get\n  cmp eax, POST_VAL\n  je post' },
  { name: 'open', file: 'req_handler.s', says: 'Find the end of the file’s name, put a zero there, and open it.',
    code: '    get_done:\n    mov byte ptr [rsi], 0x0\n\n    mov rsi, O_RDONLY\n    call open\n\n    # save the opened fd\n    mov r14, rax' },
  { name: 'write', file: 'req_handler.s', says: 'Send “200 OK”, then the file.',
    code: '    call write_res_msg\n\n    # write the contents\n    mov rdi, r12\n    mov rsi, rsp\n    mov rdx, r15 # number of read bytes\n    call write' },
  { name: 'exit', file: 'main.s', says: 'Hang up. The copy has done its job, so it ends.',
    code: '    # close acceptfd\n    mov rdi, r12\n    call close\n\n    # if parent, accept a new request\n    # if child terminate the program\n    mov rax, r13\n    cmp rax, 0x0\n    jnz accept_loop' },
];
const once = 3;

export function RequestTrace() {
  const [at, setAt] = useState(0);
  const [running, setRunning] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const step = steps[at];

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (at === steps.length - 1) setRunning(false);
      else setAt(at + 1);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [running, at]);

  // On a phone the steps are a strip: the one being read stays in sight.
  useEffect(() => {
    const strip = list.current, current = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && current && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: current.offsetLeft - strip.clientWidth / 2 + current.offsetWidth / 2, behavior: 'smooth' });
  }, [at]);

  const choose = (i: number) => { setRunning(false); setAt(i); };
  const button = (i: number) => <li key={i}><button type="button" aria-current={at === i ? 'step' : undefined} onClick={() => choose(i)}>{steps[i].name}</button></li>;
  return (
    <div className="trace">
      <div className="trace-steps" ref={list}>
        <p>Once, when it starts</p>
        <ol>{steps.slice(0, once).map((_, i) => button(i))}</ol>
        <p>For every visitor</p>
        <ol start={once + 1}>{steps.slice(once).map((_, i) => button(i + once))}</ol>
      </div>
      <div className="trace-now">
        <p className="trace-says" aria-live={running ? 'off' : 'polite'}>{step.says}</p>
        <figure>
          <pre tabIndex={0} aria-label={`From ${step.file}`}><code>{step.code.split('\n').map((line, i) => <span key={i} className={/^\s*#/.test(line) ? 'is-note' : line.trim() === 'syscall' ? 'is-call' : undefined}>{line + '\n'}</span>)}</code></pre>
          <figcaption>{step.file}</figcaption>
        </figure>
        <button type="button" className="pill" data-press="hi75-soft" onClick={() => { if (running) setRunning(false); else { setAt(at === steps.length - 1 ? 0 : at); setRunning(true); } }}>{running ? 'Pause' : at === steps.length - 1 ? 'Send another' : 'Send a request'}</button>
      </div>
    </div>
  );
}
