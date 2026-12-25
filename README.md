# 🚀 DevLens — The Developer Chrome Extension I Wish Existed

DevLens is a modern, high-performance Chrome extension built to intuitively inspect, analyze, and understand any website in real-time. Designed with an extremely polished Apple-like aesthetic, it brings a suite of powerful developer tools straight to your page without slowing you down. 

To try DevLens, follow the installation steps below.

## 🌟 Features

1. **Tech Stack Detection**: Instantly discover front-end frameworks (React, Next.js, Vue), backend technologies, UI libraries (Tailwind, Framer Motion), and hosting platforms.
2. **CSS / UI Inspector**: Select any element on the page to instantly view its classes, HTML tags, and styles. Includes one-click copy for CSS and Tailwind.
3. **Network & API Detector**: Actively monitors the page to expose Fetch and XHR requests occurring in the background, detailing the endpoint, method, and status.
4. **Performance Insights**: Analyzes your actual load time, DOM ready speeds, and network bundle sizes (JS/CSS/Images), warning you visually if the JS bundle is too massive.
5. **AI Explanations**: A one-click AI analysis generator that synthesizes the entire stack into clear plain english and offers actionable optimization suggestions.

## 🛠️ Installation

1. Clone or download this repository.
2. Open Google Chrome.
3. Type `chrome://extensions/` in your search bar and hit Enter.
4. Enable **"Developer mode"** in the top right corner.
5. Click the **"Load unpacked"** button in the top left corner.
6. Select the repository folder containing `manifest.json`.
7. Open any website, and look for the beautiful **"🔍" FAB** at the bottom right corner of the page.

## ✨ Tech Features

* **Manifest V3** compliant.
* Pure Vanilla JavaScript - No bulky frameworks under the hood.
* Advanced Apple Aesthetic: Custom glassmorphism panels, CSS blur effects, deep dark mode support, and buttery smooth transitions.
* **Shadow DOM Isolation**: DevLens directly injects its UI widget into the document but encapsulates all its styles within a Shadow Root, ensuring zero style collisions with the website you are inspecting.

## 📈 Pro Tip 

To test APIs, go to a dynamic site like X (Twitter) or GitHub, click "Network Activity", and watch the background fetches pour in live without opening traditional DevTools!

## 🤝 Contribution Guidelines

Found a bug? Want to add another framework to `utils/detector.js`? Feel free to open an issue or submit a Pull Request.

Make DevLens yours.
