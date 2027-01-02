// How Jest compiles the code, shared by the unit (package.json) and integration
// (jest.int.config.js) tests.

// The HTML parser behind react-email's plain text ships only as ES modules. Node loads them with
// `require`, Jest does not, so these packages are compiled to CommonJS for the tests.
const esmPackages = [
  "htmlparser2",
  "domutils",
  "domhandler",
  "dom-serializer",
  "domelementtype",
  "entities",
].join("|")

/** @type {import('jest').Config} */
module.exports = {
  transform: {
    "/node_modules/.+\\.js$": [
      "ts-jest",
      {
        diagnostics: false,
        isolatedModules: true,
        tsconfig: { allowJs: true, module: "commonjs", target: "es2022" },
      },
    ],
    "^.+\\.(t|j)sx?$": "ts-jest",
  },
  transformIgnorePatterns: [
    `/node_modules/(?!\\.pnpm/|(${esmPackages})[@/])`,
    `/\\.pnpm/(?!(${esmPackages})@)`,
  ],
}
