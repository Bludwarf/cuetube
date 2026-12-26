import {JukeboxService} from '../jukebox/jukebox.service';
import {GlyphiconCode} from '../../styles/bootstrap-types';

export interface Item {
    icon?: URL;
    glyphiconCode?: GlyphiconCode;
    number?: number;

    title: string;
    subTitle?: string;
    disabled?: boolean;

    // ♥️
    liked?: boolean;

    click?: () => any;

    isActive(jukeboxService: JukeboxService): boolean;
}
