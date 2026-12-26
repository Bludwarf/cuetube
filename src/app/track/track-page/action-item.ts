import {Item} from '../../item/item';
import {GlyphiconCode} from '../../../styles/bootstrap-types';

export class ActionItem implements Item {
    constructor(
        readonly glyphiconCode: GlyphiconCode,
        readonly title: string,
        readonly click?: () => any,
    ) {
    }

    isActive(): boolean {
        return false;
    }

}
