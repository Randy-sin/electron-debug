import {type BrowserWindow, type TraceCategoriesAndOptions, type TraceConfig} from 'electron';

export type ContentTracingOptions = {
	/**
	Keyboard shortcut used to start or stop content tracing.

	@default 'CommandOrControl+Shift+T'
	*/
	readonly shortcut?: string;

	/**
	Path to the JSON file used to seed tracing options when the shortcut is triggered for the first time.

	@default `${app.getPath('userData')}/electron-debug-content-tracing.json`
	*/
	readonly configFilePath?: string;

	/**
	Path passed to `contentTracing.stopRecording()`.
	*/
	readonly outputFilePath?: string;

	/**
	Open the recorded trace file after stopping the trace.

	@default false
	*/
	readonly openTraceFile?: boolean;

	/**
	Default tracing configuration written to `configFilePath` when it does not exist yet.
	*/
	readonly defaultOptions?: TraceConfig | TraceCategoriesAndOptions;
};

export type Options = {
	/**
	Default: [Only in development](https://github.com/sindresorhus/electron-is-dev)
	*/
	readonly isEnabled?: boolean;

	/**
	Show DevTools on each created `BrowserWindow`.

	@default true
	*/
	readonly showDevTools?: boolean;

	/**
	The dock state to open DevTools in.

	@default 'previous'
	*/
	readonly devToolsMode?:
	| 'undocked'
	| 'left'
	| 'right'
	| 'bottom'
	| 'previous'
	| 'detach';

	/**
	Enable a keyboard shortcut that toggles Electron `contentTracing`.

	This is opt-in because tracing can be noisy and expensive.

	@default false
	*/
	readonly contentTracing?: boolean | ContentTracingOptions;

	/**
	Specify customized options for each window.

	The given function receives the window to apply the filter or new options to.

	It must return one of these values:
	- `true`: To enable debug with the global options for the given window.
	- `false`: Disable debug for the given window (same as returning `{isEnabled: false}`).
	- `Partial<Options>`: Object to override global options just for the given window. It does a shallow merge.

	@default () => true

	@example
	```
	import debug from 'electron-debug';

	debug({
		windowSelector: window => window.title !== 'Debug tools',
	});
	```
	*/
	windowSelector?: (window: Readonly<BrowserWindow>) => boolean | Partial<Options>;
};

/**
Install keyboard shortcuts and optionally activate DevTools on each created `BrowserWindow`.

@example
```
import {app, BrowserWindow} from 'electron';
import debug from 'electron-debug';

debug();

let mainWindow;
(async () => {
	await app.whenReady();
	mainWindow = new BrowserWindow();
});
```
*/
export default function debug(options?: Options): void;

/**
Reload the specified `BrowserWindow` instance or the focused one.

@param window - Default: `BrowserWindow.getFocusedWindow()`
*/
export function refresh(window?: BrowserWindow): void;

/**
Toggle DevTools for the specified `BrowserWindow` instance or the focused one.

@param window - Default: `BrowserWindow.getFocusedWindow()`
*/
// eslint-disable-next-line unicorn/prevent-abbreviations
export function devTools(window?: BrowserWindow): void;

/**
Open DevTools for the specified `BrowserWindow` instance or the focused one.

@param window - Default: `BrowserWindow.getFocusedWindow()`
*/
// eslint-disable-next-line unicorn/prevent-abbreviations
export function openDevTools(window?: BrowserWindow): void;
