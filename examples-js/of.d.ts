// Type declarations for the ofxChoc JS runtime global `of` object.
// Drop this file (and jsconfig.json) into your examples-js folder to get
// IntelliSense / autocomplete for all `of.*` bindings in Cursor / VS Code.

// ── Return-value shapes ───────────────────────────────────────────────────────

interface OfPixelColor { r: number; g: number; b: number; }
interface OfPixelColorAlpha { r: number; g: number; b: number; a: number; }
interface OfVideoDevice {
  id: number; name: string; deviceName: string; hardwareName: string; serialID: string; bAvailable: boolean;
  /** Empty on macOS. */
  formats: { width: number; height: number; framerates: number[] }[];
}
interface OfSerialDevice { id: number; path: string; name: string; }

// ── Class instance interfaces ─────────────────────────────────────────────────

interface OfFboSettings {
  width: number;
  height: number;
  /** Number of color textures with the format internalformat. Default 1. */
  numColorbuffers?: number;
  /** One format per color texture, instead of numColorbuffers. */
  colorFormats?: readonly number[];
  /** Such as of.GL_RGBA32F. Default of.GL_RGBA. */
  internalformat?: number;
  useDepth?: boolean;
  /** Also adds a depth buffer. */
  useStencil?: boolean;
  /** Makes getDepthTexture() available. Not possible with numSamples. */
  depthStencilAsTexture?: boolean;
  /** Such as of.GL_DEPTH_COMPONENT32F. Ignored with useStencil. */
  depthStencilInternalFormat?: number;
  /** of.GL_TEXTURE_2D or of.GL_TEXTURE_RECTANGLE. The default follows of.getUsingArbTex(). */
  textureTarget?: number;
  wrapModeHorizontal?: number;
  wrapModeVertical?: number;
  /** of.GL_LINEAR (default) or of.GL_NEAREST */
  minFilter?: number;
  /** Magnification filter: of.GL_LINEAR (default) or of.GL_NEAREST */
  maxFilter?: number;
  /** Samples per pixel for antialiasing. Default 0. */
  numSamples?: number;
}

  // BEGIN generated ofFbo
interface OfFbo {
  allocate(width: number, height: number, internalformat?: number, numSamples?: number): this;
  allocate(settings: OfFboSettings): this;
  isAllocated(): boolean;
  clear(): this;
  clearColorBuffer(color: { r: number; g: number; b: number; a?: number }): this;
  clearColorBuffer(buffer_idx: number, color: { r: number; g: number; b: number; a?: number }): this;
  clearDepthBuffer(value: number): this;
  clearStencilBuffer(value: number): this;
  clearDepthStencilBuffer(depth: number, stencil: number): this;
  draw(x: number, y: number): this;
  draw(x: number, y: number, width: number, height: number): this;
  setAnchorPercent(xPct: number, yPct: number): this;
  setAnchorPoint(x: number, y: number): this;
  resetAnchor(): this;
  setDefaultTextureIndex(defaultTexture: number): this;
  getDefaultTextureIndex(): number;
  begin(mode?: 0 | 1 | 2 | 3): this;
  /** Ends the current framebuffer render context. */
  end(): this;
  getWidth(): number;
  getHeight(): number;
  getNumTextures(): number;
  setActiveDrawBuffer(i: number): this;
  setActiveDrawBuffers(i: readonly number[]): this;
  activateAllDrawBuffers(): this;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  draw(position: { x: number; y: number }): this;
  draw(position: { x: number; y: number }, width: number, height: number): this;
  draw(rect: { x: number; y: number; width: number; height: number }): this;
  /** Copy an attachment to the given or new pixels, which are returned. */
  readToPixels(pixels?: OfPixels, attachment?: number): OfPixels;
  /** The texture of an attachment, or the default one. It follows later allocations. */
  getTexture(attachment?: number): OfTexture;
  /** The depth texture. Allocate the FBO with useDepth and depthStencilAsTexture. */
  getDepthTexture(): OfTexture;
  /** Same as getTexture().drawSubsection(). */
  drawSubsection(x: number, y: number, w: number, h: number, sx: number, sy: number, sw?: number, sh?: number): this;
  drawSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): this;
  drawSubsection(drawBounds: { x: number; y: number; width: number; height: number }, subsectionBounds: { x: number; y: number; width: number; height: number }): this;
}
interface OfFboConstructor {
  new(): OfFbo;
  checkGLSupport(): boolean;
  maxColorAttachments(): number;
  maxDrawBuffers(): number;
  maxSamples(): number;
}
  // END generated ofFbo

interface OfShaderSettings {
  /** Paths by type, such as { [of.GL_VERTEX_SHADER]: "a.vert" }. */
  shaderFiles?: { [type: number]: string };
  /** GLSL code by type. Give either a file or a source for each type. */
  shaderSources?: { [type: number]: string };
  /** Replace the values of existing lines such as "#define COUNT 4". */
  intDefines?: { [name: string]: number };
  floatDefines?: { [name: string]: number };
  /** The folder for "#pragma include" in shaderSources. */
  sourceDirectoryPath?: string;
  /** Connect the attributes position, color, normal and texcoord. Default true. */
  bindDefaults?: boolean;
}
  // BEGIN generated ofShader
