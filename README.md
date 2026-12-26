<p align="center"><img src="assets/banner.png" alt="Browser Killer 3000" width="100%"></p>

## Download version 6.8.5

<p align="center">
<a href="https://raw.githubusercontent.com/9d6P/browser-killer-3000/main/dist/Browser-Killer-v6.8.5-Brave.zip"><img width="32%" src="assets/brave.png" alt="Download Brave 6.8.5 ZIP"></a>
<a href="https://raw.githubusercontent.com/9d6P/browser-killer-3000/main/dist/Browser-Killer-v6.8.5-Chrome.zip"><img width="32%" src="assets/chrome.png" alt="Download Chrome 6.8.5 ZIP"></a>
<a href="https://raw.githubusercontent.com/9d6P/browser-killer-3000/main/dist/Browser-Killer-v6.8.5-Firefox.zip"><img width="32%" src="assets/firefox.png" alt="Download Firefox 6.8.5 ZIP"></a>
</p>

<p align="center"><img src="assets/preview.webp" width="100%" alt="Browser Killer 3000 with a 90-minute countdown in Toxic, Dark Goth Neon and Infernal, from left to right"></p>

An offline countdown for Brave, Chrome and Firefox. Drag the slider and the eye looks in the direction of travel. Release it for a new random glance. Click the top-left eye to check for updates using optional GitHub access. The notice disappears after three seconds or on your next click. Click the top-right eye to close the popup. The countdown keeps running. Click the title in the popup to cycle between Toxic, Dark Goth Neon and Infernal. The toolbar eye turns grey when idle, red while running and green when paused.

On the first popup opening of a browser session, five eyes glance around independently for 1.5 seconds. During a countdown they settle into slower glances. Closing the popup, pausing or stopping ends the animation. Reduced motion skips the effect.

## Updates

No GitHub account is needed. Click the top-left eye and allow optional GitHub access. When a newer version is available, click the notice within three seconds. Keep the popup open while the ZIP downloads. The browser saves the matching package without opening a GitHub tab. Extract and reload it using the instructions below.

## Install

- **Brave:** Extract the Brave ZIP, visit `brave://extensions`, enable Developer mode, click Load unpacked, and select the folder containing manifest.json.
- **Chrome:** Extract the Chrome ZIP, visit `chrome://extensions`, enable Developer mode, click Load unpacked, and select the folder containing manifest.json.
- **Firefox 140+:** Extract the Firefox ZIP, visit `about:debugging#/runtime/this-firefox`, choose Load Temporary Add-on, and select manifest.json. This unsigned temporary installation disappears after restarting Firefox. Permanent installation in standard Firefox requires Mozilla signing (not included).

## Features and limits

1–360 minute adjustable timer; start/stop and pause/resume; live estimated closing time; 06:06:06 idle display at maximum (actual timer six hours); grey/red/green toolbar icons; no background polling. Only manual checks and downloads contact GitHub. Session-only countdown resets on restart and when the final accessible browser window closes.

Uses native tab/window close requests without forcibly killing a process. Browser confirmations, unsaved work, profiles, private browsing permissions and background applications can prevent full exit. Closing tabs individually may affect browser session restoration. Save work before use. The timer requires alarms and storage. Access to raw.githubusercontent.com is optional for checks and downloads.

## Build and test

Run `python3 build.py` to regenerate all packages. Run `node --test tests/timer.test.js` for mocked timer logic tests. Firefox uses a nonpersistent background script and the promise-based browser API; Chrome and Brave use a service worker. No dependencies are downloaded.

These packages are not signed or published to extension stores. Automated tests do not replace testing in a real browser.

## Windows CPU and RAM benchmark

[Download the benchmark ZIP](https://raw.githubusercontent.com/9d6P/browser-killer-3000/main/dist/Browser-Killer-Benchmark.zip) or [review the CMD script](tools/Browser-Killer-Benchmark.cmd). The build packages it separately. No monitoring code runs inside the extension.

1. Extract the ZIP and run Browser-Killer-Benchmark.cmd on Windows with Windows PowerShell available.
2. Save your work. Use one blank tab in a clean profile with other profiles closed. Follow the prompts for Chrome, Brave and Firefox. Press S to skip a browser.
3. Set each state manually. Start with the extension disabled, then enabled but off, running with a six-hour timer, and paused. Close the popup and developer tools before each reading.
4. Each state settles for 40 seconds and samples for 60 seconds. Allow about seven minutes per browser plus setup. Stop the timer after testing, including if you interrupt the script.

Find Summary.csv and Samples.csv in the timestamped Browser-Killer-Test folder under Documents. Compare private working set in MiB and CPU percentage points against the disabled baseline. Measurements cover all matching browser processes in your Windows session. Small or negative differences can reflect unrelated browser activity. Repeat noisy runs, especially if processes changed or readings were skipped.
