import {Component, OnInit} from '@angular/core';
import {ALL_CODES} from '../../../styles/bootstrap-types';
import {ButtonComponent} from '../../button/button.component';
import {hideLoader} from '../../app.component';
import {copyToClipboard} from '../../../utils/utils';

@Component({
    selector: 'app-glyphicons',
    imports: [
        ButtonComponent
    ],
    templateUrl: './glyphicons.component.html',
    styleUrl: './glyphicons.component.css',
})
export class GlyphiconsComponent implements OnInit {

    protected readonly ALL_CODES = ALL_CODES;

    ngOnInit() {
        hideLoader();
    }

    protected readonly copyToClipboard = copyToClipboard;
}
