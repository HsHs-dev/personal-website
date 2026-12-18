<?xml version="1.0" encoding="utf-8"?>
<!-- The Garden's feed, opened in a browser: a page that says what it is and how to follow it, in the
     Garden's colours. Feed readers ignore this and read the feed itself. -->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:atom="http://www.w3.org/2005/Atom">
  <xsl:output method="html" encoding="utf-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <meta name="robots" content="noindex"/>
        <title>Follow <xsl:value-of select="atom:feed/atom:title"/></title>
        <style>
          :root { color-scheme: light dark; --page: #eef0e2; --card: #f7f8ee; --ink: #173a33; --muted: #4f6a5e; --line: #c9d2bd; --terra: #a85a32; --leaf: #3f7a4a; }
          @media (prefers-color-scheme: dark) { :root { --page: #0c1a1a; --card: #12241f; --ink: #def0e3; --muted: #a8c6b2; --line: #1f3a33; --terra: #f0a27a; --leaf: #8fd19e; } }
          body { margin: 0; background: var(--page); color: var(--ink); font: 16px/1.6 system-ui, 'Segoe UI', sans-serif; }
          main { max-width: 760px; margin: 0 auto; padding: 64px 24px 96px; }
          .eyebrow { margin: 0 0 12px; font-size: .75rem; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--muted); }
          h1 { margin: 0; font: 600 clamp(2.4rem, 7vw, 3.6rem)/1 Georgia, serif; letter-spacing: -.02em; }
          .lead { margin: 16px 0 0; font: 1.15rem/1.5 Georgia, serif; }
          .how { margin: 28px 0 0; padding: 20px 22px; border-radius: 6px; background: var(--card); box-shadow: 0 1px 0 var(--line); }
          .how p { margin: 0; }
          .how code { display: block; margin-top: 10px; padding: 10px 12px; border-radius: 6px; background: var(--page); font: .95rem/1.4 ui-monospace, Menlo, Consolas, monospace; overflow-wrap: anywhere; user-select: all; }
          h2 { margin: 48px 0 8px; font: 600 1.6rem/1.2 Georgia, serif; }
          ol { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
          li { padding: 16px 0; border-bottom: 1px solid var(--line); }
          li a { font: 600 1.25rem/1.3 Georgia, serif; color: var(--ink); text-decoration: none; }
          li a:hover { text-decoration: underline; text-decoration-color: var(--terra); }
          .meta { display: block; margin-top: 2px; font-size: .85rem; color: var(--muted); }
          .back { display: inline-block; margin-top: 32px; color: var(--ink); }
          a { color: var(--ink); text-decoration-color: var(--terra); text-underline-offset: 3px; }
        </style>
      </head>
      <body>
        <main>
          <p class="eyebrow">A feed</p>
          <h1><xsl:value-of select="atom:feed/atom:title"/></h1>
          <p class="lead">This is the Garden's feed: every note, in full, as it grows. Follow it in a feed reader (like <a href="https://netnewswire.com/">NetNewsWire</a>, <a href="https://feedly.com/">Feedly</a> or <a href="https://www.inoreader.com/">Inoreader</a>) and new and tended notes come to you.</p>
          <div class="how">
            <p>Paste this address into your reader:</p>
            <code><xsl:value-of select="atom:feed/atom:link[@rel='self']/@href"/></code>
          </div>
          <h2>In the feed</h2>
          <ol>
            <xsl:for-each select="atom:feed/atom:entry">
              <li>
                <a href="{atom:link/@href}"><xsl:value-of select="atom:title"/></a>
                <span class="meta">Tended <xsl:value-of select="substring(atom:updated, 1, 10)"/><xsl:if test="atom:summary"> · <xsl:value-of select="atom:summary"/></xsl:if></span>
              </li>
            </xsl:for-each>
          </ol>
          <a class="back" href="/garden">← Back to the Garden</a>
        </main>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
