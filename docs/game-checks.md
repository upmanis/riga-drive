# Game checks

GitHub Actions runs Game checks on pull requests to main and pushes to main. A manual run is available under Actions. The game job builds the city, runs the full existing suite (including shaders), builds the client and exercises the production files in Chrome. Require the game job in the main branch rules if passing checks should be mandatory.

For a clean checkout use Node 24 and installed Google Chrome. Set CHROME to the executable path for another installation.

    npm ci
    npm run cities
    npm run check -- --all
    npm run build
    npm run check:browser

After client edits, repeat the last two commands. For ordinary simulation checks use npm run check. Linux CI uses SwiftShader for WebGPU. It is unsuitable for measuring hardware performance.

The browser test uses separate clean profiles for desktop and emulated touch. It starts at Alberta at noon with a signed-out local account response. It adds an empty Octavia beside the walker so vehicle entry does not depend on random traffic. Camera, movement, settings, walking and entry use real browser input. The screenshot check only detects a nearly uniform frame. Keep the release visual review and real phone checks.
