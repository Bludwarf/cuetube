export interface Metadata {
    files: File[];
}

export interface File {
    name: string;
    source: 'original' | 'derivative' | 'metadata';
    format: string;
}

export interface OriginalFile extends File {
    source: 'original';
    track: `${number}${number}`;
}

export interface DerivativeFile extends File {
    source: 'derivative';
    original?: string;
}

export function isOriginalFile(file: File): file is  OriginalFile {
    return file.source === 'original';
}

export function isDerivativeFile(file: File): file is  DerivativeFile {
    return file.source === 'derivative';
}
