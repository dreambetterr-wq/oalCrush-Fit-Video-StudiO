import {Config} from '@remotion/cli/config';
// @ts-expect-error — plain ESM helper shared with the render scripts
import {findBrowser} from './scripts/env.mjs';

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
// WebGL in headless Chromium without a GPU: ANGLE (SwiftShader fallback).
Config.setChromiumOpenGlRenderer('angle');
Config.setConcurrency(2);
Config.setEntryPoint('src/index.ts');
const browser = findBrowser();
if (browser) Config.setBrowserExecutable(browser);
