A working processor, drawn gate by gate in Logisim for Berkeley’s CS61C. It runs real RISC-V instructions.

## What is inside

- **The ALU**: twelve operations, arithmetic and logic.
- **The register file**: thirty-two registers, read two at a time.
- **The immediate generator**: finds the number hidden inside each kind of instruction.
- **The control logic**: looks at an instruction and tells the rest what to do.

## Two stages

While one instruction runs, the next is already being fetched.
