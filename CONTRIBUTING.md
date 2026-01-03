# Contributing to TeslaNav Viewer

First off, thank you for considering contributing to TeslaNav Viewer! It's people like you that make this project possible.

## Code of Conduct

By participating in this project, you agree to abide by our code of conduct: be respectful, inclusive, and constructive.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues to avoid duplicates. When you create a bug report, include as many details as possible:

- **Use a clear and descriptive title**
- **Describe the exact steps to reproduce the problem**
- **Describe the behavior you observed and what you expected**
- **Include screenshots or videos if helpful**
- **Include your browser and OS version**
- **Include any error messages from the browser console**

### Suggesting Features

Feature suggestions are welcome! Please:

- **Use a clear and descriptive title**
- **Provide a detailed description of the suggested feature**
- **Explain why this feature would be useful**
- **Include mockups or examples if applicable**

### Pull Requests

1. **Fork the repository** and create your branch from `main`
2. **Install dependencies**: `npm install`
3. **Make your changes**
4. **Test your changes**: `npm run dev`
5. **Ensure the build passes**: `npm run build`
6. **Submit a pull request**

## Development Setup

### Prerequisites

- Node.js 18+
- npm (or yarn/pnpm/bun)
- Chrome or Edge (for testing video export)

### Getting Started

```bash
# Clone your fork
git clone https://github.com/YOUR_USERNAME/teslanav-viewer.git
cd teslanav-viewer

# Install dependencies
npm install

# Start development server
npm run dev
```

### Project Structure

```
src/
├── app/                    # Next.js pages and layouts
├── components/
│   ├── teslacam/          # TeslaCam-specific components
│   └── ui/                # Reusable UI components (shadcn/ui)
├── hooks/                 # React hooks
├── lib/                   # Utility functions and core logic
└── types/                 # TypeScript type definitions
```

### Key Files

- `src/lib/dashcam-mp4.ts` - Tesla MP4 parsing and SEI extraction
- `src/lib/video-exporter.ts` - WebCodecs video encoding
- `src/components/teslacam/ContentMode.tsx` - Content mode viewer
- `src/components/teslacam/VideoGrid.tsx` - 6-camera grid viewer
- `src/hooks/useTelemetry.ts` - Telemetry state management

## Style Guide

### Code Style

- Use TypeScript for all new code
- Use functional components with hooks
- Follow existing code patterns and naming conventions
- Use meaningful variable and function names

### Commit Messages

- Use the present tense ("Add feature" not "Added feature")
- Use the imperative mood ("Move cursor to..." not "Moves cursor to...")
- Keep the first line under 72 characters
- Reference issues and pull requests when relevant

Good examples:
- `Add night sight brightness slider`
- `Fix video sync issue when seeking`
- `Update map to follow vehicle position`

### Component Guidelines

- Keep components focused and single-purpose
- Extract reusable logic into hooks
- Use TypeScript interfaces for props
- Add JSDoc comments for complex functions

## Testing

Currently, we don't have automated tests. When contributing:

1. Manually test your changes in Chrome/Edge
2. Test with various TeslaCam folder structures
3. Test both Grid Mode and Content Mode
4. Test video export if your changes affect it

## Areas We'd Love Help With

- **Firefox/Safari support** - Polyfills for File System Access API
- **Audio support** - Adding audio from cabin camera to exports
- **Performance** - Improving frame capture speed for video export
- **Accessibility** - Keyboard navigation and screen reader support
- **Internationalization** - Adding support for other languages
- **Tests** - Setting up a testing framework

## Questions?

Feel free to open an issue with your question or reach out through the discussions tab.

Thank you for contributing!
