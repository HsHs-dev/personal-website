-- Garden, at night: a colour scheme for Neovim, in the paint of Hassan's Digital Space.
-- https://hshsdev.pages.dev/colophon
--
-- 1. Put this file in ~/.config/nvim/colors/ (on Windows: ~/AppData/Local/nvim/colors/)
-- 2. In Neovim:  :colorscheme garden-night
-- 3. To keep it, add to init.lua:  vim.cmd.colorscheme("garden-night")

vim.cmd.highlight("clear")
vim.o.termguicolors = true
vim.o.background = "dark"
vim.g.colors_name = "garden-night"

local c = {
  ground = "#0c1a1a",
  raised = "#12241f",
  marked = "#1d3f35",
  ink = "#def0e3",
  comment = "#7fa08c",
  keyword = "#8fd19e",
  string = "#e7c06a",
  func = "#a9dbe2",
  number = "#f0a27a",
  type = "#f7c6d4",
  error = "#ff9b86",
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
  "#24443a", "#f08a72", "#8fd19e", "#e7c06a", "#8fc0d8", "#eaa9bf", "#9fdcc9", "#cfe0d3",
  "#7fa08c", "#ffab94", "#a5e6b6", "#f5d58c", "#a9dbe2", "#f7c6d4", "#c2efe4", "#f4fbf2",
}) do
  vim.g["terminal_color_" .. (i - 1)] = colour
end
