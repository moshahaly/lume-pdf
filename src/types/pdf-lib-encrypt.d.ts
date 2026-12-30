declare module 'pdf-lib-encrypt' {
  type PdfLibModule = typeof import('pdf-lib');

  export function configure(pdfLib: PdfLibModule): void;

  export function lock(
    bytes: Uint8Array,
    password: string,
    opts?: { algo?: 'aes256' | 'rc4'; permissions?: number },
  ): Promise<Uint8Array>;

  export function unlockInPlace(
    pdfDoc: import('pdf-lib').PDFDocument,
    password: string,
  ): Promise<boolean>;
}
