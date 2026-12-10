declare module 'subset-font' {
  interface ISubsetFontOptions {
    targetFormat?: 'sfnt' | 'woff' | 'woff2' | 'truetype'
    preserveNameIds?: number[]
    keepFeatures?: string[]
    keepAllGlyphs?: boolean
    variationAxes?: Record<string, unknown>
    noLayoutClosure?: boolean
    glyphNames?: boolean
    noHinting?: boolean
    dropTables?: string[]
  }

  export default function subsetFont(
    buffer: Uint8Array | ArrayBuffer,
    text?: string,
    options?: ISubsetFontOptions
  ): Promise<Uint8Array>
}
