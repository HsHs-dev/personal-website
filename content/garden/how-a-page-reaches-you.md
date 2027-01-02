---
title: How a page reaches you
kind: trail
stage: seedling
planted: 2027-01-02
summary: Four stops on the way from "I typed an address" to "I could build that".
sure: Not very. I laid this out before walking it, so the order may still change.
icon: map
---

> [!An example]
> This one is here to show what a trail looks like: one subject, a few stops, and a line at each on what to look for. What it can be besides that is in [[About this garden]].

You type an address and a page is there. This trail goes behind that, from the whole map down to the wires you pull yourself. Every stop is free to read.

## 1. The map :map:

[CS 168: Introduction to the Internet](https://textbook.cs168.io/), the textbook of Berkeley's course.

**Look for:** why it's cut into layers, and what each one is allowed not to know. Read *Introduction*, then *Routing* and *Transport*, and leave the rest for the way back.

## 2. Why it isn't instant :hourglass:

[High Performance Browser Networking](https://hpbn.co/), by Ilya Grigorik. The first two chapters are enough here.

**Look for:** the difference between *latency* and *bandwidth*.[*]{How long the first drop takes to arrive, and how wide the pipe is.} After that, "my internet is slow" is two different questions.

![Ask for the page of words, then try a wider pipe. Then move the server closer.](demo:latency)

## 3. Turning a name into an address :letter:

[Implement DNS in a Weekend](https://implement-dns.wizardzines.com), by Julia Evans.

**Look for:** how small the question is. You put it together byte by byte in Python, send it off, and a real server answers.

## 4. Your own two ends :paper-plane:

[Beej's Guide to Network Programming](https://beej.us/guide/bgnet/), in C.

**Look for:** the moment a connection turns out to be a number you can read from and write to. That's the end of the trail: from here you could write the thing that sends the page.

---

==If you only have one weekend, go straight to the third stop.== It's the shortest way from reading about it to having done it.
