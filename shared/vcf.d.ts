declare module 'vcf' {
  export interface VCardProperty {
    valueOf(): unknown
    is(type: string): boolean
    toString(): string
    _field: string
    _data: unknown
  }
  export interface VCard {
    data: Record<string, VCardProperty>
    get(field: string): VCardProperty | undefined
    isSupported(field: string): boolean
  }
  export function parse(text: string): VCard[]
  export function format(cards: VCard[], version?: string): string
  export const mimeType: string
  export const extension: string
}
