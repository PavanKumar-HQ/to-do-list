# Contributing to Cadence Life OS

Thank you for your interest in contributing to **Cadence Life OS**!

## Development Setup

### Prerequisites
- Node.js >= 18.x
- npm >= 9.x

### Local Workflow
1. Fork and clone the repository:
   ```bash
   git clone https://github.com/PavanKumar-HQ/to-do-list.git
   cd to-do-list
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Run the automated test suite, linter, and production build before opening a pull request:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Android Builds (Optional)
Release APKs are signed using local credentials that are **never** committed to the repository.
To build a signed release APK locally, either:
- Create `android/keystore.properties` (gitignored):
  ```properties
  storeFile=/path/to/your-release.keystore
  storePassword=your-store-password
  keyAlias=your-key-alias
  keyPassword=your-key-password
  ```
- Or set `CADENCE_KEYSTORE_PATH`, `CADENCE_KEYSTORE_PASSWORD`, `CADENCE_KEY_ALIAS`, and `CADENCE_KEY_PASSWORD` in your environment.

If no signing configuration is provided, Gradle falls back to an unsigned release build.

## Pull Request Guidelines
- Keep changes focused and well-scoped.
- Ensure `npm test` and `npm run build` pass with zero errors.
- Do not commit generated artifacts (`.vite/`, `dist/`, `*.apk`) or credentials (`*.keystore`, `*.jks`, `.env*`, `keystore.properties`).
- By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
