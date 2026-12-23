export type KeyCommand =
  | "graph" | "table" | "stat" | "matrix" | "distribution"
  | "window" | "fit" | "trace" | "keyPoints" | "functions"
  | "angle" | "clear" | "delete" | "enter" | "up" | "down" | "left" | "right"
  | "second" | "alpha" | "close";

/** No action means the key is shown for its place on the keypad, but is off. */
export type KeyAction = { insert: string } | { command: KeyCommand };

export type KeyTone =
  | "fn"      // top row mode keys (y=, window, zoom, trace, graph)
  | "body"    // standard function keys
  | "num"     // number pad keys
  | "second"  // 2nd modifier key (amber)
  | "alpha"   // alpha modifier key (sky)
  | "enter";  // enter key accent (emerald)

export interface KeyDef {
  id: string;
  label: string;
  secondLabel?: string;
  alphaLabel?: string;
  action?: KeyAction;
  secondAction?: KeyAction;
  alphaAction?: KeyAction;
  color: KeyTone;
}

export const ROW_1: KeyDef[] = [
  {
    id: "y-equals",
    label: "y=",
    secondLabel: "stat plot",
    action: { command: "graph" },
    secondAction: { command: "stat" },
    color: "fn",
  },
  {
    id: "window",
    label: "window",
    secondLabel: "tblset",
    action: { command: "window" },
    secondAction: { command: "table" },
    color: "fn",
  },
  {
    id: "zoom",
    label: "zoom",
    secondLabel: "format",
    action: { command: "fit" },
    color: "fn",
  },
  {
    id: "trace",
    label: "trace",
    secondLabel: "calc",
    action: { command: "trace" },
    secondAction: { command: "keyPoints" },
    color: "fn",
  },
  {
    id: "graph",
    label: "graph",
    secondLabel: "table",
    action: { command: "graph" },
    secondAction: { command: "table" },
    color: "fn",
  },
];

export const ROW_2: (KeyDef | null)[] = [
  {
    id: "2nd",
    label: "2nd",
    action: { command: "second" },
    color: "second",
  },
  {
    id: "mode",
    label: "mode",
    secondLabel: "quit",
    action: { command: "angle" },
    secondAction: { command: "graph" },
    color: "body",
  },
  {
    id: "del",
    label: "del",
    secondLabel: "ins",
    action: { command: "delete" },
    color: "body",
  },
  null, // gap
  {
    id: "clear",
    label: "clear",
    action: { command: "clear" },
    color: "body",
  },
];

export const ROW_3: KeyDef[] = [
  {
    id: "alpha",
    label: "alpha",
    secondLabel: "A-lock",
    action: { command: "alpha" },
    secondAction: { command: "alpha" },
    color: "alpha",
  },
  {
    id: "vars-x",
    label: "X,T,\u03B8,n",
    secondLabel: "link",
    action: { insert: "x" },
    color: "body",
  },
  {
    id: "stat",
    label: "stat",
    secondLabel: "list",
    action: { command: "stat" },
    color: "body",
  },
];

export const ROW_4: KeyDef[] = [
  {
    id: "math",
    label: "math",
    secondLabel: "test",
    alphaLabel: "A",
    action: { command: "functions" },
    alphaAction: { insert: "a" },
    color: "body",
  },
  {
    id: "apps",
    label: "apps",
    secondLabel: "angle",
    alphaLabel: "B",
    alphaAction: { insert: "b" },
    color: "body",
  },
  {
    id: "prgm",
    label: "prgm",
    secondLabel: "draw",
    alphaLabel: "C",
    alphaAction: { insert: "c" },
    color: "body",
  },
  {
    id: "vars",
    label: "vars",
    secondLabel: "distr",
    secondAction: { command: "distribution" },
    color: "body",
  },
];

export const DPAD_UP: KeyDef = {
  id: "dpad-up",
  label: "\u25B2",
  action: { command: "up" },
  color: "body",
};

export const DPAD_DOWN: KeyDef = {
  id: "dpad-down",
  label: "\u25BC",
  action: { command: "down" },
  color: "body",
};

export const DPAD_LEFT: KeyDef = {
  id: "dpad-left",
  label: "\u25C4",
  action: { command: "left" },
  color: "body",
};

export const DPAD_RIGHT: KeyDef = {
  id: "dpad-right",
  label: "\u25BA",
  action: { command: "right" },
  color: "body",
};


export const ROW_5: KeyDef[] = [
  {
    id: "x-inverse",
    label: "x\u207B\u00B9",
    secondLabel: "matrix",
    alphaLabel: "D",
    action: { insert: "^(-1)" },
    secondAction: { command: "matrix" },
    alphaAction: { insert: "d" },
    color: "body",
  },
  {
    id: "sin",
    label: "sin",
    secondLabel: "sin\u207B\u00B9",
    alphaLabel: "E",
    action: { insert: "sin(" },
    secondAction: { insert: "asin(" },
    alphaAction: { insert: "E" },
    color: "body",
  },
  {
    id: "cos",
    label: "cos",
    secondLabel: "cos\u207B\u00B9",
    alphaLabel: "F",
    action: { insert: "cos(" },
    secondAction: { insert: "acos(" },
    alphaAction: { insert: "f" },
    color: "body",
  },
  {
    id: "tan",
    label: "tan",
    secondLabel: "tan\u207B\u00B9",
    alphaLabel: "G",
    action: { insert: "tan(" },
    secondAction: { insert: "atan(" },
    alphaAction: { insert: "g" },
    color: "body",
  },
  {
    id: "power",
    label: "^",
    secondLabel: "\u03C0",
    alphaLabel: "H",
    action: { insert: "^" },
    secondAction: { insert: "pi" },
    alphaAction: { insert: "h" },
    color: "body",
  },
];

