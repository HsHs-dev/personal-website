482 lines of assembly between a browser and the Linux kernel. There is no C library and no framework. The program asks the kernel directly for everything it needs.

## Follow one request

Ten steps, from an empty socket to an answer. This is the code that runs.

![](figure:request)

## Four files

![](figure:files)

## What it is for

Learning. Every visitor gets a process of their own, it can read files with GET and write them with POST, and it is not hardened for the open internet.
