/**
 * The house's paint, for other people's walls. Every palette in docs/design/paints.json becomes:
 *
 *   src/site/paints.css                    its colours as variables, for the site itself
 *   public/paints/<name>.lua               a Neovim colour scheme
 *   public/paints/<name>.theme             colours for Xfce Terminal
 *   public/paints/<name>.json              colours for Windows Terminal
 *
 *   npm run paints
 *
 * Change a colour there, run this, and all four follow. A test fails if somebody forgets to run it.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const paints = JSON.parse(readFileSync('docs/design/paints.json', 'utf8'));
const from = 'https://hshsdev.pages.dev/colophon';

const css = () => `/* Made by scripts/paints.mjs from docs/design/paints.json: change the colours there, then run npm run paints. */\n`
  + Object.entries(paints).map(([id, paint]) => `.paint-${id} { ${Object.entries(paint).filter(([, value]) => /^#/.test(value)).map(([key, value]) => `--paint-${key}: ${value};`).join(' ')} }\n`).join('');

const lua = (id, p) => `-- ${p.name}: a colour scheme for Neovim, in the paint of Hassan's Digital Space.
-- ${from}
--
-- 1. Put this file in ~/.config/nvim/colors/ (on Windows: ~/AppData/Local/nvim/colors/)
-- 2. In Neovim:  :colorscheme ${id}
-- 3. To keep it, add to init.lua:  vim.cmd.colorscheme("${id}")

vim.cmd.highlight("clear")
vim.o.termguicolors = true
vim.o.background = "dark"
vim.g.colors_name = "${id}"

local c = {
${['ground', 'raised', 'marked', 'ink', 'comment', 'keyword', 'string', 'function', 'number', 'type', 'error'].map((key) => `  ${key === 'function' ? 'func' : key} = "${p[key]}",`).join('\n')}
}

local groups = {
  -- The page
  Normal = { fg = c.ink, bg = c.ground },
  NormalFloat = { fg = c.ink, bg = c.raised },
  FloatBorder = { fg = c.comment, bg = c.raised },
  FloatTitle = { fg = c.string, bg = c.raised, bold = true },
  Cursor = { fg = c.ground, bg = c.string },
  CursorLine = { bg = c.raised },
  CursorColumn = { bg = c.raised },
  ColorColumn = { bg = c.raised },
  LineNr = { fg = c.comment },
  CursorLineNr = { fg = c.string, bold = true },
  SignColumn = { fg = c.comment, bg = c.ground },
  Folded = { fg = c.comment, bg = c.raised },
  FoldColumn = { fg = c.comment, bg = c.ground },
  NonText = { fg = c.marked },
  Whitespace = { fg = c.marked },
  EndOfBuffer = { fg = c.marked },
  WinSeparator = { fg = c.marked },
  Visual = { bg = c.marked },
  Search = { fg = c.ground, bg = c.string },
  IncSearch = { fg = c.ground, bg = c.number },
  CurSearch = { fg = c.ground, bg = c.number },
  Substitute = { fg = c.ground, bg = c.number },
  MatchParen = { fg = c.string, bg = c.marked, bold = true },
  Directory = { fg = c.func },
  Title = { fg = c.keyword, bold = true },
  Conceal = { fg = c.comment },
  QuickFixLine = { bg = c.marked },

  -- Bars and menus
  StatusLine = { fg = c.ink, bg = c.marked },
  StatusLineNC = { fg = c.comment, bg = c.raised },
  WinBar = { fg = c.ink, bg = c.ground, bold = true },
  WinBarNC = { fg = c.comment, bg = c.ground },
  TabLine = { fg = c.comment, bg = c.raised },
  TabLineFill = { bg = c.raised },
  TabLineSel = { fg = c.ink, bg = c.marked, bold = true },
  Pmenu = { fg = c.ink, bg = c.raised },
  PmenuSel = { fg = c.ink, bg = c.marked, bold = true },
  PmenuSbar = { bg = c.raised },
  PmenuThumb = { bg = c.comment },
  WildMenu = { fg = c.ground, bg = c.string },

  -- Messages
  ErrorMsg = { fg = c.error, bold = true },
  WarningMsg = { fg = c.number },
  MoreMsg = { fg = c.keyword },
  Question = { fg = c.keyword },
  ModeMsg = { fg = c.ink, bold = true },

  -- Code
  Comment = { fg = c.comment, italic = true },
  Constant = { fg = c.number },
  String = { fg = c.string },
  Character = { fg = c.string },
  Number = { fg = c.number },
  Boolean = { fg = c.number },
  Identifier = { fg = c.ink },
  Function = { fg = c.func },
  Statement = { fg = c.keyword },
  Operator = { fg = c.ink },
  PreProc = { fg = c.keyword },
  Type = { fg = c.type },
  Special = { fg = c.number },
  Delimiter = { fg = c.ink },
  Underlined = { fg = c.func, underline = true },
  Error = { fg = c.error },
  Todo = { fg = c.ground, bg = c.string, bold = true },
  ["@variable"] = { fg = c.ink },
  ["@variable.builtin"] = { fg = c.number },
  ["@property"] = { fg = c.ink },
  ["@constructor"] = { fg = c.type },
  ["@tag"] = { fg = c.keyword },
  ["@tag.attribute"] = { fg = c.type },
  ["@tag.delimiter"] = { fg = c.comment },

  -- What the language server says
  DiagnosticError = { fg = c.error },
  DiagnosticWarn = { fg = c.number },
  DiagnosticInfo = { fg = c.func },
  DiagnosticHint = { fg = c.keyword },
  DiagnosticOk = { fg = c.keyword },
  DiagnosticUnderlineError = { sp = c.error, undercurl = true },
  DiagnosticUnderlineWarn = { sp = c.number, undercurl = true },
  DiagnosticUnderlineInfo = { sp = c.func, undercurl = true },
  DiagnosticUnderlineHint = { sp = c.keyword, undercurl = true },
  LspReferenceText = { bg = c.marked },
  LspReferenceRead = { bg = c.marked },
  LspReferenceWrite = { bg = c.marked },
  SpellBad = { sp = c.error, undercurl = true },
  SpellCap = { sp = c.number, undercurl = true },

  -- What changed
  Added = { fg = c.keyword },
  Changed = { fg = c.string },
  Removed = { fg = c.error },
  DiffAdd = { bg = c.marked },
  DiffChange = { bg = c.raised },
  DiffDelete = { fg = c.error, bg = c.raised },
  DiffText = { fg = c.ground, bg = c.string },
}

for name, look in pairs(groups) do
  vim.api.nvim_set_hl(0, name, look)
end

-- The sixteen colours of :terminal
for i, colour in ipairs({
${[0, 8].map((at) => '  ' + p.terminal.slice(at, at + 8).map((hex) => `"${hex}",`).join(' ')).join('\n')}
}) do
  vim.g["terminal_color_" .. (i - 1)] = colour
end
`;

const xfce = (id, p) => `# ${p.name}: colours for Xfce Terminal, in the paint of Hassan's Digital Space.
# ${from}
#
# 1. Put this file in ~/.local/share/xfce4/terminal/colorschemes/
# 2. Open the terminal again: Edit, Preferences, Colors, Load Presets, ${p.name}
[Scheme]
Name=${p.name}
ColorForeground=${p.ink}
ColorBackground=${p.ground}
ColorCursorUseDefault=FALSE
ColorCursor=${p.string}
ColorSelectionUseDefault=FALSE
ColorSelection=${p.ink}
ColorSelectionBackground=${p.marked}
TabActivityColor=${p.number}
ColorPalette=${p.terminal.join(';')}
`;

const names = ['black', 'red', 'green', 'yellow', 'blue', 'purple', 'cyan', 'white'];
const windows = (id, p) => JSON.stringify({
  name: p.name, background: p.ground, foreground: p.ink, cursorColor: p.string, selectionBackground: p.marked,
  ...Object.fromEntries(p.terminal.map((hex, i) => [i < 8 ? names[i] : 'bright' + names[i - 8][0].toUpperCase() + names[i - 8].slice(1), hex])),
}, null, 2) + '\n';

/** Every file this makes, by its path. */
export const files = () => ({
  'src/site/paints.css': css(),
  ...Object.fromEntries(Object.entries(paints).flatMap(([id, paint]) => [['lua', lua], ['theme', xfce], ['json', windows]].map(([end, make]) => [`public/paints/${id}.${end}`, make(id, paint)]))),
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync('public/paints', { recursive: true });
  for (const [path, text] of Object.entries(files())) { writeFileSync(path, text); console.log(path); }
}