export const ROW_6: KeyDef[] = [
  {
    id: "x-squared",
    label: "x\u00B2",
    secondLabel: "\u221A",
    alphaLabel: "I",
    action: { insert: "^2" },
    secondAction: { insert: "sqrt(" },
    alphaAction: { insert: "i" },
    color: "body",
  },
  {
    id: "comma",
    label: ",",
    secondLabel: "EE",
    alphaLabel: "J",
    action: { insert: "," },
    secondAction: { insert: "E" },
    alphaAction: { insert: "j" },
    color: "body",
  },
  {
    id: "lparen",
    label: "(",
    secondLabel: "{",
    alphaLabel: "K",
    action: { insert: "(" },
    alphaAction: { insert: "k" },
    color: "body",
  },
  {
    id: "rparen",
    label: ")",
    secondLabel: "}",
    alphaLabel: "L",
    action: { insert: ")" },
    alphaAction: { insert: "l" },
    color: "body",
  },
  {
    id: "divide",
    label: "\u00F7",
    secondLabel: "e",
    alphaLabel: "M",
    action: { insert: "/" },
    secondAction: { insert: "e" },
    alphaAction: { insert: "m" },
    color: "body",
  },
];

export const ROW_7: KeyDef[] = [
  {
    id: "log",
    label: "log",
    secondLabel: "10\u02E3",
    alphaLabel: "N",
    action: { insert: "log(" },
    secondAction: { insert: "10^(" },
    alphaAction: { insert: "n" },
    color: "body",
  },
  {
    id: "7",
    label: "7",
    alphaLabel: "O",
    action: { insert: "7" },
    alphaAction: { insert: "o" },
    color: "num",
  },
  {
    id: "8",
    label: "8",
    alphaLabel: "P",
    action: { insert: "8" },
    alphaAction: { insert: "p" },
    color: "num",
  },
  {
    id: "9",
    label: "9",
    alphaLabel: "Q",
    action: { insert: "9" },
    alphaAction: { insert: "q" },
    color: "num",
  },
  {
    id: "multiply",
    label: "\u00D7",
    alphaLabel: "R",
    action: { insert: "*" },
    alphaAction: { insert: "r" },
    color: "body",
  },
];

export const ROW_8: KeyDef[] = [
  {
    id: "ln",
    label: "ln",
    secondLabel: "e\u02E3",
    alphaLabel: "S",
    action: { insert: "ln(" },
    secondAction: { insert: "exp(" },
    alphaAction: { insert: "s" },
    color: "body",
  },
  {
    id: "4",
    label: "4",
    alphaLabel: "T",
    action: { insert: "4" },
    alphaAction: { insert: "t" },
    color: "num",
  },
  {
    id: "5",
    label: "5",
    alphaLabel: "U",
    action: { insert: "5" },
    alphaAction: { insert: "u" },
    color: "num",
  },
  {
    id: "6",
    label: "6",
    alphaLabel: "V",
    action: { insert: "6" },
    alphaAction: { insert: "v" },
    color: "num",
  },
  {
    id: "subtract",
    label: "\u2212",
    alphaLabel: "W",
    action: { insert: "-" },
    alphaAction: { insert: "w" },
    color: "body",
  },
];

export const ROW_9: KeyDef[] = [
  {
    id: "sto",
    label: "sto\u2192",
    secondLabel: "rcl",
    alphaLabel: "X",
    alphaAction: { insert: "x" },
    color: "body",
  },
  {
    id: "1",
    label: "1",
    alphaLabel: "Y",
    action: { insert: "1" },
    alphaAction: { insert: "y" },
    color: "num",
  },
  {
    id: "2",
    label: "2",
    alphaLabel: "Z",
    action: { insert: "2" },
    alphaAction: { insert: "z" },
    color: "num",
  },
  {
    id: "3",
    label: "3",
    alphaLabel: "\u03B8",
    action: { insert: "3" },
    alphaAction: { insert: "theta" },
    color: "num",
  },
  {
    id: "add",
    label: "+",
    secondLabel: "mem",
    alphaLabel: "\"",
    action: { insert: "+" },
    color: "body",
  },
];

export const ROW_10: KeyDef[] = [
  {
    id: "on",
    label: "on",
    secondLabel: "off",
    secondAction: { command: "close" },
    color: "body",
  },
  {
    id: "0",
    label: "0",
    secondLabel: "catalog",
    action: { insert: "0" },
    secondAction: { command: "functions" },
    color: "num",
  },
  {
    id: "decimal",
    label: ".",
    secondLabel: ":",
    action: { insert: "." },
    secondAction: { insert: ":" },
    color: "num",
  },
  {
    id: "negate",
    label: "(\u2212)",
    secondLabel: "ans",
    alphaLabel: "?",
    action: { insert: "-" },
    alphaAction: { insert: "?" },
    color: "body",
  },
  {
    id: "enter",
    label: "enter",
    secondLabel: "solve",
    action: { command: "enter" },
    color: "enter",
  },
];

/** Rows five to ten, five keys each. */
export const BODY_ROWS: KeyDef[][] = [
  ROW_5,
  ROW_6,
  ROW_7,
  ROW_8,
  ROW_9,
  ROW_10,
];
