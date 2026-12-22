import {Component, input} from '@angular/core';
import {GlyphiconCode} from '../../styles/bootstrap-types';

@Component({
    selector: 'app-button',
    imports: [],
    templateUrl: './button.component.html',
    styleUrl: './button.component.css',
})
export class ButtonComponent {
    glyphicon = input<GlyphiconCode>();

}