interface OfShader {
  load(shaderName: string): boolean;
  load(vertName: string, fragName: string, geomName?: string): boolean;
  setup(settings: OfShaderSettings): boolean;
  unload(): this;
  isLoaded(): boolean;
  begin(): this;
  end(): this;
  setUniform1i(name: string, v1: number): this;
  setUniform2i(name: string, v1: number, v2: number): this;
  setUniform3i(name: string, v1: number, v2: number, v3: number): this;
  setUniform4i(name: string, v1: number, v2: number, v3: number, v4: number): this;
  setUniform1f(name: string, v1: number): this;
  setUniform2f(name: string, v1: number, v2: number): this;
  setUniform2f(name: string, v: { x: number; y: number }): this;
  setUniform3f(name: string, v1: number, v2: number, v3: number): this;
  setUniform3f(name: string, v: { x: number; y: number; z?: number }): this;
  setUniform3f(name: string, v: { r: number; g: number; b: number; a?: number }): this;
  setUniform4f(name: string, v1: number, v2: number, v3: number, v4: number): this;
  setUniform4f(name: string, v: { x: number; y: number; z: number; w: number }): this;
  setUniform4f(name: string, v: { r: number; g: number; b: number; a?: number }): this;
  setUniform1iv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform2iv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform3iv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform4iv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform1fv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform2fv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform3fv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniform4fv(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniformMatrix3f(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  setUniformMatrix4f(name: string, values: readonly number[] | Float32Array | Int32Array): this;
  getUniformLocation(name: string): number;
  getAttributeLocation(name: string): number;
  setAttribute1f(location: number, v1: number): this;
  setAttribute2f(location: number, v1: number, v2: number): this;
  setAttribute3f(location: number, v1: number, v2: number, v3: number): this;
  setAttribute4f(location: number, v1: number, v2: number, v3: number, v4: number): this;
  printActiveUniforms(): this;
  printActiveAttributes(): this;
  /** returns the shader source as it was passed to the GLSL compiler */
  getShaderSource(type: 35633 | 35632 | 36313): string;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** Pass a texture, or an object that has one, to a sampler. Location 0 is the texture being drawn. */
  setUniformTexture(name: string, source: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber, location: number): this;
}
interface OfShaderConstructor {
  new(): OfShader;
}
  // END generated ofShader

type OfPixelFormat = 'gray' | 'gray_alpha' | 'rgb' | 'bgr' | 'rgba' | 'bgra';
type OfPrimitiveMode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
type OfMeshMode = OfPrimitiveMode | 'triangles' | 'triangle_strip' | 'triangle_fan' | 'lines' | 'line_strip' | 'line_loop' | 'points';

  // BEGIN generated ofVideoPlayer
interface OfVideoPlayer {
  load(fileName: string): boolean;
  loadAsync(fileName: string): this;
  /** Get the path to the loaded video file. */
  getMoviePath(): string;
  setPixelFormat(pixelFormat: OfPixelFormat): boolean;
  getPixelFormat(): OfPixelFormat | null;
  /** Closes the movie file releases its resources. */
  close(): this;
  /** Update the video player's internal state to continue playback. */
  update(): this;
  play(): this;
  stop(): this;
  isFrameNew(): boolean;
  getPixels(): OfPixels;
  getPosition(): number;
  getSpeed(): number;
  getDuration(): number;
  getIsMovieDone(): boolean;
  setPosition(pct: number): this;
  setVolume(volume: number): this;
  setLoopState(state: 1 | 2 | 3): this;
  getLoopState(): 1 | 2 | 3;
  setSpeed(speed: number): this;
  setFrame(frame: number): this;
  setUseTexture(bUse: boolean): this;
  isUsingTexture(): boolean;
  draw(x: number, y: number, w: number, h: number): this;
  draw(x: number, y: number): this;
  setAnchorPercent(xPct: number, yPct: number): this;
  setAnchorPoint(x: number, y: number): this;
  resetAnchor(): this;
  setPaused(bPause: boolean): this;
  getCurrentFrame(): number;
  getTotalNumFrames(): number;
  firstFrame(): this;
  nextFrame(): this;
  previousFrame(): this;
  getHeight(): number;
  getWidth(): number;
  isPaused(): boolean;
  isLoaded(): boolean;
  isPlaying(): boolean;
  isInitialized(): boolean;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  draw(position: { x: number; y: number }): this;
  draw(position: { x: number; y: number }, width: number, height: number): this;
  draw(rect: { x: number; y: number; width: number; height: number }): this;
  /** The texture of the current frame. It follows later frames. */
  getTexture(): OfTexture;
  /** Read one pixel of the current frame without copying it. Black outside. */
  getPixelColor(x: number, y: number): OfPixelColor;
  /** Same as setPaused(). */
  pause(paused?: boolean): this;
  /** Same as setLoopState() with of.LOOP_NORMAL or of.LOOP_NONE. */
  setLoop(loop?: boolean): this;
}
interface OfVideoPlayerConstructor {
  new(): OfVideoPlayer;
  new(fileName: string): OfVideoPlayer;
}
  // END generated ofVideoPlayer

  // BEGIN generated ofVideoGrabber
interface OfVideoGrabber {
  listDevices(): OfVideoDevice[];
  isFrameNew(): boolean;
  update(): this;
  close(): this;
  setup(w: number, h: number): boolean;
  setup(w: number, h: number, bTexture: boolean): boolean;
  setPixelFormat(pixelFormat: OfPixelFormat): boolean;
  getPixelFormat(): OfPixelFormat | null;
  videoSettings(): this;
  getPixels(): OfPixels;
  setVerbose(bTalkToMe: boolean): this;
  setDeviceID(_deviceID: number): this;
  setDesiredFrameRate(framerate: number): this;
  setUseTexture(bUse: boolean): this;
  isUsingTexture(): boolean;
  draw(x: number, y: number, w: number, h: number): this;
  draw(x: number, y: number): this;
  setAnchorPercent(xPct: number, yPct: number): this;
  setAnchorPoint(x: number, y: number): this;
  resetAnchor(): this;
  getHeight(): number;
  getWidth(): number;
  isInitialized(): boolean;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  draw(position: { x: number; y: number }): this;
  draw(position: { x: number; y: number }, width: number, height: number): this;
  draw(rect: { x: number; y: number; width: number; height: number }): this;
  /** The texture of the current frame. It follows later frames. */
  getTexture(): OfTexture;
  /** Read one pixel of the current frame without copying it. Black outside. */
  getPixelColor(x: number, y: number): OfPixelColor;
  /** The default size is 640 x 480. */
  setup(w?: number): boolean;
  setVerbose(): this;
}
interface OfVideoGrabberConstructor {
  new(): OfVideoGrabber;
}
  // END generated ofVideoGrabber

  // BEGIN generated ofSoundPlayer
interface OfSoundPlayer {
  /** Tells the sound player which file to play. */
  load(fileName: string, stream?: boolean): boolean;
  /** Stops and unloads the current sound. */
  unload(): this;
  /** Starts playback. */
  play(): this;
  /** Stops playback. */
  stop(): this;
  /** Sets playback volume. */
  setVolume(vol: number): this;
  /** Sets stereo pan. */
  setPan(pan: number): this;
  /** Sets playback speed. */
  setSpeed(speed: number): this;
  /** Enables pause / resume. */
  setPaused(paused: boolean): this;
  /** Sets whether to loop once the end of the file is reached. */
  setLoop(loop: boolean): this;
  /** Enables playing multiple simultaneous copies of the sound. */
  setMultiPlay(multiplay: boolean): this;
  /** Sets position of the playhead within the file (aka "seeking"). */
  setPosition(percent: number): this;
  /** Sets position of the playhead within the file (aka "seeking"). */
  setPositionMS(ms: number): this;
  /** Gets position of the playhead. */
  getPositionMS(): number;
  /** Gets position of the playhead. */
  getPosition(): number;
  /** Gets current playback state. */
  isPlaying(): boolean;
  /** Gets playback speed. */
  getSpeed(): number;
  /** Gets stereo pan. */
  getPan(): number;
  /** Gets current volume. */
  getVolume(): number;
  /** Queries the player to see if its file was loaded successfully. */
  isLoaded(): boolean;
  /** Gets duration in seconds. */
  getDuration(): number;
  /** Gets duration in milliseconds. */
  getDurationMS(): number;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  setLoop(): this;
  setMultiPlay(): this;
}
interface OfSoundPlayerConstructor {
  new(): OfSoundPlayer;
}
  // END generated ofSoundPlayer

type OfSoundApi = "unspecified" | "default" | "alsa" | "pulse" | "oss" | "jack" | "osx_core" | "ms_wasapi" | "ms_asio" | "ms_ds";
interface OfSoundDevice {
  api: OfSoundApi;
  deviceID: number;
  name: string;
  inputChannels: number;
  outputChannels: number;
  isDefaultInput: boolean;
  isDefaultOutput: boolean;
  sampleRates: number[];
}
/** At least one channel is required. */
interface OfSoundStreamSettings {
  /** Default 44100. */
  sampleRate?: number;
  /** Frames per buffer, rounded up to a power of two. Default 256. */
  bufferSize?: number;
  /** Default 4. */
  numBuffers?: number;
  numInputChannels?: number;
  numOutputChannels?: number;
  /** A device from getDeviceList() or its deviceID. */
  inDevice?: OfSoundDevice | number;
  outDevice?: OfSoundDevice | number;
  api?: OfSoundApi;
}
  // BEGIN generated ofSoundStream
interface OfSoundStream {
  /** Prints a list of available audio devices to the console */
  printDeviceList(): this;
  /** Retrieves a list of available audio devices */
  getDeviceList(api?: OfSoundApi): OfSoundDevice[];
  /** Get all devices which match the arguments (name can be a partial match) */
  getMatchingDevices(name: string, inChannels?: number, outChannels?: number, api?: OfSoundApi): OfSoundDevice[];
  setup(settings: OfSoundStreamSettings): boolean;
  /** Starts a stream (note that setup() will start the stream on its own). */
  start(): this;
  /** Stops the stream. */
  stop(): this;
  /** stops the stream and cleans up its resources. */
  close(): this;
  /** Queries the number of "ticks" passed since the stream started. */
  getTickCount(): number;
  /** Queries the stream's number of input channels. */
  getNumInputChannels(): number;
  /** Queries the stream's number of output channels. */
  getNumOutputChannels(): number;
  /** Queries the stream's sample rate */
  getSampleRate(): number;
  /** Queries the stream's buffer size. */
  getBufferSize(): number;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** Same as setup() with numInputChannels. The defaults are 44100, 512 and 1. */
  setupInput(sampleRate?: number, bufferSize?: number, numChannels?: number): boolean;
  /** Same as setup() with numOutputChannels. The defaults are 44100, 512 and 2. */
  setupOutput(sampleRate?: number, bufferSize?: number, numChannels?: number): boolean;
  /** Queue interleaved samples for the output. Samples that do not fit are dropped. */
  pushOutputSamples(samples: readonly number[] | Float32Array | Float64Array): this;
  /** The latest input buffer with interleaved channels. */
  getInputSamples(): number[];
  getInputRMS(): number;
  /** The buffer that was played last, with interleaved channels. */
  getLastOutputSamples(): number[];
  getLastOutputRMS(): number;
}
interface OfSoundStreamConstructor {
  new(): OfSoundStream;
}
  // END generated ofSoundStream

/** Code points from begin to end, both included. */
interface OfUnicodeRange { readonly begin: number; readonly end: number }
  // BEGIN generated ofUnicode
interface OfUnicode {
  readonly Space: OfUnicodeRange;
  readonly IdeographicSpace: OfUnicodeRange;
  readonly Latin: OfUnicodeRange;
  readonly Latin1Supplement: OfUnicodeRange;
  readonly LatinA: OfUnicodeRange;
  readonly Greek: OfUnicodeRange;
  readonly Cyrillic: OfUnicodeRange;
  readonly Arabic: OfUnicodeRange;
  readonly ArabicSupplement: OfUnicodeRange;
  readonly ArabicExtendedA: OfUnicodeRange;
  readonly Devanagari: OfUnicodeRange;
  readonly HangulJamo: OfUnicodeRange;
  readonly VedicExtensions: OfUnicodeRange;
  readonly LatinExtendedAdditional: OfUnicodeRange;
  readonly GreekExtended: OfUnicodeRange;
  readonly GeneralPunctuation: OfUnicodeRange;
  readonly SuperAndSubScripts: OfUnicodeRange;
  readonly CurrencySymbols: OfUnicodeRange;
  readonly LetterLikeSymbols: OfUnicodeRange;
  readonly NumberForms: OfUnicodeRange;
  readonly Arrows: OfUnicodeRange;
  readonly MathOperators: OfUnicodeRange;
  readonly MiscTechnical: OfUnicodeRange;
  readonly BoxDrawing: OfUnicodeRange;
  readonly BlockElement: OfUnicodeRange;
  readonly GeometricShapes: OfUnicodeRange;
  readonly MiscSymbols: OfUnicodeRange;
  readonly Dingbats: OfUnicodeRange;
  readonly CJKSymbolAndPunctuation: OfUnicodeRange;
  readonly Hiragana: OfUnicodeRange;
  readonly Katakana: OfUnicodeRange;
  readonly HangulCompatJamo: OfUnicodeRange;
  readonly KatakanaPhoneticExtensions: OfUnicodeRange;
  readonly CJKLettersAndMonths: OfUnicodeRange;
  readonly CJKUnified: OfUnicodeRange;
  readonly DevanagariExtended: OfUnicodeRange;
  readonly HangulExtendedA: OfUnicodeRange;
  readonly HangulSyllables: OfUnicodeRange;
  readonly HangulExtendedB: OfUnicodeRange;
  readonly AlphabeticPresentationForms: OfUnicodeRange;
  readonly ArabicPresFormsA: OfUnicodeRange;
  readonly ArabicPresFormsB: OfUnicodeRange;
  readonly KatakanaHalfAndFullwidthForms: OfUnicodeRange;
  readonly KanaSupplement: OfUnicodeRange;
  readonly RumiNumericalSymbols: OfUnicodeRange;
  readonly ArabicMath: OfUnicodeRange;
  readonly MiscSymbolsAndPictographs: OfUnicodeRange;
  readonly Emoticons: OfUnicodeRange;
  readonly TransportAndMap: OfUnicodeRange;
  readonly EnclosedCharacters: OfUnicodeRange;
  readonly Uncategorized: OfUnicodeRange;
  readonly AdditionalEmoticons: OfUnicodeRange;
  readonly AdditionalTransportAndMap: OfUnicodeRange;
  readonly OtherAdditionalSymbols: OfUnicodeRange;
  readonly Numbers: OfUnicodeRange;
  readonly UppercaseLatin: OfUnicodeRange;
  readonly LowercaseLatin: OfUnicodeRange;
  readonly Braces: OfUnicodeRange;
  readonly Symbols: OfUnicodeRange;
  readonly GenericSymbols: OfUnicodeRange;
}
  // END generated ofUnicode
  // BEGIN generated ofAlphabet
interface OfAlphabet {
  readonly Emoji: readonly OfUnicodeRange[];
  readonly Japanese: readonly OfUnicodeRange[];
  readonly Chinese: readonly OfUnicodeRange[];
  readonly Korean: readonly OfUnicodeRange[];
  readonly Arabic: readonly OfUnicodeRange[];
  readonly Devanagari: readonly OfUnicodeRange[];
  readonly Latin: readonly OfUnicodeRange[];
  readonly Greek: readonly OfUnicodeRange[];
  readonly Cyrillic: readonly OfUnicodeRange[];
}
  // END generated ofAlphabet

interface OfFontSettings {
  /** A file, a system font such as "Helvetica", or of.TTF_SANS, of.TTF_SERIF and of.TTF_MONO. */
  fontName: string;
  fontSize: number;
  /** Default true. */
  antialiased?: boolean;
  /** Keep outlines for drawStringAsShapes() and getStringAsPoints(). */
  contours?: boolean;
  /** Tolerance for removing points of the outlines. Default 0. */
  simplifyAmt?: number;
  /** Default 96, see of.Font.setGlobalDpi(). */
  dpi?: number;
  /** Which font of a collection (.ttc) to use. Default 0. */
  index?: number;
  /** of.TTF_LEFT_TO_RIGHT (default) or of.TTF_RIGHT_TO_LEFT */
  direction?: 0 | 1;
  /** Such as [of.Unicode.Latin, ...of.Alphabet.Greek]. Default Latin1Supplement. Spaces are always included. */
  ranges?: readonly OfUnicodeRange[];
}
  // BEGIN generated ofFont
interface OfFont {
  /** Loads the font specified by filename, allows you to control size, aliasing, and other parameters. */
  load(filename: string, fontsize?: number, _bAntiAliased?: boolean, _bFullCharacterSet?: boolean, makeContours?: boolean, simplifyAmt?: number, dpi?: number): boolean;
  load(settings: OfFontSettings): boolean;
  /** Has the font been loaded successfully? */
  isLoaded(): boolean;
  /** Turns on or off the allocation and use of a texture. */
  setUseTexture(bUse: boolean): this;
  /** Returns whether the ofTrueTypeFont has a texture or not. */
  isUsingTexture(): boolean;
  /** Is the font anti-aliased? */
  isAntiAliased(): boolean;
  /** Get the number of characters in the loaded character set. */
  getNumCharacters(): number;
  /** Returns the size of the font. */
  getSize(): number;
  /** Computes line height based on font size. */
  getLineHeight(): number;
  /** Sets line height for text drawn on screen. */
  setLineHeight(height: number): this;
  /** Get the ascender distance for this font. */
  getAscenderHeight(): number;
  /** Get the descender distance for this font. */
  getDescenderHeight(): number;
  /** Get the global bounding box for this font. */
  getGlyphBBox(): OfRect;
  /** Returns letter spacing of font object. */
  getLetterSpacing(): number;
  /** Sets the letter spacing of the font object. */
  setLetterSpacing(spacing: number): this;
  /** Returns a variable that represents how wide spaces are. */
  getSpaceSize(): number;
  /** Sets the width for the whitespace character for this font. */
  setSpaceSize(size: number): this;
  /** Returns the string width. */
  stringWidth(s: string | number): number;
  /** Returns the string height. */
  stringHeight(s: string | number): number;
  /** Returns the bounding box of a string as a rectangle. */
  getStringBoundingBox(s: string | number, x: number, y: number, vflip?: boolean): OfRect;
  /** Draws a string s at position x,y. */
  drawString(s: string | number, x: number, y: number): this;
  /** Draws the string as if it was geometrical shapes. */
  drawStringAsShapes(s: string | number, x: number, y: number): this;
  getCharacterAsPoints(character: string | number, vflip?: boolean, filled?: boolean): OfPath;
  getStringAsPoints(str: string | number, vflip?: boolean, filled?: boolean): OfPath[];
  getStringMesh(s: string | number, x: number, y: number, vflip?: boolean): OfMesh;
  /** A copy of the image that contains all glyphs. */
  getFontAtlasPixels(): OfPixels;
  getStringTexture(s: string | number): OfTexture;
  isValidGlyph(arg: string | number): boolean;
  setDirection(direction: 0 | 1): this;
  getCharWidth(c: string | number): number;
  getCharAdvance(c: string | number): number;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** The texture that contains all glyphs. */
  getFontTexture(): OfTexture;
  /** Same as stringWidth(). */
  getStringWidth(s: string): number;
  /** Same as stringHeight(). */
  getStringHeight(s: string): number;
}
interface OfFontConstructor {
  new(): OfFont;
  /** Set the default dpi for all typefaces. */
  setGlobalDpi(newDpi: number): this;
}
  // END generated ofFont

  // BEGIN generated ofNode
interface OfNode {
  /** Remove parent node linking. */
  clearParent(bMaintainGlobalTransform?: boolean): this;
  /** Get node's local position as a 3D vector. */
  getPosition(): OfVec3;
  /** Get node's local x position. */
  getX(): number;
  /** Get node's local y position. */
  getY(): number;
  /** Get node's local z position. */
  getZ(): number;
  /** Get the node's local x axis as 3d vector. */
  getXAxis(): OfVec3;
  /** Get the node's local y axis as 3d vector. */
  getYAxis(): OfVec3;
  /** Get the node's local z axis as 3d vector. */
  getZAxis(): OfVec3;
  /** Get direction of node's side aka local x axis, as 3d vector. */
  getSideDir(): OfVec3;
  /** Get direction the node looks at aka local -z axis, as 3d vector. */
  getLookAtDir(): OfVec3;
  /** Get direction of node's top aka local y axis, as 3d vector. */
  getUpDir(): OfVec3;
  /** Get pitch of node, aka the rotation along local x axis. */
  getPitchDeg(): number;
  /** Get heading of node, aka the rotation along local y axis. */
  getHeadingDeg(): number;
  /** Get roll of node, aka the rotation along local z axis. */
  getRollDeg(): number;
  /** Get pitch of node, aka the rotation along local x axis. */
  getPitchRad(): number;
  /** Get heading of node, aka the rotation along local y axis. */
  getHeadingRad(): number;
  /** Get roll of node, aka the rotation along local z axis. */
  getRollRad(): number;
  /** Get the local orientation of the node as a quaternion. */
  getOrientationQuat(): { x: number; y: number; z: number; w: number };
  /** Get local orientation of node in degrees around x, y, and z axes. */
  getOrientationEulerDeg(): OfVec3;
  /** Get local orientation of node in degrees around x, y, and z axes. */
  getOrientationEulerRad(): OfVec3;
  /** Get local scale of node in xyz axes where 1 is default. */
  getScale(): OfVec3;
  /** Get node's local transformations (position, orientation, scale). */
  getLocalTransformMatrix(): number[];
  /** Get node's global transformations (position, orientation, scale). */
  getGlobalTransformMatrix(): number[];
  /** Get node's global position as a 3D vector. */
  getGlobalPosition(): OfVec3;
  /** Get the global orientation of the node as a quaternion. */
  getGlobalOrientation(): { x: number; y: number; z: number; w: number };
  /** Get global scale of node in xyz axes where 1 is default. */
  getGlobalScale(): OfVec3;
  /** Set the local position of the node using xyz coordinates. */
  setPosition(px: number, py: number, pz: number): this;
  /** Set the local position of the node using a 3D vector of coordinates. */
  setPosition(p: { x: number; y: number; z?: number }): this;
  /** Set the global position of the node using xyz coordinates. */
  setGlobalPosition(px: number, py: number, pz: number): this;
  /** Set the global position of the node using a 3D vector of coordinates. */
  setGlobalPosition(p: { x: number; y: number; z?: number }): this;
  /** Set local orientation with a quaternion. */
  setOrientation(q: { x: number; y: number; z: number; w: number }): this;
  /** Set local orientation with xyz euler angles. */
  setOrientation(eulerAngles: { x: number; y: number; z?: number }): this;
  /** Set global orientation with a quaternion. */
  setGlobalOrientation(q: { x: number; y: number; z: number; w: number }): this;
  /** Set local uniform scale (x, y, and z are equally scaled). */
  setScale(s: number): this;
  /** Set local scale for xyz axes individually. */
  setScale(sx: number, sy: number, sz: number): this;
  /** Set local scale for xyz axes individually with a 3D vector. */
  setScale(s: { x: number; y: number; z?: number }): this;
  /** Set the local position, rotation and scale of the node. */
  setPositionOrientationScale(p: { x: number; y: number; z?: number }, q: { x: number; y: number; z: number; w: number }, s: { x: number; y: number; z?: number }): this;
  /** Set the local position, rotation and scale of the node. */
  setPositionOrientationScale(p: { x: number; y: number; z?: number }, q: { x: number; y: number; z: number; w: number }, s: number): this;
  /** Set the local position, rotation and scale of the node. */
  setPositionOrientationScale(p: { x: number; y: number; z?: number }, eulerAnglesDeg: { x: number; y: number; z?: number }, s: { x: number; y: number; z?: number }): this;
  /** Set the local position, rotation and scale of the node. */
  setPositionOrientationScale(p: { x: number; y: number; z?: number }, eulerAnglesDeg: { x: number; y: number; z?: number }, s: number): this;
  /** Move node by relative amount with xyz coordinates. */
  move(x: number, y: number, z: number): this;
  /** Move node by relative amount with xyz as ref to 3D vector. */
  move(offset: { x: number; y: number; z?: number }): this;
  /** Move node left+right relative to current position (in local x axis). */
  truck(amount: number): this;
  /** Move node up+down relative to current position (in local y axis). */
  boom(amount: number): this;
  /** Move node backward+forward relative to current position (in local z axis). */
  dolly(amount: number): this;
  /** Tilt up+down relative to current orientation (around local x axis). */
  tiltDeg(degrees: number): this;
  /** Tilt up+down relative to current orientation (around local x axis). */
  tiltRad(radians: number): this;
  /** Rotate left+right relative to current orientation (around local y axis). */
  panDeg(degrees: number): this;
  /** Rotate left+right relative to current orientation (around local y axis). */
  panRad(radians: number): this;
  /** Roll left+right relative to current orientation (around local z axis). */
  rollDeg(degrees: number): this;
  /** Roll left+right relative to current orientation (around local z axis). */
  rollRad(radians: number): this;
  /** Rotate relative to current orientation by quaternion. */
  rotate(q: { x: number; y: number; z: number; w: number }): this;
  /** Rotate relative to current orientation around arbitrary axis. */
  rotateDeg(degrees: number, v: { x: number; y: number; z?: number }): this;
  /** Rotate relative to current orientation around arbitrary axis. */
  rotateDeg(degrees: number, vx: number, vy: number, vz: number): this;
  /** Rotate relative to current orientation around arbitrary axis. */
  rotateRad(radians: number, v: { x: number; y: number; z?: number }): this;
  /** Rotate relative to current orientation around arbitrary axis. */
  rotateRad(radians: number, vx: number, vy: number, vz: number): this;
  /** Rotate relative to current orientation by quaternion around point. */
  rotateAround(q: { x: number; y: number; z: number; w: number }, point: { x: number; y: number; z?: number }): this;
  /** Rotate relative to current orientation around arbitrary axis around point. */
  rotateAroundDeg(degrees: number, axis: { x: number; y: number; z?: number }, point: { x: number; y: number; z?: number }): this;
  /** Rotate relative to current orientation around arbitrary axis around point. */
  rotateAroundRad(radians: number, axis: { x: number; y: number; z?: number }, point: { x: number; y: number; z?: number }): this;
  /** Orient node to look at point (-z axis pointing to global position). */
  lookAt(lookAtPosition: { x: number; y: number; z?: number }): this;
  /** Orient node to look at point (-z axis pointing to global position). */
  lookAt(lookAtPosition: { x: number; y: number; z?: number }, upVector: { x: number; y: number; z?: number }): this;
  lookAt(lookAtNode: OfNode): this;
  /** Orient node to look at another node (-z axis pointing at other node). */
  lookAt(lookAtNode: OfNode, upVector: { x: number; y: number; z?: number }): this;
  /** Orbit node around a global position at a specific radius. */
  orbitDeg(longitude: number, latitude: number, radius: number, centerPoint?: { x: number; y: number; z?: number }): this;
  /** Orbit node around another node at a specific radius. */
  orbitDeg(longitude: number, latitude: number, radius: number, centerNode: OfNode): this;
  /** Orbit node around a global position at a specific radius. */
  orbitRad(longitude: number, latitude: number, radius: number, centerPoint?: { x: number; y: number; z?: number }): this;
  /** Orbit node around another node at a specific radius. */
  orbitRad(longitude: number, latitude: number, radius: number, centerNode: OfNode): this;
  /** Set opengl renderer's modelview matrix to this nodes transform. */
  transformGL(): this;
  /** Restore opengl renderer's previous modelview transform matrix. */
  restoreTransformGL(): this;
  /** Reset this node's transformations, position, rotation and scale. */
  resetTransform(): this;
  /** Draw the node as a white cube with xyz axes. */
  draw(): this;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** A copy with the same transform and parent. */
  clone(): OfNode;
  /** Follow another node or camera. With true, the global position, orientation and scale stay the same. */
  setParent(parent: OfNode, maintainGlobalTransform?: boolean): this;
  getParent(): OfNode | null;
  lookAt(x: number, y: number, z: number): this;
}
interface OfNodeConstructor {
  new(): OfNode;
}
  // END generated ofNode

  // BEGIN generated ofCamera
interface OfCamera extends OfNode {
  /** Set the field of view for a perspective camera. */
  setFov(f: number): this;
  setNearClip(f: number): this;
  setFarClip(f: number): this;
  /** Set the "lens offset" applied to this camera. */
  setLensOffset(lensOffset: { x: number; y: number }): this;
  /** Set the recommended aspect ratio for a perspective camera. */
  setAspectRatio(aspectRatio: number): this;
  /** Set whether or not the aspect ratio of this camera is forced to a non-default setting. */
  setForceAspectRatio(forceAspectRatio: boolean): this;
  /** Get the camera's field of view, in degrees. */
  getFov(): number;
  getNearClip(): number;
  getFarClip(): number;
  /** Get the "lens offset" applied to this camera, encoded as an glm::vec2. */
  getLensOffset(): OfVec2;
  /** Get the boolean state which indicates whether the aspect ratio of this camera is forced to a non-default setting. */
  getForceAspectRatio(): boolean;
  /** Get the aspect ratio of this camera's viewport. */
  getAspectRatio(): number;
  setupPerspective(vFlip?: boolean, fov?: number, nearDist?: number, farDist?: number, lensOffset?: { x: number; y: number }): this;
  setupOffAxisViewPortal(topLeft: { x: number; y: number; z?: number }, bottomLeft: { x: number; y: number; z?: number }, bottomRight: { x: number; y: number; z?: number }): this;
  setVFlip(vflip: boolean): this;
  isVFlipped(): boolean;
  enableOrtho(): this;
  disableOrtho(): this;
  getOrtho(): boolean;
  getImagePlaneDistance(viewport?: { x: number; y: number; width: number; height: number }): number;
  /** Begins rendering with the camera. */
  begin(): this;
  begin(viewport: { x: number; y: number; width: number; height: number }): this;
  /** Ends rendering with the camera. */
  end(): this;
  /** Access the projection matrix. */
  getProjectionMatrix(): number[];
  getProjectionMatrix(viewport: { x: number; y: number; width: number; height: number }): number[];
  /** Access the model view matrix. */
  getModelViewMatrix(): number[];
  getModelViewProjectionMatrix(viewport: { x: number; y: number; width: number; height: number }): number[];
  getModelViewProjectionMatrix(): number[];
  /** Obtain the screen coordinates of a point in the 3D world. */
  worldToScreen(WorldXYZ: { x: number; y: number; z?: number }, viewport: { x: number; y: number; width: number; height: number }): OfVec3;
  worldToScreen(WorldXYZ: { x: number; y: number; z?: number }): OfVec3;
  /** Obtain the coordinates, in the 3D world, of a 2D point presumed to be on your screen. */
  screenToWorld(ScreenXYZ: { x: number; y: number; z?: number }, viewport: { x: number; y: number; width: number; height: number }): OfVec3;
  screenToWorld(ScreenXYZ: { x: number; y: number; z?: number }): OfVec3;
  worldToCamera(WorldXYZ: { x: number; y: number; z?: number }, viewport: { x: number; y: number; width: number; height: number }): OfVec3;
  worldToCamera(WorldXYZ: { x: number; y: number; z?: number }): OfVec3;
  cameraToWorld(CameraXYZ: { x: number; y: number; z?: number }, viewport: { x: number; y: number; width: number; height: number }): OfVec3;
  cameraToWorld(CameraXYZ: { x: number; y: number; z?: number }): OfVec3;
  /** Draw a visual representation of the camera's frustum */
  drawFrustum(viewport: { x: number; y: number; width: number; height: number }): this;
  drawFrustum(): this;
  /** A copy with the same view and parent. The copy of an EasyCam does not react to the mouse. */
  clone(): OfCamera;
  /** Same as tiltDeg(). */
  tilt(degrees: number): this;
  /** Same as panDeg(). */
  pan(degrees: number): this;
  /** Same as rollDeg(). */
  roll(degrees: number): this;
  /** Same as resetTransform(). For an EasyCam, this also resets the target. */
  reset(): this;
}
interface OfCameraConstructor {
  new(): OfCamera;
}
  // END generated ofCamera

  // BEGIN generated ofEasyCam
interface OfEasyCam extends OfCamera {
  /** Reset the camera position and orientation. */
  reset(): this;
  /** Set the camera's target. */
  setTarget(target: { x: number; y: number; z?: number }): this;
  /** Set the camera's target. */
  setTarget(target: OfNode): this;
  /** Get the camera's target node reference. */
  getTarget(): OfNode;
  /** Set the camera's distance to the target. */
  setDistance(distance: number): this;
  /** Get the distance to the target. */
  getDistance(): number;
  /** Set the camera's drag coefficient. */
  setDrag(drag: number): this;
  /** Get the camera's drag coefficient. */
  getDrag(): number;
  /** Enable or disable camera autodistance. */
  setAutoDistance(bAutoDistance: boolean): this;
  /** Set the input sensitivity of the rotation. */
  setRotationSensitivity(x: number, y: number, z: number): this;
  setRotationSensitivity(sensitivity: { x: number; y: number; z?: number }): this;
  /** Set the input sensitivity of the translation. */
  setTranslationSensitivity(x: number, y: number, z: number): this;
  setTranslationSensitivity(sensitivity: { x: number; y: number; z?: number }): this;
  /** Set the key used to switch between camera rotation and translation. */
  setTranslationKey(key: string): this;
  /** Get the current translation key code. */
  getTranslationKey(): string;
  /** Enable mouse camera control. */
  enableMouseInput(): this;
  /** Disable mouse camera control. */
  disableMouseInput(): this;
  /** Determine if mouse camera control is enabled. */
  getMouseInputEnabled(): boolean;
  /** Enable the mouse's middle button for camera control. */
  enableMouseMiddleButton(): this;
  /** Disable the mouse's middle button for camera control. */
  disableMouseMiddleButton(): this;
  /** Determine if the middle mouse button is enabled. */
  getMouseMiddleButtonEnabled(): boolean;
  setRelativeYAxis(relative?: boolean): this;
  getRelativeYAxis(): boolean;
  setUpAxis(up: { x: number; y: number; z?: number }): this;
  getUpAxis(): OfVec3;
  enableInertia(): this;
  disableInertia(): this;
  getInertiaEnabled(): boolean;
  setControlArea(controlArea: { x: number; y: number; width: number; height: number }): this;
  clearControlArea(): this;
  getControlArea(): OfRect;
  addInteraction(type: 0 | 1 | 2 | 3 | 4, mouseButton: number, key?: number): this;
  removeInteraction(type: 0 | 1 | 2 | 3 | 4, mouseButton: number, key?: number): this;
  hasInteraction(type: 0 | 1 | 2 | 3 | 4, mouseButton: number, key?: number): boolean;
  removeAllInteractions(): this;
}
interface OfEasyCamConstructor {
  new(): OfEasyCam;
  readonly TRANSFORM_NONE: 0;
  readonly TRANSFORM_ROTATE: 1;
  readonly TRANSFORM_TRANSLATE_XY: 2;
  readonly TRANSFORM_TRANSLATE_Z: 3;
  readonly TRANSFORM_SCALE: 4;
}
  // END generated ofEasyCam

  // BEGIN generated ofLight
interface OfLight extends OfNode {
  setup(): this;
  enable(): this;
  disable(): this;
  getIsEnabled(): boolean;
  setDirectional(): this;
  getIsDirectional(): boolean;
  setSpotlight(spotCutOff?: number, exponent?: number): this;
  getIsSpotlight(): boolean;
  setSpotlightCutOff(spotCutOff: number): this;
  getSpotlightCutOff(): number;
  setSpotConcentration(exponent: number): this;
  getSpotConcentration(): number;
  setPointLight(): this;
  getIsPointLight(): boolean;
  setAttenuation(constant?: number, linear?: number, quadratic?: number): this;
  getAttenuationConstant(): number;
  getAttenuationLinear(): number;
  getAttenuationQuadratic(): number;
  setAreaLight(width: number, height: number): this;
  getIsAreaLight(): boolean;
  getType(): number;
  setAmbientColor(c: { r: number; g: number; b: number; a?: number }): this;
  setDiffuseColor(c: { r: number; g: number; b: number; a?: number }): this;
  setSpecularColor(c: { r: number; g: number; b: number; a?: number }): this;
  getAmbientColor(): OfColor;
  getDiffuseColor(): OfColor;
  getSpecularColor(): OfColor;
  getLightID(): number;
  shouldRenderShadowDepthPass(): boolean;
  getNumShadowDepthPasses(): number;
  beginShadowDepthPass(): boolean;
  beginShadowDepthPass(aPassIndex: number): boolean;
  endShadowDepthPass(): boolean;
  endShadowDepthPass(aPassIndex: number): boolean;
  /** Another light with the same settings, transform and parent. */
  clone(): OfLight;
  /** The settings of the shadow, which is off by default. */
  getShadow(): OfShadow;
  /** Calls draw() for every pass of the depth map, or not at all if there is no shadow. */
  renderShadow(draw: () => void): this;
}
interface OfLightConstructor {
  new(): OfLight;
}
  // END generated ofLight

/** Colors use 0 to 255. Higher values are possible, such as for bright emissive colors. */
interface OfMaterialSettings {
  diffuse?: { r: number; g: number; b: number; a?: number };
  /** Not for PBR. */
  ambient?: { r: number; g: number; b: number; a?: number };
  /** Not for PBR. */
  specular?: { r: number; g: number; b: number; a?: number };
  emissive?: { r: number; g: number; b: number; a?: number };
  /** Not for PBR. */
  shininess?: number;
  /** Default true if there is a setting that only PBR materials use, otherwise false. */
  isPbr?: boolean;
  /** From 0 to 1. */
  metallic?: number;
  /** From 0 to 1. */
  roughness?: number;
  /** From 0 to 1. */
  reflectance?: number;
  clearCoatEnabled?: boolean;
  clearCoatStrength?: number;
  clearCoatRoughness?: number;
  displacementStrength?: number;
  displacementNormalsStrength?: number;
  normalGeomToNormalMapMix?: number;
  texCoordScale?: { x: number; y: number };
  /** GLSL code with a function vec4 postFragment(vec4 localColor) that returns the final color. */
  postFragment?: string;
}

  // BEGIN generated ofMaterial
interface OfMaterial {
  /** is this material pbr. Setting PBR functions or textures will automatically set the material to pbr. */
  isPBR(): boolean;
  /** enable or disable PBR for this material. Default is disabled. */
  setPBR(ab: boolean): this;
  /** setup using settings struct */
  setup(settings: OfMaterialSettings): this;
  /** override the default main shader functions for vert or frag shader. (PBR) */
  setShaderMain(aShaderSrc: string, atype: 35633 | 35632, skey: string): this;
  /** override the default depth main shader functions for vertex, ie for correct shadows if */
  setDepthShaderMain(aShaderSrc: string, skey: string): this;
  /** used by shadows to determine if this material has a unique depth shader. */
  hasDepthShader(): boolean;
  /** Set all material colors: reflectance type */
  setColors(oDiffuse: { r: number; g: number; b: number; a?: number }, oAmbient: { r: number; g: number; b: number; a?: number }, oSpecular: { r: number; g: number; b: number; a?: number }, emissive: { r: number; g: number; b: number; a?: number }): this;
  /** Set the diffuse reflectance. (Phong, PBR) */
  setDiffuseColor(oDiffuse: { r: number; g: number; b: number; a?: number }): this;
  /** Set the ambient reflectance. (Phong) */
  setAmbientColor(oAmbient: { r: number; g: number; b: number; a?: number }): this;
  /** Set the specular reflectance. (Phong) */
  setSpecularColor(oSpecular: { r: number; g: number; b: number; a?: number }): this;
  /** Set the emitted light intensity. (Phong, PBR) */
  setEmissiveColor(oEmmisive: { r: number; g: number; b: number; a?: number }): this;
  /** Set the specular exponent. (Phong) */
  setShininess(nShininess: number): this;
  /** set the tex coord scale used in the shader. (Phong, PBR) */
  setTexCoordScale(xscale: number, yscale: number): this;
  /** load a texture that is stored in the material. Check which textures are PBR using isPBRTexture(ofMaterialTextureType) */
  loadTexture(aMaterialTextureType: number, apath: string): boolean;
  loadTexture(aMaterialTextureType: number, apath: string, mirrorY: boolean): boolean;
  /** retrieve if a texture is available and valid internally, created using the loadTexture() function. */
  hasLoadedTexture(aMaterialTextureType: number): boolean;
  /** retrieve a texture that was loaded with loadTexture. */
  getLoadedTexture(aMaterialTextureType: number): OfTexture | null;
  /** check if texture is PBR only. */
  isPBRTexture(aMaterialTextureType: number): boolean;
  /** set additonal textures to use in the shader. If texture is PBR only, will set material to PBR. */
  setTexture(aMaterialTextureType: number, aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a diffuse texture. (Phong, PBR). */
  setDiffuseTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a specular map texture. (Phong) */
  setSpecularTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set an ambient light texture. (Phong) */
  setAmbientTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set an emissive texture. (Phong, PBR) */
  setEmissiveTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a normal texture. (Phong, PBR) */
  setNormalTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set an occlusion texture. (Phong, PBR) */
  setOcclusionTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** remove texture to use in the shader. */
  removeTexture(aMaterialTextureType: number): this;
  /** set an occlusion, roughness, metallic texture. (PBR) */
  setAoRoughnessMetallicTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a roughness, metallic texture. (PBR) */
  setRoughnessMetallicTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a roughness texture. (PBR) */
  setRoughnessTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a metallic texture. (PBR) */
  setMetallicTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a vertex displacement texture. (PBR) */
  setDisplacementTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set a clear coat texture. (PBR) */
  setClearCoatTexture(aTex: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  /** set metalness. (PBR) */
  setMetallic(ametallic: number): this;
  /** set roughness. (PBR) */
  setRoughness(aroughness: number): this;
  /** set reflectance - only applies to dielectrics, ie, non metals. (PBR) */
  setReflectance(areflectance: number): this;
  /** set clear coat. Disabled by default. (PBR) */
  setClearCoatEnabled(ab: boolean): this;
  /** set clear coat strength. Must call setClearCoatEnabled(true) to take effect. (PBR) */
  setClearCoatStrength(astrength: number): this;
  /** set clear coat roughness. Must call setClearCoatEnabled(true) to take effect. (PBR) */
  setClearCoatRoughness(aroughness: number): this;
  /** amount of vertex displacement. Must have set OF_MATERIAL_TEXTURE_DISPLACEMENT to take effect. (PBR) */
  setDisplacementStrength(astrength: number): this;
  /** offset strength to calculate normals for vertex displacement. (PBR) */
  setDisplacementNormalsStrength(astrength: number): this;
  /** percent to mix between geometry normal and normal map normal / displacement normal. (PBR) */
  setNormalGeomToNormalMapMix(astrength: number): this;
  getDiffuseColor(): OfColor;
  getAmbientColor(): OfColor;
  getSpecularColor(): OfColor;
  getEmissiveColor(): OfColor;
  getShininess(): number;
  getMetallic(): number;
  getRoughness(): number;
  getReflectance(): number;
  isClearCoatEnabled(): boolean;
  getClearCoatStrength(): number;
  getClearCoatRoughness(): number;
  getDisplacementStrength(): number;
  getDisplacementNormalsStrength(): number;
  getNormalGeomToNormalMapMix(): number;
  begin(): this;
  end(): this;
  /** set custom uniforms to be used by the shader. as of 0.12.0 onwards these are added to the fragment shader header */
  setCustomUniform1f(name: string, value: number): this;
  setCustomUniform2f(name: string, value: { x: number; y: number }): this;
  setCustomUniform3f(name: string, value: { x: number; y: number; z: number }): this;
  setCustomUniform4f(name: string, value: { x: number; y: number; z: number; w: number }): this;
  setCustomUniformMatrix4f(name: string, value: readonly number[] | Float32Array): this;
  setCustomUniformMatrix3f(name: string, value: readonly number[] | Float32Array): this;
  setCustomUniform1i(name: string, value: number): this;
  setCustomUniform2i(name: string, value: { x: number; y: number }): this;
  setCustomUniform3i(name: string, value: { x: number; y: number; z: number }): this;
  setCustomUniform4i(name: string, value: { x: number; y: number; z: number; w: number }): this;
  setCustomUniformTexture(name: string, value: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber): this;
  removeCustomUniformTexture(name: string): boolean;
  hasTexture(aMaterialTextureType: number): boolean;
  addShaderDefine(aDefineName: string): this;
  addShaderDefine(aDefineName: string, aDefineValue: string): this;
  removeShaderDefine(aDefineName: string): boolean;
  /** string holding all of the defines added to the shader. (Phong, PBR) */
  getDefinesString(): string;
  setCustomShader(aCustomShader: OfShader | null): this;
  clone(): OfMaterial;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** The current settings, which setup() accepts. */
  getSettings(): Required<OfMaterialSettings>;
}
interface OfMaterialConstructor {
  new(): OfMaterial;
  /** get the shader uniform name for the material texture type. */
  getUniformName(aMaterialTextureType: number): string;
  getTextureTypeAsString(aMaterialTextureType: number): string;
  isPBRSupported(): boolean;
}
interface OfMaterialConstants {
  readonly MATERIAL_TEXTURE_DIFFUSE: 1;
  readonly MATERIAL_TEXTURE_SPECULAR: 2;
  readonly MATERIAL_TEXTURE_AMBIENT: 3;
  readonly MATERIAL_TEXTURE_EMISSIVE: 4;
  readonly MATERIAL_TEXTURE_NORMAL: 5;
  readonly MATERIAL_TEXTURE_OCCLUSION: 6;
  readonly MATERIAL_TEXTURE_AO_ROUGHNESS_METALLIC: 7;
  readonly MATERIAL_TEXTURE_ROUGHNESS_METALLIC: 8;
  readonly MATERIAL_TEXTURE_ROUGHNESS: 9;
  readonly MATERIAL_TEXTURE_METALLIC: 10;
  readonly MATERIAL_TEXTURE_DISPLACEMENT: 11;
  readonly MATERIAL_TEXTURE_CLEARCOAT: 12;
  readonly MATERIAL_TEXTURE_CLEARCOAT_ROUGHNESS: 13;
  readonly MATERIAL_TEXTURE_CLEARCOAT_INTENSITY_ROUGHNESS: 14;
  readonly MATERIAL_TEXTURE_CLEARCOAT_NORMAL: 15;
}
  // END generated ofMaterial

  // BEGIN generated ofShadow
interface OfShadow {
  /** Get the enabled state. */
  getIsEnabled(): boolean;
  /** Set the enabled state. */
  setEnabled(ab: boolean): this;
  /** Get the near clip. */
  getNearClip(): number;
  /** Get the far clip. */
  getFarClip(): number;
  /** Set the near clip. */
  setNearClip(anear: number): this;
  /** Set the far clip. */
  setFarClip(afar: number): this;
  /** Is multi pass rendering enabled for point lights. */
  isMultiCubeFacePass(): boolean;
  isSingleOmniPass(): boolean;
  /** Set omni pass render for point lights. Cube maps are rendered for point lights. */
  setSingleOmniPass(ab: boolean): this;
  /** Get number of shadow depth pases, 1 or 6 point lights without single omni pass. */
  getNumShadowDepthPasses(): number;
  /** Get the depth map width for this shadow type. */
  getDepthMapWidth(): number;
  /** Get the depth map height for this shadow type. */
  getDepthMapHeight(): number;
  /** Set the shadow type, the fidelity of the shadow. */
  setDirectionalBounds(aWorldWidth: number, aWorldHeight: number): this;
  /** Set the shadow type, the fidelity of the shadow. */
  setShadowType(atype: 0 | 1 | 2 | 3): this;
  /** Is culling of triangles enabled. Change the winding order using setFrontFaceWindingOrder() */
  isCullingEnabled(): boolean;
  /** Is culling of triangles enabled. Change the winding order using setFrontFaceWindingOrder() */
  setCullingEnabled(ab: boolean): this;
  /** Get winding order of front faces used for culling. */
  getFrontFaceWindingOrder(): number;
  /** Set winding order of front faces used for culling. */
  setFrontFaceWindingOrder(aw: 2304 | 2305): this;
  /** Get the strength of the shadow. */
  getStrength(): number;
  /** Set the strength of the shadow, higher values yield darker results. */
  setStrength(astrength: number): this;
  /** Get the bias of the shadow depth sampling. */
  getBias(): number;
  /** Set the bias of the shadow depth sampling, helpful for reducing shadow acne. */
  setBias(abias: number): this;
  /** Get the bias the shadow depth sampling along the normal by this amount. */
  getNormalBias(): number;
  /** Bias the shadow depth sampling along the normal by this amount. */
  setNormalBias(abias: number): this;
  /** Get the sample radius which the shadow is sampled around a disk. */
  getSampleRadius(): number;
  /** Set the sample radius which the shadow is sampled around a disk. */
  setSampleRadius(aradius: number): this;
  /** Draw the bounds of the shadow. Helpful for determing if the area of interest */
  drawFrustum(): this;
  /** Get the ofShadowType as a string representation. */
  getShadowTypeAsString(): string;
}
interface OfShadowConstructor {
  getNumTotalPossibleShadows(aLightType: 0 | 1 | 2 | 3): number;
  /** Set the depth map resolution, default is 1024 and 512 for OPENGL_ES. */
  setDepthMapResolution(aLightType: 0 | 1 | 2 | 3, ares: number): this;
  setDepthMapResolution(aLightType: 0 | 1 | 2 | 3, awidth: number, aheight: number): this;
  /** Determine if any shadow is active. */
  hasActiveShadows(): boolean;
  enableAllShadows(): this;
  disableAllShadows(): this;
  setAllShadowTypes(atype: 0 | 1 | 2 | 3): this;
  setAllShadowDepthResolutions(awidth: number, aheight: number): this;
  setAllShadowBias(bias: number): this;
  setAllShadowNormalBias(normalBias: number): this;
  setAllShadowSampleRadius(sampleRadius: number): this;
  areShadowsSupported(): boolean;
}
interface OfShadowConstants {
  readonly SHADOW_TYPE_HARD: 0;
  readonly SHADOW_TYPE_PCF_LOW: 1;
  readonly SHADOW_TYPE_PCF_MED: 2;
  readonly SHADOW_TYPE_PCF_HIGH: 3;
  readonly GL_CW: 2304;
  readonly GL_CCW: 2305;
}
  // END generated ofShadow

  // BEGIN generated ofCubeMap
interface OfCubeMapSettings {
  /** A panorama with a ratio of 2:1. Only .hdr and .exr files light materials. */
  filePath: string;
  cacheDirectory?: string;
  overwriteCache?: boolean;
  useCache?: boolean;
  flipVertically?: boolean;
  useMaximumPrecision?: boolean;
  resolution?: number;
  irradianceRes?: number;
  preFilterRes?: number;
}
interface OfCubeMap {
  load(apath: string, aFaceResolution: number, aBFlipY?: boolean): boolean;
  load(apath: string, aFaceResolution: number, aBFlipY: boolean, aIrradianceRes: number, aPreFilterRes: number): boolean;
  load(aSettings: OfCubeMapSettings): boolean;
  /** Clear the GL textures. */
  clear(): this;
  /** Calls drawCubeMap(); */
  draw(): this;
  /** Render the cube map. */
  drawCubeMap(): this;
  /** Render the irradiance map. */
  drawIrradiance(): this;
  /** Render prefilted map. */
  drawPrefilteredCube(aRoughness: number): this;
  isEnabled(): boolean;
  setEnabled(ab: boolean): this;
  hasCubeMap(): boolean;
  hasPrefilteredMap(): boolean;
  hasIrradianceMap(): boolean;
  getFaceResolution(): number;
  /** Does this platform support HDR. */
  doesSupportHdr(): boolean;
  /** Is this cube map HDR. */
  isHdr(): boolean;
  /** Are the textures GL_RGB16F. */
  isMediumPrecision(): boolean;
  /** Set the exposure of the cube map. */
  setExposure(aExposure: number): this;
  /** Get the exposure of the cube map. */
  getExposure(): number;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
}
interface OfCubeMapConstructor {
  new(): OfCubeMap;
}
  // END generated ofCubeMap

  // BEGIN generated ofFile
interface OfFile {
  open(path: string, mode?: 0 | 1 | 2 | 3 | 4, binary?: boolean): boolean;
  openFromCWD(path: string, mode?: 0 | 1 | 2 | 3 | 4, binary?: boolean): boolean;
  changeMode(mode: 0 | 1 | 2 | 3 | 4, binary?: boolean): boolean;
  close(): this;
  create(): boolean;
  create(path: string): boolean;
  exists(): boolean;
  path(): string;
  getExtension(): string;
  getFileName(): string;
  getBaseName(): string;
  getEnclosingDirectory(): string;
  getAbsolutePath(): string;
  canRead(): boolean;
  canWrite(): boolean;
  canExecute(): boolean;
  isFile(): boolean;
  isLink(): boolean;
  isDirectory(): boolean;
  isDevice(): boolean;
  isHidden(): boolean;
  setWriteable(writeable?: boolean): this;
  setReadable(readable?: boolean): this;
  setExecutable(executable?: boolean): this;
  copyTo(path: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  moveTo(path: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  renameTo(path: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  remove(recursive?: boolean): boolean;
  getSize(): number;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** Read the bytes from the current position to the end, or null if the file is not open for reading. */
  readToBuffer(): Uint8Array | null;
  /** Read UTF-8 text from the current position to the end, or null if the file is not open for reading. */
  readString(): string | null;
  /** Read a line without its line ending, or null at the end of the file. */
  readLine(): string | null;
  /** Write bytes or UTF-8 text at the current position. */
  writeFromBuffer(data: string | Uint8Array | Uint8ClampedArray | ArrayBuffer): boolean;
}
interface OfFileConstructor {
  new(): OfFile;
  new(path: string, mode?: 0 | 1 | 2 | 3 | 4, binary?: boolean): OfFile;
  copyFromTo(from: string, to: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  moveFromTo(from: string, to: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  doesFileExist(path: string, relativeToData?: boolean): boolean;
  removeFile(path: string, relativeToData?: boolean): boolean;
  readonly Reference: 0;
  readonly ReadOnly: 1;
  readonly WriteOnly: 2;
  readonly ReadWrite: 3;
  readonly Append: 4;
}
  // END generated ofFile

  // BEGIN generated ofDirectory
interface OfDirectory {
  open(path: string): this;
  openFromCWD(path: string): this;
  close(): this;
  create(recursive?: boolean): boolean;
  exists(): boolean;
  path(): string;
  getAbsolutePath(): string;
  canRead(): boolean;
  canWrite(): boolean;
  canExecute(): boolean;
  isDirectory(): boolean;
  isHidden(): boolean;
  setWriteable(writeable?: boolean): this;
  setReadable(readable?: boolean): this;
  setExecutable(executable?: boolean): this;
  setShowHidden(showHidden: boolean): this;
  copyTo(path: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  moveTo(path: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  renameTo(path: string, relativeToData?: boolean, overwrite?: boolean): boolean;
  remove(recursive: boolean): boolean;
  allowExt(extension: string): this;
  listDir(path: string): number;
  listDir(): number;
  getOriginalDirectory(): string;
  getName(position: number): string;
  getPath(position: number): string;
  getFile(position: number, mode?: 0 | 1 | 2 | 3 | 4, binary?: boolean): OfFile;
  getFiles(): OfFile[];
  getShowHidden(): boolean;
  reset(): this;
  sort(mode?: 0 | 1 | 2): this;
  sortByDate(): this;
  getSorted(): OfDirectory;
  size(): number;
  clone(): OfDirectory;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** Iterate over getFiles(). */
  [Symbol.iterator](): Iterator<OfFile>;
}
interface OfDirectoryConstructor {
  new(): OfDirectory;
  new(path: string): OfDirectory;
  createDirectory(dirPath: string, relativeToData?: boolean, recursive?: boolean): boolean;
  isDirectoryEmpty(dirPath: string, relativeToData?: boolean): boolean;
  doesDirectoryExist(dirPath: string, relativeToData?: boolean): boolean;
  removeDirectory(path: string, deleteIfNotEmpty: boolean, relativeToData?: boolean): boolean;
  readonly SORT_FAST: 0;
  readonly SORT_NATURAL: 1;
  readonly SORT_BY_DATE: 2;
}
  // END generated ofDirectory

interface OfFilePath {
  // BEGIN generated ofFilePath
  getFileExt(filename: string): string;
  removeExt(filename: string): string;
  addLeadingSlash(path: string): string;
  addTrailingSlash(path: string): string;
  removeTrailingSlash(path: string): string;
  getPathForDirectory(path: string): string;
  getAbsolutePath(path: string, relativeToData?: boolean): string;
  isAbsolute(path: string): boolean;
  getFileName(filePath: string): string;
  getBaseName(filePath: string): string;
  getEnclosingDirectory(filePath: string, relativeToData?: boolean): string;
  createEnclosingDirectory(filePath: string, relativeToData?: boolean, recursive?: boolean): boolean;
  getCurrentWorkingDirectory(): string;
  join(path1: string, path2: string): string;
  getCurrentExePath(): string;
  getCurrentExeDir(): string;
  getAppName(strip_debug?: boolean): string;
  getUserHomeDir(): string;
  makeRelative(from: string, to: string): string;
  // END generated ofFilePath
}

  // BEGIN generated ofParameter
/** What scripts may pass to set a value of type T. */
type OfParameterInput<T> = T extends OfColor ? { r: number; g: number; b: number; a?: number } : T extends OfRect ? { x: number; y: number; width: number; height: number } :
  T extends OfVec3 ? { x: number; y: number; z?: number } : T extends OfVec2 ? { x: number; y: number } : T;
interface OfParameter<T = any> {
  get(): T;
  setName(name: string): this;
  getName(): string;
  getMin(): T;
  getMax(): T;
  getInit(): T;
  enableEvents(): this;
  disableEvents(): this;
  isSerializable(): boolean;
  isReadOnly(): boolean;
  valueType(): string;
  set(value: OfParameterInput<T>): this;
  set(name: string, value: OfParameterInput<T>): this;
  set(name: string, value: OfParameterInput<T>, min: OfParameterInput<T>, max: OfParameterInput<T>): this;
  setWithoutEventNotifications(value: OfParameterInput<T>): this;
  setMin(min: OfParameterInput<T>): this;
  setMax(max: OfParameterInput<T>): this;
  setInit(init: OfParameterInput<T>): this;
  isInit(): boolean;
  reInit(): this;
  setSerializable(serializable: boolean): this;
  getFirstParent(): OfParameterGroup | null;
  getNumListeners(): number;
  getEscapedName(): string;
  getGroupHierarchyNames(): string[];
  isReferenceTo(other: OfParameter<any>): boolean;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** The value, so that `radius * 2` works. */
  valueOf(): T;
  /** Call the listeners of a parameter without a value. */
  trigger(): this;
  toString(): string;
  /** Set the value from the text of toString(). */
  fromString(text: string): this;
  /** Call a function after every change, also by a user interface. It keeps the parameter alive. */
  addListener(listener: (value: T, parameter: OfParameter<T>) => void): this;
  removeListener(listener: (value: T, parameter: OfParameter<T>) => void): this;
}
interface OfParameterConstructor {
  /** A parameter without a value, such as a button. */
  new(name: string): OfParameter<void>;
  new(name: string, value: number, min?: number, max?: number): OfParameter<number>;
  new(name: string, value: boolean): OfParameter<boolean>;
  new(name: string, value: string): OfParameter<string>;
  new(name: string, value: { r: number; g: number; b: number; a?: number }, min?: { r: number; g: number; b: number; a?: number }, max?: { r: number; g: number; b: number; a?: number }): OfParameter<OfColor>;
  new(name: string, value: { x: number; y: number; width: number; height: number }, min?: { x: number; y: number; width: number; height: number }, max?: { x: number; y: number; width: number; height: number }): OfParameter<OfRect>;
  new(name: string, value: { x: number; y: number; z: number }, min?: { x: number; y: number; z: number }, max?: { x: number; y: number; z: number }): OfParameter<OfVec3>;
  new(name: string, value: { x: number; y: number }, min?: { x: number; y: number }, max?: { x: number; y: number }): OfParameter<OfVec2>;
  /** A parameter for whole numbers. */
  int(name: string, value?: number, min?: number, max?: number): OfParameter<number>;
}
  // END generated ofParameter

  // BEGIN generated ofParameterGroup
interface OfParameterGroup {
  valueType(): string;
  remove(index: number): this;
  remove(name: string): this;
  clear(): this;
  isInit(): boolean;
  reInit(): this;
  size(): number;
  getName(position: number): string;
  getName(): string;
  getType(position: number): string;
  getPosition(name: string): number;
  setName(name: string): this;
  getEscapedName(): string;
  toString(): string;
  contains(name: string): boolean;
  setSerializable(serializable: boolean): this;
  isSerializable(): boolean;
  isReadOnly(): boolean;
  getGroupHierarchyNames(): string[];
  isReferenceTo(other: OfParameterGroup): boolean;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** Add parameters and other groups. Their names must differ. */
  add(...items: (OfParameter | OfParameterGroup)[]): this;
  remove(item: OfParameter | OfParameterGroup): this;
  /** Get a parameter or group by name or position, or null. */
  get(item: string | number): any;
  [Symbol.iterator](): Iterator<OfParameter | OfParameterGroup>;
  /** Call a function after every change of a parameter in this group or a group inside it. */
  addListener(listener: (parameter: OfParameter, group: OfParameterGroup) => void): this;
  removeListener(listener: (parameter: OfParameter, group: OfParameterGroup) => void): this;
}
interface OfParameterGroupConstructor {
  new(name?: string, ...items: (OfParameter | OfParameterGroup)[]): OfParameterGroup;
}
  // END generated ofParameterGroup

  // BEGIN generated ofXmlAttribute
interface OfXmlAttribute {
  getValue(): string;
  setName(name: string): this;
  getName(): string;
  getIntValue(): number;
  getUintValue(): number;
  getFloatValue(): number;
  getDoubleValue(): number;
  getBoolValue(): boolean;
  getNextAttribute(): OfXmlAttribute | null;
  getPreviousAttribute(): OfXmlAttribute | null;
  set(value: string | number | boolean): this;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
}
interface OfXmlAttributeConstructor {
}
  // END generated ofXmlAttribute

  // BEGIN generated ofXml
interface OfXml {
  load(file: string): boolean;
  parse(xmlStr: string): boolean;
  save(file: string): boolean;
  clear(): this;
  toString(indent?: string): string;
  getChild(name: string): OfXml | null;
  getChildren(): OfXml[];
  getChildren(name: string): OfXml[];
  appendChild(xml: OfXml): OfXml;
  appendChild(name: string): OfXml;
  prependChild(xml: OfXml): OfXml;
  prependChild(name: string): OfXml;
  removeChild(node: OfXml): boolean;
  removeChild(name: string): boolean;
  insertChildAfter(name: string, after: OfXml): OfXml;
  insertChildBefore(name: string, before: OfXml): OfXml;
  getNextSibling(): OfXml | null;
  getNextSibling(name: string): OfXml | null;
  getPreviousSibling(): OfXml | null;
  getPreviousSibling(name: string): OfXml | null;
  getFirstChild(): OfXml | null;
  getLastChild(): OfXml | null;
  getParent(): OfXml | null;
  getAttribute(name: string): OfXmlAttribute | null;
  getAttributes(): OfXmlAttribute[];
  getFirstAttribute(): OfXmlAttribute | null;
  getLastAttribute(): OfXmlAttribute | null;
  appendAttribute(name: string): OfXmlAttribute;
  prependAttribute(name: string): OfXmlAttribute;
  removeAttribute(name: string): boolean;
  removeAttribute(attr: OfXmlAttribute): boolean;
  setAttribute(name: string, value: string | number | boolean): OfXmlAttribute;
  findFirst(path: string): OfXml | null;
  find(path: string): OfXml[];
  getValue(): string;
  getName(): string;
  set(value: string | number | boolean): this;
  setName(name: string): this;
  getIntValue(): number;
  getUintValue(): number;
  getFloatValue(): number;
  getDoubleValue(): number;
  getBoolValue(): boolean;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
}
interface OfXmlConstructor {
  new(): OfXml;
}
  // END generated ofXml

  // BEGIN generated ofSerial
interface OfSerial {
  /** Returns a vector of ofSerialDeviceInfo instances with the */
  getDeviceList(): OfSerialDevice[];
  /** Attempts to setup the first available device at a baud rate of 9600. */
  setup(): boolean;
  /** Opens the serial port, with the given name and baud rate. */
  setup(portName: string, baudrate: number): boolean;
  /** Opens the serial port based on the order in which is listed and */
  setup(deviceNumber: number, baudrate: number): boolean;
  isInitialized(): boolean;
  /** Closes the connection to the serial device. */
  close(): this;
  /** The available method is useful when you want to know how many bytes */
  available(): number;
  /** Reads and returns a single byte from the requested device. */
  readByte(): number;
  /** Writes a single byte to the connected serial device. */
  writeByte(singleByte: number): boolean;
  /** Clears data from one or both of the serial buffers. */
  flush(flushIn?: boolean, flushOut?: boolean): this;
  /** Drain is only available on OSX and Linux and is very similar to */
  drain(): this;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** The default baud rate is 9600. */
  setup(port: string | number): boolean;
  /** Same as getDeviceList(). */
  listDevices(): OfSerialDevice[];
  /** Read the available bytes, up to length. Empty if there are none. */
  readBytes(length?: number): Uint8Array;
  /** Read the available bytes as UTF-8, up to length. The default is 256. */
  readString(length?: number): string;
  /** Read a line without its line ending, or null if no complete line has arrived. */
  readLine(): string | null;
  /** Returns the number of written bytes or of.SERIAL_ERROR. */
  writeBytes(data: Uint8Array | Uint8ClampedArray | readonly number[]): number;
  /** Write text as UTF-8. */
  writeString(text: string): this;
}
interface OfSerialConstructor {
  new(): OfSerial;
}
  // END generated ofSerial

  // BEGIN generated ofVec2
interface OfVec2 {
  x: number; y: number;
  add(v: { x: number; y: number }): OfVec2;
  sub(v: { x: number; y: number }): OfVec2;
  mul(s: number): OfVec2;
  div(s: number): OfVec2;
  dot(v: { x: number; y: number }): number;
  length(): number;
  lengthSquared(): number;
  normalize(): OfVec2;
  distance(v: { x: number; y: number }): number;
  lerp(v: { x: number; y: number }, t: number): OfVec2;
  rotate(deg: number): OfVec2;
  /** The direction in degrees, where the x axis is 0. */
  angle(): number;
  set(x: number, y: number): this;
  set(v: { x: number; y: number }): this;
  clone(): OfVec2;
  toArray(): [number, number];
  toString(): string;
  /** Returns true if each component is *close enough* to its corresponding */
  match(vec: { x: number; y: number }, tolerance?: number): boolean;
  /** Determine if two vectors are aligned */
  isAligned(vec: { x: number; y: number }, tolerance?: number): boolean;
  /** Determine if two vectors are aligned with tolerance in radians */
  isAlignedRad(vec: { x: number; y: number }, tolerance?: number): boolean;
  /** Determine if two vectors are aligned */
  align(vec: { x: number; y: number }, tolerance?: number): boolean;
  /** Determine if two vectors are aligned with tolerance in radians */
  alignRad(vec: { x: number; y: number }, tolerance?: number): boolean;
  getScaled(length: number): OfVec2;
  /** Returns a new vector that is the result of rotating this vector */
  getRotated(angle: number): OfVec2;
  /** Returns a new vector that is the result of rotating this vector */
  getRotated(angle: number, pivot: { x: number; y: number }): OfVec2;
  /** Returns a new vector that is the result of rotating this vector */
  getRotatedRad(angle: number): OfVec2;
  /** Returns a new vector that is the result of rotating this vector */
  getRotatedRad(angle: number, pivot: { x: number; y: number }): OfVec2;
  /** Get vector mapped to new coordinate system */
  getMapped(origin: { x: number; y: number }, vx: { x: number; y: number }, vy: { x: number; y: number }): OfVec2;
  /** Distance between two points squared. */
  squareDistance(pnt: { x: number; y: number }): number;
  /** Linear interpolation */
  getInterpolated(pnt: { x: number; y: number }, p: number): OfVec2;
  /** Calculate and return the midpoint between this vector and pnt. */
  getMiddle(pnt: { x: number; y: number }): OfVec2;
  /** Returns a normalized copy of this vector. */
  getNormalized(): OfVec2;
  /** Get vector limited by length */
  getLimited(max: number): OfVec2;
  /** Calculate the angle to another vector in degrees */
  angle(vec: { x: number; y: number }): number;
  /** Calculate the angle to another vector in radians */
  angleRad(vec: { x: number; y: number }): number;
  /** Return the *normalized* ofVec2f that is perpendicular to this vector */
  getPerpendicular(): OfVec2;
}
interface OfVec2Constructor {
  new(x?: number, y?: number): OfVec2;
  new(v: { x: number; y: number }): OfVec2;
  fromAngle(deg: number, len?: number): OfVec2;
  zero(): OfVec2;
  one(): OfVec2;
}
  // END generated ofVec2

  // BEGIN generated ofVec3
interface OfVec3 {
  x: number; y: number; z: number;
  add(v: { x: number; y: number; z: number }): OfVec3;
  sub(v: { x: number; y: number; z: number }): OfVec3;
  mul(s: number): OfVec3;
  div(s: number): OfVec3;
  dot(v: { x: number; y: number; z: number }): number;
  cross(v: { x: number; y: number; z: number }): OfVec3;
  length(): number;
  lengthSquared(): number;
  normalize(): OfVec3;
  distance(v: { x: number; y: number; z: number }): number;
  lerp(v: { x: number; y: number; z: number }, t: number): OfVec3;
  set(x: number, y: number, z?: number): this;
  set(v: { x: number; y: number; z?: number }): this;
  clone(): OfVec3;
  xy(): OfVec2;
  toArray(): [number, number, number];
  toString(): string;
  /** Let you check if two vectors are similar given a tolerance threshold */
  match(vec: { x: number; y: number; z?: number }, tolerance?: number): boolean;
  isAligned(vec: { x: number; y: number; z?: number }, tolerance?: number): boolean;
  isAlignedRad(vec: { x: number; y: number; z?: number }, tolerance?: number): boolean;
  /** Returns 'true' if this vector is pointing in the same direction as */
  align(vec: { x: number; y: number; z?: number }, tolerance?: number): boolean;
  /** Returns 'true' if this vector is pointing in the same direction */
  alignRad(vec: { x: number; y: number; z?: number }, tolerance?: number): boolean;
  /** Return a new 'ofVec3f' that is the result of scaling this vector up or down so that it has */
  getScaled(length: number): OfVec3;
  /** Returns a new vector that is the result of rotating this vector */
  getRotated(angle: number, axis: { x: number; y: number; z?: number }): OfVec3;
  /** Returns a new vector that is the result of performing an Euler */
  getRotated(ax: number, ay: number, az: number): OfVec3;
  /** Returns a new vector that is the result of rotating this vector by */
  getRotated(angle: number, pivot: { x: number; y: number; z?: number }, axis: { x: number; y: number; z?: number }): OfVec3;
  /** Returns a new vector that is the result of rotating this vector by */
  getRotatedRad(angle: number, axis: { x: number; y: number; z?: number }): OfVec3;
  /** Returns a new vector that is the result of performing an Euler */
  getRotatedRad(ax: number, ay: number, az: number): OfVec3;
  /** Returns a new vector that is the result of rotating this vector by */
  getRotatedRad(angle: number, pivot: { x: number; y: number; z?: number }, axis: { x: number; y: number; z?: number }): OfVec3;
  /** Return a new 'ofVec3f' calculated by copying this vector and then mapping from */
  getMapped(origin: { x: number; y: number; z?: number }, vx: { x: number; y: number; z?: number }, vy: { x: number; y: number; z?: number }, vz: { x: number; y: number; z?: number }): OfVec3;
  /** Treats both this vector and 'pnt' as points in 3D space, and calculates and */
  squareDistance(pnt: { x: number; y: number; z?: number }): number;
  /** Perform a linear interpolation of this vector's position towards 'pnt' */
  getInterpolated(pnt: { x: number; y: number; z?: number }, p: number): OfVec3;
  /** Calculate and return the midpoint between this vector and 'pnt'. */
  getMiddle(pnt: { x: number; y: number; z?: number }): OfVec3;
  /** Return a normalized copy of this vector. */
  getNormalized(): OfVec3;
  /** Return a copy of this vector with its length (magnitude) restricted to a */
  getLimited(max: number): OfVec3;
  /** Calculate and return the coplanar angle in degrees between this vector */
  angle(vec: { x: number; y: number; z?: number }): number;
  /** Calculate and return the coplanar angle in radians between this */
  angleRad(vec: { x: number; y: number; z?: number }): number;
  /** Construct a plane using this vector and 'vec' (by finding the plane that both */
  getPerpendicular(vec: { x: number; y: number; z?: number }): OfVec3;
  /** Returns the cross product (vector product) of this vector and 'vec'. This is a */
  getCrossed(vec: { x: number; y: number; z?: number }): OfVec3;
}
interface OfVec3Constructor {
  new(x?: number, y?: number, z?: number): OfVec3;
  new(v: { x: number; y: number; z?: number }): OfVec3;
  zero(): OfVec3;
  one(): OfVec3;
}
  // END generated ofVec3

  // BEGIN generated ofColor
interface OfColor {
  r: number; g: number; b: number; a: number;
  /** Set an ofColor_ by using RGB values. */
  set(red: number, green: number, blue: number, alpha?: number): this;
  /** Set a grayscale ofColor_ by specifying a single number. */
  set(gray: number, alpha?: number): this;
  /** Set an ofColor_ from an existing ofColor_. */
  set(color: { r: number; g: number; b: number; a?: number }): this;
  /** Set an ofColor_ from a hexadecimal representation. */
  setHex(hexColor: number, alpha?: number): this;
  /** Set the hue of this color. */
  setHue(hue: number): this;
  /** Set the hue angle of this color. */
  setHueAngle(angle: number): this;
  /** Set the saturation of this color. */
  setSaturation(saturation: number): this;
  /** Set the brightness of this color. */
  setBrightness(brightness: number): this;
  /** Set the color using HSB components. */
  setHsb(hue: number, saturation: number, brightness: number, alpha?: number): this;
  setHsb(hsb: { x: number; y: number; z: number }): this;
  setNormalizedHsb(hsb: { x: number; y: number; z: number }): this;
  /** Clamp values between 0 and the limit(). */
  clampInPlace(): this;
  /** Invert the R, G and B components. */
  invert(): this;
  /** Normalize the R, G and B components. */
  normalize(): this;
  /** A linear interpolation between all components of two colors. */
  lerpInPlace(target: { r: number; g: number; b: number; a?: number }, amount: number): this;
  /** A non-destructive version of clamp(). */
  getClamped(): OfColor;
  /** A non-destructive version of invert(). */
  getInverted(): OfColor;
  /** A non-destructive version of normalize(). */
  getNormalized(): OfColor;
  /** A non-destructive version of lerp(). */
  getLerped(target: { r: number; g: number; b: number; a?: number }, amount: number): OfColor;
  /** Get a 24-bit hexadecimal representation of the RGB color. */
  getHex(): number;
  /** Get the Hue of this color. */
  getHue(): number;
  /** Get the Hue angle of this color. */
  getHueAngle(): number;
  /** Get the Saturation of this color. */
  getSaturation(): number;
  /** Calculate the brightness of of the R, G and B components. */
  getBrightness(): number;
  /** Calculate the lightness of the R, G and B components. */
  getLightness(): number;
  /** Extract the hue, saturation and brightness (HSB) from this color. */
  getHsb(): OfVec3;
  /** Extract the hue, saturation and brightness (HSB) from this color. */
  getNormalizedHsb(): OfVec3;
  lerp(c: OfColor, t: number): OfColor;
  clamp(): OfColor;
  toHex(): number;
  toHexString(): string;
  withAlpha(a: number): OfColor;
  clone(): OfColor;
  toString(): string;
}
interface OfColorConstructor {
  new(): OfColor;
  new(red: number, green: number, blue: number, alpha?: number): OfColor;
  new(list: readonly number[]): OfColor;
  new(gray: number, alpha?: number): OfColor;
  new(color: OfColor): OfColor;
  new(color: OfColor, alpha: number): OfColor;
  /** Create an ofColor_ from an HSB representation. */
  fromHsb(hue: number, saturation: number, brightness: number, alpha?: number): OfColor;
  /** Create an ofColor_ from a hexadecimal value. */
  fromHex(hexColor: number, alpha?: number): OfColor;
  /** Get the maximum value of a color component. */
  limit(): number;
  readonly white: OfColor;
  readonly gray: OfColor;
  readonly black: OfColor;
  readonly red: OfColor;
  readonly green: OfColor;
  readonly blue: OfColor;
  readonly cyan: OfColor;
  readonly magenta: OfColor;
  readonly yellow: OfColor;
  readonly aliceBlue: OfColor;
  readonly antiqueWhite: OfColor;
  readonly aqua: OfColor;
  readonly aquamarine: OfColor;
  readonly azure: OfColor;
  readonly beige: OfColor;
  readonly bisque: OfColor;
  readonly blanchedAlmond: OfColor;
  readonly blueViolet: OfColor;
  readonly brown: OfColor;
  readonly burlyWood: OfColor;
  readonly cadetBlue: OfColor;
  readonly chartreuse: OfColor;
  readonly chocolate: OfColor;
  readonly coral: OfColor;
  readonly cornflowerBlue: OfColor;
  readonly cornsilk: OfColor;
  readonly crimson: OfColor;
  readonly darkBlue: OfColor;
  readonly darkCyan: OfColor;
  readonly darkGoldenRod: OfColor;
  readonly darkGray: OfColor;
  readonly darkGrey: OfColor;
  readonly darkGreen: OfColor;
  readonly darkKhaki: OfColor;
  readonly darkMagenta: OfColor;
  readonly darkOliveGreen: OfColor;
  readonly darkOrange: OfColor;
  readonly darkOrchid: OfColor;
  readonly darkRed: OfColor;
  readonly darkSalmon: OfColor;
  readonly darkSeaGreen: OfColor;
  readonly darkSlateBlue: OfColor;
  readonly darkSlateGray: OfColor;
  readonly darkSlateGrey: OfColor;
  readonly darkTurquoise: OfColor;
  readonly darkViolet: OfColor;
  readonly deepPink: OfColor;
  readonly deepSkyBlue: OfColor;
  readonly dimGray: OfColor;
  readonly dimGrey: OfColor;
  readonly dodgerBlue: OfColor;
  readonly fireBrick: OfColor;
  readonly floralWhite: OfColor;
  readonly forestGreen: OfColor;
  readonly fuchsia: OfColor;
  readonly gainsboro: OfColor;
  readonly ghostWhite: OfColor;
  readonly gold: OfColor;
  readonly goldenRod: OfColor;
  readonly grey: OfColor;
  readonly greenYellow: OfColor;
  readonly honeyDew: OfColor;
  readonly hotPink: OfColor;
  readonly indianRed: OfColor;
  readonly indigo: OfColor;
  readonly ivory: OfColor;
  readonly khaki: OfColor;
  readonly lavender: OfColor;
  readonly lavenderBlush: OfColor;
  readonly lawnGreen: OfColor;
  readonly lemonChiffon: OfColor;
  readonly lightBlue: OfColor;
  readonly lightCoral: OfColor;
  readonly lightCyan: OfColor;
  readonly lightGoldenRodYellow: OfColor;
  readonly lightGray: OfColor;
  readonly lightGrey: OfColor;
  readonly lightGreen: OfColor;
  readonly lightPink: OfColor;
  readonly lightSalmon: OfColor;
  readonly lightSeaGreen: OfColor;
  readonly lightSkyBlue: OfColor;
  readonly lightSlateGray: OfColor;
  readonly lightSlateGrey: OfColor;
  readonly lightSteelBlue: OfColor;
  readonly lightYellow: OfColor;
  readonly lime: OfColor;
  readonly limeGreen: OfColor;
  readonly linen: OfColor;
  readonly maroon: OfColor;
  readonly mediumAquaMarine: OfColor;
  readonly mediumBlue: OfColor;
  readonly mediumOrchid: OfColor;
  readonly mediumPurple: OfColor;
  readonly mediumSeaGreen: OfColor;
  readonly mediumSlateBlue: OfColor;
  readonly mediumSpringGreen: OfColor;
  readonly mediumTurquoise: OfColor;
  readonly mediumVioletRed: OfColor;
  readonly midnightBlue: OfColor;
  readonly mintCream: OfColor;
  readonly mistyRose: OfColor;
  readonly moccasin: OfColor;
  readonly navajoWhite: OfColor;
  readonly navy: OfColor;
  readonly oldLace: OfColor;
  readonly olive: OfColor;
  readonly oliveDrab: OfColor;
  readonly orange: OfColor;
  readonly orangeRed: OfColor;
  readonly orchid: OfColor;
  readonly paleGoldenRod: OfColor;
  readonly paleGreen: OfColor;
  readonly paleTurquoise: OfColor;
  readonly paleVioletRed: OfColor;
  readonly papayaWhip: OfColor;
  readonly peachPuff: OfColor;
  readonly peru: OfColor;
  readonly pink: OfColor;
  readonly plum: OfColor;
  readonly powderBlue: OfColor;
  readonly purple: OfColor;
  readonly rosyBrown: OfColor;
  readonly royalBlue: OfColor;
  readonly saddleBrown: OfColor;
  readonly salmon: OfColor;
  readonly sandyBrown: OfColor;
  readonly seaGreen: OfColor;
  readonly seaShell: OfColor;
  readonly sienna: OfColor;
  readonly silver: OfColor;
  readonly skyBlue: OfColor;
  readonly slateBlue: OfColor;
  readonly slateGray: OfColor;
  readonly slateGrey: OfColor;
  readonly snow: OfColor;
  readonly springGreen: OfColor;
  readonly steelBlue: OfColor;
  readonly blueSteel: OfColor;
  readonly tan: OfColor;
  readonly teal: OfColor;
  readonly thistle: OfColor;
  readonly tomato: OfColor;
  readonly turquoise: OfColor;
  readonly violet: OfColor;
  readonly wheat: OfColor;
  readonly whiteSmoke: OfColor;
  readonly yellowGreen: OfColor;
  fromHexString(s: string): OfColor;
  fromHSB(h: number, s: number, b: number, a?: number): OfColor;
}
  // END generated ofColor

  // BEGIN generated ofPolyline
interface OfPolyline {
  /** Removes all the points from the ofPolyline. */
  clear(): this;
  /** Adds a point using an T at the end of the ofPolyline. */
  addVertex(p: { x: number; y: number; z?: number }): this;
  /** Adds a point using floats at the end of the ofPolyline. */
  addVertex(x: number, y: number, z?: number): this;
  /** Add multiple points at the end of the ofPolyline using a vector of */
  addVertices(verts: ReadonlyArray<{ x: number; y: number; z?: number }>): this;
  insertVertex(p: { x: number; y: number; z?: number }, index: number): this;
  insertVertex(x: number, y: number, z: number, index: number): this;
  /** Remove a vertex at a given index. */
  removeVertex(index: number): this;
  /** Resize the number of points in the ofPolyline to the value */
  resize(size: number): this;
  /** The number of points in the ofPolyline. */
  size(): number;
  getVertex(index: number): OfVec3;
  getVertices(): OfVec3[];
  /** Add a straight line from the last point added, or from 0,0 if no point */
  lineTo(to: { x: number; y: number; z?: number }): this;
  /** Add a straight line from the last point added, or from 0,0 if no point */
  lineTo(x: number, y: number, z?: number): this;
  /** Adds an arc around the T `center` with the width of `radiusX` */
  arc(center: { x: number; y: number; z?: number }, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, clockwise: boolean, circleResolution?: number): this;
  /** Adds an arc around the T `center` with the width of */
  arc(center: { x: number; y: number; z?: number }, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, circleResolution?: number): this;
  /** Adds an arc around the coordinates (`x`,`y`) with the width of */
  arc(x: number, y: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, circleResolution?: number): this;
  /** Adds an arc around the coordinates (`x`,`y`,`z`) with the width of */
  arc(x: number, y: number, z: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, circleResolution: number): this;
  arcNegative(center: { x: number; y: number; z?: number }, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, circleResolution?: number): this;
  arcNegative(x: number, y: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, circleResolution?: number): this;
  arcNegative(x: number, y: number, z: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, circleResolution: number): this;
  /** Adds a curve to an T object passed in */
  curveTo(to: { x: number; y: number; z?: number }, curveResolution?: number): this;
  /** Adds a curve to the x,y,z points passed in with the optional */
  curveTo(x: number, y: number, z?: number, curveResolution?: number): this;
  /** Adds a cubic bezier line from the current drawing point with the 2 */
  bezierTo(cp1: { x: number; y: number; z?: number }, cp2: { x: number; y: number; z?: number }, to: { x: number; y: number; z?: number }, curveResolution?: number): this;
  /** Adds a cubic bezier line from the current drawing point with the 2 */
  bezierTo(cx1: number, cy1: number, cx2: number, cy2: number, x: number, y: number, curveResolution?: number): this;
  /** Adds a cubic bezier line in 3D space from the current drawing point */
  bezierTo(cx1: number, cy1: number, cz1: number, cx2: number, cy2: number, cz2: number, x: number, y: number, z: number, curveResolution?: number): this;
  /** Adds a quadratic bezier line in 3D space from the current drawing */
  quadBezierTo(cx1: number, cy1: number, cz1: number, cx2: number, cy2: number, cz2: number, x: number, y: number, z: number, curveResolution?: number): this;
  /** Adds a quadratic bezier line in 2D space from the current drawing */
  quadBezierTo(p1: { x: number; y: number; z?: number }, p2: { x: number; y: number; z?: number }, p3: { x: number; y: number; z?: number }, curveResolution?: number): this;
  /** Adds a quadratic bezier line in 2D space from the current drawing */
  quadBezierTo(cx1: number, cy1: number, cx2: number, cy2: number, x: number, y: number, curveResolution?: number): this;
  /** Gets a smoothed version of the ofPolyline. */
  getSmoothed(smoothingSize: number, smoothingShape?: number): OfPolyline;
  /** Resamples the line based on the spacing passed in. The larger the */
  getResampledBySpacing(spacing: number): OfPolyline;
  /** Resamples the line based on the count passed in. The lower the */
  getResampledByCount(count: number): OfPolyline;
  /** Simplifies the polyline, removing un-necessary vertices. */
  simplify(tolerance?: number): this;
  rotateDeg(degrees: number, axis: { x: number; y: number; z?: number }): this;
  rotateRad(radians: number, axis: { x: number; y: number; z?: number }): this;
  translate(p: { x: number; y: number; z?: number }): this;
  /** Change the size of the ofPolyline */
  scale(x: number, y: number): this;
  /** Closes the ofPolyline, meaning that all the vertices will be linked */
  close(): this;
  /** Closes the ofPolyline, meaning that all the vertices will be linked */
  setClosed(tf: boolean): this;
  isClosed(): boolean;
  /** Returns whether the vertices within the line have changed. */
  hasChanged(): boolean;
  flagHasChanged(): this;
  /** Tests whether the x,y coordinates are within a closed ofPolyline. */
  inside(x: number, y: number): boolean;
  /** Tests whether the T is within a closed ofPolyline. */
  inside(p: { x: number; y: number; z?: number }): boolean;
  /** Get the bounding box of the polyline , taking into account */
  getBoundingBox(): OfRect;
  /** Gets the size of the perimeter of the polyline, good for */
  getPerimeter(): number;
  /** Gets the precise area bounded by the line */
  getArea(): number;
  /** Get the center of the area bounded by the line */
  getCentroid2D(): OfVec3;
  /** Gets the point on the line closest to the target. You can also */
  getClosestPoint(target: { x: number; y: number; z?: number }): OfVec3;
  /** Get (interpolated) index at given length along the path */
  getIndexAtLength(f: number): number;
  /** Get (interpolated) index at given percentage along the path */
  getIndexAtPercent(f: number): number;
  /** Get length along path at index */
  getLengthAtIndex(index: number): number;
  /** Get length along path at interpolated index (e.g. `f=5.75` => 75% along */
  getLengthAtIndexInterpolated(findex: number): number;
  /** Get point long the path at a given length (e.g. `f=150` => 150 */
  getPointAtLength(f: number): OfVec3;
  /** Get point along the path at a given percentage (e.g. `f=0.25` */
  getPointAtPercent(f: number): OfVec3;
  /** Get point along the path at interpolated index (e.g. `f=5.75` => */
  getPointAtIndexInterpolated(findex: number): OfVec3;
  /** Get rotation vector at index (magnitude is sine of angle) */
  getRotationAtIndex(index: number): OfVec3;
  /** Get rotation vector at interpolated index */
  getRotationAtIndexInterpolated(findex: number): OfVec3;
  /** Get angle (degrees) of the path at index */
  getDegreesAtIndex(index: number): number;
  /** Get angle (degrees) at interpolated index (interpolated between */
  getDegreesAtIndexInterpolated(findex: number): number;
  /** Get angle (degrees) of the path at index */
  getRadiansAtIndex(index: number): number;
  /** Get angle (degrees) at interpolated index (interpolated between */
  getRadiansAtIndexInterpolated(findex: number): number;
  /** Get tangent vector at index */
  getTangentAtIndex(index: number): OfVec3;
  /** Get tangent vector at interpolated index */
  getTangentAtIndexInterpolated(findex: number): OfVec3;
  /** Get normal vector at index */
  getNormalAtIndex(index: number): OfVec3;
  /** Get normal vector at interpolated index */
  getNormalAtIndexInterpolated(findex: number): OfVec3;
  /** Get wrapped index depending on whether poly is closed or not */
  getWrappedIndex(index: number): number;
  setRightVector(v?: { x: number; y: number; z?: number }): this;
  getRightVector(): OfVec3;
  /** Draw the line using the current renderer */
  draw(): this;
  clone(): OfPolyline;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  setVertex(index: number, p: { x: number; y: number; z?: number }): this;
  [Symbol.iterator](): IterableIterator<OfVec3>;
}
interface OfPolylineConstructor {
  new(): OfPolyline;
  new(verts: ReadonlyArray<{ x: number; y: number; z?: number }>): OfPolyline;
  fromRectangle(rect: { x: number; y: number; width: number; height: number }): OfPolyline;
}
  // END generated ofPolyline

  // BEGIN generated ofMesh
interface OfMesh {
  /** Allows you to set the ofPrimitiveMode. */
  setMode(mode: OfMeshMode): this;
  getMode(): OfPrimitiveMode;
  /** Add a new vertex at the end of the current list of vertices. */
  addVertex(v: { x: number; y: number; z?: number }): this;
  /** Add a vector of vertices to a mesh, allowing you to push out */
  addVertices(verts: ReadonlyArray<{ x: number; y: number; z?: number }>): this;
  /** Removes the vertex at the index in the vector. */
  removeVertex(index: number): this;
  /** Removes the vertices at the startIndex in the vector and the endindex specified */
  removeVertices(startIndex: number, endIndex: number): this;
  setVertex(index: number, v: { x: number; y: number; z?: number }): this;
  /** Removes all the vertices. */
  clearVertices(): this;
  /** Removes all the vertices, colors, and indices from the mesh. */
  clear(): this;
  getNumVertices(): number;
  getVertex(i: number): OfVec3;
  getVertices(): OfVec3[];
  hasVertices(): boolean;
  /** Add the vertices, normals, texture coordinates and indices of one mesh onto another mesh. */
  append(mesh: OfMesh): this;
  mergeDuplicateVertices(): this;
  getCentroid(): OfVec3;
  getNormal(i: number): OfVec3;
  /** Add a normal to the mesh as a 3D vector, */
  addNormal(n: { x: number; y: number; z?: number }): this;
  /** Add a vector of normals to a mesh, */
  addNormals(norms: ReadonlyArray<{ x: number; y: number; z?: number }>): this;
  /** Remove a normal. */
  removeNormal(index: number): this;
  /** Remove normal's from index to end index from normals vector */
  removeNormals(startIndex: number, endIndex: number): this;
  setNormal(index: number, n: { x: number; y: number; z?: number }): this;
  /** Remove all the normals. */
  clearNormals(): this;
  /** This will tell you how many normals are contained in the mesh. */
  getNumNormals(): number;
  getNormals(): OfVec3[];
  hasNormals(): boolean;
  /** Enable mesh normals. */
  enableNormals(): this;
  /** Disable mesh normals. */
  disableNormals(): this;
  usingNormals(): boolean;
  smoothNormals(angle: number): this;
  /** Duplicates vertices and updates normals to get a low-poly look. */
  flatNormals(): this;
  /** Get normals for each face */
  getFaceNormals(perVertex?: boolean): OfVec3[];
  /** Get the color at the index in the colors vector. */
  getColor(i: number): OfColor;
  /** This adds a color to the mesh, */
  addColor(c: { r: number; g: number; b: number; a?: number }): this;
  /** This adds colors using a reference to a vector of ofColors. */
  addColors(cols: ReadonlyArray<{ r: number; g: number; b: number; a?: number }>): this;
  /** Remove a color at the index in the colors vector. */
  removeColor(index: number): this;
  /** Remove colors at the index to the end index of the colors vector */
  removeColors(startIndex: number, endIndex: number): this;
  /** Set the color at the index in the colors vector. */
  setColor(index: number, c: { r: number; g: number; b: number; a?: number }): this;
  /** Clear all the colors. */
  clearColors(): this;
  getNumColors(): number;
  getColors(): OfColor[];
  hasColors(): boolean;
  /** Enable mesh colors. */
  enableColors(): this;
  /** Disable mesh colors. */
  disableColors(): this;
  usingColors(): boolean;
  getTexCoord(i: number): OfVec2;
  /** Add a Vec2f representing the texture coordinate. */
  addTexCoord(t: { x: number; y: number }): this;
  /** Add a vector of texture coordinates to a mesh, */
  addTexCoords(tCoords: ReadonlyArray<{ x: number; y: number }>): this;
  /** Remove a Vec2f representing the texture coordinate. */
  removeTexCoord(index: number): this;
  removeTexCoords(startIndex: number, endIndex: number): this;
  setTexCoord(index: number, t: { x: number; y: number }): this;
  /** Clear all the texture coordinates. */
  clearTexCoords(): this;
  /** This will tell you how many texture coordinates are contained in the mesh. */
  getNumTexCoords(): number;
  getTexCoords(): OfVec2[];
  hasTexCoords(): boolean;
  /** Enable mesh textures. */
  enableTextures(): this;
  /** Disable mesh textures. */
  disableTextures(): this;
  usingTextures(): boolean;
  /** Allow you to set up the indices automatically when you add a vertex. */
  setupIndicesAuto(): this;
  getIndex(i: number): number;
  addIndex(i: number): this;
  /** This adds a vector of indices. */
  addIndices(inds: readonly number[]): this;
  /** Removes an index. */
  removeIndex(index: number): this;
  removeIndices(startIndex: number, endIndex: number): this;
  /** This sets the index at i. */
  setIndex(index: number, val: number): this;
  /** Remove all the indices of the mesh. */
  clearIndices(): this;
  /** This will tell you how many indices are contained in the mesh. */
  getNumIndices(): number;
  getIndices(): number[];
  hasIndices(): boolean;
  /** Adding a triangle means using three of the vertices that have already been added to create a triangle. */
  addTriangle(index1: number, index2: number, index3: number): this;
  /** Enable mesh indices. */
  enableIndices(): this;
  /** Disable mesh indices. */
  disableIndices(): this;
  usingIndices(): boolean;
  setColorForIndices(startIndex: number, endIndex: number, color: { r: number; g: number; b: number; a?: number }): this;
  getMeshForIndices(startIndex: number, endIndex: number): OfMesh;
  getMeshForIndices(startIndex: number, endIndex: number, startVertIndex: number, endVertIndex: number): OfMesh;
  /** This allows you draw just the vertices, meaning that you'll have a point cloud. */
  drawVertices(): this;
  /** This draws the mesh as GL_LINES, meaning that you'll have a wireframe. */
  drawWireframe(): this;
  /** This draws the mesh as faces, meaning that you'll have a collection of faces. */
  drawFaces(): this;
  /** This draws the mesh using its primitive type, meaning that if */
  draw(): this;
  /** This draws the mesh using a defined renderType, */
  draw(renderType: 0 | 1 | 2): this;
  /** Loads a mesh from a file located at the provided path into the mesh. */
  load(path: string): this;
  /** Saves the mesh at the passed path in the [PLY Format](http://en.wikipedia.org/wiki/PLY_(file_format)). */
  save(path: string): this;
  clone(): OfMesh;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  addVertex(x: number, y: number, z?: number): this;
  addNormal(x: number, y: number, z?: number): this;
  /** Separate channels are 0–1 floats. */
  addColor(r: number, g: number, b: number, a?: number): this;
  addTexCoord(u: number, v: number): this;
  /** Copy all vertices as x, y, z. Write changes back with setVertexData(). */
  getVertexData(): Float32Array;
  /** Replace all vertices with finite numbers x, y, z. */
  setVertexData(data: Float32Array): this;
  /** x, y, z of all normals. */
  getNormalData(): Float32Array;
  setNormalData(data: Float32Array): this;
  /** r, g, b, a of all colors as 0–1 floats. */
  getColorData(): Float32Array;
  setColorData(data: Float32Array): this;
  /** u, v of all texture coordinates. */
  getTexCoordData(): Float32Array;
  setTexCoordData(data: Float32Array): this;
  getIndexData(): Uint32Array;
  setIndexData(data: Uint32Array): this;
}
interface OfMeshConstructor {
  new(): OfMesh;
  new(mode: OfMeshMode, verts?: ReadonlyArray<{ x: number; y: number; z?: number }>): OfMesh;
  plane(width: number, height: number, columns?: number, rows?: number, mode?: OfMeshMode): OfMesh;
  sphere(radius: number, res?: number, mode?: OfMeshMode): OfMesh;
  icosahedron(radius: number): OfMesh;
  icosphere(radius: number, iterations?: number): OfMesh;
  /** A helper method that returns a cylinder made of triangles. */
  cylinder(radius: number, height: number, radiusSegments?: number, heightSegments?: number, numCapSegments?: number, bCapped?: boolean, mode?: OfMeshMode): OfMesh;
  /** A helper method that returns a cone made of triangles. */
  cone(radius: number, height: number, radiusSegments?: number, heightSegments?: number, capSegments?: number, mode?: OfMeshMode): OfMesh;
  /** A helper method that returns a box made of triangles. */
  box(width: number, height: number, depth: number, resX?: number, resY?: number, resZ?: number): OfMesh;
  axis(size?: number): OfMesh;
}
  // END generated ofMesh

  // BEGIN generated ofPixels
interface OfPixels {
  /** Allocates space for pixel data */
  allocate(w: number, h: number, channels: number): this;
  /** Allocates space for pixel data */
  allocate(w: number, h: number, pixelFormat: OfPixelFormat): this;
  /** Get whether memory has been allocated for an ofPixels object or not */
  isAllocated(): boolean;
  /** Clear all the data from the ofPixels objects. */
  clear(): this;
  set(val: number): this;
  set(channel: number, val: number): this;
  swap(pix: OfPixels): this;
  /** Crop the pixels to a new width and height. */
  crop(x: number, y: number, width: number, height: number): this;
  /** Crop the pixels into the ofPixels reference passed in by `toPix. */
  cropTo(toPix: OfPixels, x: number, y: number, width: number, height: number): this;
  rotate90(clockwiseTurns: number): this;
  rotate90To(dst: OfPixels, clockwiseTurns: number): this;
  mirrorTo(dst: OfPixels, vertically: boolean, horizontal: boolean): this;
  /** Mirror the pixels across the vertical and/or horizontal axis. */
  mirror(vertically: boolean, horizontal: boolean): this;
  /** Resize the ofPixels instance to the dstHeight and dstWidth. */
  resize(dstWidth: number, dstHeight: number, interpMethod?: 1 | 2 | 3): boolean;
  /** Resize the ofPixels instance to the size of the ofPixels object passed in dst. */
  resizeTo(dst: OfPixels, interpMethod?: 1 | 2 | 3): boolean;
  /** Paste the ofPixels object into another ofPixels object at the */
  pasteInto(dst: OfPixels, x: number, y: number): boolean;
  blendInto(dst: OfPixels, x: number, y: number): boolean;
  /** Swaps the R and B channels of an */
  swapRgb(): this;
  /** Get the pixel index at a x,y position */
  getPixelIndex(x: number, y: number): number;
  /** Get the color at a x,y position */
  getColor(x: number, y: number): OfColor;
  /** Get the color at a specific index */
  getColor(index: number): OfColor;
  /** Set the color of the pixel at the x,y location */
  setColor(x: number, y: number, color: { r: number; g: number; b: number; a?: number }): this;
  /** Set the color of the pixel at a specific index */
  setColor(index: number, color: { r: number; g: number; b: number; a?: number }): this;
  /** Set the color of all pixels */
  setColor(color: { r: number; g: number; b: number; a?: number }): this;
  /** Get the width of the pixel array. */
  getWidth(): number;
  /** Get the height of the pixel array. */
  getHeight(): number;
  /** Get the number of bytes per pixel */
  getBytesPerPixel(): number;
  /** Get number of bits per pixel */
  getBitsPerPixel(): number;
  /** Get how large each channel of a pixel is */
  getBytesPerChannel(): number;
  /** Get how large each channel of a pixels is. */
  getBitsPerChannel(): number;
  getBytesStride(): number;
  /** Get the number of channels that the ofPixels object contains. */
  getNumChannels(): number;
  getTotalBytes(): number;
  /** Get all values of one channel */
  getChannel(channel: number): OfPixels;
  getPixelFormat(): OfPixelFormat | null;
  /** Get the number of values that the ofPixels object */
  size(): number;
  /** Set all the pixel data for a single channel, for instance, the */
  setChannel(channel: number, channelPixels: OfPixels): this;
  setNumChannels(numChannels: number): this;
  clone(): OfPixels;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** Copy all channels. Write changes back with setData(). */
  getData(): Uint8ClampedArray;
  /** Replace all channels. The size must match size(). */
  setData(data: Uint8Array | Uint8ClampedArray | readonly number[]): this;
  setFromPixels(data: Uint8Array | Uint8ClampedArray | readonly number[], w: number, h: number, channelsOrFormat: number | OfPixelFormat): this;
}
interface OfPixelsConstructor {
  new(): OfPixels;
  pixelBitsFromPixelFormat(format: OfPixelFormat): number;
  bytesFromPixelFormat(w: number, h: number, format: OfPixelFormat): number;
}
  // END generated ofPixels

interface OfImageLoadSettings {
  /** Decode JPEG files more precisely, but slower. */
  accurate?: boolean;
  /** Apply the orientation stored in JPEG files. */
  exifRotate?: boolean;
  /** Load JPEG files as grayscale. */
  grayscale?: boolean;
}

  // BEGIN generated ofTexture
interface OfTexture {
  /** Allocate texture of a given size and format. */
  allocate(w: number, h: number, glInternalFormat: number): this;
  /** Allocate texture of a given size and format. Specify texture type. */
  allocate(w: number, h: number, glInternalFormat: number, bUseARBExtension: boolean): this;
  /** Allocate texture using an ofPixels instance. */
  allocate(pix: OfPixels): this;
  /** Allocate texture using an ofPixels instance and type. */
  allocate(pix: OfPixels, bUseARBExtension: boolean): this;
  /** Clears the texture. */
  clear(): this;
  /** Copy an area of the screen into this texture. */
  loadScreenData(x: number, y: number, w: number, h: number): this;
  draw(x: number, y: number): this;
  draw(x: number, y: number, z: number): this;
  draw(pos: { x: number; y: number; z?: number }): this;
  draw(x: number, y: number, w: number, h: number): this;
  /** Draw the texture at a given size witdh and depth. */
  draw(x: number, y: number, z: number, w: number, h: number): this;
  draw(pos: { x: number; y: number; z?: number }, w: number, h: number): this;
  /** Draws the texture at 4 points passed in as if you created 4 glVertices. */
  draw(p1: { x: number; y: number; z?: number }, p2: { x: number; y: number; z?: number }, p3: { x: number; y: number; z?: number }, p4: { x: number; y: number; z?: number }): this;
  /** Draw a subsection of the texture. */
  drawSubsection(x: number, y: number, w: number, h: number, sx: number, sy: number): this;
  /** Draw a subsection of the texture with depth. */
  drawSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number): this;
  /** Draw a subsection of the texture with an offset. */
  drawSubsection(x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): this;
  /** Draw a subsection of the texture with an offset. */
  drawSubsection(drawBounds: { x: number; y: number; width: number; height: number }, subsectionBounds: { x: number; y: number; width: number; height: number }): this;
  /** Draw a subsection of the texture with an offset and depth. */
  drawSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): this;
  getQuad(p1: { x: number; y: number; z?: number }, p2: { x: number; y: number; z?: number }, p3: { x: number; y: number; z?: number }, p4: { x: number; y: number; z?: number }): OfMesh;
  /** Get a mesh that has the texture coordinates set. */
  getMeshForSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number, vflipped: boolean, rectMode: 0 | 1): OfMesh;
  /** Bind the texture. */
  bind(textureLocation?: number): this;
  /** Unbind the texture. */
  unbind(textureLocation?: number): this;
  /** Display height of texture. */
  getHeight(): number;
  /** Display width of texture. */
  getWidth(): number;
  /** Set the anchor point the texture is drawn around as a percentage. */
  setAnchorPercent(xPct: number, yPct: number): this;
  /** Set the anchor point the texture is drawn around in pixels. */
  setAnchorPoint(x: number, y: number): this;
  /** Reset the anchor point to (0, 0). */
  resetAnchor(): this;
  /** Helper to convert display coordinate to texture coordinate. */
  getCoordFromPoint(xPos: number, yPos: number): OfVec2;
  /** Helper to convert display coordinate to texture coordinate. */
  getCoordFromPercent(xPts: number, yPts: number): OfVec2;
  /** Set another ofTexture to use as an alpha mask. */
  setAlphaMask(mask: OfTexture): this;
  /** Disable the alpha mask. */
  disableAlphaMask(): this;
  /** Set texture wrapping. */
  setTextureWrap(wrapModeHorizontal: number, wrapModeVertical: number): this;
  /** Set texture minification/magnification scaling filters. */
  setTextureMinMagFilter(minFilter: number, magFilter: number): this;
  /** Sets a texture matrix to be uploaded whenever the texture is bound. */
  setTextureMatrix(m: readonly number[] | Float32Array): this;
  getTextureMatrix(): number[];
  isUsingTextureMatrix(): boolean;
  /** Disable the texture matrix. */
  disableTextureMatrix(): this;
  /** Swizzle RGBA to grayscale with alpha in the red channel. */
  setRGToRGBASwizzles(rToRGBSwizzles: boolean): this;
  /** Swizzle a channel to another */
  setSwizzle(srcSwizzle: number, dstChannel: number): this;
  /** Const version of getTextureData(). */
  getTextureData(): OfTextureData;
  /** Sets flag allowing texture to auto-generate a mipmap. */
  enableMipmap(): this;
  /** Sets flag disallowing texture to auto-generate mipmap. */
  disableMipmap(): this;
  /** Generate mipmap for the current texture. */
  generateMipmap(): this;
  /** Find out if a mipmap has been generated for the current texture. */
  hasMipmap(): boolean;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** False as long as the image, FBO or video that owns the texture has none. */
  isAllocated(): boolean;
  /** Load pixels. Allocates the texture if it has another size. */
  loadData(pixels: OfPixels): this;
  /**
   * Load raw values, for example floats for a shader. The number of channels is
   * data.length / (w * h). Pass a format such as of.GL_BGRA for another order.
   */
  loadData(data: Uint8Array | Uint8ClampedArray | Uint16Array | Float32Array, w: number, h: number, format?: number): this;
  /** Copy the texture to the given or new pixels, which are returned. */
  readToPixels(pixels?: OfPixels): OfPixels;
  /** Copy the texture to floats, width * height * channels values. */
  readToFloats(): Float32Array;
  /** Allocate a GL_RGBA8 texture. */
  allocate(w: number, h: number): this;
  draw(rect: { x: number; y: number; width: number; height: number }): this;
}
interface OfTextureConstructor {
  new(): OfTexture;
}
  // END generated ofTexture

/** A copy of the native texture settings. */
interface OfTextureData {
  textureID: number;
  /** of.GL_TEXTURE_RECTANGLE or of.GL_TEXTURE_2D */
  textureTarget: number;
  glInternalFormat: number;
  width: number;
  height: number;
  /** Allocated size in pixels. */
  tex_w: number;
  tex_h: number;
  /** Texture coordinates of the right and bottom edge. */
  tex_t: number;
  tex_u: number;
  bFlipTexture: boolean;
  minFilter: number;
  magFilter: number;
  wrapModeHorizontal: number;
  wrapModeVertical: number;
}

  // BEGIN generated ofImage
interface OfImage {
  allocate(w: number, h: number, type: 0 | 1 | 2): this;
  /** Whether the image has been allocated either by a call to */
  isAllocated(): boolean;
  /** This clears the texture and pixels contained within the ofImage. */
  clear(): this;
  /** Loads an image given by fileName. */
  load(fileName: string, settings?: OfImageLoadSettings): boolean;
  /** Draw the image at it's normal size. */
  draw(x: number, y: number): this;
  /** Draw the texture at it's normal size with depth. */
  draw(x: number, y: number, z: number): this;
  draw(pos: { x: number; y: number; z?: number }): this;
  /** Draw the image at a given size. */
  draw(x: number, y: number, w: number, h: number): this;
  /** Draw the image at a given size with depth. */
  draw(x: number, y: number, z: number, w: number, h: number): this;
  draw(pos: { x: number; y: number; z?: number }, w: number, h: number): this;
  /** Draws a subsection of the image. */
  drawSubsection(x: number, y: number, w: number, h: number, sx: number, sy: number): this;
  /** Draws a subsection of the image. */
  drawSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number): this;
  /** Draws a subsection of the image. */
  drawSubsection(x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): this;
  /** Draws a subsection of the image. */
  drawSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): this;
  /** Call to ensure that changes to pixels are reflected in the ofTexture of the image. */
  update(): this;
  /** Turns on or off the allocation and use of a texture. */
  setUseTexture(bUse: boolean): this;
  /** Returns whether the ofImage has a texture or not. */
  isUsingTexture(): boolean;
  /** Binds the oftexture instance that the ofImage contains so that */
  bind(textureLocation?: number): this;
  /** Unbinds the ofTexture instance that the ofImage contains. */
  unbind(textureLocation?: number): this;
  getPixels(): OfPixels;
  /** This returns the ofColor representing the pixels at the x and y */
  getColor(x: number, y: number): OfColor;
  /** This returns the ofColor representing the pixels at the index */
  getColor(index: number): OfColor;
  /** Get height of image as a float. */
  getHeight(): number;
  /** Get width of image as a float. */
  getWidth(): number;
  /** Sets the pixel at the x,y position passed in. */
  setColor(x: number, y: number, color: { r: number; g: number; b: number; a?: number }): this;
  /** Sets the pixel at the given pixel buffer index */
  setColor(index: number, color: { r: number; g: number; b: number; a?: number }): this;
  /** Sets all pixels to a color. */
  setColor(color: { r: number; g: number; b: number; a?: number }): this;
  /** Set the pixels of the image from an ofPixels instance. */
  setFromPixels(pixels: OfPixels): this;
  /** Grabs pixels from the opengl window specified by the region */
  grabScreen(x: number, y: number, w: number, h: number): this;
  /** Set type of image to one of the following: OF_IMAGE_GRAYSCALE, */
  setImageType(type: 0 | 1 | 2): this;
  getImageType(): 0 | 1 | 2 | 3;
  /** Resizes the image to a new size (w, h); Can be used to scale up */
  resize(newWidth: number, newHeight: number): this;
  /** This crops the image to the w,h passed in from the x,y position. */
  crop(x: number, y: number, w: number, h: number): this;
  /** Replaces region in caller image specified by w,h,x,y with pixels from otherImage. */
  cropFrom(otherImage: OfImage, x: number, y: number, w: number, h: number): this;
  /** Rotates the image by a multiple of 90 degrees. */
  rotate90(clockwiseTurns: number): this;
  /** This reflects the pixels of the image across the vertical and/or horizontal axis. */
  mirror(vertical: boolean, horizontal: boolean): this;
  /** Change the drawing anchor from top-left corner to a position */
  setAnchorPercent(xPct: number, yPct: number): this;
  /** Changes drawing position from top-left corner to position specified by x,y. */
  setAnchorPoint(x: number, y: number): this;
  /** Removes anchor positioning. */
  resetAnchor(): this;
  /** Saves the image to the file path in fileName with the image */
  save(fileName: string, compressionLevel?: 0 | 1 | 2 | 3 | 4): boolean;
  clone(): OfImage;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** The texture of this image. It follows later changes. */
  getTexture(): OfTexture;
  /** Load an encoded image, such as the bytes of a PNG file. */
  load(data: Uint8Array | Uint8ClampedArray | ArrayBuffer, settings?: OfImageLoadSettings): boolean;
  /** Load image bytes from a base64-encoded string (e.g. OSC blob payloads). */
  loadFromBase64(base64: string): boolean;
  /** Encode as PNG or another of.IMAGE_FORMAT_*. Returns null if the format cannot store the image. */
  saveToBytes(format?: number, quality?: 0 | 1 | 2 | 3 | 4): Uint8Array | null;
  /** Allocate an RGBA image. */
  allocate(w: number, h: number): this;
  /** Capture the whole window. */
  grabScreen(): this;
  draw(rect: { x: number; y: number; width: number; height: number }): this;
  setColor(x: number, y: number, r: number, g: number, b: number, a?: number): this;
}
interface OfImageConstructor {
  new(): OfImage;
  new(pix: OfPixels): OfImage;
  new(fileName: string, settings?: OfImageLoadSettings): OfImage;
}
  // END generated ofImage

  // BEGIN generated ofPath
interface OfPath {
  /** Remove all subpaths from the ofPath instance */
  clear(): this;
  /** Create a new subpath, either an ofPolyline instance or an ofSubPath */
  newSubPath(): this;
  /** Close the current subpath and create a new subpath, either an */
  close(): this;
  /** Draw a straight line from the current drawing position to the */
  lineTo(p: { x: number; y: number; z?: number }): this;
  /** Draw a straight line from the current drawing position to the */
  lineTo(x: number, y: number): this;
  /** Draw a straight line from the current drawing position to the */
  lineTo(x: number, y: number, z: number): this;
  /** Move the drawing position to p. This means that a subsequent calls to, */
  moveTo(p: { x: number; y: number; z?: number }): this;
  /** Move the drawing position to x,y.z. This means that a subsequent */
  moveTo(x: number, y: number, z?: number): this;
  /** Draws a curve to p from the current drawing position */
  curveTo(p: { x: number; y: number; z?: number }): this;
  /** Draws a curve to x,y from the current drawing position */
  curveTo(x: number, y: number): this;
  /** Draws a curve to x,y,z from the current drawing position */
  curveTo(x: number, y: number, z: number): this;
  /** Create a cubic bezier line from the current drawing point with the 2 */
  bezierTo(cp1: { x: number; y: number; z?: number }, cp2: { x: number; y: number; z?: number }, p: { x: number; y: number; z?: number }): this;
  /** Create a cubic bezier line from the current drawing point with the 2 */
  bezierTo(cx1: number, cy1: number, cx2: number, cy2: number, x: number, y: number): this;
  /** Create a cubic bezier line in 3D space from the current drawing point */
  bezierTo(cx1: number, cy1: number, cz1: number, cx2: number, cy2: number, cz2: number, x: number, y: number, z: number): this;
  /** Create a quadratic bezier line in 3D space from the current drawing */
  quadBezierTo(cp1: { x: number; y: number; z?: number }, cp2: { x: number; y: number; z?: number }, p: { x: number; y: number; z?: number }): this;
  /** Creates a quadratic bezier line in 2D space from the current drawing */
  quadBezierTo(cx1: number, cy1: number, cx2: number, cy2: number, x: number, y: number): this;
  /** Creates a quadratic bezier line in 3D space from the current drawing */
  quadBezierTo(cx1: number, cy1: number, cz1: number, cx2: number, cy2: number, cz2: number, x: number, y: number, z: number): this;
  /** Create an arc at centre, which has the radiusX, radiusY, and begins at */
  arc(centre: { x: number; y: number; z?: number }, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number): this;
  arc(centre: { x: number; y: number; z?: number }, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number, clockwise: boolean): this;
  /** Create an arc at x,y, which has the radiusX, radiusY, and begins at */
  arc(x: number, y: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number): this;
  /** Create an arc at x,y,z, which has the radiusX, radiusY, and begins at */
  arc(x: number, y: number, z: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number): this;
  arcNegative(centre: { x: number; y: number; z?: number }, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number): this;
  arcNegative(x: number, y: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number): this;
  arcNegative(x: number, y: number, z: number, radiusX: number, radiusY: number, angleBegin: number, angleEnd: number): this;
  triangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): this;
  triangle(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number): this;
  triangle(p1: { x: number; y: number; z?: number }, p2: { x: number; y: number; z?: number }, p3: { x: number; y: number; z?: number }): this;
  circle(x: number, y: number, radius: number): this;
  circle(x: number, y: number, z: number, radius: number): this;
  circle(p: { x: number; y: number; z?: number }, radius: number): this;
  ellipse(x: number, y: number, width: number, height: number): this;
  ellipse(x: number, y: number, z: number, width: number, height: number): this;
  ellipse(p: { x: number; y: number; z?: number }, width: number, height: number): this;
  rectangle(r: { x: number; y: number; width: number; height: number }): this;
  rectangle(p: { x: number; y: number; z?: number }, w: number, h: number): this;
  rectangle(x: number, y: number, w: number, h: number): this;
  rectangle(x: number, y: number, z: number, w: number, h: number): this;
  rectRounded(b: { x: number; y: number; width: number; height: number }, r: number): this;
  rectRounded(p: { x: number; y: number; z?: number }, w: number, h: number, r: number): this;
  rectRounded(x: number, y: number, w: number, h: number, r: number): this;
  rectRounded(p: { x: number; y: number; z?: number }, w: number, h: number, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): this;
  rectRounded(b: { x: number; y: number; width: number; height: number }, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): this;
  rectRounded(x: number, y: number, z: number, w: number, h: number, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): this;
  /** Set the way that the points in the sub paths are connected. */
  setPolyWindingMode(mode: 0 | 1 | 2 | 3 | 4): this;
  /** Get the poly winding mode currently in use. */
  getWindingMode(): number;
  /** Set whether the path should be drawn as wireframes or filled. */
  setFilled(hasFill: boolean): this;
  /** Set the stroke width of the line if the ofPath is to be drawn */
  setStrokeWidth(width: number): this;
  /** Set the color of the path. This affects both the line if the */
  setColor(color: { r: number; g: number; b: number; a?: number }): this;
  /** Set the color of the path. This affects both the line if the path is */
  setHexColor(hex: number): this;
  /** Set the fill color of the path. This has no affect if the path is */
  setFillColor(color: { r: number; g: number; b: number; a?: number }): this;
  /** Set the fill color of the path. This has no affect if the path is */
  setFillHexColor(hex: number): this;
  /** Set the stroke color of the path. This has no affect if the path */
  setStrokeColor(color: { r: number; g: number; b: number; a?: number }): this;
  /** Set the stroke color of the path. This has no affect if the path */
  setStrokeHexColor(hex: number): this;
  /** Get whether the path is using a fill or not. */
  isFilled(): boolean;
  /** Get the ofFloatColor fill of the ofPath */
  getFillColor(): OfColor;
  /** Get the stroke ofFloatColor of the ofPath */
  getStrokeColor(): OfColor;
  /** Get the stroke width of the ofPath */
  getStrokeWidth(): number;
  hasOutline(): boolean;
  setCurveResolution(curveResolution: number): this;
  getCurveResolution(): number;
  setCircleResolution(circleResolution: number): this;
  getCircleResolution(): number;
  setUseShapeColor(useColor: boolean): this;
  getUseShapeColor(): boolean;
  /** Draws the path at 0,0. Calling draw() also calls tessellate() */
  draw(): this;
  /** Draws the path at x,y. Calling draw() also calls tessellate() */
  draw(x: number, y: number): this;
  /** Get an ofPolyline representing the outline of the ofPath. */
  getOutline(): OfPolyline[];
  tessellate(): this;
  getTessellation(): OfMesh;
  simplify(tolerance?: number): this;
  translate(p: { x: number; y: number; z?: number }): this;
  rotateDeg(degrees: number, axis: { x: number; y: number; z?: number }): this;
  rotateRad(radians: number, axis: { x: number; y: number; z?: number }): this;
  /** Change the size of either the ofPolyline or ofSubPath instances that */
  scale(x: number, y: number): this;
  append(path: OfPath): this;
  clone(): OfPath;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
}
interface OfPathConstructor {
  new(): OfPath;
}
  // END generated ofPath

  // BEGIN generated ofRect
type OfAspectRatioMode = "ignore" | "keep" | "keep_by_expanding";
type OfAlignVert = "ignore" | "top" | "bottom" | "center";
type OfAlignHorz = "ignore" | "left" | "right" | "center";
type OfScaleMode = "fit" | "fill" | "center" | "stretch_to_fill";
interface OfRectConstants {
  readonly ASPECT_RATIO_IGNORE: "ignore";
  readonly ASPECT_RATIO_KEEP: "keep";
  readonly ASPECT_RATIO_KEEP_BY_EXPANDING: "keep_by_expanding";
  readonly ALIGN_VERT_IGNORE: "ignore";
  readonly ALIGN_VERT_TOP: "top";
  readonly ALIGN_VERT_BOTTOM: "bottom";
  readonly ALIGN_VERT_CENTER: "center";
  readonly ALIGN_HORZ_IGNORE: "ignore";
  readonly ALIGN_HORZ_LEFT: "left";
  readonly ALIGN_HORZ_RIGHT: "right";
  readonly ALIGN_HORZ_CENTER: "center";
  readonly SCALEMODE_FIT: "fit";
  readonly SCALEMODE_FILL: "fill";
  readonly SCALEMODE_CENTER: "center";
  readonly SCALEMODE_STRETCH_TO_FILL: "stretch_to_fill";
}
interface OfRect {
  x: number; y: number; width: number; height: number;
  readonly right: number;
  readonly bottom: number;
  readonly center: OfVec2;
  contains(px: number, py: number): boolean;
  containsPoint(v: { x: number; y: number }): boolean;
  /** A new rectangle with a margin on each side. */
  expand(dx: number, dy?: number): OfRect;
  /** A new rectangle with scaled position and size. See scaleInPlace() for the C++ function. */
  scale(s: number): OfRect;
  /** A new, moved rectangle. See translateInPlace() for the C++ function. */
  translate(dx: number, dy: number): OfRect;
  clone(): OfRect;
  toString(): string;
  /** Set the position and size by copying them from anohter rectangle. */
  set(rect: { x: number; y: number; width: number; height: number }): this;
  /** Set the position and size of the rectangle. */
  set(px: number, py: number, w: number, h: number): this;
  set(p: { x: number; y: number }, w: number, h: number): this;
  set(p0: { x: number; y: number }, p1: { x: number; y: number }): this;
  /** Set the x-position of the rectangle. */
  setX(px: number): this;
  /** Set the y-position of the rectangle. */
  setY(py: number): this;
  /** Set the width of the rectangle. */
  setWidth(w: number): this;
  /** Set the height of the rectangle. */
  setHeight(h: number): this;
  /** Set the position of the rectangle. */
  setPosition(px: number, py: number): this;
  /** Set the position of the rectangle. */
  setPosition(p: { x: number; y: number; z?: number }): this;
  /** Set the size of the rectangle. */
  setSize(w: number, h: number): this;
  /** Set position and size of the rectangle from the center. */
  setFromCenter(px: number, py: number, w: number, h: number): this;
  setFromCenter(p: { x: number; y: number }, w: number, h: number): this;
  /** Translate the rectangle's position by an x and y amount. */
  translateInPlace(dx: number, dy: number): this;
  translateInPlace(dp: { x: number; y: number }): this;
  /** Translate the x-position of the rectangle. */
  translateX(dx: number): this;
  /** Translate the y-position of the rectangle. */
  translateY(dy: number): this;
  /** Scale the rectangle. */
  scaleInPlace(s: number): this;
  /** Scale the rectangle. */
  scaleInPlace(sX: number, sY: number): this;
  scaleInPlace(s: { x: number; y: number }): this;
  /** Scale the width of the rectangle. */
  scaleWidth(sX: number): this;
  /** Scale the height of the rectangle. */
  scaleHeight(sY: number): this;
  /** Scales both the width and height the ofRectangle from its center. */
  scaleFromCenter(s: number): this;
  /** Scales both the width and height the ofRectangle from its center. */
  scaleFromCenter(sX: number, sY: number): this;
  scaleFromCenter(s: { x: number; y: number }): this;
  /** Scale the rectanle using a target ofRectangle and ofScaleMode. */
  scaleTo(targetRect: { x: number; y: number; width: number; height: number }, scaleMode?: OfScaleMode): this;
  /** Scale the rectangle using a target ofRectangle and parameters. */
  scaleTo(targetRect: { x: number; y: number; width: number; height: number }, subjectAspectRatioMode: OfAspectRatioMode, sharedHorzAnchor?: OfAlignHorz, sharedVertAnchor?: OfAlignVert): this;
  /** Scale the rectangle using a target ofRectangle and parameters. */
  scaleTo(targetRect: { x: number; y: number; width: number; height: number }, subjectAspectRatioMode: OfAspectRatioMode, modelHorzAnchor: OfAlignHorz, modelVertAnchor: OfAlignVert, subjectHorzAnchor: OfAlignHorz, subjectVertAnchor: OfAlignVert): this;
  /** Horizontally align two rectangles to another using one anchor for both. */
  alignToHorz(targetRect: { x: number; y: number; width: number; height: number }, sharedAnchor?: OfAlignHorz): this;
  /** Horizontally align two rectangles to another using two anchors. */
  alignToHorz(targetRect: { x: number; y: number; width: number; height: number }, targetHorzAnchor: OfAlignHorz, thisHorzAnchor: OfAlignHorz): this;
  /** Horizontally align a rectangle using a position and anchor edge. */
  alignToHorz(targetX: number, thisHorzAnchor?: OfAlignHorz): this;
  /** Vertically align two rectangles to another using one anchor for both. */
  alignToVert(targetRect: { x: number; y: number; width: number; height: number }, sharedAnchor?: OfAlignVert): this;
  /** Vertically align two rectangles to another using two anchors. */
  alignToVert(targetRect: { x: number; y: number; width: number; height: number }, targetVertAnchor: OfAlignVert, thisVertAnchor: OfAlignVert): this;
  /** Vertically align a rectangle using a position and anchor edge. */
  alignToVert(targetY: number, sharedAnchor?: OfAlignVert): this;
  /** Align this ofRectangle to an glm::vec3 in both x- and y dimentions using a shared anchor. */
  alignTo(targetRect: { x: number; y: number; width: number; height: number }, sharedHorzAnchor?: OfAlignHorz, sharedVertAnchor?: OfAlignVert): this;
  /** Vertically align this ofRectangle to another target ofRectangle. */
  alignTo(targetRect: { x: number; y: number; width: number; height: number }, targetHorzAnchor: OfAlignHorz, targetVertAnchor: OfAlignVert, thisHorzAnchor: OfAlignHorz, thisVertAnchor: OfAlignVert): this;
  alignTo(targetPoint: { x: number; y: number }, thisHorzAnchor?: OfAlignHorz, thisVertAnchor?: OfAlignVert): this;
  /** Determines if another ofRectangle is completely within the ofRectangle. */
  inside(rect: { x: number; y: number; width: number; height: number }): boolean;
  /** Determines if the coordinates (x, y) are within the ofRectangle. */
  inside(px: number, py: number): boolean;
  inside(p: { x: number; y: number }): boolean;
  inside(p0: { x: number; y: number }, p1: { x: number; y: number }): boolean;
  /** Determines if another rectangle intersects with this rectangle. */
  intersects(rect: { x: number; y: number; width: number; height: number }): boolean;
  intersects(p0: { x: number; y: number }, p1: { x: number; y: number }): boolean;
  /** Grow the ofRectangle to include the given ofRectangle. */
  growToInclude(rect: { x: number; y: number; width: number; height: number }): this;
  /** Grow the ofRectangle to include the given (x, y) coordinates. */
  growToInclude(px: number, py: number): this;
  growToInclude(p: { x: number; y: number }): this;
  growToInclude(p0: { x: number; y: number }, p1: { x: number; y: number }): this;
  /** Get the intersecting area between this rectangle and another. */
  getIntersection(rect: { x: number; y: number; width: number; height: number }): OfRect;
  /** Get the union area between this rectangle and anohter. */
  getUnion(rect: { x: number; y: number; width: number; height: number }): OfRect;
  /** Standardize the rectangle */
  standardize(): this;
  /** Get the standardized representation of this rectangle. */
  getStandardized(): OfRect;
  /** Returns true if this ofRectangle is standardized. */
  isStandardized(): boolean;
  /** Get the area of the ofRectangle. */
  getArea(): number;
  /** Gets the perimeter of the ofRectangle. */
  getPerimeter(): number;
  /** Gets the ratio of width to height of the ofRectangle. */
  getAspectRatio(): number;
  /** Determines if the ofRectangle's area is zero. */
  isEmpty(): boolean;
  /** Get the minimum x and y coordinates of the ofRectangle as glm::vec3. */
  getMin(): OfVec3;
  /** Get the maximum x and y coordinates of the ofRectangle as glm::vec3. */
  getMax(): OfVec3;
  /** Get the smallest x position of the ofRectangle as float. */
  getMinX(): number;
  /** Get the largest x position of the ofRectangle as float. */
  getMaxX(): number;
  /** Get the smallest y position of the ofRectangle as float. */
  getMinY(): number;
  /** Get the largest y position of the ofRectangle as float. */
  getMaxY(): number;
  /** Gets the x position of the left edge of the ofRectangle as float. */
  getLeft(): number;
  /** Gets the x position of the right edge of the ofRectangle as float. */
  getRight(): number;
  /** Gets the y position of the top edge of the ofRectangle as float. */
  getTop(): number;
  /** Gets the y position of the bottom edge of the ofRectangle as float. */
  getBottom(): number;
  /** Get the top-left coordinates of the ofRectangle as glm::vec3. */
  getTopLeft(): OfVec3;
  /** Get the top-right coordinates of the ofRectangle as glm::vec3. */
  getTopRight(): OfVec3;
  /** Get the bottom-left coordinates of the ofRectangle as glm::vec3. */
  getBottomLeft(): OfVec3;
  /** Get the bottom-right coordinates of the ofRectangle as glm::vec3. */
  getBottomRight(): OfVec3;
  /** A convenience method that returns the value of one of */
  getHorzAnchor(anchor: OfAlignHorz): number;
  /** A convenience method that returns the value of one of the */
  getVertAnchor(anchor: OfAlignVert): number;
  /** Get the ofRectangle's position. */
  getPosition(): OfVec3;
  /** Get the coordiantes of the ofRectangle's center as glm::vec3. */
  getCenter(): OfVec3;
  /** Gets the x position of the ofRectangle as float. */
  getX(): number;
  /** Gets the y position of the ofRectangle as float. */
  getY(): number;
  /** Gets the width of the ofRectangle as float. */
  getWidth(): number;
  /** Gets the height of the ofRectangle as float. */
  getHeight(): number;
  /** Gets the size of the ofRectangle as glm::vec2. */
  getSize(): OfVec2;
  /** Maps a normalized coordinate into this rectangle */
  map(coeff: { x: number; y: number; width: number; height: number }): OfRect;
  /** Maps a normalized coordinate into this rectangle */
  map(coeff: { x: number; y: number }): OfVec2;
  /** Maps a normalized rectangle to this rectangle, clamping if out of bounds */
  mapClamp(coeff: { x: number; y: number; width: number; height: number }): OfRect;
  /** Maps a normalized coordinate into this rectangle, clamping if out of bounds */
  mapClamp(coeff: { x: number; y: number }): OfVec2;
  isZero(): boolean;
}
interface OfRectConstructor {
  new(x?: number, y?: number, w?: number, h?: number): OfRect;
  new(p: { x: number; y: number }, w: number, h: number): OfRect;
  new(rect: { x: number; y: number; width: number; height: number }): OfRect;
  /** Two opposite corners. */
  new(p0: { x: number; y: number }, p1: { x: number; y: number }): OfRect;
  fromCenter(cx: number, cy: number, w: number, h: number): OfRect;
}
  // END generated ofRect

// ── Static constructor shapes (for `new of.Fbo()` etc.) ───────────────────────




// ── The global `of` object ────────────────────────────────────────────────────

// ── ofxGui ──

  // BEGIN generated ofBaseGui
interface OfxBaseGui {
  draw(): this;
  getName(): string;
  setName(name: string): this;
  setPosition(p: { x: number; y: number; z?: number }): this;
  setPosition(x: number, y: number): this;
  setSize(w: number, h: number): this;
  setShape(r: { x: number; y: number; width: number; height: number }): this;
  setShape(x: number, y: number, w: number, h: number): this;
  getPosition(): OfVec3;
  getShape(): OfRect;
  getWidth(): number;
  getHeight(): number;
  getHeaderBackgroundColor(): OfColor;
  getBackgroundColor(): OfColor;
  getBorderColor(): OfColor;
  getTextColor(): OfColor;
  getFillColor(): OfColor;
  setHeaderBackgroundColor(color: { r: number; g: number; b: number; a?: number }): this;
  setBackgroundColor(color: { r: number; g: number; b: number; a?: number }): this;
  setBorderColor(color: { r: number; g: number; b: number; a?: number }): this;
  setTextColor(color: { r: number; g: number; b: number; a?: number }): this;
  setFillColor(color: { r: number; g: number; b: number; a?: number }): this;
  /** Release the native object now instead of when it becomes unreachable. */
  destroy(): void;
  /** The parameter or group behind this control, or null for a part of a vector, rectangle or color. */
  getParameter(): any;
  /** The group that contains this control, or null. */
  getParent(): OfxGuiGroup | null;
  /** Save the values to a .json or .xml file in the data folder. Returns false if that fails. */
  saveToFile(path: string): boolean;
  /** Load values from a .json or .xml file. Returns false if the file is missing or invalid. */
  loadFromFile(path: string): boolean;
}
interface OfxBaseGuiConstructor extends Function {
  readonly prototype: OfxBaseGui;
  isHiDpiEnabled(): boolean;
}
  // END generated ofBaseGui

  // BEGIN generated ofGuiGroup
interface OfxGuiGroup extends OfxBaseGui {
  minimize(): this;
  maximize(): this;
  minimizeAll(): this;
  maximizeAll(): this;
  isMinimized(): boolean;
  setWidthElements(w: number): this;
  clear(): this;
  getControlNames(): string[];
  getNumControls(): number;
  getControl(name: string): any;
  getControl(num: number): any;
  enableHeader(): this;
  disableHeader(): this;
  isHeaderEnabled(): boolean;
  /** Add controls for parameters and groups, also to the group behind this one. Their names must differ. */
  add(...items: (OfParameter | OfParameterGroup)[]): this;
  /** Show strings that the user cannot change. */
  addLabel(...items: OfParameter<string>[]): this;
  /** Add fields to type numbers, instead of sliders. */
  addInputField(...items: (OfParameter<number> | OfParameter<string>)[]): this;
  /** Add color wheels, instead of sliders. */
  addColorPicker(...items: OfParameter<OfColor>[]): this;
}
interface OfxGuiGroupConstructor extends Function {
  readonly prototype: OfxGuiGroup;
}
  // END generated ofGuiGroup

  // BEGIN generated ofPanel
interface OfxPanel extends OfxGuiGroup {
  /** Replace all controls. The icons in the header load and save the .json or .xml file. */
  setup(nameOrGroup?: string | OfParameterGroup, filename?: string, x?: number, y?: number): this;
}
interface OfxPanelConstructor {
  new(nameOrGroup?: string | OfParameterGroup, filename?: string, x?: number, y?: number): OfxPanel;
}
  // END generated ofPanel

interface OfHttpRequest {
  url: string;
  /** Default: the URL */
  name?: string;
  method?: "GET" | "POST";
  headers?: Record<string, string | number>;
  /** Only for POST, up to 1 MB */
  body?: string | Uint8Array | Uint8ClampedArray | ArrayBuffer;
  contentType?: string;
  /** Limit for the whole transfer, 0 for none. Default: 30, or 600 when saving to a file */
  timeoutSeconds?: number;
  /** Only ask for the status, not for the data */
  headerOnly?: boolean;
  /** Called with values from 0 to 1, if the server sends the size. Only for requests in the background. */
  progress?: (progress: number) => void;
}
/** Fulfilled with the response, also after an error. Never rejected. */
interface OfURLRequest extends Promise<OfHttpResponse> {
  readonly id: number;
}
interface OfHttpResponse {
  readonly request: OfHttpRequest;
  readonly id: number;
  /** HTTP status such as 200 or 404, or -1 without a response */
  readonly status: number;
  /** Empty after success */
  readonly error: string;
  /** Whether the request succeeded, including writing the file */
  readonly ok: boolean;
  /** A new copy of the received bytes, empty when saved to a file */
  readonly data: Uint8Array;
  /** The data as UTF-8 text */
  text(): string;
  /** The data as parsed JSON. Throws an error for invalid JSON. */
  json(): any;
}

interface OfxOscBlob { type: "blob"; size: number; base64: string; }
/** A value to send. Whole numbers are sent as int, others as float. */
type OfxOscArgument = number | string | boolean | null | { type: "blob"; base64: string } | OfxOscNumber;
/** The result of ofx.osc.float() or ofx.osc.double(). */
interface OfxOscNumber { readonly type: "float" | "double"; readonly value: number; }
interface OfxOscMessage {
  address: string;
  /**
   * Numbers, strings, booleans, null, blobs, colors as `{r, g, b, a}` and MIDI messages as four bytes.
   * Times are milliseconds since 1970, or 0 for "immediately".
   */
  args: any[];
  remoteHost: string;
  remotePort: number;
}
interface OfxOscReceiver {
  /** Starts listening. Returns false and logs the reason if that fails. */
  setup(port: number): boolean;
  setup(host: string, port: number): boolean;
  /** With reuse: false, setup fails if another program uses the port. */
  setup(settings: { port: number; host?: string; reuse?: boolean }): boolean;
  start(): boolean;
  stop(): void;
  isListening(): boolean;
  getPort(): number;
  hasWaitingMessages(): boolean;
  /** The oldest waiting message, or null. */
  getNextMessage(): OfxOscMessage | null;
  /** Stops listening at once, instead of when the last reference is gone. */
  destroy(): void;
}
interface OfxOscSender {
  /** Returns false and logs the reason if the host is not found. */
  setup(host: string, port: number, silent?: boolean): boolean;
  setup(settings: { port: number; host?: string; broadcast?: boolean; silent?: boolean }): boolean;
  isReady(): boolean;
  /** Returns false without a successful setup(). UDP does not tell whether the message arrived. */
  send(address: string, ...args: OfxOscArgument[]): boolean;
  /** Returns the number of bytes sent, or 0. */
  sendBlob(address: string, base64: string): number;
  /** Returns the number of bytes sent, or 0 if the file cannot be read. Relative paths start in the data folder. */
  sendBlobFromFile(address: string, path: string): number;
  destroy(): void;
}
interface OfxOscNamespace {
  readonly Receiver: {
    new(): OfxOscReceiver;
    new(port: number): OfxOscReceiver;
    new(host: string, port: number): OfxOscReceiver;
    new(settings: { port: number; host?: string; reuse?: boolean }): OfxOscReceiver;
  };
  readonly Sender: {
    new(): OfxOscSender;
    new(host: string, port: number, silent?: boolean): OfxOscSender;
    new(settings: { port: number; host?: string; broadcast?: boolean; silent?: boolean }): OfxOscSender;
  };
  /** Sends a whole number as float: `sender.send("/volume", ofx.osc.float(1))`. */
  float(value: number): OfxOscNumber;
  /** Sends a number with double precision. */
  double(value: number): OfxOscNumber;
  isBlob(value: unknown): value is OfxOscBlob;
}

/** Bytes to send. The numbers of an array must be from 0 to 255. */
type OfxBytes = ArrayBuffer | ArrayBufferView | number[];
interface OfxTCPClient {
  /** Waits up to 5 seconds for the server, and returns false if that fails. */
  setup(host: string, port: number): boolean;
  /** `timeout` is in whole seconds. Messages end with the `delimiter`, which is "[/TCP]" by default as in ofxNetwork. */
  setup(settings: { port: number; host?: string; delimiter?: string; timeout?: number }): boolean;
  close(): void;
  /** Stays true until the last received data was read. */
  isConnected(): boolean;
  /** Bytes that wait until the other side receives more. */
  getPendingBytes(): number;
  /** Sends text and the delimiter. Returns false without a connection, or if more than 64 MB would wait. */
  send(text: string): boolean;
  /** Sends only this, without the delimiter. */
  sendRaw(data: string | OfxBytes): boolean;
  /** The next complete message without the delimiter, or null. */
  receive(): string | null;
  /** Everything that arrived, also incomplete messages and delimiters. */
  receiveBytes(): Uint8Array;
  destroy(): void;
}
interface OfxTCPServer {
  /** Returns false if the port is in use. */
  setup(port: number): boolean;
  setup(settings: { port: number; delimiter?: string }): boolean;
  /** Also closes all connections. */
  close(): void;
  isListening(): boolean;
  /** 0 when not listening */
  getPort(): number;
  /** The connected clients, at most 100. An id is not used again. */
  getClients(): { id: number; host: string; port: number }[];
  isClientConnected(id: number): boolean;
  disconnectClient(id: number): boolean;
  getPendingBytes(id: number): number;
  /** Returns false if the client is gone. See TCPClient.send(). */
  send(id: number, text: string): boolean;
  sendToAll(text: string): void;
  sendRaw(id: number, data: string | OfxBytes): boolean;
  sendRawToAll(data: string | OfxBytes): void;
  receive(id: number): string | null;
  receiveBytes(id: number): Uint8Array;
  destroy(): void;
}
interface OfxUDPMessage {
  /** The message as UTF-8 text, without zero characters */
  readonly text: string;
  /** A new copy of the message */
  readonly bytes: Uint8Array;
  readonly remoteHost: string;
  readonly remotePort: number;
}
interface OfxUDPSettings {
  /** Where to send, "localhost" by default */
  host?: string;
  port?: number;
  /** Where to listen. Without it, only answers to sent messages arrive. */
  receivePort?: number;
  /** Address of the multicast group to receive */
  multicast?: string;
  /** Allows broadcast addresses, true by default */
  broadcast?: boolean;
  /** Several programs can listen to the same port, false by default */
  reuse?: boolean;
  /** How many networks multicast messages can cross, 1 by default */
  ttl?: number;
}
interface OfxUDP {
  /** Listens on a port. Returns false if that fails. */
  setup(receivePort: number): boolean;
  /** Sends to a host. */
  setup(host: string, port: number): boolean;
  setup(settings: OfxUDPSettings): boolean;
  close(): void;
  /** Sends one message of at most 65507 bytes. UDP does not tell whether it arrived. */
  send(data: string | OfxBytes): boolean;
  /** The oldest waiting message, or null. */
  getNextMessage(): OfxUDPMessage | null;
  destroy(): void;
}
interface OfxNetworkNamespace {
  readonly TCPClient: {
    new(): OfxTCPClient;
    new(host: string, port: number): OfxTCPClient;
    new(settings: { port: number; host?: string; delimiter?: string; timeout?: number }): OfxTCPClient;
  };
  readonly TCPServer: {
    new(): OfxTCPServer;
    new(port: number): OfxTCPServer;
    new(settings: { port: number; delimiter?: string }): OfxTCPServer;
  };
  readonly UDP: {
    new(): OfxUDP;
    new(receivePort: number): OfxUDP;
    new(host: string, port: number): OfxUDP;
    new(settings: OfxUDPSettings): OfxUDP;
  };
}

interface OfxMidiPort {
  /** The names of all devices and virtual ports. The order can change when devices come and go. */
  getPortList(): string[];
  /** Opens a port by its index in getPortList(), by its name, or by a part of its name. Returns false if it does not exist. */
  openPort(port?: number | string): boolean;
  /** Creates a port that other programs can use. Not on Windows, where it returns false. */
  openVirtualPort(name?: string): boolean;
  closePort(): void;
  /** -1 when closed or virtual */
  getPort(): number;
  /** Empty when closed */
  getName(): string;
  isOpen(): boolean;
  isVirtual(): boolean;
  destroy(): void;
}
/** Values that a message does not have are 0. */
interface OfxMidiMessage {
  /** Such as `ofx.midi.NOTE_ON` */
  status: number;
  /** 1 to 16 */
  channel: number;
  pitch: number;
  /** Many devices send NOTE_ON with velocity 0 instead of NOTE_OFF. */
  velocity: number;
  control: number;
  value: number;
  bytes: number[];
  /** Milliseconds since the message before */
  deltatime: number;
  port: number;
  portName: string;
}
interface OfxMidiIn extends OfxMidiPort {
  /** SysEx, timing and active sensing messages are ignored unless you pass false. */
  ignoreTypes(sysex?: boolean, timing?: boolean, sense?: boolean): void;
  hasWaitingMessages(): boolean;
  /** The oldest waiting message, or null. */
  getNextMessage(): OfxMidiMessage | null;
}
/** Channels are 1 to 16, other values 0 to 127. Functions that send return false without an open port. */
interface OfxMidiOut extends OfxMidiPort {
  sendNoteOn(channel: number, pitch: number, velocity?: number): boolean;
  sendNoteOff(channel: number, pitch: number, velocity?: number): boolean;
  sendControlChange(channel: number, control: number, value: number): boolean;
  sendProgramChange(channel: number, value: number): boolean;
  /** 0 to 16383, the middle is 8192 */
  sendPitchBend(channel: number, value: number): boolean;
  sendAftertouch(channel: number, value: number): boolean;
  sendPolyAftertouch(channel: number, pitch: number, value: number): boolean;
  /** Sends one complete message, for example SysEx. */
  sendBytes(bytes: number[] | Uint8Array): boolean;
}
interface OfxMidiNamespace {
  /** Opens a port if one is given. Throws if the system has no MIDI. */
  readonly In: { new(port?: number | string): OfxMidiIn };
  readonly Out: { new(port?: number | string): OfxMidiOut };
  readonly NOTE_OFF: 0x80;
  readonly NOTE_ON: 0x90;
  readonly POLY_AFTERTOUCH: 0xA0;
  readonly CONTROL_CHANGE: 0xB0;
  readonly PROGRAM_CHANGE: 0xC0;
  readonly AFTERTOUCH: 0xD0;
  readonly PITCH_BEND: 0xE0;
  readonly SYSEX: 0xF0;
  readonly TIME_CODE: 0xF1;
  readonly SONG_POS_POINTER: 0xF2;
  readonly SONG_SELECT: 0xF3;
  readonly TUNE_REQUEST: 0xF6;
  readonly SYSEX_END: 0xF7;
  readonly TIME_CLOCK: 0xF8;
  readonly START: 0xFA;
  readonly CONTINUE: 0xFB;
  readonly STOP: 0xFC;
  readonly ACTIVE_SENSING: 0xFE;
  readonly SYSTEM_RESET: 0xFF;
}

interface OfxNamespace {
  readonly BaseGui: OfxBaseGuiConstructor;
  readonly GuiGroup: OfxGuiGroupConstructor;
  readonly Panel: OfxPanelConstructor;
  /** From the ofxOsc chocon, undefined without it. */
  readonly osc: OfxOscNamespace;
  /** From the ofxNetwork chocon, undefined without it. */
  readonly network: OfxNetworkNamespace;
  /** From the ofxMidi chocon, undefined without it. */
  readonly midi: OfxMidiNamespace;
  // BEGIN generated ofGui
  readonly EVENT_ORDER_BEFORE_APP: 0;
  readonly EVENT_ORDER_APP: 100;
  readonly EVENT_ORDER_AFTER_APP: 200;
  guiSetHeaderColor(color: { r: number; g: number; b: number; a?: number }): void;
  guiSetBackgroundColor(color: { r: number; g: number; b: number; a?: number }): void;
  guiSetBorderColor(color: { r: number; g: number; b: number; a?: number }): void;
  guiSetTextColor(color: { r: number; g: number; b: number; a?: number }): void;
  guiSetFillColor(color: { r: number; g: number; b: number; a?: number }): void;
  guiSetTextPadding(padding: number): void;
  guiSetDefaultWidth(width: number): void;
  guiSetDefaultHeight(height: number): void;
  guiSetDefaultEventsPriority(eventsPriority: 0 | 100 | 200): void;
  guiEnableHiResDisplay(): void;
  guiDisableHiResDisplay(): void;
  /** Use a font for all panels. Returns false and uses the bitmap font if it cannot be loaded. */
  guiSetFont(path: string, size: number, antialiased?: boolean, fullCharacterSet?: boolean, dpi?: number): boolean;
  /** Use the default font again. */
  guiSetBitmapFont(): void;
  // END generated ofGui
}

interface OfFileDialogOptions {
  title?: string;
  /** Where the dialog starts, optionally with a file name. Relative paths start in the data folder. */
  defaultPath?: string;
  /** File extensions, such as `["png", "jpg"]`. All files without them. macOS ignores them for saveFile(). */
  filters?: string | readonly string[];
  /** Name of the filters, such as "Images". Not visible on macOS. */
  description?: string;
}
interface OfMessageOptions {
  title?: string;
  icon?: "info" | "warning" | "error" | "question";
}
interface OfDialogs {
  /** Get the absolute path of a file, or null if the user cancels. */
  openFile(options?: OfFileDialogOptions): Promise<string | null>;
  /** Get the absolute paths of one or more files, or null if the user cancels. */
  openFiles(options?: OfFileDialogOptions): Promise<string[] | null>;
  /** Ask where to save a file, and warn if it exists. This does not write the file. Gives null if the user cancels. */
  saveFile(options?: OfFileDialogOptions): Promise<string | null>;
  /** Get the absolute path of a folder, or null if the user cancels. */
  openFolder(options?: { title?: string; defaultPath?: string }): Promise<string | null>;
  /** Get a color, or null if the user cancels. Keeps the alpha value. macOS shows no title. */
  pickColor(color?: { r: number; g: number; b: number; a?: number }, options?: { title?: string }): Promise<OfColor | null>;
  /** Ask for a line of text. Gives null if the user cancels. */
  prompt(message: string, defaultText?: string, options?: { title?: string }): Promise<string | null>;
  /** Ask a question with the answers yes and no. */
  confirm(message: string, options?: OfMessageOptions): Promise<boolean>;
  /** Show a message. Continues when it is closed. */
  message(message: string, options?: OfMessageOptions): Promise<void>;
}

interface OfNamespace extends OfRectConstants, OfMaterialConstants, OfShadowConstants {
  // BEGIN generated ofGraphics
  readonly OUTLINE: 0;
  readonly FILLED: 1;
  readonly RECTMODE_CORNER: 0;
  readonly RECTMODE_CENTER: 1;
  readonly GRADIENT_LINEAR: 0;
  readonly GRADIENT_CIRCULAR: 1;
  readonly GRADIENT_BAR: 2;
  readonly BLENDMODE_DISABLED: 0;
  readonly BLENDMODE_ALPHA: 1;
  readonly BLENDMODE_ADD: 2;
  readonly BLENDMODE_SUBTRACT: 3;
  readonly BLENDMODE_MULTIPLY: 4;
  readonly BLENDMODE_SCREEN: 5;
  readonly BLENDMODE_MAX: 6;
  readonly BLENDMODE_MIN: 7;
  readonly BITMAPMODE_SIMPLE: 0;
  readonly BITMAPMODE_SCREEN: 1;
  readonly BITMAPMODE_VIEWPORT: 2;
  readonly BITMAPMODE_MODEL: 3;
  readonly BITMAPMODE_MODEL_BILLBOARD: 4;
  readonly MATRIX_MODELVIEW: 0;
  readonly MATRIX_PROJECTION: 1;
  readonly MATRIX_TEXTURE: 2;
  readonly POLY_WINDING_ODD: 0;
  readonly POLY_WINDING_NONZERO: 1;
  readonly POLY_WINDING_POSITIVE: 2;
  readonly POLY_WINDING_NEGATIVE: 3;
  readonly POLY_WINDING_ABS_GEQ_TWO: 4;
  readonly LEFT_HANDED: 0;
  readonly RIGHT_HANDED: 1;
  readonly PRIMITIVE_TRIANGLES: 0;
  readonly PRIMITIVE_TRIANGLE_STRIP: 1;
  readonly PRIMITIVE_TRIANGLE_FAN: 2;
  readonly PRIMITIVE_LINES: 3;
  readonly PRIMITIVE_LINE_STRIP: 4;
  readonly PRIMITIVE_LINE_LOOP: 5;
  readonly PRIMITIVE_POINTS: 6;
  readonly PRIMITIVE_LINES_ADJACENCY: 7;
  readonly PRIMITIVE_LINE_STRIP_ADJACENCY: 8;
  readonly PRIMITIVE_TRIANGLES_ADJACENCY: 9;
  readonly PRIMITIVE_TRIANGLE_STRIP_ADJACENCY: 10;
  readonly PRIMITIVE_PATCHES: 11;
  readonly MESH_POINTS: 0;
  readonly MESH_WIREFRAME: 1;
  readonly MESH_FILL: 2;
  /** Sets the draw color with r,g,b, 0-255. For example, red would */
  setColor(r: number, g: number, b: number): void;
  /** Sets the draw color with r,g,b,a 0-255. */
  setColor(r: number, g: number, b: number, a: number): void;
  setColor(gray: number): void;
  setColor(acolor: { r: number; g: number; b: number; a?: number }, a: number): void;
  setColor(acolor: { r: number; g: number; b: number; a?: number }): void;
  /** Sets the draw color with r,g,b,a 0-1. */
  setFloatColor(r: number, g: number, b: number): void;
  setFloatColor(r: number, g: number, b: number, a: number): void;
  setFloatColor(gray: number): void;
  setFloatColor(acolor: { r: number; g: number; b: number; a?: number }, a: number): void;
  setFloatColor(acolor: { r: number; g: number; b: number; a?: number }): void;
  setHexColor(hexColor: number): void;
  /** Draw shapes as outlines with the current draw color. */
  noFill(): void;
  /** Draw shapes filled with the current draw color. */
  fill(): void;
  getFill(): number;
  /** Returns the current background color as an ofColor. */
  getBackgroundColor(): OfColor;
  /** Sets the background color. */
  background(r: number, g: number, b: number, a?: number): void;
  background(brightness: number, alpha?: number): void;
  background(c: { r: number; g: number; b: number; a?: number }): void;
  /** Sets the background color using a hex color value. */
  backgroundHex(hexColor: number, alpha?: number): void;
  /** Sets the background color to a gradient. */
  backgroundGradient(start: { r: number; g: number; b: number; a?: number }, end: { r: number; g: number; b: number; a?: number }, mode?: 0 | 1 | 2): void;
  /** Sets the background color. It takes as input r,g,b (0-255). The */
  setBackgroundColor(r: number, g: number, b: number, a?: number): void;
  setBackgroundColor(brightness: number, alpha?: number): void;
  setBackgroundColor(c: { r: number; g: number; b: number; a?: number }): void;
  /** Sets the background color using a hex color value. */
  setBackgroundColorHex(hexColor: number, alpha?: number): void;
  /** Sets the background clearing function to be auto (default) or not. If non- */
  setBackgroundAuto(bManual: boolean): void;
  getBackgroundAuto(): boolean;
  /** Clears the color and depth bits of current renderer and replaces it with */
  clear(r: number, g: number, b: number, a: number): void;
  clear(r: number, g: number, b: number): void;
  /** Clears the color and depth bits of current renderer and replaces it with a */
  clear(brightness: number, a: number): void;
  /** Clears the color and depth bits of current renderer and replaces it with */
  clear(c: { r: number; g: number; b: number; a?: number }): void;
  clearAlpha(): void;
  clearFloat(r: number, g: number, b: number): void;
  clearFloat(r: number, g: number, b: number, a: number): void;
  clearFloat(brightness: number, a: number): void;
  clearFloat(c: { r: number; g: number; b: number; a?: number }): void;
  /** Draws a triangle, with the three points: (x1,y1),(x2, y2),(x3, y3). */
  drawTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void;
  drawTriangle(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number): void;
  drawTriangle(p1: { x: number; y: number; z: number }, p2: { x: number; y: number; z: number }, p3: { x: number; y: number; z: number }): void;
  drawTriangle(p1: { x: number; y: number }, p2: { x: number; y: number }, p3: { x: number; y: number }): void;
  /** Draws a circle, centered at x,y, with a given radius. */
  drawCircle(x: number, y: number, radius: number): void;
  drawCircle(x: number, y: number, z: number, radius: number): void;
  drawCircle(p: { x: number; y: number; z: number }, radius: number): void;
  drawCircle(p: { x: number; y: number }, radius: number): void;
  /** Draws an ellipse from point (x,y) with a given width (w) and height (h). */
  drawEllipse(x: number, y: number, width: number, height: number): void;
  drawEllipse(x: number, y: number, z: number, width: number, height: number): void;
  drawEllipse(p: { x: number; y: number; z: number }, width: number, height: number): void;
  drawEllipse(p: { x: number; y: number }, width: number, height: number): void;
  drawLine(x1: number, y1: number, x2: number, y2: number): void;
  drawLine(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void;
  drawLine(p1: { x: number; y: number; z: number }, p2: { x: number; y: number; z: number }): void;
  drawLine(p1: { x: number; y: number }, p2: { x: number; y: number }): void;
  /** Draws a rectangle from point x,y with a given width and height. */
  drawRectangle(x1: number, y1: number, w: number, h: number): void;
  /** Draws an rectangle from the given rectangle. */
  drawRectangle(r: { x: number; y: number; width: number; height: number }): void;
  /** Draws an rectangle from point p, with a given width and height. */
  drawRectangle(p: { x: number; y: number; z: number }, w: number, h: number): void;
  drawRectangle(p: { x: number; y: number }, w: number, h: number): void;
  drawRectangle(x: number, y: number, z: number, w: number, h: number): void;
  /** Draws a rounded rectangle from the given rectangle using given */
  drawRectRounded(b: { x: number; y: number; width: number; height: number }, r: number): void;
  /** Draws a rectangle from point p with a given width, height and radius of */
  drawRectRounded(p: { x: number; y: number; z: number }, w: number, h: number, r: number): void;
  drawRectRounded(p: { x: number; y: number }, w: number, h: number, r: number): void;
  /** Draws a rectangle from point X, Y with a given width, height and radius of */
  drawRectRounded(x: number, y: number, w: number, h: number, r: number): void;
  /** Draws a rectangle from point X, Y, at depth Z with a given width, height and */
  drawRectRounded(x: number, y: number, z: number, w: number, h: number, r: number): void;
  /** Draws a rounded rectangle from point X, Y, at depth Z with a given width, */
  drawRectRounded(p: { x: number; y: number; z: number }, w: number, h: number, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): void;
  drawRectRounded(p: { x: number; y: number }, w: number, h: number, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): void;
  /** Draws a rounded rectangle from the given rectangle using different given */
  drawRectRounded(b: { x: number; y: number; width: number; height: number }, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): void;
  /** Draws a rounded rectangle from point X, Y, at depth Z with a given width, */
  drawRectRounded(x: number, y: number, z: number, w: number, h: number, topLeftRadius: number, topRightRadius: number, bottomRightRadius: number, bottomLeftRadius: number): void;
  /** Draws a curve from point (x1, y1) to point (x2, y2). The curve is shaped by */
  drawCurve(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void;
  /** Draws a 3-dimensional curve from point (x1, y1, z1) to point (x2, y2, z2). */
  drawCurve(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number): void;
  drawBezier(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void;
  drawBezier(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number): void;
  /** Start drawing a new shape. Needs to be followed by a list of */
  beginShape(): void;
  /** Specifies a single point of a shape. To be called between ofBeginShape() and */
  vertex(x: number, y: number): void;
  vertex(x: number, y: number, z: number): void;
  vertex(p: { x: number; y: number; z: number }): void;
  vertex(p: { x: number; y: number }): void;
  vertices(polyPoints: ReadonlyArray<{ x: number; y: number; z: number }>): void;
  vertices(polyPoints: ReadonlyArray<{ x: number; y: number }>): void;
  /** Specifies a single point of a shape. The difference from ofVertex is that */
  curveVertex(x: number, y: number): void;
  curveVertex(x: number, y: number, z: number): void;
  curveVertex(p: { x: number; y: number; z: number }): void;
  curveVertex(p: { x: number; y: number }): void;
  /** Draws a curve through a series of vertices stored as a vector of */
  curveVertices(curvePoints: ReadonlyArray<{ x: number; y: number; z: number }>): void;
  curveVertices(curvePoints: ReadonlyArray<{ x: number; y: number }>): void;
  /** Describes a bezier curve through three points of a shape. To be called */
  bezierVertex(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void;
  bezierVertex(p1: { x: number; y: number; z: number }, p2: { x: number; y: number; z: number }, p3: { x: number; y: number; z: number }): void;
  bezierVertex(p1: { x: number; y: number }, p2: { x: number; y: number }, p3: { x: number; y: number }): void;
  bezierVertex(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, x3: number, y3: number, z3: number): void;
  /** This tells the program that your shape is finished and that it should now */
  endShape(bClose?: boolean): void;
  /** Allows you to draw multiple contours within one shape. Call this */
  nextContour(bClose?: boolean): void;
  /** Set the bitmap drawing mode */
  setDrawBitmapMode(mode: 0 | 1 | 2 | 3 | 4): void;
  /** Draws a bitmapped string, on screen, at point (x,y). */
  drawBitmapString(textString: string | number, x: number, y: number): void;
  drawBitmapString(textString: string | number, p: { x: number; y: number; z: number }): void;
  drawBitmapString(textString: string | number, p: { x: number; y: number }): void;
  drawBitmapString(textString: string | number, x: number, y: number, z: number): void;
  drawBitmapStringHighlight(text: string | number, position: { x: number; y: number; z: number }, background?: { r: number; g: number; b: number; a?: number }, foreground?: { r: number; g: number; b: number; a?: number }): void;
  drawBitmapStringHighlight(text: string | number, position: { x: number; y: number }, background?: { r: number; g: number; b: number; a?: number }, foreground?: { r: number; g: number; b: number; a?: number }): void;
  drawBitmapStringHighlight(text: string | number, x: number, y: number, background?: { r: number; g: number; b: number; a?: number }, foreground?: { r: number; g: number; b: number; a?: number }): void;
  /** Resets openGL screen coordinates and values back to OF defaults. */
  setupGraphicDefaults(): void;
  setupScreen(): void;
  /** Tells you if rectangle drawing mode is set to drawn from the center or drawn */
  getRectMode(): number;
  /** Sets the resolution for the ofDrawCircle command. By default, the circle is 22 */
  setCircleResolution(res: number): void;
  setCurveResolution(res: number): void;
  /** Sets the width of the ofDrawLine() called after. */
  setLineWidth(lineWidth: number): void;
  /** Sets the size of the points after mesh.drawVertices() called after. */
  setPointSize(pointSize: number): void;
  /** Set depth testing on or off to either sort by z-depth (`true`) */
  setDepthTest(depthTest: boolean): void;
  /** Turns on depth testing so rendering happens according to z-depth rather */
  enableDepthTest(): void;
  /** Turn off depth testing so rendering happens in draw order rather than by */
  disableDepthTest(): void;
  /** Enable / disable writing to the depth buffer. */
  setDepthWrite(write: boolean): void;
  /** Sets and enables the blend mode for drawing. The options are: */
  enableBlendMode(blendMode: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7): void;
  /** Disable the current blend mode. */
  disableBlendMode(): void;
  /** Turn on point sprite. */
  enablePointSprites(): void;
  /** Turn off point sprites */
  disablePointSprites(): void;
  /** Turns on alpha blending (which is on by default since OF version 0.8.0). */
  enableAlphaBlending(): void;
  /** Turn off alpha blending. */
  disableAlphaBlending(): void;
  enableSmoothing(): void;
  /** Turn off smoothing. Currently, this only works for lines. You can draw a */
  disableSmoothing(): void;
  enableAntiAliasing(): void;
  /** Turns off anti-aliasing (smoothing). */
  disableAntiAliasing(): void;
  /** Saves the current style settings for the ofGraphics after its call. */
  pushStyle(): void;
  /** Restores the prior style settings. It needs to be called after ofPushStyle. */
  popStyle(): void;
  /** Sets the drawing behavior for overlapping parts of the same polygon. */
  setPolyMode(mode: 0 | 1 | 2 | 3 | 4): void;
  /** Sets the mode for drawing rectangles and other rectangular objects, if */
  setRectMode(mode: 0 | 1): void;
  /** Saves the current coordinate system allowing users to develop specific */
  pushMatrix(): void;
  /** Restores the prior coordinate system. */
  popMatrix(): void;
  /** Query the current (oF internal) Transformation Matrix state. */
  getCurrentMatrix(matrixMode: 0 | 1 | 2): number[];
  /** Query the current (oF internal) Orientation Matrix state. */
  getCurrentOrientationMatrix(): number[];
  /** Query the current (oF internal) Normal Matrix state. */
  getCurrentNormalMatrix(): number[];
  /** Translate by (x,y,z) vector of our coordinate system. */
  translate(x: number, y: number, z?: number): void;
  translate(p: { x: number; y: number; z: number }): void;
  translate(p: { x: number; y: number }): void;
  scale(xAmnt: number, yAmnt: number, zAmnt?: number): void;
  /** Scale along the X, Y and Z axis with the same amount. */
  scale(amount: number): void;
  scale(p: { x: number; y: number; z: number }): void;
  /** Produces a rotation around the vector (vecX,vecY,vecZ). */
  rotateDeg(degrees: number, vecX: number, vecY: number, vecZ: number): void;
  /** Rotate around the z-axis */
  rotateDeg(degrees: number): void;
  /** Produces a rotation around the X-axis of our coordinate */
  rotateXDeg(degrees: number): void;
  /** Produces a rotation around the Y-axis of our coordinate */
  rotateYDeg(degrees: number): void;
  /** Produces a rotation around the Z-axis of our coordinate */
  rotateZDeg(degrees: number): void;
  /** Produces a rotation around the vector (vecX,vecY,vecZ). */
  rotateRad(radians: number, vecX: number, vecY: number, vecZ: number): void;
  /** Rotate around the z-axis */
  rotateRad(radians: number): void;
  /** Produces a rotation around the X-axis of our coordinate */
  rotateXRad(radians: number): void;
  /** Produces a rotation around the Y-axis of our coordinate */
  rotateYRad(radians: number): void;
  /** Produces a rotation around the Z-axis of our coordinate */
  rotateZRad(radians: number): void;
  loadIdentityMatrix(): void;
  loadMatrix(m: readonly number[] | Float32Array): void;
  multMatrix(m: readonly number[] | Float32Array): void;
  setMatrixMode(matrixMode: 0 | 1 | 2): void;
  loadViewMatrix(m: readonly number[] | Float32Array): void;
  multViewMatrix(m: readonly number[] | Float32Array): void;
  getCurrentViewMatrix(): number[];
  /** Stores the current viewport and matrix settings */
  pushView(): void;
  /** Restores the viewport and matrix settings set by ofPushView() */
  popView(): void;
  /** Get if view is flipped vertically */
  isVFlipped(): boolean;
  /** Setup the drawing viewport */
  viewport(viewport: { x: number; y: number; width: number; height: number }): void;
  /** Setup the drawing viewport */
  viewport(x?: number, y?: number, width?: number, height?: number, vflip?: boolean): void;
  /** Get the position and size of the current viewport */
  getCurrentViewport(): OfRect;
  /** Get the position and size of the native viewport */
  getNativeViewport(): OfRect;
  /** Get the width of the current viewport */
  getViewportWidth(): number;
  /** Get the height of the current viewport */
  getViewportHeight(): number;
  setupScreenPerspective(width?: number, height?: number, fov?: number, nearDist?: number, farDist?: number): void;
  setupScreenOrtho(width?: number, height?: number, nearDist?: number, farDist?: number): void;
  setCoordHandedness(handedness: 0 | 1): void;
  getCoordHandedness(): number;
  clear(brightness: number): void;
  rotateDeg(degrees: number, x: number, y?: number): void;
  // END generated ofGraphics

  // BEGIN generated of3dGraphics
  /** Set the resolution to use when drawing planes. */
  setPlaneResolution(columns: number, rows: number): void;
  /** Get the current renderer's plane resolution as a vector. */
  getPlaneResolution(): OfVec2;
  /** Draw a plane with the current renderer. */
  drawPlane(x: number, y: number, width: number, height: number): void;
  /** Draw a plane with the current renderer. */
  drawPlane(x: number, y: number, z: number, width: number, height: number): void;
  /** Draw a plane with the current renderer. */
  drawPlane(position: { x: number; y: number; z: number }, width: number, height: number): void;
  /** Draw a plane with the current renderer at the origin. */
  drawPlane(width: number, height: number): void;
  /** Set the sphere resolution for the current renderer. */
  setSphereResolution(res: number): void;
  /** Get the sphere resolution used by the current renderer. */
  getSphereResolution(): number;
  /** Draw a sphere with the current renderer. */
  drawSphere(x: number, y: number, radius: number): void;
  /** Draw a sphere with the current renderer. */
  drawSphere(x: number, y: number, z: number, radius: number): void;
  /** Draw a sphere with the current renderer. */
  drawSphere(position: { x: number; y: number; z: number }, radius: number): void;
  /** Draw a sphere with the current renderer at the coordinate system's */
  drawSphere(radius: number): void;
  /** Set the icosphere resolution for the current renderer. */
  setIcoSphereResolution(res: number): void;
  /** Get the icosphere resolution used by the current renderer. */
  getIcoSphereResolution(): number;
  /** Draw an icosphere with the current renderer. */
  drawIcoSphere(x: number, y: number, z: number, radius: number): void;
  /** Draw an icosphere with the current renderer. */
  drawIcoSphere(x: number, y: number, radius: number): void;
  /** Draw an icosphere with the current renderer. */
  drawIcoSphere(position: { x: number; y: number; z: number }, radius: number): void;
  /** Draw an icosphere with the current renderer at the origin. */
  drawIcoSphere(radius: number): void;
  /** Set the cylinder resolution for the current renderer. */
  setCylinderResolution(radiusSegments: number, heightSegments: number, capSegments?: number): void;
  /** Get the current renderer's cylinder resolution as a 3D vector. */
  getCylinderResolution(): OfVec3;
  /** Draw a cylinder with the current renderer. */
  drawCylinder(x: number, y: number, radius: number, height: number): void;
  /** Draw a cylinder with the current renderer. */
  drawCylinder(x: number, y: number, z: number, radius: number, height: number): void;
  /** Draw a cylinder with the current renderer. */
  drawCylinder(position: { x: number; y: number; z: number }, radius: number, height: number): void;
  /** Draw a cylinder at the origin using radius and height. */
  drawCylinder(radius: number, height: number): void;
  /** Set the cone resolution for the current renderer. */
  setConeResolution(radiusSegments: number, heightSegments: number, capSegments?: number): void;
  /** Get the current cone resolution. */
  getConeResolution(): OfVec3;
  /** Draw a cone with the current renderer. */
  drawCone(x: number, y: number, z: number, radius: number, height: number): void;
  /** Draw a cone with the current renderer. */
  drawCone(x: number, y: number, radius: number, height: number): void;
  /** Draw a cone with the current renderer. */
  drawCone(position: { x: number; y: number; z: number }, radius: number, height: number): void;
  /** Draw a cone at the origin using radius and height. */
  drawCone(radius: number, height: number): void;
  /** Set the resolution the current renderer uses when drawing boxes. */
  setBoxResolution(res: number): void;
  /** Set the current box resolution. */
  setBoxResolution(resWidth: number, resHeight: number, resDepth: number): void;
  /** Get the current renderer's box resolution as a 3D vector. */
  getBoxResolution(): OfVec3;
  /** Draw a cube with the current renderer. */
  drawBox(x: number, y: number, z: number, width: number, height: number, depth: number): void;
  /** Draw a cube with the current renderer. */
  drawBox(x: number, y: number, z: number, size: number): void;
  /** Draws a cube with the current renderer. */
  drawBox(position: { x: number; y: number; z: number }, width: number, height: number, depth: number): void;
  /** Draws a cube with the current renderer. */
  drawBox(position: { x: number; y: number; z: number }, size: number): void;
  /** Draws a cube with the current renderer, starting from the origin. */
  drawBox(size: number): void;
  /** Draws a cube with the current renderer, starting from */
  drawBox(width: number, height: number, depth: number): void;
  drawAxis(size: number): void;
  /** Draws grid planes representing the current reference frame. */
  drawGrid(stepSize?: number, numberOfSteps?: number, labels?: boolean, x?: boolean, y?: boolean, z?: boolean): void;
  /** Draws the YZ grid plane representing the current reference frame. */
  drawGridPlane(stepSize?: number, numberOfSteps?: number, labels?: boolean): void;
  /** Draws an arrow with the current color. */
  drawArrow(start: { x: number; y: number; z: number }, end: { x: number; y: number; z: number }, headSize?: number): void;
  /** This function renders a set of 3 axis-aligned circular bands, centered at the origin. */
  drawRotationAxes(radius: number, stripWidth?: number, circleRes?: number): void;
  // END generated of3dGraphics

  // BEGIN generated ofTextureSettings
  /** Check whether OF is using GL_TEXTURE_RECTANGLE rectangular or GL_TEXTURE_2D textures. */
  getUsingArbTex(): boolean;
  /** Use GL_TEXTURE_RECTANGLE textures. */
  enableArbTex(): void;
  /** Use GL_TEXTURE_2D textures. */
  disableArbTex(): void;
  /** Check whether OF is using normalized or pixel texture coordinates. */
  getUsingNormalizedTexCoords(): boolean;
  /** Use normalized (0 - 1) texture coordinates. */
  enableNormalizedTexCoords(): void;
  /** Use pixel-based texture coordinates. */
  disableNormalizedTexCoords(): void;
  /** Get the maximum size texture for the current renderer. */
  getMaxTextureSize(): number;
  /** Enable the global texture "edge hack" to compensate for edge artifacts. */
  enableTextureEdgeHack(): void;
  /** Disable global texture "edge hack". */
  disableTextureEdgeHack(): void;
  /** Check whether OF is using the texture "edge hack". */
  isTextureEdgeHackEnabled(): boolean;
  readonly GL_R8: 33321;
  readonly GL_R16: 33322;
  readonly GL_R16F: 33325;
  readonly GL_R32F: 33326;
  readonly GL_RG8: 33323;
  readonly GL_RG16: 33324;
  readonly GL_RG16F: 33327;
  readonly GL_RG32F: 33328;
  readonly GL_RGB8: 32849;
  readonly GL_RGB16: 32852;
  readonly GL_RGB16F: 34843;
  readonly GL_RGB32F: 34837;
  readonly GL_RGBA8: 32856;
  readonly GL_RGBA16: 32859;
  readonly GL_RGBA16F: 34842;
  readonly GL_RGBA32F: 34836;
  readonly GL_RED: 6403;
  readonly GL_RG: 33319;
  readonly GL_RGB: 6407;
  readonly GL_RGBA: 6408;
  readonly GL_BGR: 32992;
  readonly GL_BGRA: 32993;
  readonly GL_NEAREST: 9728;
  readonly GL_LINEAR: 9729;
  readonly GL_NEAREST_MIPMAP_NEAREST: 9984;
  readonly GL_LINEAR_MIPMAP_NEAREST: 9985;
  readonly GL_NEAREST_MIPMAP_LINEAR: 9986;
  readonly GL_LINEAR_MIPMAP_LINEAR: 9987;
  readonly GL_REPEAT: 10497;
  readonly GL_MIRRORED_REPEAT: 33648;
  readonly GL_CLAMP_TO_EDGE: 33071;
  readonly GL_CLAMP_TO_BORDER: 33069;
  readonly GL_TEXTURE_SWIZZLE_R: 36418;
  readonly GL_TEXTURE_SWIZZLE_G: 36419;
  readonly GL_TEXTURE_SWIZZLE_B: 36420;
  readonly GL_TEXTURE_SWIZZLE_A: 36421;
  readonly GL_GREEN: 6404;
  readonly GL_BLUE: 6405;
  readonly GL_ALPHA: 6406;
  readonly GL_ZERO: 0;
  readonly GL_ONE: 1;
  readonly GL_DEPTH_COMPONENT16: 33189;
  readonly GL_DEPTH_COMPONENT24: 33190;
  readonly GL_DEPTH_COMPONENT32: 33191;
  readonly GL_DEPTH_COMPONENT32F: 36012;
  readonly GL_TEXTURE_2D: 3553;
  readonly GL_TEXTURE_RECTANGLE: 34037;
  // END generated ofTextureSettings

  // BEGIN generated ofEvents
  readonly KEY_RETURN: 13;
  readonly KEY_ESC: 27;
  readonly KEY_TAB: 9;
  readonly KEY_BACKSPACE: 8;
  readonly KEY_DEL: 127;
  readonly KEY_SPACE: 32;
  readonly KEY_SHIFT: 1;
  readonly KEY_CONTROL: 2;
  readonly KEY_ALT: 4;
  readonly KEY_SUPER: 16;
  readonly KEY_COMMAND: 16;
  readonly KEY_LEFT_SHIFT: 3680;
  readonly KEY_RIGHT_SHIFT: 3681;
  readonly KEY_LEFT_CONTROL: 3682;
  readonly KEY_RIGHT_CONTROL: 3683;
  readonly KEY_LEFT_ALT: 3684;
  readonly KEY_RIGHT_ALT: 3685;
  readonly KEY_LEFT_SUPER: 3686;
  readonly KEY_RIGHT_SUPER: 3687;
  readonly KEY_LEFT_COMMAND: 3686;
  readonly KEY_RIGHT_COMMAND: 3687;
  readonly KEY_F1: 57344;
  readonly KEY_F2: 57345;
  readonly KEY_F3: 57346;
  readonly KEY_F4: 57347;
  readonly KEY_F5: 57348;
  readonly KEY_F6: 57349;
  readonly KEY_F7: 57350;
  readonly KEY_F8: 57351;
  readonly KEY_F9: 57352;
  readonly KEY_F10: 57353;
  readonly KEY_F11: 57354;
  readonly KEY_F12: 57355;
  readonly KEY_LEFT: 57356;
  readonly KEY_UP: 57357;
  readonly KEY_RIGHT: 57358;
  readonly KEY_DOWN: 57359;
  readonly KEY_PAGE_UP: 57360;
  readonly KEY_PAGE_DOWN: 57361;
  readonly KEY_HOME: 57362;
  readonly KEY_END: 57363;
  readonly KEY_INSERT: 57364;
  readonly MOUSE_BUTTON_1: 0;
  readonly MOUSE_BUTTON_2: 1;
  readonly MOUSE_BUTTON_3: 2;
  readonly MOUSE_BUTTON_4: 3;
  readonly MOUSE_BUTTON_5: 4;
  readonly MOUSE_BUTTON_6: 5;
  readonly MOUSE_BUTTON_7: 6;
  readonly MOUSE_BUTTON_8: 7;
  readonly MOUSE_BUTTON_LAST: 7;
  readonly MOUSE_BUTTON_LEFT: 0;
  readonly MOUSE_BUTTON_MIDDLE: 1;
  readonly MOUSE_BUTTON_RIGHT: 2;
  getMousePressed(button?: number): boolean;
  getKeyPressed(key?: number): boolean;
  getMouseX(): number;
  getMouseY(): number;
  getPreviousMouseX(): number;
  getPreviousMouseY(): number;
  sendMessage(messageString: string): boolean;
  // END generated ofEvents

  // BEGIN generated ofURLLoader
  /** Make an HTTP request and wait for the response. This stops the sketch meanwhile. */
  loadURL(request: string | OfHttpRequest): OfHttpResponse;
  /** Make an HTTP request in the background. Calls the callback and `urlResponse()` with the response. Use `await` to get it instead. */
  loadURLAsync(request: string | OfHttpRequest, callback?: (response: OfHttpResponse) => void): OfURLRequest;
  loadURLAsync(request: string | OfHttpRequest, name: string | undefined, callback?: (response: OfHttpResponse) => void): OfURLRequest;
  /** Save a response to a file and wait for it. Only successful responses replace an existing file. */
  saveURLTo(request: string | OfHttpRequest, path: string): OfHttpResponse;
  /** Save a response to a file in the background. */
  saveURLAsync(request: string | OfHttpRequest, path: string, callback?: (response: OfHttpResponse) => void): OfURLRequest;
  /** Ignore the response of a request and do not save it. Code that awaits it does not continue. */
  removeURLRequest(request: OfURLRequest | number): void;
  removeAllURLRequests(): void;
  // END generated ofURLLoader

  // BEGIN generated ofLighting
  readonly LIGHT_POINT: 0;
  readonly LIGHT_DIRECTIONAL: 1;
  readonly LIGHT_SPOT: 2;
  readonly LIGHT_AREA: 3;
  enableLighting(): void;
  disableLighting(): void;
  enableSeparateSpecularLight(): void;
  disableSeparateSpecularLight(): void;
  getLightingEnabled(): boolean;
  setSmoothLighting(b: boolean): void;
  setGlobalAmbientColor(c: { r: number; g: number; b: number; a?: number }): void;
  getGlobalAmbientColor(): OfColor;
  // END generated ofLighting

  // BEGIN generated ofAppRunner
  readonly WINDOW: 0;
  readonly FULLSCREEN: 1;
  readonly GAME_MODE: 2;
  readonly ORIENTATION_DEFAULT: 1;
  readonly ORIENTATION_180: 2;
  readonly ORIENTATION_90_LEFT: 3;
  readonly ORIENTATION_90_RIGHT: 4;
  readonly ORIENTATION_UNKNOWN: 5;
  readonly TIME_MODE_SYSTEM: 0;
  readonly TIME_MODE_FIXED_RATE: 1;
  readonly TIME_MODE_FILTERED: 2;
  exit(status?: number): void;
  isCurrentThreadTheMainThread(): boolean;
  getFrameRate(): number;
  getTargetFrameRate(): number;
  getTargetFrameRateEnabled(): boolean;
  setFrameRate(targetRate: number): void;
  getLastFrameTime(): number;
  setTimeModeSystem(): void;
  getTimeMode(): number;
  getFixedStepForFps(fps: number): number;
  setTimeModeFixedRate(stepNanos?: number): void;
  setTimeModeFiltered(alpha?: number): void;
  setOrientation(orientation: 1 | 2 | 3 | 4 | 5, vFlip?: boolean): void;
  getOrientation(): number;
  hideCursor(): void;
  showCursor(): void;
  getWindowPositionX(): number;
  getWindowPositionY(): number;
  getScreenWidth(): number;
  getScreenHeight(): number;
  getWindowMode(): number;
  getWidth(): number;
  getHeight(): number;
  getWindowWidth(): number;
  getWindowHeight(): number;
  doesHWOrientation(): boolean;
  getWindowSize(): OfVec2;
  getWindowRect(): OfRect;
  setWindowPosition(x: number, y: number): void;
  setWindowShape(width: number, height: number): void;
  setWindowTitle(title: string): void;
  enableSetupScreen(): void;
  disableSetupScreen(): void;
  setFullscreen(fullscreen: boolean): void;
  toggleFullscreen(): void;
  setWindowMousePassThrough(allowPassThrough: boolean): void;
  setVerticalSync(bSync: boolean): void;
  setEscapeQuitsApp(bQuitOnEsc: boolean): void;
  // END generated ofAppRunner

  // BEGIN generated ofUtils
  readonly TARGET_OSX: 0;
  readonly TARGET_MINGW: 1;
  readonly TARGET_WINVS: 2;
  readonly TARGET_IOS: 3;
  readonly TARGET_ANDROID: 4;
  readonly TARGET_LINUX: 5;
  readonly TARGET_LINUX64: 6;
  readonly TARGET_LINUXARMV6L: 7;
  readonly TARGET_LINUXARMV7L: 8;
  readonly TARGET_EMSCRIPTEN: 9;
  readonly TARGET_LINUXAARCH64: 10;
  readonly TARGET_MACOS: 11;
  /** Reset the elapsed time counter. */
  resetElapsedTimeCounter(): void;
  /** Get the elapsed time in seconds. */
  getElapsedTimef(): number;
  /** Get the Unix Time in milliseconds. */
  getUnixTimeMillis(): number;
  /** Get the elapsed time in milliseconds. */
  getElapsedTimeMillis(): number;
  /** Get the elapsed time in microseconds. */
  getElapsedTimeMicros(): number;
  /** Get the number of frames rendered since the program started. */
  getFrameNum(): number;
  /** Get the seconds after the minute. */
  getSeconds(): number;
  /** Get minutes after the hour. */
  getMinutes(): number;
  /** Get the hour of the day. */
  getHours(): number;
  /** Get the number of seconds since Midnight, January 1, 1970. */
  getUnixTime(): number;
  /** Get the system time in milliseconds (system uptime). */
  getSystemTimeMillis(): number;
  /** Get the system time in microseconds (system uptime). */
  getSystemTimeMicros(): number;
  /** Get the system time. */
  getCurrentTime(): { seconds: number; nanoseconds: number };
  /** Formats the current system time according to the given format. */
  getTimestampString(): string;
  /** Formats the current system time according to the given format. */
  getTimestampString(timestampFormat: string): string;
  /** Get the current year. */
  getYear(): number;
  /** Get the current month. */
  getMonth(): number;
  /** Get the current day within the month. */
  getDay(): number;
  /** Get the current weekday. */
  getWeekday(): number;
  /** Splits a string using a delimiter. */
  splitString(source: string, delimiter: string, ignoreEmpty?: boolean, trim?: boolean): string[];
  /** Join a vector of strings together into one string. */
  joinString(stringElements: readonly string[], delimiter: string): string;
  /** Replace all occurrences of a string with another string. */
  stringReplace(input: string, searchStr: string, replaceStr: string): string;
  /** Check if string contains another string. */
  isStringInString(haystack: string, needle: string): boolean;
  /** Check how many times a string contains another string. */
  stringTimesInString(haystack: string, needle: string): number;
  /** Converts all characters in a string to lowercase. */
  toLower(src: string, locale?: string): string;
  /** Converts all characters in the string to uppercase. */
  toUpper(src: string, locale?: string): string;
  /** Remove locale-defined whitespace from the beginning of a string. */
  trimFront(src: string, locale?: string): string;
  /** Remove locale-defined whitespace from the end of a string. */
  trimBack(src: string, locale?: string): string;
  /** Remove locale-defined whitespace from the beginning and end of a string. */
  trim(src: string, locale?: string): string;
  /** Append a Unicode codepoint to a UTF8-encoded std::string. */
  utf8Append(utf8: string, codepoint: number): string;
  /** Insert a Unicode codepoint into a UTF8-encoded string at a position. */
  utf8Insert(utf8: string, pos: number, codepoint: number): string;
  /** Erase a range of codepoints from a UTF8-encoded substring. */
  utf8Erase(utf8: string, pos: number, len: number): string;
  /** Extract a range of codepoints from as a std::string. */
  utf8Substring(utf8: string, pos: number, len: number): string;
  /** Convert a Unicode codepoint to a UTF8-encoded std::string. */
  utf8ToString(codepoint: number): string;
  /** Get the number of Unicode code points in a UTF8-encoded string. */
  utf8Length(utf8: string): number;
  /** Convert a value to a string. */
  toString(value: number): string;
  /** Convert a value to a string with a specific precision. */
  toString(value: number, precision: number): string;
  /** Convert a value to a string with a specific width and fill */
  toString(value: number, width: number, fill: string): string;
  /** Convert a value to a string with a specific precision, width and filll */
  toString(value: number, precision: number, width: number, fill: string): string;
  /** Convert a string to an integer. */
  toInt(intString: string): number;
  /** Convert a string to a int64_t. */
  toInt64(intString: string): number;
  /** Convert a string to a float. */
  toFloat(floatString: string): number;
  /** Convert a string to a double. */
  toDouble(doubleString: string): number;
  /** Convert a string to a boolean. */
  toBool(boolString: string): boolean;
  /** Converts any value to its equivalent hexadecimal representation. */
  toHex(value: number): string;
  /** Convert a string to a hexadecimal string. */
  toHex(value: string): string;
  /** Convert a string representing an integer in hexadecimal to a string. */
  hexToInt(intHexString: string): number;
  /** Convert a string representing an float in hexadecimal to a float. */
  hexToFloat(floatHexString: string): number;
  /** Convert a string representing an string in hexadecimal to a string. */
  hexToString(stringHexString: string): string;
  /** Converts any datatype value to a string of only 1s and 0s. */
  toBinary(value: number): string;
  /** Converts a string value to a string of only 1s and 0s. */
  toBinary(value: string): string;
  /** Convert a binary string to an int. */
  binaryToInt(value: string): number;
  /** Convert a binary string to a float. */
  binaryToFloat(value: string): number;
  /** Convert a binary string to ASCII characters. */
  binaryToString(value: string): string;
  /** Get the current version of openFrameworks as a string. */
  getVersionInfo(): string;
  /** Get the major version number of openFrameworks. */
  getVersionMajor(): number;
  /** Get the minor version number of openFrameworks. */
  getVersionMinor(): number;
  /** Get the patch version number of openFrameworks. */
  getVersionPatch(): number;
  /** Get the pre-release version of openFrameworks. */
  getVersionPreRelease(): string;
  /** Process the string into an actionable URL */
  sanitizeURLString(url: string, uriEncodeQuery?: boolean): string | null;
  /** Get the target platform of the current system. */
  getTargetPlatform(): number;
  /** Get the value of a given environment variable. */
  getEnv(varName: string, defaultValue?: string): string;
  toString(): string;
  // END generated ofUtils

  // BEGIN generated ofFiles
  /** Enable the use of the data path. */
  enableDataPath(): void;
  /** Disable the use of the data path. */
  disableDataPath(): void;
  toDataPath(path: string, absolute?: boolean): string;
  /** Reset the working directory to the platform default. */
  restoreWorkingDirectoryToDefault(): boolean;
  /** Set the relative path to the data/ folder from the executable. */
  setDataPathRoot(root: string): void;
  getExtensionLower(path: string): string;
  // END generated ofFiles
  /** Read a file as bytes, or null if that fails. */
  bufferFromFile(path: string, binary?: boolean): Uint8Array | null;
  /** Read a file as UTF-8 text, or null if that fails. */
  stringFromFile(path: string): string | null;
  /** Write bytes or UTF-8 text to a file. Replaces an existing file and creates missing folders. */
  bufferToFile(path: string, data: string | Uint8Array | Uint8ClampedArray | ArrayBuffer, binary?: boolean): boolean;

  // BEGIN generated ofMath
  /** Get a uniform random floating point number between 0 and max. */
  random(max?: number): number;
  /** Get a uniform random number between two values. */
  random(val0: number, val1: number): number;
  /** Get a uniform random floating point number between -1 and 1. */
  randomf(): number;
  /** Get a uniform random unsigned floating point number. */
  randomuf(): number;
  /** Get a uniform random floating point number between 0 and the screen width. */
  randomWidth(): number;
  /** Get a uniform random floating point number between 0 and the screen height. */
  randomHeight(): number;
  /** Seed the random number generator. */
  setRandomSeed(new_seed: number): void;
  /** Given a value and an input range, map the value to be within 0 and 1. */
  normalize(value: number, min: number, max: number): number;
  /** Given a value and an input range, map the value to an output range. */
  map(value: number, inputMin: number, inputMax: number, outputMin: number, outputMax: number, clamp?: boolean): number;
  /** Clamp a value between min and max. */
  clamp(value: number, min: number, max: number): number;
  /** return the smallest of 2 values of same type */
  min(t1: number, t2: number): number;
  /** return the largest of 2 values of same type */
  max(t1: number, t2: number): number;
  /** Determine if a number is inside of a giv(float)(en range. */
  inRange(t: number, min: number, max: number): boolean;
  /** Linearly interpolate a value within a range. */
  lerp(start: number, stop: number, amt: number): number;
  /** Calculates the 2D distance between two points. */
  dist(x1: number, y1: number, x2: number, y2: number): number;
  /** Calculates the 3D distance between two points. */
  dist(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): number;
  /** Calculates the squared 2D distance between two points. */
  distSquared(x1: number, y1: number, x2: number, y2: number): number;
  /** Calculates the squared 3D distance between two points. */
  distSquared(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): number;
  /** Convert radians to degrees. */
  radToDeg(radians: number): number;
  /** Convert degrees to radians. */
  degToRad(degrees: number): number;
  /** Linearly interpolate a value between two angles in degrees. */
  lerpDegrees(currentAngle: number, targetAngle: number, pct: number): number;
  /** Linearly interpolate a value between two angles in radians. */
  lerpRadians(currentAngle: number, targetAngle: number, pct: number): number;
  /** Calculates the difference between two angles in degrees. */
  angleDifferenceDegrees(currentAngle: number, targetAngle: number): number;
  /** Calculates the difference between two angles in radians. */
  angleDifferenceRadians(currentAngle: number, targetAngle: number): number;
  /** Find a value within a given range, wrapping the value if it overflows. */
  wrap(value: number, from: number, to: number): number;
  wrapRadians(angle: number, from?: number, to?: number): number;
  wrapDegrees(angle: number, from?: number, to?: number): number;
  /** Calculates a one dimensional Perlin noise value between 0.0...1.0. */
  noise(x: number): number;
  /** Calculates a two dimensional Perlin noise value between 0.0...1.0. */
  noise(x: number, y: number): number;
  noise(p: { x: number; y: number; z?: number; w?: number }): number;
  /** Calculates a three dimensional Perlin noise value between 0.0...1.0. */
  noise(x: number, y: number, z: number): number;
  /** Calculates a four dimensional Perlin noise value between 0.0...1.0. */
  noise(x: number, y: number, z: number, w: number): number;
  /** Calculates a one dimensional Perlin noise value between -1.0...1.0. */
  signedNoise(x: number): number;
  /** Calculates a two dimensional Perlin noise value between -1.0...1.0. */
  signedNoise(x: number, y: number): number;
  signedNoise(p: { x: number; y: number; z?: number; w?: number }): number;
  /** Calculates a three dimensional Perlin noise value between -1.0...1.0. */
  signedNoise(x: number, y: number, z: number): number;
  /** Calculates a four dimensional Perlin noise value between -1.0...1.0. */
  signedNoise(x: number, y: number, z: number, w: number): number;
  /** Determine the intersection between two lines. */
  lineSegmentIntersection(line1Start: { x: number; y: number }, line1End: { x: number; y: number }, line2Start: { x: number; y: number }, line2End: { x: number; y: number }): OfVec2 | null;
  /** Given the four points that determine a bezier curve, return an interpolated point on the curve. */
  bezierPoint(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }, t: number): OfVec2;
  /** Given the four points that determine a Catmull Rom curve, return an interpolated point on the curve. */
  curvePoint(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }, t: number): OfVec2;
  bezierTangent(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }, t: number): OfVec2;
  /** Return a tangent point for an offset along a Catmull Rom curve. */
  curveTangent(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }, t: number): OfVec2;
  interpolateCosine(y1: number, y2: number, pct: number): number;
  interpolateCubic(y0: number, y1: number, y2: number, y3: number, pct: number): number;
  interpolateCatmullRom(y0: number, y1: number, y2: number, y3: number, pct: number): number;
  interpolateHermite(y0: number, y1: number, y2: number, y3: number, pct: number): number;
  interpolateHermite(y0: number, y1: number, y2: number, y3: number, pct: number, tension: number, bias: number): number;
  /** Calculates the next larger power of 2. */
  nextPow2(a: number): number;
  /** Returns the sign of a number. */
  sign(n: number): number;
  /** Compare two floating point types for equality. */
  isFloatEqual(a: number, b: number): boolean;
  norm(value: number, min: number, max: number): number;
  // END generated ofMath

  // --- Classes ---
  Fbo: OfFboConstructor;
  readonly FBOMODE_NODEFAULTS: 0;
  readonly FBOMODE_PERSPECTIVE: 1;
  readonly FBOMODE_MATRIXFLIP: 2;
  readonly GL_VERTEX_SHADER: 35633;
  readonly GL_FRAGMENT_SHADER: 35632;
  readonly GL_GEOMETRY_SHADER: 36313;
  Image: OfImageConstructor;
  readonly IMAGE_GRAYSCALE: 0;
  readonly IMAGE_COLOR: 1;
  readonly IMAGE_COLOR_ALPHA: 2;
  readonly IMAGE_UNDEFINED: 3;
  readonly IMAGE_QUALITY_BEST: 0;
  readonly IMAGE_QUALITY_HIGH: 1;
  readonly IMAGE_QUALITY_MEDIUM: 2;
  readonly IMAGE_QUALITY_LOW: 3;
  readonly IMAGE_QUALITY_WORST: 4;
  readonly IMAGE_FORMAT_BMP: 0;
  readonly IMAGE_FORMAT_ICO: 1;
  readonly IMAGE_FORMAT_JPEG: 2;
  readonly IMAGE_FORMAT_JNG: 3;
  readonly IMAGE_FORMAT_KOALA: 4;
  readonly IMAGE_FORMAT_LBM: 5;
  readonly IMAGE_FORMAT_MNG: 6;
  readonly IMAGE_FORMAT_PBM: 7;
  readonly IMAGE_FORMAT_PBMRAW: 8;
  readonly IMAGE_FORMAT_PCD: 9;
  readonly IMAGE_FORMAT_PCX: 10;
  readonly IMAGE_FORMAT_PGM: 11;
  readonly IMAGE_FORMAT_PGMRAW: 12;
  readonly IMAGE_FORMAT_PNG: 13;
  readonly IMAGE_FORMAT_PPM: 14;
  readonly IMAGE_FORMAT_PPMRAW: 15;
  readonly IMAGE_FORMAT_RAS: 16;
  readonly IMAGE_FORMAT_TARGA: 17;
  readonly IMAGE_FORMAT_TIFF: 18;
  readonly IMAGE_FORMAT_WBMP: 19;
  readonly IMAGE_FORMAT_PSD: 20;
  readonly IMAGE_FORMAT_CUT: 21;
  readonly IMAGE_FORMAT_XBM: 22;
  readonly IMAGE_FORMAT_XPM: 23;
  readonly IMAGE_FORMAT_DDS: 24;
  readonly IMAGE_FORMAT_GIF: 25;
  readonly IMAGE_FORMAT_HDR: 26;
  readonly IMAGE_FORMAT_FAXG3: 27;
  readonly IMAGE_FORMAT_SGI: 28;
  readonly IMAGE_FORMAT_EXR: 29;
  readonly IMAGE_FORMAT_J2K: 30;
  readonly IMAGE_FORMAT_JP2: 31;
  readonly IMAGE_FORMAT_PFM: 32;
  readonly IMAGE_FORMAT_PICT: 33;
  readonly IMAGE_FORMAT_RAW: 34;
  readonly IMAGE_FORMAT_IFF: 5;
  /** Load an image file into pixels, without a texture. */
  loadImage(pixels: OfPixels, path: string, settings?: OfImageLoadSettings): boolean;
  /** Save pixels to an image file. The extension selects the format. */
  saveImage(pixels: OfPixels, path: string, quality?: 0 | 1 | 2 | 3 | 4): boolean;
  Texture: OfTextureConstructor;
  Shader: OfShaderConstructor;
  Mesh: OfMeshConstructor;
  VideoPlayer: OfVideoPlayerConstructor;
  VideoGrabber: OfVideoGrabberConstructor;
  readonly LOOP_NONE: 1;
  readonly LOOP_PALINDROME: 2;
  readonly LOOP_NORMAL: 3;
  SoundPlayer: OfSoundPlayerConstructor;
  SoundStream: OfSoundStreamConstructor;
  Font: OfFontConstructor;
  readonly Unicode: OfUnicode;
  readonly Alphabet: OfAlphabet;
  readonly TTF_SANS: "sans-serif";
  readonly TTF_SERIF: "serif";
  readonly TTF_MONO: "monospace";
  readonly TTF_LEFT_TO_RIGHT: 0;
  readonly TTF_RIGHT_TO_LEFT: 1;
  Node: OfNodeConstructor;
  Camera: OfCameraConstructor;
  EasyCam: OfEasyCamConstructor;
  Light: OfLightConstructor;
  Shadow: OfShadowConstructor;
  Material: OfMaterialConstructor;
  CubeMap: OfCubeMapConstructor;
  Parameter: OfParameterConstructor;
  ParameterGroup: OfParameterGroupConstructor;
  /** Get the values of a parameter or group as an object for JSON.stringify(). */
  serialize(item: OfParameter | OfParameterGroup): Record<string, any>;
  /** Set the values from an object of serialize(). Missing and invalid values stay unchanged. */
  deserialize(json: object, item: OfParameter | OfParameterGroup): void;
  /** Write the values of a parameter or group into an XML node, in an element with its name. */
  serialize(xml: OfXml, item: OfParameter | OfParameterGroup): void;
  /** Set the values from an XML node. Missing and invalid values stay unchanged. */
  deserialize(xml: OfXml, item: OfParameter | OfParameterGroup): void;
  Xml: OfXmlConstructor;
  /** Wait without stopping the sketch, as in `await of.sleep(1000)`. Continues in the first frame after this time. */
  sleep(milliseconds: number): Promise<void>;
  /** Native dialogs. The sketch continues while they are open. Only one is open at a time, others wait. */
  readonly dialogs: OfDialogs;
  /** Attributes come from the functions of an `of.Xml` element. */
  XmlAttribute: OfXmlAttributeConstructor;
  File: OfFileConstructor;
  Directory: OfDirectoryConstructor;
  /** Functions for paths. Those with relativeToData start in the data folder unless it is false. */
  readonly FilePath: OfFilePath;
  Serial: OfSerialConstructor;
  readonly SERIAL_NO_DATA: -2;
  readonly SERIAL_ERROR: -1;
  Vec2: OfVec2Constructor;
  Vec3: OfVec3Constructor;
  Color: OfColorConstructor;
  Rect: OfRectConstructor;
  Polyline: OfPolylineConstructor;
  Path: OfPathConstructor;
  Pixels: OfPixelsConstructor;
  readonly PIXELS_GRAY: 'gray';
  readonly PIXELS_GRAY_ALPHA: 'gray_alpha';
  readonly PIXELS_RGB: 'rgb';
  readonly PIXELS_BGR: 'bgr';
  readonly PIXELS_RGBA: 'rgba';
  readonly PIXELS_BGRA: 'bgra';
  readonly INTERPOLATE_NEAREST_NEIGHBOR: 1;
  readonly INTERPOLATE_BILINEAR: 2;
  readonly INTERPOLATE_BICUBIC: 3;
  /** Test whether a point lies within the polygon through the given points. */
  insidePoly(x: number, y: number, polygon: ReadonlyArray<{ x: number; y: number; z?: number }>): boolean;
  insidePoly(p: { x: number; y: number; z?: number }, polygon: ReadonlyArray<{ x: number; y: number; z?: number }>): boolean;
}

declare var of: OfNamespace;

/** Bindings of addons, also of chocons such as `ofx.osc`. */
declare var ofx: OfxNamespace;

// ── Globals injected by the runtime ──────────────────────────────────────────

/** Absolute path of the directory containing the currently running script. */
declare var __dirname: string;

// ── User-defined callback functions ──────────────────────────────────────────
// Define any of these in your JS file and they will be called automatically.

declare function setup(): void;
declare function draw(): void;
declare function update(): void;
declare function mousePressed(x: number, y: number, button: number): void;
declare function mouseReleased(x: number, y: number, button: number): void;
declare function mouseMoved(x: number, y: number): void;
declare function mouseDragged(x: number, y: number, button: number): void;
declare function mouseEntered(x: number, y: number): void;
declare function mouseExited(x: number, y: number): void;
declare function keyPressed(key: number): void;
declare function keyReleased(key: number): void;
declare function windowResized(w: number, h: number): void;
/** Files were dropped on the window. The paths are absolute. */
declare function dragEvent(x: number, y: number, files: string[]): void;
/** `scrollX` and `scrollY` are the wheel or trackpad movement. */
declare function mouseScrolled(x: number, y: number, scrollX: number, scrollY: number): void;
/** Called synchronously by `of.sendMessage()`. */
declare function gotMessage(message: string): void;
/** Called with every response to `of.loadURLAsync()` and `of.saveURLAsync()`. */
declare function urlResponse(response: OfHttpResponse): void;
/** Called once when the application closes, but not before a hot reload. */
declare function exit(): void;

/** `import.meta` in sketches that import or export something */
interface ImportMeta {
  readonly filename: string;
  readonly dirname: string;
  /** Only in modules from the web, otherwise undefined */
  url: string;
}

/** Modules from the web have no types. */
declare module "https://*";

/** Prints only the first value. */
interface Console {
  log(value: any): void;
  info(value: any): void;
  warn(value: any): void;
  error(value: any): void;
  debug(value: any): void;
}
declare var console: Console;

/** Call a function once, in the first frame after this time. */
declare function setTimeout<A extends any[]>(callback: (...args: A) => void, milliseconds?: number, ...args: A): number;
/** Call a function repeatedly, at most once per frame. */
declare function setInterval<A extends any[]>(callback: (...args: A) => void, milliseconds?: number, ...args: A): number;
declare function clearTimeout(id: number | undefined): void;
declare function clearInterval(id: number | undefined): void;
/** Call a function after the current one has ended, before the next frame. */
declare function queueMicrotask(callback: () => void): void;

/** JSON-compatible sketch data retained across saves in watch mode. */
declare const hotState: Record<string, any>;

/** Call once per slot at sketch top level, in a stable order across saves. */
declare function useState<T>(initial: T | (() => T)): [() => T, (next: T | ((previous: T) => T)) => void];
