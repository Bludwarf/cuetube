import {Component, input} from '@angular/core';

@Component({
    selector: 'app-cover',
    imports: [],
    templateUrl: './cover.component.html',
    styleUrl: './cover.component.css',
})
export class CoverComponent {
    readonly src = input<URL>();
}
