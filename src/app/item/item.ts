import {JukeboxService} from '../jukebox/jukebox.service';

export interface Item {
    icon?: URL | undefined;
    number?: number;

    title: string;
    subTitle: string;
    disabled?: boolean;

    // ♥️
    liked?: boolean;

    isActive(jukeboxService: JukeboxService): boolean;
}
