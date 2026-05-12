import process from 'node:process';
import path from 'node:path';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {
	app,
	BrowserWindow,
	contentTracing,
	shell,
} from 'electron';
import localShortcut from 'electron-localshortcut';
import isDev from 'electron-is-dev';

const isMacOS = process.platform === 'darwin';
const defaultContentTracingShortcut = 'CommandOrControl+Shift+T';
const defaultContentTracingConfigFileName = 'electron-debug-content-tracing.json';
const defaultContentTracingOptions = {
	// eslint-disable-next-line camelcase
	included_categories: ['*', 'electron'],
};
let contentTracingOperation;
let isContentTracingRunning = false;

// A Map allows each window to have its own options
const developmentToolsOptions = new Map();

function toggleDevelopmentTools(win = BrowserWindow.getFocusedWindow()) {
	if (win) {
		const {webContents} = win;
		if (webContents.isDevToolsOpened()) {
			webContents.closeDevTools();
		} else {
			webContents.openDevTools(developmentToolsOptions.get(win));
		}
	}
}

function shouldRun(options) {
	return options && (options.isEnabled === true || (options.isEnabled === null && isDev));
}

function getContentTracingOptions(options) {
	if (options?.contentTracing === true) {
		return {};
	}

	if (options?.contentTracing && typeof options.contentTracing === 'object') {
		return options.contentTracing;
	}

	return undefined;
}

function getOptionsForWindow(win, options) {
	if (!options.windowSelector) {
		return options;
	}

	const newOptions = options.windowSelector(win);

	return newOptions === true
		? options
		: (newOptions === false
			? {isEnabled: false}
			: {...options, ...newOptions});
}

async function ensureContentTracingConfig(options = {}) {
	const configFilePath = options.configFilePath ?? path.join(app.getPath('userData'), defaultContentTracingConfigFileName);

	try {
		const config = await readFile(configFilePath, 'utf8');
		return {configFilePath, traceOptions: JSON.parse(config)};
	} catch (error) {
		if (error?.code !== 'ENOENT') {
			throw error;
		}

		await mkdir(path.dirname(configFilePath), {recursive: true});
		const traceOptions = options.defaultOptions ?? defaultContentTracingOptions;
		await writeFile(configFilePath, `${JSON.stringify(traceOptions, null, '\t')}\n`);
		return {configFilePath, traceOptions};
	}
}

async function toggleContentTracing(options = {}) {
	if (contentTracingOperation) {
		return contentTracingOperation;
	}

	contentTracingOperation = (async () => {
		await app.whenReady();

		if (isContentTracingRunning) {
			const traceFilePath = await contentTracing.stopRecording(options.outputFilePath);
			isContentTracingRunning = false;

			if (options.openTraceFile) {
				await shell.openPath(traceFilePath);
			}

			return traceFilePath;
		}

		const {configFilePath, traceOptions} = await ensureContentTracingConfig(options);
		await contentTracing.startRecording(traceOptions);
		isContentTracingRunning = true;
		return configFilePath;
	})().finally(() => {
		contentTracingOperation = undefined;
	});

	return contentTracingOperation;
}

async function registerAccelerators(win = BrowserWindow.getFocusedWindow(), options = {}) {
	await app.whenReady();

	if (win) {
		localShortcut.register(win, 'CommandOrControl+Shift+C', inspectElements);
		localShortcut.register(win, isMacOS ? 'Command+Alt+I' : 'Control+Shift+I', devTools);
		localShortcut.register(win, 'F12', devTools);
		localShortcut.register(win, 'CommandOrControl+R', refresh);
		localShortcut.register(win, 'F5', refresh);
		const contentTracingOptions = getContentTracingOptions(options);
		if (contentTracingOptions) {
			localShortcut.register(win, contentTracingOptions.shortcut ?? defaultContentTracingShortcut, () => {
				toggleContentTracing(contentTracingOptions).catch(console.error);
			});
		}
	} else {
		localShortcut.register('CommandOrControl+Shift+C', inspectElements);
		localShortcut.register(isMacOS ? 'Command+Alt+I' : 'Control+Shift+I', devTools);
		localShortcut.register('F12', devTools);
		localShortcut.register('CommandOrControl+R', refresh);
		localShortcut.register('F5', refresh);
		const contentTracingOptions = getContentTracingOptions(options);
		if (contentTracingOptions) {
			localShortcut.register(contentTracingOptions.shortcut ?? defaultContentTracingShortcut, () => {
				toggleContentTracing(contentTracingOptions).catch(console.error);
			});
		}
	}
}

// eslint-disable-next-line unicorn/prevent-abbreviations
export function devTools(win = BrowserWindow.getFocusedWindow()) {
	if (win) {
		toggleDevelopmentTools(win);
	}
}

// eslint-disable-next-line unicorn/prevent-abbreviations
export function openDevTools(win = BrowserWindow.getFocusedWindow()) {
	if (win) {
		win.webContents.openDevTools(developmentToolsOptions.get(win));
	}
}

export function refresh(win = BrowserWindow.getFocusedWindow()) {
	if (win) {
		win.webContents.reloadIgnoringCache();
	}
}

function inspectElements() {
	const win = BrowserWindow.getFocusedWindow();
	const inspect = () => {
		win.devToolsWebContents.executeJavaScript('DevToolsAPI.enterInspectElementMode()');
	};

	if (win) {
		if (win.webContents.isDevToolsOpened()) {
			inspect();
		} else {
			win.webContents.once('devtools-opened', inspect);
			win.openDevTools();
		}
	}
}

export default function debug(options) {
	options = {
		isEnabled: null,
		showDevTools: true,
		devToolsMode: 'previous',
		contentTracing: false,
		...options,
	};

	if (!options.windowSelector) {
		if (!shouldRun(options)) {
			return;
		}

		// When there's no filter, accelerators are defined globally
		registerAccelerators(undefined, options);
	}

	app.on('browser-window-created', (event, win) => {
		/// Workaround for https://github.com/electron/electron/issues/12438
		win.webContents.once('dom-ready', () => {
			const winOptions = getOptionsForWindow(win, options);

			if (winOptions.devToolsMode !== 'previous') {
				developmentToolsOptions.set(win, {
					...developmentToolsOptions.get(win),
					mode: winOptions.devToolsMode,
				});
			}

			if (!shouldRun(winOptions)) {
				return;
			}

			if (winOptions.windowSelector) {
				// With filters, accelerators are defined for each window depending on their provided options
				registerAccelerators(win, winOptions);
			}

			if (winOptions.showDevTools) {
				openDevTools(win);
			}
		});
	});
}
