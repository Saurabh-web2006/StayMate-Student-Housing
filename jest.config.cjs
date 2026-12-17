module.exports = {
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/tests/**/*.jest.test.jsx"],
  setupFilesAfterEnv: ["<rootDir>/tests/jest.setup.js"],
  moduleNameMapper: {
    "\\.css$": "<rootDir>/tests/styleMock.cjs",
    "\\.(png|jpe?g|gif|svg)$": "<rootDir>/tests/fileMock.cjs",
  },
};
