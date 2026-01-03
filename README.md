# TeslaNav Viewer

<p align="center">
  <img src="public/TeslaNavFavicon.png" alt="TeslaNav Viewer" width="128" height="128">
</p>

<p align="center">
  <strong>Browser-based Tesla Dashcam viewer with synchronized 6-camera playback and real-time telemetry visualization.</strong>
</p>

<p align="center">
  <a href="https://viewer.teslanav.com">Live Demo</a> |
  <a href="#features">Features</a> |
  <a href="#getting-started">Getting Started</a> |
  <a href="#contributing">Contributing</a>
</p>

---

## Features

- **Synchronized 6-Camera Playback** - View all Tesla cameras (front, back, left repeater, right repeater, left pillar, right pillar) simultaneously
- **Real-Time Telemetry** - Speed, GPS coordinates, gear state, steering angle, brake/throttle pedal positions extracted from video SEI metadata
- **Content Mode** - Social media-ready 1:1 square format with video + HUD + map overlay
- **MP4 Export** - Hardware-accelerated video export using WebCodecs API
- **Interactive Map** - Live GPS tracking with route visualization
- **Privacy Mode** - Automatic license plate masking on rear camera
- **Night Sight** - Enhanced brightness for dark Sentry Mode clips
- **Multiple Layouts** - Default, mirrored, and front-focus camera arrangements
- **GPX/CSV Export** - Export telemetry data for use in other applications
- **URL State Persistence** - Share specific events and timestamps via URL

## Live Demo

Visit **[viewer.teslanav.com](https://viewer.teslanav.com)** to try it out!

## Screenshots

### Grid Mode (6-Camera View)
View all cameras simultaneously with real-time telemetry overlay.

### Content Mode
Perfect for social media - single camera with HUD and map in a 1:1 format, with MP4 export.

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, pnpm, or bun
- Chrome or Edge browser (for WebCodecs video export support)

### Installation

```bash
# Clone the repository
git clone https://github.com/R44VC0RP/teslanav-viewer.git
cd teslanav-viewer

# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Usage

1. Click **"Open Folder"** and select your TeslaCam folder (e.g., `TeslaCam/SentryClips` or `TeslaCam/SavedClips`)
2. Select an event from the calendar sidebar
3. Use playback controls to navigate through the footage
4. Toggle between Grid Mode and Content Mode
5. Export screenshots (PNG), video (MP4), or telemetry data (GPX/CSV)

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/)
- **Maps**: [MapLibre GL JS](https://maplibre.org/)
- **Video Export**: WebCodecs API + [mp4-muxer](https://github.com/Vanilagy/mp4-muxer)
- **Telemetry Parsing**: Protocol Buffers (Tesla SEI metadata)
- **State Management**: [nuqs](https://nuqs.47ng.com/) for URL state

## Browser Support

| Browser | Support |
|---------|---------|
| Chrome 94+ | Full support (recommended) |
| Edge 94+ | Full support |
| Firefox | Partial (no folder picker, no MP4 export) |
| Safari | Partial (no folder picker, no MP4 export) |

**Note**: MP4 video export requires WebCodecs API, which is only available in Chromium-based browsers.

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── layout.tsx          # Root layout with metadata
│   ├── page.tsx            # Main page with Suspense wrapper
│   └── TeslaCamViewer.tsx  # Main viewer component
├── components/
│   ├── teslacam/           # TeslaCam-specific components
│   │   ├── ContentMode.tsx # Social media export mode
│   │   ├── VideoGrid.tsx   # 6-camera grid view
│   │   ├── FloatingHUD.tsx # Telemetry HUD overlay
│   │   └── ...
│   └── ui/                 # Reusable UI components
├── hooks/
│   ├── useFileSystem.ts    # File System Access API
│   └── useTelemetry.ts     # Telemetry parsing & state
├── lib/
│   ├── video-exporter.ts   # WebCodecs MP4 export
│   ├── hud-canvas-renderer.ts # Canvas HUD for export
│   ├── dashcam-mp4.ts      # Tesla MP4/SEI parsing
│   └── telemetry-parser.ts # Protobuf telemetry decoder
└── types/
    └── telemetry.ts        # TypeScript definitions
```

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Quick Start for Contributors

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run the dev server and test (`npm run dev`)
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## Related Projects

- [TeslaNav](https://teslanav.com) - Waze-style alerts for Tesla's browser
- [tesla-dashcam](https://github.com/ehendrix23/tesla_dashcam) - CLI tool for merging Tesla dashcam videos

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Tesla for including rich telemetry data in dashcam footage
- The open source community for the amazing tools that made this possible

---

<p align="center">
  Made with care by the <a href="https://teslanav.com">TeslaNav</a> team
</p>
