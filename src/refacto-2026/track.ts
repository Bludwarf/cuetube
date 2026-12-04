import {Disc} from './disc';

export class Track {
    constructor(
        readonly disc: Disc,
        readonly number: number,
        public title: string,
    ) {
    }

    get index(): number {
        return this.number - 1;
    }

    toString() {
        return `${this.number}. ${this.title}`;
    }

    get next(): Track | undefined {
        return this.disc.tracks[this.number];
    }

}
