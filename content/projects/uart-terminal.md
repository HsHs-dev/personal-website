Two wires, and an agreement about time. This C program sets up a serial port on Linux, sends a message and waits for the answer. I wrote it as a coding challenge for a RISC-V mentorship.

## A letter on the wire

The line rests high. It drops for one bit to say a letter is coming, sends eight bits, then rises to say it is done.

![Type any letter.](figure:serial)

## Tested without the hardware

A script joins two virtual terminals together, sends a message in at one end, and checks that it comes out of the other.
