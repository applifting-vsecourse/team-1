import fs from "node:fs"
import path from "node:path"
import { fixupConfigRules } from "@eslint/compat"
import js from "@eslint/js"
import pluginQuery from "@tanstack/eslint-plugin-query"
import pluginRouter from "@tanstack/eslint-plugin-router"
import importPlugin from "eslint-plugin-import"
import jsxA11y from "eslint-plugin-jsx-a11y"
import pluginReact from "eslint-plugin-react"
import pluginReactHooks from "eslint-plugin-react-hooks"
import globals from "globals"
import tseslint from "typescript-eslint"

const FEATURES_DIR = "./src/features"

// Bulletproof React: each feature can only import from itself.
const featureZones = (() => {
  if (!fs.existsSync(FEATURES_DIR)) return []
  return fs
    .readdirSync(FEATURES_DIR)
    .filter((entry) => fs.statSync(path.join(FEATURES_DIR, entry)).isDirectory())
    .map((feature) => ({
      target: `${FEATURES_DIR}/${feature}`,
      from: FEATURES_DIR,
      except: [`./${feature}`],
    }))
})()

const typescriptRules = {
  "@typescript-eslint/consistent-type-definitions": ["error", "type"],
  "@typescript-eslint/no-misused-promises": [2, { checksVoidReturn: { attributes: false } }],
  "@typescript-eslint/consistent-type-imports": ["warn", { fixStyle: "inline-type-imports" }],
  "@typescript-eslint/no-unused-vars": [
    "error",
    {
      argsIgnorePattern: "^_",
      varsIgnorePattern: "^_",
      caughtErrorsIgnorePattern: "^_",
    },
  ],
  "@typescript-eslint/naming-convention": [
    "error",
    {
      selector: "variable",
      types: ["boolean"],
      format: ["PascalCase"],
      prefix: ["is", "should", "has", "can", "did", "will", "does"],
    },
    {
      selector: "parameter",
      types: ["boolean"],
      format: ["PascalCase"],
      prefix: ["is", "should", "has", "can", "did", "will", "does"],
      filter: { regex: "^(asChild|prev|required|rememberMe)$", match: false },
    },
  ],
  "@typescript-eslint/only-throw-error": "off",
}

// Toasts go through `notify` (src/lib/notify.ts); only that helper and the vendored
// Toaster (src/components/ui, not linted) import `sonner`.
function restrictedImports({ allowSonner }) {
  return [
    "error",
    {
      paths: [
        {
          name: "react",
          importNames: ["default"],
          message:
            "Default React import is not necessary for JSX to work. Use named imports (e.g. `import { useEffect } from 'react'`).",
        },
        ...(allowSonner
          ? []
          : [
              {
                name: "sonner",
                message:
                  "Use notify from @/lib/notify instead of sonner (DESIGN.md: Toasts and alerts).",
              },
            ]),
      ],
      patterns: [
        {
          group: ["..*"],
          message:
            "Avoid using relative imports except sibling files. Use absolute imports instead.",
        },
      ],
    },
  ]
}

// Sizes and spacing DESIGN.md keeps on the scale or in tokens. A class counts only at the start or
// after a variant (`md:`, `!`): scroll-mt-24 is a scroll offset, not spacing.
const classNameRules = [
  {
    pattern: "-\\[\\d+(px|rem)\\]",
    message: "Arbitrary size — use a token from global.css (DESIGN.md).",
  },
  {
    pattern: "(?<=^|[\\s:])!?-?((p|m)[xytblrse]?|gap(-[xy])?|space-[xy])-(7|9|11|14|20|24)\\b",
    message: "Off-scale spacing (DESIGN.md).",
  },
  {
    pattern: "(?<=^|[\\s:])!?(min-h|h|size)-11\\b",
    message: "44 px is the control token: h-control, min-h-control, size-control (DESIGN.md).",
  },
]

const commonRules = {
  "no-console": ["warn", { allow: ["warn", "error"] }],
  "no-restricted-syntax": [
    "error",
    {
      selector:
        "UnaryExpression[operator='!'][argument.type='UnaryExpression'][argument.operator='!']",
      message: "Don't use double negation (!!). Use Boolean() instead.",
    },
    // Class names sit in plain strings and in template literals (`cn` with `${…}`).
    ...classNameRules.flatMap(({ pattern, message }) => [
      { selector: `Literal[value=/${pattern}/]`, message },
      { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
    ]),
  ],
  curly: ["error", "multi-line"],
  "no-restricted-imports": restrictedImports({ allowSonner: false }),
}

// Atomic design: a layer may import only from layers below it
// (ui < atoms < molecules < organisms < templates < pages).
const ATOMIC_LAYERS = ["atoms", "molecules", "organisms", "templates", "pages"]
const atomicZones = ATOMIC_LAYERS.slice(0, -1).map((layer, index) => ({
  target: `./src/components/${layer}`,
  from: ATOMIC_LAYERS.slice(index + 1).map((higher) => `./src/components/${higher}`),
  message: `components/${layer} may only import from lower layers (${["ui", ...ATOMIC_LAYERS.slice(0, index)].join(", ")}).`,
}))

const importRules = {
  "import/no-unresolved": "error",
  "import/no-cycle": "error",
  "import/no-restricted-paths": [
    "error",
    {
      zones: [
        ...featureZones,
        ...atomicZones,
        {
          target: FEATURES_DIR,
          from: ["./src/app", "./src/routes"],
          except: ["./routes.ts"],
        },
        {
          target: ["./src/components", "./src/config", "./src/hooks", "./src/lib"],
          from: ["./src/features", "./src/app"],
          except: ["./routes.ts"],
        },
      ],
    },
  ],
}

export default [
  {
    ignores: [
      "build/**",
      "dist/**",
      "src/routeTree.gen.ts",
      // Vendored shadcn/ui primitives follow upstream conventions
      // (default React import, interface for props) that diverge from
      // the project's lint rules.
      "src/components/ui/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  ...fixupConfigRules(pluginReact.configs.flat.recommended),
  ...fixupConfigRules(jsxA11y.flatConfigs.recommended),
  ...pluginQuery.configs["flat/recommended"],
  ...pluginRouter.configs["flat/recommended"],
  ...fixupConfigRules(importPlugin.flatConfigs.recommended),
  {
    languageOptions: {
      ...pluginReact.configs.flat.recommended.languageOptions,
      ...jsxA11y.flatConfigs.recommended.languageOptions,
      globals: {
        ...globals.serviceworker,
        ...globals.browser,
      },
      parserOptions: {
        project: ["./tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    plugins: { "react-hooks": pluginReactHooks },
    settings: {
      react: { version: "detect" },
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: ["./tsconfig.json"],
        },
      },
    },
    rules: {
      ...pluginReactHooks.configs.recommended.rules,
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      // Signs, not gates (.claude/rules/frontend.md, "Component size and structure"): warnings
      // show in the editor and in `lint:check` without failing CI, until the big files are split.
      "max-lines-per-function": ["warn", { max: 150, skipBlankLines: true, skipComments: true }],
      "react/no-multi-comp": "warn",
      ...typescriptRules,
      ...commonRules,
      ...importRules,
    },
  },
  {
    // A test's describe block and its small render helpers are not components to split.
    files: ["**/*.test.{ts,tsx}", "src/test/**"],
    rules: { "max-lines-per-function": "off", "react/no-multi-comp": "off" },
  },
  {
    files: ["src/lib/notify.ts", "src/lib/notify.test.ts"],
    rules: { "no-restricted-imports": restrictedImports({ allowSonner: true }) },
  },
]
